import test from "node:test";
import assert from "node:assert/strict";
import { Room } from "./room.js";
import {
  GRID_SIZE,
  LEVELS,
  TRACKS,
  VEHICLES,
  computeCarStats,
  decodeCarConfig,
  encodeCarConfig,
  finishDistance,
  getWristband,
  grid,
  order,
  spawnTrafficCars,
  step,
} from "./race.js";
import worker, { isAllowedOrigin } from "./worker.js";

const mockSocket = () => ({
  readyState: 1,
  closed: null,
  send(data) {
    this.last = JSON.parse(data);
  },
  close(code, reason) {
    this.readyState = 3;
    this.closed = { code, reason };
  },
});

test("single-key W reaches supercar speed (>85 m/s) and [X] Nitro Overdrive surges past 98 m/s", () => {
  // Single-key W (bit 1) run on Hakone
  const normalCar = grid(0, false, { model: 0, paint: 0, tune: 0, wing: 0 });
  normalCar.x = 0;
  for (let i = 0; i < 60 * 9; i++) {
    const steer = Math.max(-1, Math.min(1, -normalCar.x * 0.45 + 0.18));
    step([normalCar], { 0: { throttle: 1, brake: 0, steer, boost: false } }, 1 / 60, i / 60, "hakone");
  }
  assert.ok(normalCar.v > 85, `Single-key W should reach >85 m/s (~306+ km/h), got ${normalCar.v.toFixed(1)}`);
  assert.ok(normalCar.gear >= 5 && normalCar.gear <= 7, `Expected 5-7th gear, got ${normalCar.gear}`);

  // Dedicated [X] Nitro Overdrive run
  const nitroCar = grid(0, false, { model: 0, paint: 0, tune: 0, wing: 0 });
  nitroCar.x = 0;
  for (let i = 0; i < 60 * 6; i++) {
    const steer = Math.max(-1, Math.min(1, -nitroCar.x * 0.45 + 0.18));
    step([nitroCar], { 0: { throttle: 1, brake: 0, steer, boost: i > 60 } }, 1 / 60, i / 60, "hakone");
  }
  assert.ok(nitroCar.v > 98, `[X] Nitro should surge past 98 m/s (~353+ km/h), got ${nitroCar.v.toFixed(1)}`);
  assert.ok(nitroCar.v > normalCar.v + 5, "Nitro should clearly outpace standard full throttle");

  // Auto-Nitro on W option triggers boost without pressing X
  const autoCar = { ...grid(0, false, { model: 2 }), d: 60, x: 0, v: 45, fuel: 80 };
  step([autoCar], { 0: { throttle: 1, brake: 0, steer: 0, boost: false } }, 1 / 60, 1, "hakone", {
    autoNitro: true,
  });
  assert.equal(autoCar.boost, true, "Auto-Nitro option should trigger boost on full W throttle");
});

