import { Room } from "./room.js";

export default {
  async fetch(request, env) {
    const u = new URL(request.url);

    if (u.pathname === "/health") {
      return Response.json({
        ok: true,
        service: "kumori-racing",
        tracks: ["tokyo", "night"],
        cars: 4,
      });
    }

    if (u.pathname.startsWith("/room/")) {
      if (
        !/^\/room\/[A-Z0-9]{5}$/.test(u.pathname) ||
        request.headers.get("Upgrade")?.toLowerCase() !== "websocket" ||
        request.headers.get("Origin") !== u.origin
      ) {
        return new Response("Invalid room request", { status: 400 });
      }
      console.log(
        JSON.stringify({
          event: "ws_connect",
          room: u.pathname.slice(6),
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
