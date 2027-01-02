import "./build.js";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { WebSocketServer } from "ws";
import { Room } from "./room.js";
import { ENGINE_BUILD, TRACK_LIST } from "./race.js";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function genRoomCode() {
  const bytes = new Uint8Array(5);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < 5; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

const port = Number(process.env.PORT || 8787);
const rooms = new Map();

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://127.0.0.1");
  const path = u.pathname;
  if (path === "/health") {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        ok: true,
        service: "top-racing",
        version: ENGINE_BUILD.release,
        physicsVersion: ENGINE_BUILD.physicsVersion,
        netProtocol: ENGINE_BUILD.netProtocol,
        tracks: TRACK_LIST.map((t) => t.id),
        gridSize: 6,
        defaultMaxPlayers: 4,
        botsInMultiplayer: false,
      }),
    );
    return;
  }
  if (path === "/matchmake" && (req.method === "POST" || req.method === "OPTIONS")) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    for (const [code, room] of rooms.entries()) {
      const count = room.occupiedCount();
      if (room.isPublic && room.phase === "lobby" && count >= 1 && count < room.maxPlayers) {
        res.end(JSON.stringify({ ok: true, code, create: false, players: count, maxPlayers: room.maxPlayers }));
        return;
      }
    }
    let code = genRoomCode();
    while (rooms.has(code)) code = genRoomCode();
    res.end(JSON.stringify({ ok: true, code, create: true }));
    return;
  }
  try {
    if (!/^\/[a-z0-9._\/-]*$/i.test(path) || path.includes("..")) {
      throw new Error("Invalid path");
    }
    const target = path === "/" ? "/index.html" : path;
    const file = await readFile("public" + target);
    const ext = target.slice(target.lastIndexOf(".")).toLowerCase();
    res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
    res.end(file);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});

new WebSocketServer({ server, maxPayload: 192 }).on("connection", (s, req) => {
  const u = new URL(req.url, "http://127.0.0.1");
  const code = u.pathname.slice(6);
  if (!/^\/room\/[A-Z0-9]{5}$/.test(u.pathname)) {
    return s.close(1008, "Invalid room");
  }
  const room = rooms.get(code) || new Room({ code });
  const error = room.join(s, u.searchParams.has("create"), {
    isPublic: u.searchParams.has("public"),
    reconnectToken: u.searchParams.get("reconnect") || "",
  });
  if (error) return s.close(1008, error);
  rooms.set(code, room);
  s.on("message", (m) => room.receive(s, m.toString()));
  s.on("error", () => s.terminate());
  s.on("close", () => {
    room.leave(s);
    if (!room.users.size && !room.heldSeats.size) rooms.delete(code);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Top Racing local server running at http://127.0.0.1:${port}`);
});
