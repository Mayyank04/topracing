import { Room } from "./room.js";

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

export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowedOrigin = isAllowedOrigin(origin, u.origin);

    if (u.pathname === "/health") {
      const headers = new Headers({
        "Content-Type": "application/json; charset=utf-8",
        Vary: "Origin",
      });
      if (allowedOrigin && origin) {
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
      }
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers });
      }
      return new Response(
        JSON.stringify({
          ok: true,
          service: "top-racing",
          tracks: ["nurburgring", "hakone", "tokyo", "frozen", "derwent", "bayside"],
          gridSize: 6,
        }),
        { status: 200, headers },
      );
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
        }),
      );
      return env.ROOMS.get(env.ROOMS.idFromName(u.pathname)).fetch(request);
    }

    if (env?.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not found", { status: 404 });
  },
};

export class RaceRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.room = new Room();
  }

  fetch(request) {
    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    const error = this.room.join(
      socket,
      new URL(request.url).searchParams.has("create"),
    );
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
