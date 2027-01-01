import {
  GRID_SIZE,
  LEVELS,
  LIVERIES,
  TRACKS,
  VEHICLES,
  decodeCarConfig,
  encodeCarConfig,
  grid,
  normalizeCarConfig,
  step,
} from "./race.js";

export class Room {
  constructor() {
    this.users = new Map();
    this.seatLiveries = {};
    this.seatConfigs = {};
    this.inputs = {};
    this.phase = "lobby";
    this.trackId = "hakone";
    this.level = 2;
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
      seatLiveries: this.seatLiveries,
      seatConfigs: this.seatConfigs,
      trackId: this.trackId,
      level: this.level,
      fillBots: this.fillBots,
      cars: this.cars,
      time: this.time,
    });
  }

  join(s, create) {
    if (create && this.users.size) return "Room code already in use";
    if (!create && !this.users.size) return "Room not found";
    if (this.phase === "race") return "Race already in progress";
    if (this.users.size >= GRID_SIZE) return "Room is full";
    const used = [...this.users.values()];
    const id = Array.from({ length: GRID_SIZE }, (_, i) => i).find(
      (i) => !used.includes(i),
    );
    this.users.set(s, id);
    const defCfg = normalizeCarConfig({ model: id % VEHICLES.length, paint: id % LIVERIES.length });
    this.seatConfigs[id] = defCfg;
    this.seatLiveries[id] = defCfg.paint;
    this.expireLobby();
    s.send(JSON.stringify({ id }));
    this.state();
  }

  expireLobby() {
    clearTimeout(this.expiry);
    if (this.phase === "race" || !this.users.size) return;
    this.expiry = setTimeout(() => {
      for (const s of this.users.keys()) {
        s.close(1000, "Room expired after inactivity");
      }
    }, 300000);
    this.expiry?.unref?.();
  }

  leave(s) {
    const id = this.users.get(s);
    if (id === undefined) return;
    this.users.delete(s);
    delete this.seatLiveries[id];
    delete this.seatConfigs[id];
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
    if (!this.users.has(s) || typeof msg !== "string" || msg.length > 48) return;
    const seatId = this.users.get(s);
    const isHost = s === this.users.keys().next().value;

    if (msg.startsWith("cfg:") && this.phase !== "race") {
      const cfg = decodeCarConfig(msg.slice(4));
      this.seatConfigs[seatId] = cfg;
      this.seatLiveries[seatId] = cfg.paint;
      this.state();
      return;
    }

    if ((msg.startsWith("livery:") || msg.startsWith("car:")) && this.phase !== "race") {
      const idx = Number(msg.slice(msg.indexOf(":") + 1));
      if (Number.isInteger(idx) && idx >= 0 && idx < LIVERIES.length) {
        const prev = this.seatConfigs[seatId] || normalizeCarConfig(seatId);
        const next = normalizeCarConfig({ ...prev, paint: idx });
        this.seatConfigs[seatId] = next;
        this.seatLiveries[seatId] = idx;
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

    if (msg.startsWith("level:") && isHost && this.phase !== "race") {
      const lvl = Number(msg.slice(6));
      if (Number.isInteger(lvl) && lvl >= 1 && lvl <= LEVELS.length) {
        this.level = lvl;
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
      const takenPaints = new Set(
        humanIds.map((id) => (this.seatConfigs[id]?.paint ?? this.seatLiveries[id] ?? id) % LIVERIES.length),
      );
      const gridCars = humanIds.map((id) =>
        grid(id, false, this.seatConfigs[id] || normalizeCarConfig(this.seatLiveries[id] ?? id)),
      );
      if (this.fillBots) {
        const freePaints = LIVERIES.map((_, i) => i).filter(
          (i) => !takenPaints.has(i),
        );
        let freeCursor = 0;
        for (let slot = 0; slot < GRID_SIZE; slot++) {
          if (!humanIds.includes(slot)) {
            const paint =
              freeCursor < freePaints.length
                ? freePaints[freeCursor++]
                : slot % LIVERIES.length;
            gridCars.push(
              grid(slot, true, {
                model: slot % VEHICLES.length,
                paint,
                finish: slot % 2 === 0 ? 0 : 1,
                rim: slot % 3,
                caliper: slot % 4,
                wing: 0,
                tune: 0,
                stance: 1,
              }),
            );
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

    if (/^\d{1,3}$/.test(msg)) {
      this.inputs[seatId] = Number(msg) & 511;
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
        step(this.cars, this.inputs, dt, this.time, this.trackId, {
          level: this.level,
        });
      }
    }
    const humans = this.cars.filter((c) => !c.bot);
    if (!humans.length || humans.every((c) => c.time) || this.time > 260) {
      this.stop();
    }
    this.state();
  }
}

export { encodeCarConfig };