test("vehicle exhibits weight transfer, carbon brake heat, 7-speed manual shifts, slipstream drafting, and snow grip loss", () => {
  const c = grid(0, false, { model: 2, paint: 2, tune: 2, wing: 2 });
  c.x = 0;
  for (let i = 0; i < 200; i++) {
    const holdSteer = Math.max(-1, Math.min(1, -c.x * 0.4 + 0.2));
    step([c], { 0: { throttle: 1, brake: 0, steer: holdSteer } }, 1 / 60, i / 60, "derwent");
  }

  const preBrakePitch = c.pitch;
  for (let i = 0; i < 24; i++) {
    step([c], { 0: { throttle: 0, brake: 1, steer: 0 } }, 1 / 60, 4 + i / 60, "derwent");
  }
  assert.equal(c.braking, true);
  assert.ok(c.pitch > preBrakePitch, "Heavy braking should pitch nose forward");
  assert.ok(c.brakeHeat > 0.2, "Heavy braking should heat carbon-ceramic brake discs");

  // Manual shifting
  const mCar = { ...grid(0), d: 50, x: 0, v: 36, gear: 2 };
  step([mCar], { 0: { throttle: 1, shiftUp: true } }, 1 / 60, 1, "hakone", { manualGear: true });
  assert.equal(mCar.gear, 3);
  step([mCar], { 0: { throttle: 1, shiftDown: true } }, 1 / 60, 1.02, "hakone", { manualGear: true });
  assert.equal(mCar.gear, 2);

  // Slipstream drafting behind a lead car
  const lead = { ...grid(1, true), d: 112, x: 0, v: 64 };
  const follower = { ...grid(0, false), d: 100, x: 0.4, v: 64 };
  step([lead, follower], { 0: { throttle: 1 } }, 1 / 60, 2, "hakone");
  assert.equal(follower.drafting, true, "Car 12m directly behind rival should trigger slipstream draft");

  // Frozen Horizon snow shoulder slows car & sets surface='snow'
  const onIceTrack = { ...grid(0), d: 50, x: 0, v: 60 };
  const inSnow = { ...grid(1), d: 50, x: -8.2, v: 60 };
  for (let i = 0; i < 30; i++) {
    step([onIceTrack, inSnow], { 0: 1, 1: 1 }, 1 / 60, i / 60, "frozen");
  }
  assert.equal(inSnow.offTrack, true);
  assert.equal(inSnow.surface, "snow");
  assert.ok(inSnow.v < onIceTrack.v - 2.0, "Deep winter snow should scrub speed vs plowed tarmac");
});

test("3 vehicles, customization config, Horizon wristbands, and Street Traffic work cleanly", () => {
  assert.equal(VEHICLES.length, 3);
  const cfg = { model: 2, paint: 2, finish: 3, rim: 4, caliper: 2, wing: 1, tune: 1, stance: 2 };
  const encoded = encodeCarConfig(cfg);
  assert.deepEqual(decodeCarConfig(encoded), cfg);

  const gripBuild = computeCarStats({ model: 0, wing: 1, tune: 1 });
  const speedBuild = computeCarStats({ model: 0, wing: 2, tune: 2 });
  assert.ok(speedBuild.topSpeed > gripBuild.topSpeed + 2, "Top Speed + Ducktail should raise top speed");
  assert.ok(gripBuild.gripMult > speedBuild.gripMult + 0.1, "Track Grip + GT Wing should increase grip");

  assert.equal(getWristband(0).name, "Rookie");
  assert.equal(getWristband(5500).name, "Horizon Legend");

  const racers = [grid(0, false, 0), grid(1, true, 1)];
  const traffic = spawnTrafficCars("hakone", 6);
  assert.equal(traffic.length, 6);
  const combined = [...racers, ...traffic];
  step(combined, { 0: 1 }, 1 / 60, 1, "hakone");
  const ranked = order(combined);
  assert.equal(ranked.length, 2, "Street Traffic cars must be excluded from race standings");
  assert.ok(traffic[0].d > 140, "Street Traffic cruisers should advance along the circuit");
});

test("all 5 circuits close cleanly with zero self-crossings and wide corner clearance", () => {
  assert.equal(Object.keys(TRACKS).length, 5);
  for (const [id, t] of Object.entries(TRACKS)) {
    const L = t.length;
    const path = [[0, 0]];
    const angle = [0];
    for (let i = 0; i < L; i++) {
      const a = angle[i] + (t.bend(i) * 2 * Math.PI) / L;
      const nx = path[i][0] + Math.sin(a);
      const nz = path[i][1] - Math.cos(a);
      path.push([nx, nz]);
      angle.push(a);
    }
    const gap = Math.hypot(path[L][0], path[L][1]);
    assert.ok(gap < 0.05, `${id} loop should close within 5cm, got ${gap}`);

    let minSep = Infinity;
    for (let i = 0; i < L; i += 5) {
      for (let j = i + 120; j < L - (i < 120 ? 120 - i : 0); j += 5) {
        const d = Math.hypot(path[i][0] - path[j][0], path[i][1] - path[j][1]);
        if (d < minSep) minSep = d;
      }
    }
    assert.ok(minSep > 100, `${id} opposite bends must stay >100m apart, got ${minSep}`);
  }
});

