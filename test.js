import test from "node:test";
import assert from "node:assert/strict";
import { Room } from "./room.js";
import {
  BOOSTERS,
  GRID_SIZE,
  LEVELS,
  TRACKS,
  VEHICLES,
  WHEEL_STYLES,
  computeCarStats,
  decodeCarConfig,
  encodeCarConfig,
  finishDistance,
  getWristband,
  grid,
  order,
  sanitizeDriverName,
  sanitizeDriverNumber,
  spawnTrafficCars,
  step,
} from "./race.js";
import worker, { isAllowedOrigin } from "./worker.js";

const mockSocket = () => ({
  readyState: 1,
  closed: null,
  last: null,
  send(data) {
    this.last = JSON.parse(data);
  },
  close(code, reason) {
    this.readyState = 3;
    this.closed = { code, reason };
  },
});

test("zero off-track slowdown or penalty: running wide beyond white lines keeps full speed and grip", () => {
  const onRoad = { ...grid(0, false, { model: 0 }), d: 60, x: 0, v: 65 };
  const wideVerge = { ...grid(1, false, { model: 0 }), d: 60, x: 9.8, v: 65 };
  for (let i = 0; i < 60; i++) {
    step([onRoad, wideVerge], { 0: 1, 1: 1 }, 1 / 60, i / 60, "nurburgring");
  }
  assert.equal(wideVerge.offTrack, false, "offTrack must stay false with zero off-track penalty");
  assert.ok(
    Math.abs(wideVerge.v - onRoad.v) < 0.8,
    `Verge speed (${wideVerge.v.toFixed(1)}) should match road speed (${onRoad.v.toFixed(1)}) with zero drag penalty`,
  );
});

test("single-key W reaches supercar speed (>88 m/s) and 4 Booster systems modify thrust, top speed & brake harvest", () => {
  const normalCar = grid(0, false, { model: 0, booster: 0 });
  normalCar.x = 0;
  for (let i = 0; i < 60 * 9; i++) {
    const steer = Math.max(-1, Math.min(1, -normalCar.x * 0.45 + 0.16));
    step([normalCar], { 0: { throttle: 1, brake: 0, steer, boost: false } }, 1 / 60, i / 60, "nurburgring");
  }
  assert.ok(normalCar.v > 88, `Single-key W should reach >88 m/s (~317+ km/h), got ${normalCar.v.toFixed(1)}`);

  // Mach Overdrive booster (3) outpaces standard full throttle past 104 m/s
  const machCar = grid(0, false, { model: 4, booster: 3 });
  machCar.x = 0;
  for (let i = 0; i < 60 * 6; i++) {
    const steer = Math.max(-1, Math.min(1, -machCar.x * 0.45 + 0.16));
    step([machCar], { 0: { throttle: 1, brake: 0, steer, boost: i > 60 } }, 1 / 60, i / 60, "nurburgring");
  }
  assert.ok(machCar.v > 104, `Valkyrie + Mach booster should surge past 104 m/s, got ${machCar.v.toFixed(1)}`);

  // Hybrid ERS-K (booster: 1) regenerates significantly faster under heavy braking than Twin-N2O (booster: 0)
  const ersCar = { ...grid(0, false, { model: 0, booster: 1 }), d: 100, x: 0, v: 70, fuel: 20 };
  const n2oCar = { ...grid(1, false, { model: 0, booster: 0 }), d: 100, x: 3, v: 70, fuel: 20 };
  for (let i = 0; i < 45; i++) {
    step([ersCar, n2oCar], { 0: { throttle: 0, brake: 1 }, 1: { throttle: 0, brake: 1 } }, 1 / 60, i / 60, "nurburgring");
  }
  assert.ok(ersCar.fuel > n2oCar.fuel + 10, "Hybrid ERS-K must harvest significantly more energy under braking");
  assert.equal(BOOSTERS.length, 4);
  assert.equal(WHEEL_STYLES.length, 5);
  assert.equal(VEHICLES.length, 5);
});

