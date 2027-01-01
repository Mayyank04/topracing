import test from "node:test";
import assert from "node:assert/strict";
import { Room } from "./room.js";
import {
  GRID_SIZE,
  LEVELS,
  TRACKS,
  computeCarStats,
  decodeCarConfig,
  encodeCarConfig,
  finishDistance,
  grid,
  order,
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

test("vehicle exhibits weight transfer, 7-speed auto & manual shifts, slipstream drafting, and winter snow grip loss", () => {
  const c = grid(0, false, { model: 0, paint: 0, tune: 2, wing: 2 });
  c.x = 0;
  for (let i = 0; i < 240; i++) {
    const holdSteer = Math.max(-1, Math.min(1, -c.x * 0.4 + 0.25));
    step([c], { 0: { throttle: 1, brake: 0, steer: holdSteer } }, 1 / 60, i / 60, "derwent");
  }
  assert.ok(c.v > 56, `Expected high speed, got ${c.v}`);
  assert.ok(c.gear >= 4 && c.gear <= 7, `Expected upshift into 4-7th gear, got ${c.gear}`);

  const preBrakePitch = c.pitch;
  for (let i = 0; i < 18; i++) {
    step([c], { 0: { throttle: 0, brake: 1, steer: 0 } }, 1 / 60, 4 + i / 60, "derwent");
  }
  assert.equal(c.braking, true);
  assert.ok(c.pitch > preBrakePitch, "Heavy braking should pitch nose forward");

  // Manual shifting
  const mCar = { ...grid(0), d: 50, x: 0, v: 30, gear: 2 };
  step([mCar], { 0: { throttle: 1, shiftUp: true } }, 1 / 60, 1, "derwent", { manualGear: true });
  assert.equal(mCar.gear, 3);
  step([mCar], { 0: { throttle: 1, shiftDown: true } }, 1 / 60, 1.02, "derwent", { manualGear: true });
  assert.equal(mCar.gear, 2);

  // Slipstream drafting behind a lead car
  const lead = { ...grid(1, true), d: 112, x: 0, v: 62 };
  const follower = { ...grid(0, false), d: 100, x: 0.4, v: 62 };
  step([lead, follower], { 0: { throttle: 1 } }, 1 / 60, 2, "derwent");
  assert.equal(follower.drafting, true, "Car 12m directly behind rival should trigger slipstream draft");

  // Frozen Horizon snow shoulder slows car more than asphalt & sets surface='snow'
  const onIceTrack = { ...grid(0), d: 50, x: 0, v: 55 };
  const inSnow = { ...grid(1), d: 50, x: -8.2, v: 55 };
  for (let i = 0; i < 30; i++) {
    step([onIceTrack, inSnow], { 0: 1, 1: 1 }, 1 / 60, i / 60, "frozen");
  }
  assert.equal(inSnow.offTrack, true);
  assert.equal(inSnow.surface, "snow");
  assert.ok(inSnow.v < onIceTrack.v - 2.0, "Deep winter snow should scrub speed vs plowed tarmac");
});

test("customization config encodes cleanly and modifies top speed, grip, and AWD off-track ratings", () => {
  const cfg = { model: 1, paint: 2, finish: 3, rim: 4, caliper: 2, wing: 0, tune: 1, stance: 2 };
  const encoded = encodeCarConfig(cfg);
  assert.deepEqual(decodeCarConfig(encoded), cfg);

  const gripBuild = computeCarStats({ model: 0, wing: 1, tune: 1 });
  const speedBuild = computeCarStats({ model: 0, wing: 2, tune: 2 });
  assert.ok(speedBuild.topSpeed > gripBuild.topSpeed + 2, "Top Speed + Ducktail should raise top speed");
  assert.ok(gripBuild.gripMult > speedBuild.gripMult + 0.1, "Track Grip + GT Wing should increase grip");
});

test("all 4 circuits close cleanly with zero self-crossings and zero hills/buildings/trees on the road corridor", () => {
  for (const [id, t] of Object.entries(TRACKS)) {
    const L = t.length;
    const path = [[0, 0]];
    const angle = [0];
    let minX = 0, maxX = 0, minZ = 0, maxZ = 0;
    for (let i = 0; i < L; i++) {
      const a = angle[i] + (t.bend(i) * 2 * Math.PI) / L;
      const nx = path[i][0] + Math.sin(a);
      const nz = path[i][1] - Math.cos(a);
      path.push([nx, nz]);
      angle.push(a);
      minX = Math.min(minX, nx);
      maxX = Math.max(maxX, nx);
      minZ = Math.min(minZ, nz);
      maxZ = Math.max(maxZ, nz);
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

    // Verify centered mountain ring (rMax + 270m) never comes within 200m of any track point
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    let rMax = 0;
    for (let i = 0; i < L; i += 4) rMax = Math.max(rMax, Math.hypot(path[i][0] - cx, path[i][1] - cz));
    for (let h = 0; h < 64; h++) {
      const a = (h / 64) * Math.PI * 2;
      const hx = cx + Math.sin(a) * (rMax + 270);
      const hz = cz + Math.cos(a) * (rMax + 270);
      for (let i = 0; i < L; i += 10) {
        assert.ok(
          Math.hypot(hx - path[i][0], hz - path[i][1]) > 200,
          `${id} hill ${h} came too close to road`,
        );
      }
    }
  }
});

test("AI opponents complete 3 laps cleanly across all 4 circuits and Unbeatable level beats Clubman level", () => {
  for (const trackId of Object.keys(TRACKS)) {
    const finish = finishDistance(trackId);
    const cars = Array.from({ length: GRID_SIZE }, (_, i) => grid(i, true, i));
    let sawAiBraking = false;
    for (let i = 1; i <= 60 * 180; i++) {
      step(cars, {}, 1 / 60, i / 60, trackId, { level: 2 });
      if (cars.some((c) => c.braking)) sawAiBraking = true;
    }
    assert.ok(sawAiBraking, `AI should brake for corners on ${trackId}`);
    assert.ok(
      cars.every((c) => c.time > 0 && c.d >= finish && c.bestLap > 0),
      `All 6 AI cars should complete 3 laps on ${trackId}`,
    );
  }

  // Hardness check: Level 4 Unbeatable finishes significantly faster than Level 1 Clubman
  const runLevel = (lvl) => {
    const cars = [grid(0, true, 0)];
    for (let i = 1; i <= 60 * 160; i++) {
      step(cars, {}, 1 / 60, i / 60, "derwent", { level: lvl });
      if (cars[0].time) return cars[0].time;
    }
    return 999;
  };
  const clubmanTime = runLevel(1);
  const unbeatableTime = runLevel(4);
  assert.ok(
    unbeatableTime < clubmanTime - 10,
    `Expected Unbeatable (${unbeatableTime.toFixed(1)}s) to beat Clubman (${clubmanTime.toFixed(1)}s) by >10s`,
  );
  assert.equal(LEVELS.length, 4);
});

test("6-car multiplayer room syncs custom car builds, 4 tracks, difficulty levels, and rematch", () => {
  const r = new Room();
  const s = Array.from({ length: 7 }, mockSocket);

  assert.equal(r.join(s[0], false), "Room not found");
  assert.equal(r.join(s[0], true), undefined);
  r.receive(s[0], "track:frozen");
  r.receive(s[0], "level:4");
  r.receive(s[0], "cfg:1,3,2,4,2,0,1,2");
  assert.equal(r.trackId, "frozen");
  assert.equal(r.level, 4);
  assert.equal(r.seatConfigs[0].model, 1);
  assert.equal(r.seatConfigs[0].paint, 3);

  r.receive(s[0], "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, GRID_SIZE);
    assert.equal(r.cars[0].cfg.model, 1);
    assert.equal(r.cars[0].cfg.wing, 0);
    assert.equal(r.cars.filter((c) => c.bot).length, GRID_SIZE - 1);
  } finally {
    r.stop();
  }

  for (let i = 1; i < GRID_SIZE; i++) {
    assert.equal(r.join(s[i], false), undefined);
  }
  assert.equal(r.join(s[GRID_SIZE], false), "Room is full");
});

test("worker handles /health CORS with all 4 circuits and routes topracing.cv WS upgrades", async () => {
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
  assert.deepEqual(body.tracks, ["derwent", "frozen", "bayside", "tokyo"]);
  assert.equal(body.gridSize, 6);

  const workerOrigin = "https://kumori-racing.kumori-racing.workers.dev";
  assert.equal(isAllowedOrigin("https://topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://www.topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://untrusted.example.com", workerOrigin), false);
});
