import { CARS, TRACKS, grid, step } from "./race.js";

export class Room {
  constructor() {
    this.users = new Map();
    this.seatCars = {};
    this.inputs = {};
    this.phase = "lobby";
    this.trackId = "tokyo";
    this.fillBots = true;
    this.cars = [];
    this.time = 0;
    this.last = 0;
    this.timer = null;
    this.expiry = null;
  }

  send(data) {
    const payload = JSON.stringify(data);
    for (const s of this.users.keys()) {
      if (s.readyState === 1) s.send(payload);
    }
  }

  state() {
    this.send({
      phase: this.phase,
      ids: [...this.users.values()],
      seatCars: this.seatCars,
      trackId: this.trackId,
      fillBots: this.fillBots,
      cars: this.cars,
      time: this.time,
    });
  }

  join(s, create) {
    if (create && this.users.size) return "Room code already in use";
    if (!create && !this.users.size) return "Room not found";
    if (this.phase === "race") return "Race already in progress";
    if (this.users.size >= 4) return "Room is full";
    const used = [...this.users.values()];
    const id = [0, 1, 2, 3].find((i) => !used.includes(i));
    this.users.set(s, id);
    this.seatCars[id] = id % CARS.length;
    this.expireLobby();
    s.send(JSON.stringify({ id }));
    this.state();
  }

  expireLobby() {
    clearTimeout(this.expiry);
    if (this.phase === "race" || !this.users.size) return;
    this.expiry = setTimeout(() => {
      for (const s of this.users.keys()) s.close(1000, "Room expired after inactivity");
    }, 300000);
    this.expiry?.unref?.();
  }

  leave(s) {
    const id = this.users.get(s);
    if (id === undefined) return;
    this.users.delete(s);
    delete this.seatCars[id];
    delete this.inputs[id];
    this.cars = this.cars.filter((c) => c.id !== id);
    if (!this.users.size) {
      this.stop();
      this.phase = "lobby";
      this.cars = [];
      return;
    }
    if (this.phase === "race") {
      const remainingHumans = this.cars.filter((c) => !c.bot);
      if (!remainingHumans.length || remainingHumans.every((c) => c.time)) {
        this.stop();
      }
    }
    this.expireLobby();
    this.state();
  }

  receive(s, msg) {
    if (!this.users.has(s) || typeof msg !== "string" || msg.length > 24) return;
    const seatId = this.users.get(s);
    const isHost = s === this.users.keys().next().value;

    if (msg.startsWith("car:") && this.phase !== "race") {
      const idx = Number(msg.slice(4));
      if (Number.isInteger(idx) && idx >= 0 && idx < CARS.length) {
        this.seatCars[seatId] = idx;
        this.state();
      }
      return;
    }

    if (msg.startsWith("track:") && isHost && this.phase !== "race") {
      const nextTrack = msg.slice(6);
      if (TRACKS[nextTrack]) {
        this.trackId = nextTrack;
        this.state();
      }
      return;
    }

    if (msg.startsWith("bots:") && isHost && this.phase !== "race") {
      this.fillBots = msg === "bots:1";
      this.state();
      return;
    }

    if (
      msg === "start" &&
      this.phase !== "race" &&
      isHost &&
      this.users.size >= 1 &&
      (this.fillBots || this.users.size >= 2)
    ) {
      const humanIds = [...this.users.values()];
      const gridCars = humanIds.map((id) =>
        grid(id, false, this.seatCars[id] ?? id % CARS.length),
      );
      if (this.fillBots) {
        for (const slot of [0, 1, 2, 3]) {
          if (!humanIds.includes(slot)) {
            gridCars.push(grid(slot, true, slot % CARS.length));
          }
        }
      }
      gridCars.sort((a, b) => a.id - b.id);
      this.cars = gridCars;
      this.phase = "race";
      this.expireLobby();
      this.time = -3;
      this.inputs = {};
      this.last = Date.now();
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), 50);
      this.state();
      return;
    }

    if (/^\d{1,2}$/.test(msg)) {
      this.inputs[seatId] = Number(msg) & 31;
    }
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    this.phase = "results";
    this.expireLobby();
  }

  tick() {
    const now = Date.now();
    let delta = Math.min(0.25, (now - this.last) / 1000);
    this.last = now;
    while (delta > 0) {
      const dt = Math.min(delta, 1 / 60);
      this.time += dt;
      delta -= dt;
      if (this.time > 0) {
        step(this.cars, this.inputs, dt, this.time, this.trackId);
      }
    }
    const humans = this.cars.filter((c) => !c.bot);
    if (
      !humans.length ||
      humans.every((c) => c.time) ||
      this.time > 180
    ) {
      this.stop();
    }
    this.state();
  }
}