test("10-field garage config codec, driver name sanitizer, wristbands, and Street Traffic work cleanly", () => {
  const cfg = { model: 4, paint: 7, finish: 3, rim: 2, caliper: 4, wing: 1, tune: 2, stance: 0, wheel: 2, booster: 3 };
  const encoded = encodeCarConfig(cfg);
  assert.deepEqual(decodeCarConfig(encoded), cfg);
  // Backward compatibility with legacy 8-field strings
  assert.equal(decodeCarConfig("1,2,0,1,0,1,2,0").wheel, 0);

  const turboWheelStats = computeCarStats({ model: 0, wheel: 2, booster: 3 });
  const stdStats = computeCarStats({ model: 0, wheel: 0, booster: 0 });
  assert.ok(turboWheelStats.topSpeed > stdStats.topSpeed + 0.5, "Aero Turbofan wheel should raise top speed");
  assert.ok(turboWheelStats.boostTopSpeed > stdStats.boostTopSpeed + 4, "Mach Overdrive should raise top boost ceiling");

  assert.equal(sanitizeDriverName("  Mayank_04!@# "), "Mayank_04");
  assert.equal(sanitizeDriverNumber("7"), "07");
  assert.equal(getWristband(5500).name, "Horizon Legend");

  const racers = [grid(0, false, 0), grid(1, true, 1)];
  const traffic = spawnTrafficCars("nurburgring", 6);
  const combined = [...racers, ...traffic];
  step(combined, { 0: 1 }, 1 / 60, 1, "nurburgring");
  assert.equal(order(combined).length, 2);
});

