import { Room } from "./room.js";
import { ENGINE_BUILD } from "./race.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const HEALTH_TRACKS = [
  "nurburgring",
  "hakone",
  "tokyo",
  "bayside",
  "frozen",
  "derwent",
  "desert",
  "drift_arena",
];

function genRoomCode() {
  const bytes = new Uint8Array(5);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function isAllowedOrigin(originHeader, workerOrigin) {
  if (!originHeader) return false;
  if (originHeader === workerOrigin) return true;
  let parsed;
  try {
    parsed = new URL(originHeader);
  } catch {
    return false;
  }
  const { protocol, hostname } = parsed;
  if (
    protocol === "http:" &&
    (hostname === "127.0.0.1" || hostname === "localhost")
  ) {
    return true;
  }
  if (protocol !== "https:") return false;
  if (hostname === "topracing.cv" || hostname.endsWith(".topracing.cv")) {
    return true;
  }
  if (
    (hostname === "topracing.vercel.app" ||
      hostname.startsWith("topracing-") ||
      hostname === "kumori-racing.vercel.app" ||
      hostname.startsWith("kumori-racing-")) &&
    hostname.endsWith(".vercel.app")
  ) {
    return true;
  }
  return false;
}

function corsHeaders(origin, allowedOrigin, methods) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    Vary: "Origin",
  });
  if (allowedOrigin && origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", methods);
    headers.set("Access-Control-Allow-Headers", "Content-Type");
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowedOrigin = isAllowedOrigin(origin, u.origin);

    if (u.pathname === "/health") {
      const headers = corsHeaders(origin, allowedOrigin, "GET, OPTIONS");
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers });
      }
      return new Response(
        JSON.stringify({
          ok: true,
          service: "top-racing",
          version: ENGINE_BUILD.release,
          physicsVersion: ENGINE_BUILD.physicsVersion,
          netProtocol: ENGINE_BUILD.netProtocol,
          tracks: HEALTH_TRACKS,
          gridSize: 6,
          defaultMaxPlayers: 4,
          botsInMultiplayer: false,
        }),
        { status: 200, headers },
      );
    }

    if (u.pathname === "/matchmake") {
      const headers = corsHeaders(origin, allowedOrigin, "POST, OPTIONS");
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers });
      }
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
          status: 405,
          headers,
        });
      }
      if (origin && !allowedOrigin) {
        return new Response(JSON.stringify({ ok: false, error: "Forbidden origin" }), {
          status: 403,
          headers,
        });
      }
      if (!env || !env.ROOMS) {
        return new Response(
          JSON.stringify({ ok: true, code: genRoomCode(), create: true }),
          { status: 200, headers },
        );
      }
      const stub = env.ROOMS.get(env.ROOMS.idFromName("__MATCHMAKER__"));
      const mmRes = await stub.fetch("https://internal/matchmake", { method: "POST" });
      const text = await mmRes.text();
      return new Response(text, { status: mmRes.status, headers });
    }

    if (u.pathname.startsWith("/room/")) {
      if (
        !/^\/room\/[A-Z0-9]{5}$/.test(u.pathname) ||
        request.headers.get("Upgrade")?.toLowerCase() !== "websocket" ||
        !allowedOrigin
      ) {
        return new Response("Invalid room request", { status: 400 });
      }
      console.log(
        JSON.stringify({
          event: "ws_connect",
          room: u.pathname.slice(6),
          origin,
          create: u.searchParams.has("create"),
          publicRoom: u.searchParams.has("public"),
          reconnect: u.searchParams.has("reconnect"),
        }),
      );
      return env.ROOMS.get(env.ROOMS.idFromName(u.pathname)).fetch(request);
    }

    if (env && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not found", { status: 404 });
  },
};

export class RaceRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.publicRooms = new Map();
    this.room = new Room({
      onSync: (info) => this.syncToMatchmaker(info),
    });
  }

  syncToMatchmaker(info) {
    if (!this.env || !this.env.ROOMS || !info || !info.code) return;
    const stub = this.env.ROOMS.get(this.env.ROOMS.idFromName("__MATCHMAKER__"));
    const p = stub
      .fetch("https://internal/internal/room-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(info),
      })
      .catch(() => {});
    if (this.ctx && typeof this.ctx.waitUntil === "function") {
      this.ctx.waitUntil(p);
    }
  }

  async handleMatchmaker(request, u) {
    const now = Date.now();
    for (const [code, entry] of this.publicRooms.entries()) {
      if (now - entry.updatedAt > 240000 || entry.phase !== "lobby" || entry.count <= 0) {
        this.publicRooms.delete(code);
      }
    }

    if (u.pathname === "/internal/room-sync" && request.method === "POST") {
      try {
        const body = await request.json();
        const code = typeof body.code === "string" ? body.code : "";
        if (/^[A-Z0-9]{5}$/.test(code)) {
          if (body.phase !== "lobby" || Number(body.count) <= 0) {
            this.publicRooms.delete(code);
          } else {
            this.publicRooms.set(code, {
              count: Number(body.count) || 0,
              maxPlayers: Number(body.maxPlayers) || 4,
              phase: "lobby",
              updatedAt: now,
            });
          }
        }
      } catch {}
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (u.pathname === "/matchmake" && request.method === "POST") {
      for (const [code, entry] of this.publicRooms.entries()) {
        if (entry.phase === "lobby" && entry.count >= 1 && entry.count < entry.maxPlayers) {
          return new Response(
            JSON.stringify({ ok: true, code, create: false, players: entry.count, maxPlayers: entry.maxPlayers }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
      }
      return new Response(
        JSON.stringify({ ok: true, code: genRoomCode(), create: true }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response("Not found", { status: 404 });
  }

  fetch(request) {
    const u = new URL(request.url);
    if (u.pathname === "/matchmake" || u.pathname === "/internal/room-sync") {
      return this.handleMatchmaker(request, u);
    }

    const code = u.pathname.startsWith("/room/") ? u.pathname.slice(6) : "";
    if (code) this.room.code = code;

    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    const error = this.room.join(socket, u.searchParams.has("create"), {
      isPublic: u.searchParams.has("public"),
      reconnectToken: u.searchParams.get("reconnect") || "",
    });
    if (error) {
      socket.close(1008, error);
    } else {
      socket.addEventListener("message", (e) => {
        if (typeof e.data === "string") this.room.receive(socket, e.data);
      });
      const leave = () => {
        if (this.room.users.has(socket)) this.room.leave(socket);
      };
      socket.addEventListener("close", leave);
      socket.addEventListener("error", leave);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}