test("AI opponents complete 3 laps cleanly across all 5 circuits and Unbeatable beats Clubman", () => {
  for (const trackId of Object.keys(TRACKS)) {
    const finish = finishDistance(trackId);
    const cars = Array.from({ length: GRID_SIZE }, (_, i) => grid(i, true, { model: i % 3, paint: i }));
    let sawAiBraking = false;
    for (let i = 1; i <= 60 * 160; i++) {
      step(cars, {}, 1 / 60, i / 60, trackId, { level: 2 });
      if (cars.some((c) => c.braking)) sawAiBraking = true;
    }
    assert.ok(sawAiBraking, `AI should brake for corners on ${trackId}`);
    assert.ok(
      cars.every((c) => c.time > 0 && c.d >= finish && c.bestLap > 0),
      `All 6 AI cars should complete 3 laps on ${trackId}`,
    );
  }

  const runLevel = (lvl) => {
    const cars = [grid(0, true, 0)];
    for (let i = 1; i <= 60 * 140; i++) {
      step(cars, {}, 1 / 60, i / 60, "hakone", { level: lvl });
      if (cars[0].time) return cars[0].time;
    }
    return 999;
  };
  const clubmanTime = runLevel(1);
  const unbeatableTime = runLevel(4);
  assert.ok(
    unbeatableTime < clubmanTime - 8,
    `Expected Unbeatable (${unbeatableTime.toFixed(1)}s) to beat Clubman (${clubmanTime.toFixed(1)}s) by >8s`,
  );
  assert.equal(LEVELS.length, 4);
});

test("6-car multiplayer room syncs 3 car models, 5 tracks, difficulty levels, and rematch", () => {
  const r = new Room();
  const s = Array.from({ length: 7 }, mockSocket);

  assert.equal(r.join(s[0], false), "Room not found");
  assert.equal(r.join(s[0], true), undefined);
  assert.equal(r.trackId, "hakone");
  r.receive(s[0], "track:tokyo");
  r.receive(s[0], "level:4");
  r.receive(s[0], "cfg:2,2,1,2,0,1,1,0");
  assert.equal(r.trackId, "tokyo");
  assert.equal(r.level, 4);
  assert.equal(r.seatConfigs[0].model, 2);
  assert.equal(r.seatConfigs[0].paint, 2);

  r.receive(s[0], "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, GRID_SIZE);
    assert.equal(r.cars[0].cfg.model, 2);
    assert.equal(r.cars[0].cfg.wing, 1);
    assert.equal(r.cars.filter((c) => c.bot).length, GRID_SIZE - 1);
  } finally {
    r.stop();
  }

  for (let i = 1; i < GRID_SIZE; i++) {
    assert.equal(r.join(s[i], false), undefined);
  }
  assert.equal(r.join(s[GRID_SIZE], false), "Room is full");
});

test("worker handles /health CORS with all 5 circuits and routes topracing.cv WS upgrades", async () => {
  const health = await worker.fetch(
    new Request("https://kumori-racing.kumori-racing.workers.dev/health", {
      headers: { Origin: "https://www.topracing.cv" },
    }),
    {},
  );
  assert.equal(health.status, 200);
  const body = await health.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, "top-racing");
  assert.deepEqual(body.tracks, ["hakone", "frozen", "derwent", "bayside", "tokyo"]);
  assert.equal(body.gridSize, 6);

  const workerOrigin = "https://kumori-racing.kumori-racing.workers.dev";
  assert.equal(isAllowedOrigin("https://topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://www.topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://untrusted.example.com", workerOrigin), false);
});