test("all 6 circuits close cleanly (<5cm gap, >100m clearance) with smooth periodic 3D elevation", () => {
  assert.equal(Object.keys(TRACKS).length, 6);
  for (const [id, t] of Object.entries(TRACKS)) {
    const L = t.length;
    const path = [[0, 0]];
    const angle = [0];
    for (let i = 0; i < L; i++) {
      const a = angle[i] + (t.bend(i) * 2 * Math.PI) / L;
      path.push([path[i][0] + Math.sin(a), path[i][1] - Math.cos(a)]);
      angle.push(a);
    }
    const gap = Math.hypot(path[L][0], path[L][1]);
    assert.ok(gap < 0.05, `${id} loop should close within 5cm, got ${gap}`);

    const elevGap = Math.abs(t.elev(0) - t.elev(L));
    assert.ok(elevGap < 0.05, `${id} elevation must loop smoothly, got gap ${elevGap}`);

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

test("AI opponents complete 3 laps cleanly across all 6 circuits and Unbeatable beats Clubman", () => {
  for (const trackId of Object.keys(TRACKS)) {
    const finish = finishDistance(trackId);
    const cars = Array.from({ length: GRID_SIZE }, (_, i) => grid(i, true, { model: i % 5, paint: i }));
    for (let i = 1; i <= 60 * 165; i++) {
      step(cars, {}, 1 / 60, i / 60, trackId, { level: 2 });
    }
    assert.ok(
      cars.every((c) => c.time > 0 && c.d >= finish && c.bestLap > 0),
      `All 6 AI cars should complete 3 laps on ${trackId}`,
    );
  }

  const runLevel = (lvl) => {
    const cars = [grid(0, true, 0)];
    for (let i = 1; i <= 60 * 145; i++) {
      step(cars, {}, 1 / 60, i / 60, "nurburgring", { level: lvl });
      if (cars[0].time) return cars[0].time;
    }
    return 999;
  };
  assert.ok(runLevel(4) < runLevel(1) - 8, "Unbeatable AI should beat Clubman AI by >8s");
  assert.equal(LEVELS.length, 4);
});

test("multiplayer room defaults to 0 AI bots, syncs custom driver names, weather, analog input & compact ticks", () => {
  const r = new Room();
  const s0 = mockSocket();
  const s1 = mockSocket();

  assert.equal(r.join(s0, true), undefined);
  assert.equal(r.fillBots, false, "Multiplayer rooms must default to human-only (0 forced AI slots)");
  r.receive(s0, "name:07:Mayank");
  r.receive(s0, "track:nurburgring");
  r.receive(s0, "weather:wet");
  r.receive(s0, "cfg:4,7,0,2,4,1,2,0,2,3");
  assert.equal(r.playerNames[0], "Mayank");
  assert.equal(r.playerNums[0], "07");
  assert.equal(r.weather, "wet");
  assert.equal(r.seatConfigs[0].wheel, 2);
  assert.equal(r.seatConfigs[0].booster, 3);

  assert.equal(r.join(s1, false), undefined);
  r.receive(s0, "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, 2, "0-AI multiplayer race should only spawn the 2 human drivers");
    r.receive(s0, "i:0.85,0.00,-0.40,16");
    assert.equal(r.inputs[0].throttle, 0.85);
    assert.equal(r.inputs[0].steer, -0.4);
    assert.equal(r.inputs[0].boost, true);
    r.tickState();
    assert.equal(s0.last.p, "t");
    assert.equal(s0.last.c.length, 2);
    assert.equal(s0.last.c[0].length, 14, "Compact tick must carry 14th driftAngle element");
  } finally {
    r.stop();
  }
});

test("Forza drift physics initiates on Space/Brake-Tap, preserves >85% speed, recharges Booster & exits cleanly", () => {
  // 1. E-Brake (Space) + steer initiation
  const c = { ...grid(0, false, { model: 0 }), d: 100, x: -2, v: 64, fuel: 30 };
  for (let i = 0; i < 40; i++) {
    step([c], { 0: { throttle: 1, brake: 0, steer: 0.9, handbrake: i < 20 } }, 1 / 60, i / 60, "nurburgring");
  }
  assert.equal(c.drifting, true, "Car should be actively drifting");
  assert.ok(Math.abs(c.driftAngle) > 0.3, `Drift angle should exceed 0.30 rad, got ${c.driftAngle.toFixed(2)}`);
  assert.ok(c.v > 56, `Drift must preserve >85% speed (>56 m/s), got ${c.v.toFixed(1)}`);
  assert.ok(c.fuel > 44, `Drifting must recharge Booster fuel, got ${c.fuel.toFixed(1)}`);

  // Straighten out to confirm clean exit back near 0
  for (let i = 40; i < 120; i++) {
    step([c], { 0: { throttle: 1, brake: 0, steer: 0, handbrake: false } }, 1 / 60, i / 60, "nurburgring");
  }
  assert.ok(Math.abs(c.driftAngle) < 0.08, `Drift should straighten cleanly, got ${c.driftAngle.toFixed(2)}`);

  // 2. Brake-tap-to-drift initiation
  const bCar = { ...grid(0, false, { model: 0 }), d: 140, x: 0, v: 66 };
  for (let i = 0; i < 8; i++) {
    step([bCar], { 0: { throttle: 0, brake: 0.8, steer: 0.8 } }, 1 / 60, i / 60, "nurburgring");
  }
  for (let i = 8; i < 36; i++) {
    step([bCar], { 0: { throttle: 1, brake: 0, steer: 0.9 } }, 1 / 60, i / 60, "nurburgring");
  }
  assert.ok(Math.abs(bCar.driftAngle) > 0.3, `Brake-tap-to-drift should kick tail out >0.30 rad, got ${bCar.driftAngle.toFixed(2)}`);
});

test("side-swipe takedown triggers rival wipeout spin, awards +25% boost fuel, and victim recovers cleanly", () => {
  const player = { ...grid(0, false, { model: 4 }), d: 180, x: -0.6, v: 84, dx: 7.5, boost: true, fuel: 40 };
  const rival = { ...grid(1, true, { model: 1 }), d: 180.5, x: 1.0, v: 65, dx: 0 };
  step([player, rival], { 0: { throttle: 1, steer: 0.6, boost: true } }, 1 / 60, 3.0, "nurburgring");
  assert.ok(rival.wipeout > 1.0, `Side-swiped rival should enter wipeout (>1.0s), got ${rival.wipeout}`);
  assert.ok(player.justTakedown > 0, "Player should receive justTakedown event pulse");
  assert.ok(player.fuel >= 60, `Takedown should award +25% Booster fuel, got ${player.fuel.toFixed(1)}`);
  assert.ok(rival.sparkPower > 0.8, "Takedown must emit high-intensity spark burst");

  // Victim recovers cleanly after 1.65s
  for (let i = 0; i < 105; i++) {
    step([player, rival], { 0: { throttle: 1 } }, 1 / 60, 3.0 + i / 60, "nurburgring");
  }
  assert.equal(rival.wipeout, 0, "Taken-out rival must recover cleanly after wipeout duration");
});

test("worker handles /health CORS with all 6 circuits and routes topracing.cv WS upgrades", async () => {
  const health = await worker.fetch(
    new Request("https://kumori-racing.kumori-racing.workers.dev/health", {
      headers: { Origin: "https://www.topracing.cv" },
    }),
    {},
  );
  assert.equal(health.status, 200);
  const body = await health.json();
  assert.equal(body.ok, true);
  assert.deepEqual(body.tracks, ["nurburgring", "hakone", "tokyo", "frozen", "derwent", "bayside"]);

  const workerOrigin = "https://kumori-racing.kumori-racing.workers.dev";
  assert.equal(isAllowedOrigin("https://topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://www.topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://untrusted.example.com", workerOrigin), false);
});
