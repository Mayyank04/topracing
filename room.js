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
  sanitizeDriverName,
  sanitizeDriverNumber,
  step,
} from "./race.js";

const WEATHERS = ["clear", "wet", "overcast"];

function r2(v) {
  return Math.round((Number(v) || 0) * 100) / 100;
}

function r3(v) {
  return Math.round((Number(v) || 0) * 1000) / 1000;
}

export class Room {
  constructor() {
    this.users = new Map();
    this.seatLiveries = {};
    this.seatConfigs = {};
    this.playerNames = {};
    this.playerNums = {};
    this.inputs = {};
    this.phase = "lobby";
    this.trackId = "nurburgring";
    this.weather = "clear";
    this.level = 2;
    this.fillBots = false; // Zero forced AI slots in multiplayer by default!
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
      p: "m",
      phase: this.phase,
      ids: [...this.users.values()],
      seatLiveries: this.seatLiveries,
      seatConfigs: this.seatConfigs,
      playerNames: this.playerNames,
      playerNums: this.playerNums,
      trackId: this.trackId,
      weather: this.weather,
      level: this.level,
      fillBots: this.fillBots,
      cars: this.cars,
      time: r2(this.time),
    });
  }

  tickState() {
    // Ultra-compact 20 Hz delta packet (>80% smaller than full JSON objects -> eliminates MP lag!)
    this.send({
      p: "t",
      t: r2(this.time),
      c: this.cars.map((v) => [
        v.id,
        r2(v.d),
        r2(v.x),
        r2(v.v),
        r2(v.dx),
        r3(v.steerAngle),
        v.gear || 1,
        r2(v.rpm || 0.16),
        Math.round(v.fuel || 0),
        (v.boost ? 1 : 0) |
          (v.braking ? 2 : 0) |
          (v.drafting ? 4 : 0) |
          (v.onCurb ? 8 : 0) |
          (v.collided > 0.18 ? 16 : 0) |
          (v.drifting ? 32 : 0) |
          (v.wipeout > 0.05 ? 64 : 0) |
          (v.sparkPower > 0.25 ? 128 : 0),
        v.lap || 1,
        r2(v.bestLap),
        r2(v.time),
        r2(v.driftAngle || 0),
      ]),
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
    const defCfg = normalizeCarConfig({
      model: id % VEHICLES.length,
      paint: id % LIVERIES.length,
    });
    this.seatConfigs[id] = defCfg;
    this.seatLiveries[id] = defCfg.paint;
    this.playerNames[id] = "Driver " + (id + 1);
    this.playerNums[id] = sanitizeDriverNumber(id + 1);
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
    delete this.playerNames[id];
    delete this.playerNums[id];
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
    if (!this.users.has(s) || typeof msg !== "string" || msg.length > 64) return;
    const seatId = this.users.get(s);
    const isHost = s === this.users.keys().next().value;

    // High-frequency analog input packet: "i:throttle,brake,steer,flags"
    if (msg.startsWith("i:")) {
      const parts = msg.slice(2).split(",");
      if (parts.length >= 4) {
        const flags = Number(parts[3]) || 0;
        this.inputs[seatId] = {
          throttle: Math.max(0, Math.min(1, Number(parts[0]) || 0)),
          brake: Math.max(0, Math.min(1, Number(parts[1]) || 0)),
          steer: Math.max(-1, Math.min(1, Number(parts[2]) || 0)),
          boost: !!(flags & 16),
          handbrake: !!(flags & 32),
          reset: !!(flags & 64),
          shiftUp: !!(flags & 128),
          shiftDown: !!(flags & 256),
        };
      }
      return;
    }

    // Legacy compact bitmask input
    if (/^\d{1,3}$/.test(msg)) {
      this.inputs[seatId] = Number(msg) & 511;
      return;
    }

    if (msg.startsWith("name:")) {
      const rest = msg.slice(5);
      const colon = rest.indexOf(":");
      if (colon > 0) {
        this.playerNums[seatId] = sanitizeDriverNumber(rest.slice(0, colon));
        this.playerNames[seatId] = sanitizeDriverName(rest.slice(colon + 1));
      } else {
        this.playerNames[seatId] = sanitizeDriverName(rest);
      }
      if (this.phase !== "race") this.state();
      return;
    }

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

    if (msg.startsWith("weather:") && isHost && this.phase !== "race") {
      const nextW = msg.slice(8);
      if (WEATHERS.includes(nextW)) {
        this.weather = nextW;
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

    // Host can start immediately with 1+ human drivers (no forced AI bots required!)
    if (msg === "start" && this.phase !== "race" && isHost && this.users.size >= 1) {
      const humanIds = [...this.users.values()];
      const takenPaints = new Set(
        humanIds.map(
          (id) => (this.seatConfigs[id]?.paint ?? this.seatLiveries[id] ?? id) % LIVERIES.length,
        ),
      );
      const gridCars = humanIds.map((id) =>
        grid(id, false, this.seatConfigs[id] || normalizeCarConfig(this.seatLiveries[id] ?? id)),
      );
      if (this.fillBots) {
        const freePaints = LIVERIES.map((_, i) => i).filter((i) => !takenPaints.has(i));
        let freeCursor = 0;
        for (let slot = 0; slot < GRID_SIZE; slot++) {
          if (!humanIds.includes(slot)) {
            const paint =
              freeCursor < freePaints.length ? freePaints[freeCursor++] : slot % LIVERIES.length;
            gridCars.push(
              grid(slot, true, {
                model: slot % VEHICLES.length,
                paint,
                finish: slot % 2 === 0 ? 0 : 1,
                rim: slot % 3,
                caliper: slot % 4,
                wing: slot % 3,
                tune: 0,
                stance: 1,
                wheel: slot % 5,
                booster: slot % 4,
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
          weather: this.weather,
        });
      }
    }
    const humans = this.cars.filter((c) => !c.bot);
    if (!humans.length || humans.every((c) => c.time) || this.time > 260) {
      this.stop();
      this.state();
      return;
    }
    this.tickState();
  }
}

export { encodeCarConfig };
