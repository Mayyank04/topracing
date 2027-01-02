import {
  LEVELS,
  LIVERIES,
  TRACKS,
  VEHICLES,
  WEATHERS,
  decodeCarConfig,
  encodeCarConfig,
  grid,
  normalizeCarConfig,
  normalizeWeather,
  sanitizeDriverName,
  sanitizeDriverNumber,
  stepFixed,
} from "./race.js";

const HOLD_MS = 45000;
const RATE_WINDOW_MS = 1000;
const MAX_MSG_PER_WINDOW = 48;

function r2(v) {
  return Math.round((Number(v) || 0) * 100) / 100;
}

function r3(v) {
  return Math.round((Number(v) || 0) * 1000) / 1000;
}

function makeToken() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export class Room {
  constructor(opts) {
    this.users = new Map();
    this.rateState = new Map();
    this.seatLiveries = {};
    this.seatConfigs = {};
    this.playerNames = {};
    this.playerNums = {};
    this.seatTokens = {};
    this.heldSeats = new Map();
    this.ready = {};
    this.inputs = {};
    this.lastSeq = {};
    this.lastAck = {};
    this.phase = "lobby";
    this.roomMode = "race";
    this.trackId = "nurburgring";
    this.weather = "clear";
    this.level = 2;
    this.maxPlayers = 4;
    this.isPublic = false;
    this.code = (opts && opts.code) || "";
    this.onSync = (opts && opts.onSync) || null;
    this.cars = [];
    this.time = 0;
    this.physState = { clock: 0, accum: 0 };
    this.last = 0;
    this.timer = null;
    this.expiry = null;
  }

  allSeatIds() {
    const set = new Set(this.users.values());
    for (const held of this.heldSeats.values()) {
      set.add(held.id);
    }
    return [...set].sort((a, b) => a - b);
  }

  occupiedCount() {
    return this.allSeatIds().length;
  }

  syncMatchmaker() {
    if (!this.isPublic || typeof this.onSync !== "function") return;
    this.onSync({
      code: this.code,
      count: this.occupiedCount(),
      maxPlayers: this.maxPlayers,
      phase: this.phase,
    });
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
      ids: this.allSeatIds(),
      maxPlayers: this.maxPlayers,
      ready: this.ready,
      seatLiveries: this.seatLiveries,
      seatConfigs: this.seatConfigs,
      playerNames: this.playerNames,
      playerNums: this.playerNums,
      trackId: this.trackId,
      roomMode: this.roomMode,
      weather: this.weather,
      level: this.level,
      cars: this.cars,
      time: r3(this.time),
    });
  }

  tickState() {
    this.send({
      p: "t",
      t: r3(this.time),
      ack: this.lastAck,
      c: this.cars.map((v) => [
        v.id,
        r3(v.d),
        r3(v.x),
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
        r3(v.driftAngle || 0),
        v.nextCp || 0,
        r2(v.wx),
        r2(v.wz),
        r3(v.psi || 0),
        r2(v.vx || 0),
        r2(v.vz || 0),
        r3(v.yawRate || 0),
      ]),
    });
  }

  join(s, create, opts) {
    const o = opts || {};
    const token = typeof o.reconnectToken === "string" ? o.reconnectToken.trim() : "";

    if (token && this.heldSeats.has(token)) {
      const held = this.heldSeats.get(token);
      clearTimeout(held.timer);
      this.heldSeats.delete(token);
      this.users.set(s, held.id);
      this.rateState.set(s, { winStart: Date.now(), count: 0 });
      this.expireLobby();
      s.send(JSON.stringify({ id: held.id, reconnectToken: token }));
      this.syncMatchmaker();
      this.state();
      return;
    }

    const totalSeats = this.occupiedCount();
    if (create && totalSeats) return "Room code already in use";
    if (!create && !totalSeats) return "Room not found";
    if (this.phase === "race") return "Race already in progress";
    if (totalSeats >= this.maxPlayers) return "Room is full";

    if (create && o.isPublic) this.isPublic = true;
    const used = this.allSeatIds();
    const id = Array.from({ length: this.maxPlayers }, (_, i) => i).find(
      (i) => !used.includes(i),
    );
    if (id === undefined) return "Room is full";

    const newToken = makeToken();
    this.users.set(s, id);
    this.rateState.set(s, { winStart: Date.now(), count: 0 });
    this.seatTokens[id] = newToken;
    this.ready[id] = false;
    const defCfg = normalizeCarConfig({
      model: id % VEHICLES.length,
      paint: id % LIVERIES.length,
    });
    this.seatConfigs[id] = defCfg;
    this.seatLiveries[id] = defCfg.paint;
    this.playerNames[id] = "Driver " + (id + 1);
    this.playerNums[id] = sanitizeDriverNumber(id + 1);
    this.expireLobby();
    s.send(JSON.stringify({ id, reconnectToken: newToken }));
    this.syncMatchmaker();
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

  purgeSeat(id) {
    const token = this.seatTokens[id];
    if (token && this.heldSeats.has(token)) {
      clearTimeout(this.heldSeats.get(token).timer);
      this.heldSeats.delete(token);
    }
    delete this.seatTokens[id];
    delete this.seatLiveries[id];
    delete this.seatConfigs[id];
    delete this.playerNames[id];
    delete this.playerNums[id];
    delete this.ready[id];
    delete this.inputs[id];
    delete this.lastSeq[id];
    delete this.lastAck[id];
    this.cars = this.cars.filter((c) => c.id !== id);
  }

  leave(s) {
    const id = this.users.get(s);
    if (id === undefined) return;
    this.users.delete(s);
    this.rateState.delete(s);

    const token = this.seatTokens[id];
    const hasLiveCar = this.phase === "race" && this.cars.some((c) => c.id === id);

    if (hasLiveCar && token) {
      delete this.inputs[id];
      const timer = setTimeout(() => {
        if (!this.heldSeats.has(token)) return;
        this.heldSeats.delete(token);
        this.purgeSeat(id);
        if (!this.users.size && !this.heldSeats.size) {
          this.stop();
          this.phase = "lobby";
          this.cars = [];
          this.syncMatchmaker();
          return;
        }
        if (this.phase === "race") {
          if (!this.cars.length || this.cars.every((c) => c.time)) {
            this.stop();
          }
        }
        this.syncMatchmaker();
        this.state();
      }, HOLD_MS);
      timer?.unref?.();
      this.heldSeats.set(token, { id, timer, expiresAt: Date.now() + HOLD_MS });
      this.syncMatchmaker();
      return;
    }

    this.purgeSeat(id);
    if (!this.users.size && !this.heldSeats.size) {
      this.stop();
      this.phase = "lobby";
      this.cars = [];
      this.syncMatchmaker();
      return;
    }
    if (this.phase === "race") {
      if (!this.cars.length || this.cars.every((c) => c.time)) {
        this.stop();
      }
    }
    this.expireLobby();
    this.syncMatchmaker();
    this.state();
  }

  allowRate(s) {
    const now = Date.now();
    let rec = this.rateState.get(s);
    if (!rec || now - rec.winStart >= RATE_WINDOW_MS) {
      rec = { winStart: now, count: 0 };
      this.rateState.set(s, rec);
    }
    rec.count += 1;
    return rec.count <= MAX_MSG_PER_WINDOW;
  }

  receive(s, msg) {
    if (!this.users.has(s) || typeof msg !== "string" || msg.length > 128) return;
    if (!this.allowRate(s)) return;
    const seatId = this.users.get(s);
    const isHost = s === this.users.keys().next().value;

    // Sequence-numbered timestamped input: "i:<seq>,<ts>,<thr>,<brk>,<str>,<flags>"
    // Also supports legacy 4-field analog input: "i:<thr>,<brk>,<str>,<flags>"
    if (msg.startsWith("i:")) {
      const parts = msg.slice(2).split(",");
      if (parts.length >= 6) {
        const seq = Number(parts[0]);
        if (!Number.isInteger(seq) || seq <= 0) return;
        if (seq <= (this.lastSeq[seatId] || 0)) return;
        this.lastSeq[seatId] = seq;
        this.lastAck[seatId] = seq;
        const flags = (Number(parts[5]) || 0) & 511;
        this.inputs[seatId] = {
          throttle: Math.max(0, Math.min(1, Number(parts[2]) || 0)),
          brake: Math.max(0, Math.min(1, Number(parts[3]) || 0)),
          steer: Math.max(-1, Math.min(1, Number(parts[4]) || 0)),
          boost: !!(flags & 16),
          handbrake: !!(flags & 32),
          reset: !!(flags & 64),
          shiftUp: !!(flags & 128),
          shiftDown: !!(flags & 256),
        };
        return;
      }
      if (parts.length >= 4) {
        const flags = (Number(parts[3]) || 0) & 511;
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

    if (msg === "ready:1" || msg === "ready:0") {
      if (this.phase !== "race") {
        this.ready[seatId] = msg === "ready:1";
        this.state();
      }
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
      const rawW = msg.slice(8);
      if (WEATHERS.includes(rawW) || rawW === "wet") {
        this.weather = normalizeWeather(rawW);
        this.state();
      }
      return;
    }

    if (msg.startsWith("seats:") && isHost && this.phase !== "race") {
      const n = Number(msg.slice(6));
      if ((n === 4 || n === 6) && n >= this.occupiedCount()) {
        this.maxPlayers = n;
        this.syncMatchmaker();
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

    if ((msg === "mode:race" || msg === "mode:freeroam") && isHost && this.phase !== "race") {
      this.roomMode = msg === "mode:freeroam" ? "freeroam" : "race";
      this.state();
      return;
    }

    if (msg === "end" && isHost && this.phase === "race" && this.roomMode === "freeroam") {
      this.stop();
      this.state();
      return;
    }

    // Human-only launch (ZERO AI bots in multiplayer!)
    if (msg === "start" && this.phase !== "race" && isHost && this.users.size >= 1) {
      const humanIds = [...this.users.values()].sort((a, b) => a - b);
      const gridCars = humanIds.map((id) =>
        grid(id, false, this.seatConfigs[id] || normalizeCarConfig(this.seatLiveries[id] ?? id)),
      );
      this.cars = gridCars;
      this.phase = "race";
      this.expireLobby();
      this.time = this.roomMode === "freeroam" ? 0.05 : -3;
      this.physState = { clock: this.time, accum: 0 };
      this.inputs = {};
      this.lastSeq = {};
      this.lastAck = {};
      for (const id of humanIds) {
        this.ready[id] = false;
      }
      this.last = Date.now();
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), 50);
      this.timer?.unref?.();
      this.syncMatchmaker();
      this.state();
      return;
    }
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    for (const held of this.heldSeats.values()) {
      clearTimeout(held.timer);
    }
    if (!this.users.size) {
      this.heldSeats.clear();
    }
    this.phase = "results";
    for (const id of Object.keys(this.ready)) {
      this.ready[id] = false;
    }
    this.expireLobby();
    this.syncMatchmaker();
  }

  destroy() {
    clearInterval(this.timer);
    clearTimeout(this.expiry);
    this.timer = null;
    this.expiry = null;
    for (const held of this.heldSeats.values()) {
      clearTimeout(held.timer);
    }
    this.heldSeats.clear();
  }

  tick() {
    const now = Date.now();
    const delta = Math.min(0.25, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;

    const isFreeRoam = this.roomMode === "freeroam";
    if (this.time < 0) {
      const pre = Math.min(delta, -this.time);
      this.time += pre;
      const post = delta - pre;
      this.physState.clock = this.time;
      if (post > 0) {
        stepFixed(this.cars, this.inputs, post, this.physState, this.trackId, {
          level: this.level,
          laps: TRACKS[this.trackId].laps,
          weather: this.weather,
          boostAllowed: true,
          freeRoam: isFreeRoam,
        });
        this.time = this.physState.clock;
      }
    } else {
      this.physState.clock = this.time;
      stepFixed(this.cars, this.inputs, delta, this.physState, this.trackId, {
        level: this.level,
        laps: TRACKS[this.trackId].laps,
        weather: this.weather,
        boostAllowed: true,
        freeRoam: isFreeRoam,
      });
      this.time = this.physState.clock;
    }

    if (!this.cars.length || (!isFreeRoam && (this.cars.every((c) => c.time) || this.time > 260))) {
      this.stop();
      this.state();
      return;
    }
    this.tickState();
  }
}

export { encodeCarConfig };
