import "./build.js";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { WebSocketServer } from "ws";
import { Room } from "./room.js";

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

const port = Number(process.env.PORT || 8787);

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://127.0.0.1").pathname;
  if (path === "/health") {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        ok: true,
        service: "top-racing",
        tracks: ["nurburgring", "hakone", "tokyo", "frozen", "derwent", "bayside"],
        gridSize: 6,
      }),
    );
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

const rooms = new Map();
new WebSocketServer({ server, maxPayload: 160 }).on("connection", (s, req) => {
  const u = new URL(req.url, "http://127.0.0.1");
  const code = u.pathname.slice(6);
  if (!/^\/room\/[A-Z0-9]{5}$/.test(u.pathname)) {
    return s.close(1008, "Invalid room");
  }
  const room = rooms.get(code) || new Room();
  const error = room.join(s, u.searchParams.has("create"));
  if (error) return s.close(1008, error);
  rooms.set(code, room);
  s.on("message", (m) => room.receive(s, m.toString()));
  s.on("error", () => s.terminate());
  s.on("close", () => {
    room.leave(s);
    if (!room.users.size) rooms.delete(code);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Top Racing local server running at http://127.0.0.1:${port}`);
});
