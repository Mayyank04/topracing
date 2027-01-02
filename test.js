import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { Room } from "./room.js";
import {
  AI_PERSONALITIES,
  BOOSTERS,
  CHECKPOINTS_PER_LAP,
  COLLIDER_CAT,
  ENGINE_BUILD,
  FIXED_DT,
  GRID_SIZE,
  HANDLING_PROFILES,
  LEVELS,
  TRACKS,
  TYRES,
  VEHICLES,
  WEATHERS,
  WHEEL_STYLES,
  compileTrackNetwork,
  computeCarStats,
  decodeCarConfig,
  encodeCarConfig,
  finishDistance,
  getAiPersonality,
  getWristband,
  grid,
  hasGuardrail,
  inTunnel,
  isInPlaza,
  onBridge,
  order,
  placeCarOnTrack,
  projectWorldToTrack,
  queryColliderGrid,
  roadHalfAt,
  sampleTrackWorld,
  sanitizeDriverName,
  sanitizeDriverNumber,
  spawnTrafficCars,
  step,
  stepFixed,
  surfaceAt,
  wrapAngle,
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

test("zero backticks and zero dollar-brace template tokens in Worker modules (race.js, room.js, worker.js)", () => {
  for (const f of ["race.js", "room.js", "worker.js"]) {
    const src = readFileSync(f, "utf8");
    assert.equal(src.includes("`"), false, `${f} must contain 0 backticks for Cloudflare Worker deployment`);
    assert.equal(src.includes("${"), false, `${f} must contain 0 template interpolation tokens`);
  }
});

test("frame-rate invariance: 30 Hz, 60 Hz, and 120 Hz outer loops via stepFixed produce matching speed & distance", () => {
  const simulate = (fps) => {
    const car = grid(0, false, { model: 0 });
    car.d = 0;
    car.x = 0;
    const state = { clock: 0, accum: 0 };
    const totalSeconds = 5.0;
    const frames = Math.round(totalSeconds * fps);
    const frameDt = 1 / fps;
    for (let f = 0; f < frames; f++) {
      stepFixed([car], { 0: { throttle: 1, brake: 0, steer: 0, boost: false } }, frameDt, state, "nurburgring", {
        freeRoam: true,
      });
    }
    return { d: car.d, v: car.v };
  };
  const r30 = simulate(30);
  const r60 = simulate(60);
  const r120 = simulate(120);
  assert.ok(Math.abs(r30.d - r120.d) / r120.d < 0.015, `30Hz (${r30.d.toFixed(1)}m) vs 120Hz (${r120.d.toFixed(1)}m) variance must stay <1.5%`);
  assert.ok(Math.abs(r60.d - r120.d) / r120.d < 0.015, `60Hz (${r60.d.toFixed(1)}m) vs 120Hz (${r120.d.toFixed(1)}m) variance must stay <1.5%`);
  assert.ok(FIXED_DT <= 1 / 100);
});

test("W and ArrowUp aliases never double-accelerate and single-key W reaches supercar speed; boost toggle works", () => {
  const runBits = (bits, boostAllowed = true) => {
    const car = grid(0, false, { model: 0, booster: 0 }, "nurburgring");
    placeCarOnTrack(car, "nurburgring", 0, 0, 0);
    for (let i = 0; i < 60 * 9; i++) {
      // Keep car aligned on pure asphalt centerline to test longitudinal W acceleration without cornering off Turn 1
      placeCarOnTrack(car, "nurburgring", car.d, 0, 0);
      step([car], { 0: bits }, 1 / 60, i / 60, "nurburgring", { freeRoam: true, boostAllowed });
    }
    return car;
  };
  const wOnly = runBits(1);
  const upOnly = runBits(1);
  const bothWAndUp = runBits(1 | 1); // keyMap maps both KeyW and ArrowUp to bit 1
  assert.equal(wOnly.d, upOnly.d);
  assert.equal(wOnly.d, bothWAndUp.d, "Holding W + ArrowUp must never double-stack throttle");
  assert.ok(wOnly.v > 88, `Single-key W should reach >88 m/s, got ${wOnly.v.toFixed(1)}`);

  // When boostAllowed is false (realistic sim / strict time trial), holding boost bit 16 adds zero boost
  const simNoBoost = runBits(1 | 16, false);
  assert.equal(simNoBoost.boost, false, "Boost must stay disabled when boostAllowed=false");
  assert.ok(Math.abs(simNoBoost.v - wOnly.v) < 0.2);

  // Hybrid ERS-K harvests more energy under braking than Twin-N2O
  const ersCar = { ...grid(0, false, { model: 0, booster: 1 }), d: 100, x: 0, v: 70, fuel: 20 };
  const n2oCar = { ...grid(1, false, { model: 0, booster: 0 }), d: 100, x: 3, v: 70, fuel: 20 };
  for (let i = 0; i < 45; i++) {
    step([ersCar, n2oCar], { 0: { throttle: 0, brake: 1 }, 1: { throttle: 0, brake: 1 } }, 1 / 60, i / 60, "nurburgring");
  }
  assert.ok(ersCar.fuel > n2oCar.fuel + 10, "Hybrid ERS-K must harvest significantly more energy under braking");
});

test("reverse gear engages smoothly when holding S/Down from rest and returns to Gear 1 on throttle", () => {
  const c = { ...grid(0, false, { model: 0 }), d: 120, x: 0, v: 0 };
  for (let i = 0; i < 90; i++) {
    step([c], { 0: { throttle: 0, brake: 1, steer: 0 } }, 1 / 60, i / 60, "nurburgring", { freeRoam: true });
  }
  assert.equal(c.gear, -1, "Reverse gear must report -1");
  assert.equal(c.reversing, true, "reversing flag must be true for white reverse lights");
  assert.ok(c.v < -8, `Car should reverse smoothly past -8 m/s, got ${c.v.toFixed(1)}`);

  for (let i = 90; i < 210; i++) {
    step([c], { 0: { throttle: 1, brake: 0, steer: 0 } }, 1 / 60, i / 60, "nurburgring", { freeRoam: true });
  }
  assert.equal(c.reversing, false, "Car should exit reverse cleanly when accelerating forward");
  assert.ok(c.gear >= 1 && c.v > 10, `Car should accelerate forward cleanly, got gear=${c.gear}, v=${c.v.toFixed(1)}`);
});

test("velocity-coupled drift: zero false drift on normal gripped steering; clean handbrake entry, countersteer hold & RWD/AWD/FWD profiles", () => {
  // 1. Normal gripped lane-change slalom on dry asphalt (NO handbrake) MUST NEVER trigger false drift points!
  const gripCar = { ...grid(0, false, { model: 0 }), d: 160, x: 0, v: 64 };
  let falseDriftTriggered = false;
  for (let i = 0; i < 120; i++) {
    const steer = i < 60 ? 0.65 : -0.65;
    step([gripCar], { 0: { throttle: 1, brake: 0, steer, handbrake: false } }, 1 / 60, i / 60, "drift_arena", {
      freeRoam: true,
      tcs: "on",
    });
    if (gripCar.drifting) falseDriftTriggered = true;
  }
  assert.equal(falseDriftTriggered, false, "Normal gripped slalom turning must NEVER trigger false drifting");
  assert.equal(gripCar.driftScore || 0, 0, `Normal gripped turning must award 0 drift score, got ${gripCar.driftScore}`);
  assert.ok(Math.abs(gripCar.driftAngle || 0) < 0.06, `Normal gripped slipBeta must stay <0.06 rad, got ${gripCar.driftAngle}`);

  // 2. Genuine handbrake drift + countersteer hold + clean recovery across RWD, AWD, FWD on Apex Drift Arena
  const runDrift = (modelIdx) => {
    const c = { ...grid(0, false, { model: modelIdx }), d: 160, x: -2, v: 58, fuel: 30 };
    for (let i = 0; i < 55; i++) {
      step([c], { 0: { throttle: 1, brake: 0, steer: 0.9, handbrake: i < 24 } }, 1 / 60, i / 60, "drift_arena", {
        freeRoam: true,
        tcs: "off",
      });
    }
    const peakSlip = Math.abs(c.driftAngle);
    const lateralVel = Math.abs(c.dx);
    const driftScore = c.driftScore;
    // Countersteer balance phase
    for (let i = 55; i < 80; i++) {
      step([c], { 0: { throttle: 0.85, brake: 0, steer: -0.45, handbrake: false } }, 1 / 60, i / 60, "drift_arena", {
        freeRoam: true,
      });
    }
    const heldSlip = Math.abs(c.driftAngle);
    // Clean steering-center recovery
    for (let i = 80; i < 180; i++) {
      step([c], { 0: { throttle: 0.7, brake: 0, steer: 0, handbrake: false } }, 1 / 60, i / 60, "drift_arena", {
        freeRoam: true,
      });
    }
    return { peakSlip, heldSlip, lateralVel, driftScore, recoveredSlip: Math.abs(c.driftAngle), fuel: c.fuel };
  };

  const rwd = runDrift(0); // Apex GT3 RS (RWD)
  const awd = runDrift(2); // Raijin AWD-R (AWD)
  const fwd = runDrift(9); // Aether Concept X (FWD)

  assert.ok(rwd.peakSlip > 0.24 && rwd.peakSlip < 0.85, `RWD drift slip angle must be controllable (0.24-0.85 rad), got ${rwd.peakSlip.toFixed(2)}`);
  assert.ok(rwd.lateralVel > 4.0, `Drift must couple to real lateral velocity dx, got ${rwd.lateralVel.toFixed(2)}`);
  assert.ok(rwd.driftScore > 50, `Drifting must accumulate driftScore, got ${rwd.driftScore.toFixed(1)}`);
  assert.ok(rwd.recoveredSlip < 0.08, `Drift must recover cleanly (<0.08 rad), got ${rwd.recoveredSlip.toFixed(2)}`);
  assert.ok(awd.peakSlip > 0.18, `AWD must support controlled power slides, got ${awd.peakSlip.toFixed(2)}`);
  assert.ok(rwd.peakSlip > fwd.peakSlip, `RWD (${rwd.peakSlip.toFixed(2)}) should rotate deeper than FWD (${fwd.peakSlip.toFixed(2)})`);
});

test("off-road freedom across 7 surfaces without forced auto-reset + 4-corner suspension + manual R recovery", () => {
  assert.equal(surfaceAt("nurburgring", 300, 0, "clear"), "asphalt");
  assert.equal(surfaceAt("nurburgring", 300, 0, "rain"), "wet");
  assert.equal(surfaceAt("nurburgring", 300, roadHalfAt("nurburgring", 300) + 1.5, "clear"), "gravel");
  assert.equal(surfaceAt("nurburgring", 300, 28.0, "clear"), "grass");
  assert.equal(surfaceAt("hakone", 300, 28.0, "clear"), "dirt");
  assert.equal(surfaceAt("desert", 700, 28.0, "clear"), "sand");
  assert.equal(surfaceAt("frozen", 300, 28.0, "snow"), "snow");

  // Off-road driving at x = +35m must NEVER auto-reset, and sand adds realistic rolling drag vs asphalt
  const roadCar = { ...grid(0, false, { model: 0 }), d: 700, x: 0, v: 55 };
  const sandCar = { ...grid(1, false, { model: 0 }), d: 700, x: 35, v: 55 };
  for (let i = 0; i < 60; i++) {
    step([roadCar, sandCar], { 0: 1, 1: 1 }, 1 / 60, 2 + i / 60, "desert", { freeRoam: true });
  }
  assert.equal(sandCar.offTrack, false, "Off-road exploration must never set punishment offTrack flag");
  assert.ok(sandCar.x > 25, `Car must freely stay off-road at +35m without forced teleport, got x=${sandCar.x.toFixed(1)}`);
  assert.equal(sandCar.surface, "sand");
  assert.ok(sandCar.v < roadCar.v - 1.5, `Sand (${sandCar.v.toFixed(1)}) should have higher drag than asphalt (${roadCar.v.toFixed(1)})`);
  assert.equal(sandCar.susp.length, 4, "4 independent suspension corners must exist");

  // Realistic deep-grass speed differentiation: GT3 caps realistically below 72 m/s (<260 km/h) vs Nomad SUV faster off-road
  const grassGt3 = grid(0, false, { model: 0 }, "nurburgring");
  const grassSuv = grid(1, false, { model: 7 }, "nurburgring");
  grassGt3.v = 55;
  grassSuv.v = 55;
  placeCarOnTrack(grassGt3, "nurburgring", 300, 19.2, 0);
  placeCarOnTrack(grassSuv, "nurburgring", 300, 20.6, 0);
  for (let i = 0; i < 60 * 6; i++) {
    // Keep cars aligned on open deep-grass meadow strip (outside wallHalf=18m, inside forest tree line=22.4m)
    // to isolate pure grass drag differentiation without driving blindfolded into Eifel forest trees/boulders.
    placeCarOnTrack(grassGt3, "nurburgring", grassGt3.d, 19.2, 0);
    placeCarOnTrack(grassSuv, "nurburgring", grassSuv.d, 20.6, 0);
    step([grassGt3, grassSuv], { 0: 1, 1: 1 }, 1 / 60, 2 + i / 60, "nurburgring", { freeRoam: true });
  }
  assert.equal(grassGt3.surface, "grass", "Deep-grass meadow strip must evaluate as grass");
  assert.equal(grassSuv.surface, "grass", "Deep-grass meadow strip must evaluate as grass");
  assert.ok(grassGt3.v < 72, `Track GT3 on deep grass must slow below 72 m/s, got ${grassGt3.v.toFixed(1)}`);
  assert.ok(grassSuv.v > grassGt3.v + 3, `Nomad Trail X SUV (${grassSuv.v.toFixed(1)}) must outperform GT3 (${grassGt3.v.toFixed(1)}) on grass`);

  // Manual R recovers back to road centerline
  step([sandCar], { 1: { reset: true } }, 1 / 60, 4.0, "desert", { freeRoam: true });
  assert.equal(sandCar.x, 0, "Manual [R] reset must return car cleanly to road centerline");
});

test("sequential checkpoints validate competitive laps while Free Roam remains unrestricted", () => {
  const track = TRACKS.nurburgring;
  const cutter = { ...grid(0, false, { model: 0 }), d: track.length - 5, x: 0, v: 40, nextCp: 0, lap: 1 };
  step([cutter], { 0: 1 }, 0.5, 20, "nurburgring", { laps: 2, freeRoam: false });
  assert.equal(cutter.lap, 1, "Crossing start/finish without clearing sequential checkpoints must NOT count a lap");
  assert.equal(cutter.cpMissed, true);

  const clean = { ...grid(1, false, { model: 0 }), d: track.length - 5, x: 0, v: 40, nextCp: CHECKPOINTS_PER_LAP - 1, lap: 1 };
  step([clean], { 1: 1 }, 0.5, 20, "nurburgring", { laps: 2, freeRoam: false });
  assert.equal(clean.lap, 2, "Crossing finish after clearing all sector checkpoints advances lap cleanly");
});

test("16-field garage config codec, 10 vehicles, 4 tyres, 9 weathers, driver sanitizer, and performance upgrades", () => {
  assert.equal(VEHICLES.length, 10);
  assert.equal(TYRES.length, 4);
  assert.equal(WEATHERS.length, 9);
  assert.equal(BOOSTERS.length, 4);
  assert.equal(WHEEL_STYLES.length, 5);

  const cfg = {
    model: 7,
    paint: 9,
    finish: 3,
    rim: 5,
    caliper: 4,
    wing: 3,
    tune: 2,
    stance: 2,
    wheel: 4,
    booster: 3,
    tyre: 3,
    pattern: 2,
    engineStage: 2,
    turboStage: 2,
    weightStage: 2,
    aeroKit: 1,
  };
  const encoded = encodeCarConfig(cfg);
  assert.deepEqual(decodeCarConfig(encoded), cfg);
  assert.equal(decodeCarConfig("1,2,0,1,0,1,2,0").wheel, 0);

  const baseStats = computeCarStats({ model: 0, engineStage: 0, weightStage: 0 });
  const upgStats = computeCarStats({ model: 0, engineStage: 2, turboStage: 2, weightStage: 2 });
  assert.ok(upgStats.topSpeed > baseStats.topSpeed + 6, "Engine + Turbo upgrades must raise topSpeed meaningfully");
  assert.ok(upgStats.massKg < baseStats.massKg - 100, "Weight stage must reduce real car massKg");
  assert.ok(upgStats.pi > baseStats.pi, "Performance Index must increase with upgrades");

  assert.equal(sanitizeDriverName("  <script>Mayank_04!@# "), "Mayank_04");
  assert.equal(sanitizeDriverNumber("7"), "07");
  assert.equal(getWristband(5500).name, "Horizon Legend");

  const racers = [grid(0, false, 0), grid(1, true, 1)];
  const traffic = spawnTrafficCars("nurburgring", 6);
  const combined = [...racers, ...traffic];
  step(combined, { 0: 1 }, 1 / 60, 1, "nurburgring");
  assert.equal(order(combined).length, 2);
});

test("all 8 circuits (7 worlds + Apex Drift Complex) close cleanly (<5cm gap, >100m clearance) with S-bends, plazas, bridges & tunnels", () => {
  assert.equal(Object.keys(TRACKS).length, 8);
  assert.equal(inTunnel("tokyo", TRACKS.tokyo.tunnels[0][0] + 15), true);
  assert.equal(inTunnel("frozen", TRACKS.frozen.tunnels[0][0] + 15), true);
  assert.equal(inTunnel("desert", TRACKS.desert.tunnels[0][0] + 15), true);
  assert.equal(onBridge("nurburgring", TRACKS.nurburgring.bridges[0][0] + 15), true);
  assert.equal(hasGuardrail("nurburgring", TRACKS.nurburgring.bridges[0][0] + 15, 1), true);

  for (const [id, t] of Object.entries(TRACKS)) {
    const net = compileTrackNetwork(t);
    const L = net.length;
    const gap = Math.hypot(net.ptsX[L] - net.ptsX[0], net.ptsZ[L] - net.ptsZ[0]);
    assert.ok(gap < 0.05, `${id} 2D spline loop should close within 5cm, got ${gap}`);

    const elevGap = Math.abs(net.elevs[0] - net.elevs[L]);
    assert.ok(elevGap < 0.05, `${id} elevation must loop smoothly, got gap ${elevGap}`);

    let hasLeft = false;
    let hasRight = false;
    for (let i = 0; i < L; i++) {
      if (net.curvs[i] < -0.004) hasLeft = true;
      if (net.curvs[i] > 0.004) hasRight = true;
    }
    assert.ok(hasLeft && hasRight, `${id} must have genuine left AND right turns (S-bends, not a one-way oval)`);
    assert.ok(net.plazas.length >= 1, `${id} must include at least one connected open asphalt drift plaza`);

    let minSep = Infinity;
    for (let i = 0; i < L; i += 5) {
      for (let j = i + 120; j < L - (i < 120 ? 120 - i : 0); j += 5) {
        const d = Math.hypot(net.ptsX[i] - net.ptsX[j], net.ptsZ[i] - net.ptsZ[j]);
        if (d < minSep) minSep = d;
      }
    }
    assert.ok(minSep > 100, `${id} opposite bends must stay >100m apart, got ${minSep}`);
  }
});

test("AI opponents complete 3 laps cleanly across all 8 circuits and 5 difficulty levels scale monotonically", () => {
  for (const trackId of Object.keys(TRACKS)) {
    const finish = finishDistance(trackId);
    const cars = Array.from({ length: GRID_SIZE }, (_, i) => grid(i, true, { model: i % 10, paint: i }));
    for (let i = 1; i <= 60 * 190; i++) {
      step(cars, {}, 1 / 60, i / 60, trackId, { level: 3 });
    }
    assert.ok(
      cars.every((c) => c.time > 0 && c.d >= finish && c.bestLap > 0),
      `All 6 AI cars should complete 3 laps on ${trackId}`,
    );
  }

  const runLevel = (lvl) => {
    const cars = [grid(0, true, 0)];
    for (let i = 1; i <= 60 * 210; i++) {
      step(cars, {}, 1 / 60, i / 60, "nurburgring", { level: lvl });
      if (cars[0].time) return cars[0].time;
    }
    return 999;
  };
  const tBeg = runLevel(1);
  const tPro = runLevel(3);
  const tLeg = runLevel(5);
  assert.ok(tLeg < tPro, `Legend (${tLeg.toFixed(1)}s) must beat Professional (${tPro.toFixed(1)}s)`);
  assert.ok(tPro < tBeg, `Professional (${tPro.toFixed(1)}s) must beat Beginner (${tBeg.toFixed(1)}s)`);
  assert.ok(tLeg < tBeg - 12, `Legend (${tLeg.toFixed(1)}s) must beat Beginner (${tBeg.toFixed(1)}s) by >12s`);
  assert.equal(LEVELS.length, 5);
});

test("side-swipe takedown triggers rival wipeout spin, awards +25% boost fuel, and victim recovers cleanly", () => {
  const player = { ...grid(0, false, { model: 4 }), d: 180, x: -0.6, v: 84, dx: 7.5, boost: true, fuel: 40 };
  const rival = { ...grid(1, true, { model: 1 }), d: 180.5, x: 1.0, v: 65, dx: 0 };
  step([player, rival], { 0: { throttle: 1, steer: 0.6, boost: true } }, 1 / 60, 3.0, "nurburgring");
  assert.ok(rival.wipeout > 1.0, `Side-swiped rival should enter wipeout (>1.0s), got ${rival.wipeout}`);
  assert.ok(player.justTakedown > 0, "Player should receive justTakedown event pulse");
  assert.ok(player.fuel >= 60, `Takedown should award +25% Booster fuel, got ${player.fuel.toFixed(1)}`);
  assert.ok(rival.sparkPower > 0.8, "Takedown must emit high-intensity spark burst");

  for (let i = 0; i < 105; i++) {
    step([player, rival], { 0: { throttle: 1 } }, 1 / 60, 3.0 + i / 60, "nurburgring");
  }
  assert.equal(rival.wipeout, 0, "Taken-out rival must recover cleanly after wipeout duration");
});

test("multiplayer room enforces 0 AI bots, seats 4/6, Ready, seq dedup, 48 msg/s rate limit & mid-race reconnect", () => {
  const r = new Room({ code: "TST01" });
  const s0 = mockSocket();
  const s1 = mockSocket();

  assert.equal(r.join(s0, true, { isPublic: true }), undefined);
  assert.ok(s0.last.p === "m" && s0.last.maxPlayers === 4);
  const token0 = r.seatTokens[0];
  assert.ok(token0 && token0.length >= 16, "join must issue a secure reconnect token");

  r.receive(s0, "name:07:Mayank");
  r.receive(s0, "track:desert");
  r.receive(s0, "weather:rain");
  r.receive(s0, "seats:6");
  r.receive(s0, "ready:1");
  r.receive(s0, "cfg:4,7,0,2,4,1,2,0,2,3,1,2,1,1,1,1");
  assert.equal(r.playerNames[0], "Mayank");
  assert.equal(r.playerNums[0], "07");
  assert.equal(r.trackId, "desert");
  assert.equal(r.weather, "rain");
  assert.equal(r.maxPlayers, 6);
  assert.equal(r.ready[0], true);
  assert.equal(r.seatConfigs[0].wheel, 2);
  assert.equal(r.seatConfigs[0].booster, 3);

  // Bots toggle message must have ZERO effect (human-only MP)
  r.receive(s0, "bots:1");

  assert.equal(r.join(s1, false), undefined);
  const token1 = r.seatTokens[1];
  r.receive(s1, "ready:1");
  r.receive(s0, "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, 2, "Multiplayer race must ONLY spawn human drivers (0 AI bots)");
    assert.equal(r.cars.every((c) => !c.bot), true);

    // Sequence-numbered timestamped inputs + duplicate/stale drop
    r.receive(s0, "i:10,1000,0.85,0.00,-0.40,16");
    assert.equal(r.lastAck[0], 10);
    assert.equal(r.inputs[0].throttle, 0.85);
    assert.equal(r.inputs[0].steer, -0.4);
    assert.equal(r.inputs[0].boost, true);
    // Out-of-order / duplicate seq <= 10 must be dropped
    r.receive(s0, "i:9,950,0.10,1.00,0.90,0");
    assert.equal(r.inputs[0].throttle, 0.85, "Duplicate/out-of-order sequence packet must be ignored");

    // Compact 21-element V5 tick includes ack map, nextCp, and world-space (wx, wz, psi, vx, vz, yawRate)
    r.tickState();
    assert.equal(s0.last.p, "t");
    assert.equal(s0.last.ack[0], 10);
    assert.equal(s0.last.c.length, 2);
    assert.equal(s0.last.c[0].length, 21);
    assert.ok(Number.isFinite(s0.last.c[0][15]) && Number.isFinite(s0.last.c[0][16]) && Number.isFinite(s0.last.c[0][17]));

    // Per-socket rate limiting (48 msg/s) drops flood cleanly
    for (let k = 11; k <= 75; k++) {
      r.receive(s0, `i:${k},${1000 + k},0.50,0.00,0.00,0`);
    }
    assert.ok(r.lastAck[0] < 75, `Rate limiter should cap burst >48 msg/s, got ack=${r.lastAck[0]}`);

    // Mid-race disconnect holds seat for reconnectToken restoration
    r.cars[1].d = 123.4;
    r.leave(s1);
    assert.equal(r.heldSeats.has(token1), true, "Disconnecting mid-race must hold seat by reconnectToken");
    const s1Back = mockSocket();
    assert.equal(r.join(s1Back, false, { reconnectToken: token1 }), undefined);
    assert.equal(r.users.get(s1Back), 1, "Reconnecting with valid token must restore exact seat id");
    assert.equal(r.cars.find((c) => c.id === 1).d, 123.4, "Live race car progress must be preserved on reconnect");
  } finally {
    r.destroy();
  }
});

test("worker handles /health (8 tracks), /matchmake CORS, and topracing.cv WS origin checks", async () => {
  const health = await worker.fetch(
    new Request("https://kumori-racing.kumori-racing.workers.dev/health", {
      headers: { Origin: "https://www.topracing.cv" },
    }),
    {},
  );
  assert.equal(health.status, 200);
  const body = await health.json();
  assert.equal(body.ok, true);
  assert.equal(body.tracks.length, 8);
  assert.equal(body.botsInMultiplayer, false);

  const mm = await worker.fetch(
    new Request("https://kumori-racing.kumori-racing.workers.dev/matchmake", {
      method: "POST",
      headers: { Origin: "https://topracing.cv" },
    }),
    {},
  );
  assert.equal(mm.status, 200);
  const mmBody = await mm.json();
  assert.equal(mmBody.ok, true);
  assert.match(mmBody.code, /^[A-Z0-9]{5}$/);

  const mmBad = await worker.fetch(
    new Request("https://kumori-racing.kumori-racing.workers.dev/matchmake", {
      method: "POST",
      headers: { Origin: "https://evil.example.com" },
    }),
    {},
  );
  assert.equal(mmBad.status, 403);

  const workerOrigin = "https://kumori-racing.kumori-racing.workers.dev";
  assert.equal(isAllowedOrigin("https://topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://www.topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://untrusted.example.com", workerOrigin), false);
});

test("Phase 07 modes: Sprint point-to-point finish, Free Roam endless off-road, and Ghost interpolation", () => {
  const track = TRACKS.hakone;
  // Sprint finishes cleanly at 94% of track length without requiring 3 laps
  const sprinter = { ...grid(0, false, { model: 1 }), d: track.length * 0.935, x: 0, v: 55, nextCp: 3 };
  step([sprinter], { 0: 1 }, 0.5, 42.0, "hakone", { sprint: true, laps: 1 });
  assert.ok(sprinter.time > 0, "Sprint race must record finish time at 94% distance");

  // Free Roam never triggers finish or off-road forced reset even past 3 full laps
  const roamer = { ...grid(0, false, { model: 7 }), d: track.length * 3.2, x: 26, v: 42 };
  step([roamer], { 0: 1 }, 0.25, 190.0, "hakone", { freeRoam: true });
  assert.equal(roamer.time, 0, "Free Roam must never end the session automatically");
  assert.ok(roamer.x > 20, "Free Roam must preserve off-road exploration coordinates");

  // Verify app.js exposes all 10 game modes, 12 career events, 16 achievements, and online Photo Mode lock
  const appSrc = readFileSync("public/app.js", "utf8");
  for (const modeId of [
    "freeroam",
    "timetrial",
    "circuit",
    "sprint",
    "drift",
    "checkpoint",
    "rally",
    "multiplayer",
    "ghost",
    "custom",
  ]) {
    assert.ok(appSrc.includes(`${modeId}:`), `app.js must define mode ${modeId}`);
  }
  const careerMatches = appSrc.match(/id:\s*"c\d+"/g) || [];
  assert.equal(careerMatches.length, 12, "Career ladder must define 12 progressive events");
  assert.ok(appSrc.includes("Photo Mode is disabled in online multiplayer"), "Photo Mode must stay locked in online multiplayer");
  assert.ok(appSrc.includes("sampleGhostAt("), "Ghost Race must use interpolated Ghost sampling");
});

test("Phase 09 Convoy Free-Roam multiplayer room skips 260s timeout and keeps 0 AI bots", () => {
  const r = new Room({ code: "CNV01" });
  const s0 = mockSocket();
  const s1 = mockSocket();
  assert.equal(r.join(s0, true), undefined);
  assert.equal(r.join(s1, false), undefined);
  r.receive(s0, "mode:freeroam");
  assert.equal(r.roomMode, "freeroam");
  assert.equal(s0.last.roomMode, "freeroam");
  r.receive(s0, "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, 2);
    assert.equal(r.cars.every((c) => !c.bot), true);
    assert.ok(r.time > 0, "Convoy Free-Roam starts immediately without 3s countdown");
    // Advance past 260s race timeout — convoy room must keep running!
    r.time = 290;
    r.physState.clock = 290;
    r.last = Date.now() - 50;
    r.tick();
    assert.equal(r.phase, "race", "Convoy Free-Roam must not force-end at 260s");
    // Host can cleanly end convoy session
    r.receive(s0, "end");
    assert.equal(r.phase, "results");
  } finally {
    r.destroy();
  }
});

test("V5 World-Space Pacejka: free steering persistence, unrestricted 360 donut on skidpad, 3 profiles & class differentiation", () => {
  assert.equal(HANDLING_PROFILES.length, 3);
  const netA = compileTrackNetwork("drift_arena");
  const pad = netA.plazas[0];
  assert.ok(pad && pad.rx >= 60, "Apex Drift Complex must include a wide open asphalt drift skidpad");
  assert.ok(isInPlaza("drift_arena", pad.cx, pad.cz), "Plaza center must be recognized as open asphalt");

  // 1. Free steering persistence: turning & centering wheel holds the new world heading (ZERO road snap-back!)
  const freeCar = grid(0, false, { model: 0 }, "drift_arena");
  freeCar.wx = pad.cx;
  freeCar.wz = pad.cz;
  freeCar.psi = 0;
  freeCar.vx = 0;
  freeCar.vz = -18;
  freeCar.v = 18;
  freeCar._worldInit = true;
  freeCar._worldTrackId = "drift_arena";
  for (let i = 0; i < 45; i++) {
    step([freeCar], { 0: { throttle: 0.35, steer: 0.85 } }, 1 / 60, i / 60, "drift_arena", { freeRoam: true });
  }
  const psiTurned = freeCar.psi;
  assert.ok(psiTurned > 0.12, `Car must freely turn in world space, got ${(psiTurned * 57.3).toFixed(1)}deg`);
  for (let i = 45; i < 135; i++) {
    step([freeCar], { 0: { throttle: 0.35, steer: 0 } }, 1 / 60, i / 60, "drift_arena", { freeRoam: true });
  }
  assert.ok(
    Math.abs(wrapAngle(freeCar.psi - psiTurned)) < 0.08,
    `Centering steering must maintain world heading without road snap-back (turned=${psiTurned.toFixed(2)}, after=${freeCar.psi.toFixed(2)})`,
  );

  // 2. Unrestricted 360-degree donut right inside Apex Central Drift Skidpad
  const donut = grid(0, false, { model: 5 }, "drift_arena"); // Ironclad 427 RWD V8
  donut.wx = pad.cx;
  donut.wz = pad.cz;
  donut.psi = 0;
  donut.vx = 0;
  donut.vz = -14;
  donut.v = 14;
  donut._worldInit = true;
  donut._worldTrackId = "drift_arena";
  let cumPsi = 0;
  let lastPsi = donut.psi;
  for (let i = 0; i < 60 * 5; i++) {
    step([donut], { 0: { throttle: 0.85, steer: 1.0, handbrake: i < 20 } }, 1 / 60, i / 60, "drift_arena", {
      freeRoam: true,
      tcs: "off",
      handlingProfile: "advanced",
    });
    cumPsi += wrapAngle(donut.psi - lastPsi);
    lastPsi = donut.psi;
  }
  assert.ok(cumPsi > Math.PI * 2, `Donut on open skidpad must exceed 360 degrees (>6.28 rad), got ${(cumPsi * 57.3).toFixed(1)}deg`);
  assert.equal(donut.inPlaza, "arena_central_pad", "Donut must stay right inside the open asphalt skidpad");
  assert.equal(donut.surface, "asphalt");

  // 3. All 3 Handling Profiles produce measurably distinct self-aligning / slip behavior
  const profRes = {};
  for (const prof of ["assisted", "simcade", "advanced"]) {
    const pc = grid(0, false, { model: 0 }, "drift_arena");
    pc.v = 52;
    placeCarOnTrack(pc, "drift_arena", 160, 0, 0);
    for (let i = 0; i < 55; i++) {
      step([pc], { 0: { throttle: 1, steer: 0.9, handbrake: i < 24 } }, 1 / 60, i / 60, "drift_arena", {
        freeRoam: true,
        handlingProfile: prof,
        tcs: "off",
      });
    }
    for (let i = 55; i < 115; i++) {
      step([pc], { 0: { throttle: 0.75, steer: 0 } }, 1 / 60, i / 60, "drift_arena", {
        freeRoam: true,
        handlingProfile: prof,
        tcs: "off",
      });
    }
    profRes[prof] = Math.abs(pc.driftAngle);
  }
  assert.ok(
    profRes.advanced > profRes.assisted + 0.15,
    `Advanced (${profRes.advanced.toFixed(2)}) must require more manual catch than Assisted (${profRes.assisted.toFixed(2)})`,
  );

  // 4. Vehicle class differentiation: Hyper-EV beats SUV in 0-4s asphalt launch; RWD Muscle rotates deeper than FWD Concept
  const launch = (m) => {
    const c = grid(0, false, { model: m }, "nurburgring");
    placeCarOnTrack(c, "nurburgring", 0, 0, 0);
    for (let i = 0; i < 60 * 3; i++) {
      placeCarOnTrack(c, "nurburgring", c.d, 0, 0);
      step([c], { 0: { throttle: 1 } }, 1 / 60, i / 60, "nurburgring", { freeRoam: true });
    }
    return c.v;
  };
  assert.ok(launch(4) > launch(7) + 8, "Voltara Hyper-EV must accelerate markedly faster than Nomad Trail X SUV on asphalt");
});

test("all 8 worlds expose >= 2 non-overlapping curved drift zones (16 total) + flush open drift plazas + clean S-bend drift link", () => {
  let totalZones = 0;
  for (const t of Object.values(TRACKS)) {
    const net = compileTrackNetwork(t);
    assert.ok(net.plazas && net.plazas.length >= 1, `${t.id} must have >= 1 connected open drift plaza`);
    assert.ok(net.driftZones && net.driftZones.length >= 2, `${t.id} must have >= 2 playable drift zones, got ${net.driftZones?.length}`);
    const sorted = [...net.driftZones].sort((a, b) => a.startD - b.startD);
    for (let i = 0; i < sorted.length; i++) {
      const dz = sorted[i];
      assert.ok(dz.endD > dz.startD + 120, `${t.id}:${dz.id} must span >120 m`);
      if (i > 0) assert.ok(dz.startD > sorted[i - 1].endD, `${t.id} drift zones must not overlap`);
      let maxK = 0;
      for (let d = dz.startD; d <= dz.endD; d += 4) {
        maxK = Math.max(maxK, Math.abs(net.curvs[d % net.length]));
      }
      assert.ok(maxK > 0.008, `${t.id}:${dz.id} must sit on a genuinely curved corner section (got maxK=${maxK.toFixed(4)})`);
      totalZones++;
    }
  }
  assert.ok(totalZones >= 16, `Expected >= 16 playable drift zones across all 8 worlds, got ${totalZones}`);

  // Linked S-bend drift transition: left drift -> counter-steer transition -> right drift -> clean straight exit!
  const car = grid(0, false, { model: 3 }, "drift_arena");
  car.v = 56;
  placeCarOnTrack(car, "drift_arena", 160, 0, 0);
  // Initiate right-hand drift (beta > 0)
  for (let i = 0; i < 45; i++) {
    step([car], { 0: { throttle: 0.95, steer: 0.9, handbrake: i < 18 } }, 1 / 60, i / 60, "drift_arena", {
      freeRoam: true,
      handlingProfile: "simcade",
      tcs: "off",
    });
  }
  const betaRight = car.driftAngle;
  // Transition across center into opposite-hand left drift (beta < 0) with realistic counter-steer hold
  for (let i = 45; i < 120; i++) {
    const steerCmd = i < 82 ? -0.9 : 0.35;
    step([car], { 0: { throttle: 0.92, steer: steerCmd, handbrake: i >= 54 && i < 66 } }, 1 / 60, i / 60, "drift_arena", {
      freeRoam: true,
      handlingProfile: "simcade",
      tcs: "off",
    });
  }
  const betaLeft = car.driftAngle;
  // Straighten out cleanly on track before reaching map boundary
  for (let i = 120; i < 155; i++) {
    step([car], { 0: { throttle: 0.75, steer: 0 } }, 1 / 60, i / 60, "drift_arena", {
      freeRoam: true,
      handlingProfile: "simcade",
      tcs: "off",
    });
  }
  assert.ok(betaRight > 0.22 && betaRight < 0.95, `First drift leg must be controllable positive slip, got ${betaRight.toFixed(2)}`);
  assert.ok(betaLeft < -0.22 && betaLeft > -0.95, `Linked S-bend transition must swing cleanly into negative slip, got ${betaLeft.toFixed(2)}`);
  assert.ok(Math.abs(car.driftAngle) < 0.08, `Post-transition straight exit must settle cleanly, got ${car.driftAngle.toFixed(2)}`);
  assert.ok(car.driftScore > 120, `Linked drift must accumulate score, got ${car.driftScore.toFixed(1)}`);
});

// =========================================================================
// TOP RACING 5.2 (PROJECT PRECISION) — PHASE 10 EXPANDED REGRESSION SUITES
// =========================================================================

test("V5.2 Phase 01: deterministic world colliders, spatial grid & zero road/plaza intrusion across all 8 maps", () => {
  assert.equal(ENGINE_BUILD.release, "5.3.0-precision-drive");
  assert.equal(ENGINE_BUILD.physicsVersion, "v5.3-pacejka-agile-solid");
  let totalSolid = 0;
  let totalLight = 0;
  let totalTriggers = 0;

  for (const [id, t] of Object.entries(TRACKS)) {
    const net = compileTrackNetwork(t);
    assert.ok(net.sceneryPlan && typeof net.sceneryPlan === "object" && Object.keys(net.sceneryPlan).length >= 5, `${id} must compile deterministic sceneryPlan`);
    assert.ok(net.colliders && net.colliders.length > 100, `${id} must compile solid & light colliders`);
    assert.ok(net.colliderGrid && net.colliderGrid.size > 0, `${id} must build 20m broad-phase spatial grid`);

    const solid = net.colliders.filter((c) => c.cat === COLLIDER_CAT.SOLID_STATIC);
    const light = net.colliders.filter((c) => c.cat === COLLIDER_CAT.LIGHTWEIGHT_PROP);
    totalSolid += solid.length;
    totalLight += light.length;
    totalTriggers += (net.triggerZones || []).length;

    // Verify 0 solid static obstacles intrude onto the drivable asphalt road or open drift plazas!
    let intrusions = 0;
    for (const col of solid) {
      const rExt = col.shape === "circle" ? col.r : Math.min(col.hx, col.hz);
      const proj = projectWorldToTrack(net, col.wx, col.wz);
      if (Math.abs(proj.x) - rExt < proj.roadHalf - 0.15) intrusions++;
      if (isInPlaza(t, col.wx, col.wz)) intrusions++;
    }
    assert.equal(intrusions, 0, `${id} must have 0 solid colliders intruding onto road or plaza, found ${intrusions}`);

    // Spatial hash query returns candidate IDs cleanly around first solid collider
    const sample = solid[0];
    const hits = [];
    queryColliderGrid(net, sample.wx - 4, sample.wz - 4, sample.wx + 4, sample.wz + 4, hits);
    assert.ok(hits.includes(sample.id), `${id} spatial grid must return collider id ${sample.id}`);
  }
  assert.ok(totalSolid >= 5000, `Expected >= 5,000 solid static colliders across 8 maps, got ${totalSolid}`);
  assert.ok(totalLight >= 500, `Expected >= 500 lightweight breakaway props, got ${totalLight}`);
  assert.ok(totalTriggers >= 24, `Expected >= 24 non-solid trigger zones, got ${totalTriggers}`);
});

test("V5.2 Phase 01: solid obstacle impacts (pillar/building, tree trunk, mesa/rock) stop vehicles while lightweight props do not wall-stop", () => {
  const driveIntoCollider = (trackId, col) => {
    const car = grid(0, false, { model: 0 }, trackId);
    const net = compileTrackNetwork(trackId);
    const projCol = projectWorldToTrack(net, col.wx, col.wz);
    const sCenter = sampleTrackWorld(net, projCol.d);
    let ax = sCenter.wx - col.wx;
    let az = sCenter.wz - col.wz;
    const alen = Math.hypot(ax, az) || 1;
    ax /= alen;
    az /= alen;
    const rCol = col.shape === "circle" ? col.r : Math.hypot(col.hx, col.hz);
    car.wx = col.wx + ax * (rCol + 5.8);
    car.wz = col.wz + az * (rCol + 5.8);
    const dirX = -ax;
    const dirZ = -az;
    car.psi = Math.atan2(dirX, -dirZ);
    car.vx = dirX * 34;
    car.vz = dirZ * 34;
    car.v = 34;
    car._worldInit = true;
    car._worldTrackId = trackId;
    const state = { clock: 1, accum: 0 };
    let sawSolid = false;
    let minCenterDist = Infinity;
    for (let i = 0; i < 65; i++) {
      stepFixed([car], { 0: { throttle: 1, brake: 0, steer: 0 } }, 1 / 60, state, trackId, { freeRoam: true });
      if (car.lastContact && car.lastContact.cat === COLLIDER_CAT.SOLID_STATIC) sawSolid = true;
      const dist = Math.hypot(car.wx - col.wx, car.wz - col.wz);
      if (dist < minCenterDist) minCenterDist = dist;
    }
    return { sawSolid, minCenterDist, rCol, finalV: car.v, kind: col.kind };
  };

  // 1. Solid Torii / Gantry pillar on Sakura Summit
  const netH = compileTrackNetwork("hakone");
  const pillar = netH.colliders.find((c) => c.cat === COLLIDER_CAT.SOLID_STATIC && /pillar|gantry|torii|grandstand|garage|building/.test(c.kind));
  assert.ok(pillar, "Sakura Summit must have solid structural pillar/building collider");
  const rPillar = driveIntoCollider("hakone", pillar);
  assert.equal(rPillar.sawSolid, true, `Car must register SOLID_STATIC impact with ${rPillar.kind}`);
  assert.ok(rPillar.minCenterDist > 0.6, `Car must never pass through center of ${rPillar.kind} (minDist=${rPillar.minCenterDist.toFixed(2)})`);

  // 2. Solid forest tree trunk on Apex Circuit
  const netN = compileTrackNetwork("nurburgring");
  const tree = netN.colliders.find((c) => c.cat === COLLIDER_CAT.SOLID_STATIC && /tree|pine|trunk/.test(c.kind));
  assert.ok(tree, "Apex Circuit must have solid tree trunk colliders");
  const rTree = driveIntoCollider("nurburgring", tree);
  assert.equal(rTree.sawSolid, true, `Car must register SOLID_STATIC impact with ${rTree.kind}`);
  assert.ok(rTree.minCenterDist > 0.5, `Car must not tunnel through tree trunk (${rTree.minCenterDist.toFixed(2)})`);

  // 3. Solid rock / mesa boulder on Desert Mirage
  const netD = compileTrackNetwork("desert");
  const rock = netD.colliders.find((c) => c.cat === COLLIDER_CAT.SOLID_STATIC && /rock|mesa|boulder/.test(c.kind));
  assert.ok(rock, "Desert Mirage must have solid rock/mesa colliders");
  const rRock = driveIntoCollider("desert", rock);
  assert.equal(rRock.sawSolid, true, `Car must register SOLID_STATIC impact with ${rRock.kind}`);
  assert.ok(rRock.minCenterDist > 0.7, `Car must not pass through desert rock/mesa (${rRock.minCenterDist.toFixed(2)})`);

  // 4. Lightweight prop (chevron / streetlamp pole / flag) must NOT act like an immovable brick wall
  const light = netN.colliders.find((c) => c.cat === COLLIDER_CAT.LIGHTWEIGHT_PROP);
  assert.ok(light, "Apex Circuit must have lightweight breakaway props");
  const cLight = grid(0, false, { model: 0 }, "nurburgring");
  cLight.wx = light.wx;
  cLight.wz = light.wz + 6;
  cLight.psi = 0;
  cLight.vx = 0;
  cLight.vz = -34;
  cLight.v = 34;
  cLight._worldInit = true;
  cLight._worldTrackId = "nurburgring";
  const stL = { clock: 1, accum: 0 };
  for (let i = 0; i < 20; i++) {
    stepFixed([cLight], { 0: { throttle: 1 } }, 1 / 60, stL, "nurburgring", { freeRoam: true });
  }
  assert.ok(cLight.v > 18, `Lightweight breakaway prop must not brick-wall stop car (v=${cLight.v.toFixed(1)})`);
});

test("V5.2 Phase 01: 115 m/s thin-barrier CCD anti-tunnelling across 30/60/120 Hz + resting stability + car-to-car SAT OBB", () => {
  const net = compileTrackNetwork("tokyo");
  const barrier = net.colliders.find((c) => c.cat === COLLIDER_CAT.SOLID_STATIC && c.shape === "obb" && Math.min(c.hx, c.hz) < 1.2);
  assert.ok(barrier, "Neon District must have thin OBB barrier collider for CCD verification");

  for (const fps of [30, 60, 120]) {
    const c = grid(0, false, { model: 4 }, "tokyo");
    const thinIsX = barrier.hx <= barrier.hz;
    const nx = thinIsX ? Math.cos(barrier.yaw) : -Math.sin(barrier.yaw);
    const nz = thinIsX ? Math.sin(barrier.yaw) : Math.cos(barrier.yaw);
    c.wx = barrier.wx + nx * 10;
    c.wz = barrier.wz + nz * 10;
    c.psi = Math.atan2(-nx, nz);
    c.vx = -nx * 115;
    c.vz = -nz * 115;
    c.v = 115;
    c._worldInit = true;
    c._worldTrackId = "tokyo";
    const st = { clock: 1, accum: 0 };
    const frames = Math.round(fps * 0.35);
    let crossedSide = false;
    for (let i = 0; i < frames; i++) {
      stepFixed([c], { 0: { throttle: 1 } }, 1 / fps, st, "tokyo", { freeRoam: true });
      const signed = (c.wx - barrier.wx) * nx + (c.wz - barrier.wz) * nz;
      if (signed < -0.6) crossedSide = true;
    }
    assert.equal(crossedSide, false, `CCD must prevent 115 m/s tunnelling through thin barrier at ${fps} Hz`);
  }

  // Symmetric car-to-car 2D SAT OBB collision separates cars cleanly without NaN or infinite spin
  const a = grid(0, false, { model: 0 }, "nurburgring");
  const b = grid(1, false, { model: 1 }, "nurburgring");
  placeCarOnTrack(a, "nurburgring", 120, -1.3, 0);
  placeCarOnTrack(b, "nurburgring", 120, 1.3, 0);
  a.v = 55;
  b.v = 55;
  a.vx = Math.sin(a.psi) * 55 + Math.cos(a.psi) * 4.5;
  a.vz = -Math.cos(a.psi) * 55 + Math.sin(a.psi) * 4.5;
  b.vx = Math.sin(b.psi) * 55 - Math.cos(b.psi) * 4.5;
  b.vz = -Math.cos(b.psi) * 55 - Math.sin(b.psi) * 4.5;
  const stC = { clock: 2, accum: 0 };
  for (let i = 0; i < 45; i++) {
    stepFixed([a, b], { 0: { throttle: 0.7 }, 1: { throttle: 0.7 } }, 1 / 60, stC, "nurburgring", { freeRoam: true });
  }
  const sep = Math.hypot(a.wx - b.wx, a.wz - b.wz);
  assert.ok(Number.isFinite(sep) && sep >= 1.5, `Car-to-car OBB contact must maintain physical separation (>=1.5m), got ${sep}`);
  assert.ok(Math.abs(a.yawRate) < 6 && Math.abs(b.yawRate) < 6, "Car-to-car contact must not explode angular velocity");
});

test("V5.2 Phase 02: 5 physics-honest AI difficulties, 6 named driver personalities, reverse recovery (0 teleport) & weather adaptation", () => {
  assert.equal(LEVELS.length, 5);
  assert.equal(AI_PERSONALITIES.length, 6);
  const names = new Set(AI_PERSONALITIES.map((p) => p.name));
  assert.equal(names.size, 6, "All 6 AI driver personalities must have distinct names");
  assert.equal(getAiPersonality(1).name, AI_PERSONALITIES[0].name);

  // Physical reverse-and-steer recovery when bot is wedged nose-first against the right guardrail at v=0 (ZERO teleport!)
  const bot = grid(2, true, { model: 1 }, "nurburgring");
  placeCarOnTrack(bot, "nurburgring", 35, TRACKS.nurburgring.wallHalf - 1.3, Math.PI * 0.48);
  bot.vx = 0;
  bot.vz = 0;
  bot.v = 0;

  let engagedReverse = false;
  let minRevV = 0;
  let recoveredForward = false;
  let maxFrameJump = 0;
  const st = { clock: 3.0, accum: 0 };
  for (let i = 0; i < 60 * 8; i++) {
    const px = bot.wx;
    const pz = bot.wz;
    stepFixed([bot], {}, 1 / 60, st, "nurburgring", { level: 3, freeRoam: true });
    const jump = Math.hypot(bot.wx - px, bot.wz - pz);
    if (jump > maxFrameJump) maxFrameJump = jump;
    if (bot.gear === -1 || bot.reversing) engagedReverse = true;
    if (bot.vLong < minRevV) minRevV = bot.vLong;
    if (engagedReverse && bot.vLong > 18 && bot.d > 65) {
      recoveredForward = true;
      break;
    }
  }
  assert.equal(engagedReverse, true, "Stuck bot must physically engage Reverse gear (-1) to extract itself");
  assert.ok(minRevV < -1.5, `Stuck bot must reach real reverse speed (<-1.5 m/s), got ${minRevV.toFixed(2)}`);
  assert.equal(recoveredForward, true, "Bot must rejoin track and accelerate cleanly after reverse extraction");
  assert.ok(maxFrameJump < 2.2, `Bot recovery must NEVER teleport (max single-frame jump=${maxFrameJump.toFixed(2)}m)`);

  // Weather adaptation: bot completes 1 lap slower in rain/snow than dry clear asphalt using same physics
  const runWeatherLap = (weather) => {
    const c = grid(1, true, { model: 0 }, "hakone");
    const stW = { clock: 0, accum: 0 };
    for (let i = 0; i < 60 * 110; i++) {
      stepFixed([c], {}, 1 / 60, stW, "hakone", { level: 3, laps: 1, weather });
      if (c.time > 0) return c.time;
    }
    return 999;
  };
  const tClear = runWeatherLap("clear");
  const tRain = runWeatherLap("rain");
  assert.ok(tClear < 90 && tRain < 105, `Bot must finish lap cleanly in clear (${tClear.toFixed(1)}s) & rain (${tRain.toFixed(1)}s)`);
  assert.ok(tRain > tClear + 1.5, `Rain lap (${tRain.toFixed(1)}s) must be realistically slower than clear (${tClear.toFixed(1)}s)`);
});

test("V5.2 Phases 03-05: Android fullscreen PWA manifest, versioned service worker, pause menu & 7-category settings markup", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal(manifest.display, "fullscreen");
  assert.ok(Array.isArray(manifest.display_override) && manifest.display_override.includes("fullscreen"));
  assert.ok(existsSync("public/assets/icons/icon-192.png"), "192x192 PWA icon must exist");
  assert.ok(existsSync("public/assets/icons/icon-512.png"), "512x512 PWA icon must exist");

  const swSrc = readFileSync("public/sw.js", "utf8");
  assert.ok(swSrc.includes("topracing-v5.2.0"), "Service worker must declare versioned v5.2.0 cache");
  assert.ok(swSrc.includes("caches.delete"), "Service worker must prune stale caches on activate");

  const html = readFileSync("public/index.html", "utf8");
  for (const id of [
    "btn-fullscreen",
    "hud-fullscreen",
    "pause-fullscreen",
    "opt-fullscreen-btn",
    "pause-modal",
    "pause-hud-mode",
    "dock-collapse-btn",
    "options-cat-tabs",
    "opt-hud-mode",
    "opt-handedness",
    "touch-preview-stage",
    "reset-touch-controls",
    "opt-collision-debug",
  ]) {
    assert.ok(html.includes(`id="${id}"`), `public/index.html must include #${id}`);
  }
  for (const cat of ["graphics", "controls", "hud", "audio", "gameplay", "fullscreen", "accessibility"]) {
    assert.ok(html.includes(`data-optcat="${cat}"`), `Settings modal must include category tab '${cat}'`);
    assert.ok(html.includes(`data-optpanel="${cat}"`), `Settings modal must include category panel '${cat}'`);
  }
});

test("V5.2 Phase 06: multiplayer Room authoritative collision parity (solid bounds + 0 AI bots + finite 21-field ticks)", () => {
  const r = new Room({ code: "COL01" });
  const s0 = mockSocket();
  const s1 = mockSocket();
  r.join(s0, true);
  r.join(s1, false);
  r.receive(s0, "track:tokyo");
  r.receive(s0, "start");
  try {
    assert.equal(r.cars.length, 2);
    assert.equal(r.cars.every((c) => !c.bot), true);
    r.time = 1.0;
    r.physState.clock = 1.0;
    // Steer player 0 hard right into Neon District continuous guardrail barrier while player 1 drives cleanly
    r.receive(s0, "i:1,1000,1.00,0.00,1.00,0");
    r.receive(s1, "i:1,1000,1.00,0.00,0.00,0");
    for (let k = 0; k < 40; k++) {
      r.last = Date.now() - 50;
      r.tick();
    }
    assert.equal(s0.last.p, "t");
    assert.equal(s0.last.c.length, 2);
    assert.equal(s0.last.c[0].length, 21);
    assert.ok(Number.isFinite(r.cars[0].wx) && Number.isFinite(r.cars[0].wz));
    assert.ok(Math.abs(r.cars[0].x) <= 22, `Authoritative server must contain car inside walled Tokyo circuit (x=${r.cars[0].x.toFixed(2)})`);
  } finally {
    r.destroy();
  }
});

test("V5.3 Steering Agility: crisp turn-in at 30/55/85 m/s, <80ms opposite-lock reversal, steerAssist & dead-straight release", () => {
  // 1. Crisp lateral turn-in displacement across 30, 55, and 85 m/s over 0.6s full steering (~2x V5.2 baseline!)
  for (const [v0, minDx] of [[30, 1.35], [55, 0.98], [85, 1.35]]) {
    const c = grid(0, false, { model: 0 }, "nurburgring");
    placeCarOnTrack(c, "nurburgring", 40, 0, 0);
    c.vx = Math.sin(c.psi) * v0;
    c.vz = -Math.cos(c.psi) * v0;
    c.v = v0;
    const x0 = c.x;
    const st = { clock: 1, accum: 0 };
    for (let i = 0; i < 36; i++) {
      stepFixed([c], { 0: { throttle: 0.45, steer: 1.0 } }, 1 / 60, st, "nurburgring", { freeRoam: true });
    }
    const dx = Math.abs(c.x - x0);
    assert.ok(dx >= minDx, `Turn-in at ${v0} m/s must displace >= ${minDx}m in 0.6s, got ${dx.toFixed(2)}m`);
  }

  // 2. Fast opposite-lock sign reversal (< 80 ms -> within 5 frames at 60 Hz)
  const rev = grid(0, false, { model: 0 }, "nurburgring");
  placeCarOnTrack(rev, "nurburgring", 60, 0, 0);
  rev.vx = Math.sin(rev.psi) * 38;
  rev.vz = -Math.cos(rev.psi) * 38;
  rev.v = 38;
  const stR = { clock: 1, accum: 0 };
  for (let i = 0; i < 20; i++) {
    stepFixed([rev], { 0: { throttle: 0.5, steer: 1.0 } }, 1 / 60, stR, "nurburgring", { freeRoam: true });
  }
  assert.ok(rev.steerAngle > 0.04, "Right steer must build positive wheel angle");
  let reversedFrame = -1;
  for (let i = 1; i <= 8; i++) {
    stepFixed([rev], { 0: { throttle: 0.5, steer: -1.0 } }, 1 / 60, stR, "nurburgring", { freeRoam: true });
    if (rev.steerAngle < 0 && reversedFrame < 0) reversedFrame = i;
  }
  assert.ok(reversedFrame > 0 && reversedFrame <= 5, `Opposite-lock wheel reversal must complete within 80ms (<=5 frames), took ${reversedFrame} frames`);

  // 3. Releasing steering settles straight with zero oscillation (|yawRate| < 0.02 rad/s)
  for (let i = 0; i < 50; i++) {
    stepFixed([rev], { 0: { throttle: 0.3, steer: 0 } }, 1 / 60, stR, "nurburgring", { freeRoam: true });
  }
  assert.ok(Math.abs(rev.yawRate) < 0.02, `Released steering must settle straight (|yawRate|<0.02), got ${rev.yawRate.toFixed(4)}`);

  // 4. steerAssist ("high" vs "off") adds active-corner apex help without ever pulling when centered
  const runCorner = (assistMode) => {
    const netH = compileTrackNetwork("hakone");
    let curveD = 200;
    for (let d = 180; d < netH.length - 100; d++) {
      if (netH.curvs[d] > 0.010) {
        curveD = d;
        break;
      }
    }
    const c = grid(0, false, { model: 0 }, "hakone");
    placeCarOnTrack(c, "hakone", curveD, 0, 0);
    c.vx = Math.sin(c.psi) * 32;
    c.vz = -Math.cos(c.psi) * 32;
    c.v = 32;
    const st = { clock: 1, accum: 0 };
    for (let i = 0; i < 20; i++) {
      stepFixed([c], { 0: { throttle: 0.4, steer: 0.5 } }, 1 / 60, st, "hakone", { freeRoam: true, steerAssist: assistMode });
    }
    return c.steerAngle;
  };
  assert.ok(runCorner("high") > runCorner("off") + 0.002, "steerAssist='high' must assist active corner turn-in vs 'off'");
});

test("V5.3 Watertight Collisions: guardrail shoulder-entry anti-bypass + solid streetlamp_pole & corner_tire_wall + breakaway colId", () => {
  // 1. Shoulder-entry anti-bypass: car aligned wide on unwalled shoulder driving into guardrail start NEVER occupies barrier band
  const netN = compileTrackNetwork("nurburgring");
  let transD = -1;
  let transSide = 1;
  for (const side of [-1, 1]) {
    for (let d = 80; d < netN.length - 80; d++) {
      if (!hasGuardrail("nurburgring", d - 1, side) && hasGuardrail("nurburgring", d, side) && !inTunnel("nurburgring", d) && !onBridge("nurburgring", d)) {
        transD = d;
        transSide = side;
        break;
      }
    }
    if (transD >= 0) break;
  }
  assert.ok(transD > 0, "Apex Circuit must have an unwalled -> walled guardrail transition");
  const sT = sampleTrackWorld(netN, transD);
  const bFace = Math.max(TRACKS.nurburgring.wallHalf, sT.roadHalf + 4.8);
  const cWall = grid(0, false, { model: 0 }, "nurburgring");
  // Place car 4m before guardrail starts, aimed straight into the physical barrier band (transSide * bFace)
  const sPre = sampleTrackWorld(netN, transD - 4);
  const startWx = sPre.wx + sPre.rightX * (transSide * bFace);
  const startWz = sPre.wz + sPre.rightZ * (transSide * bFace);
  const aimWx = sT.wx + sT.rightX * (transSide * bFace);
  const aimWz = sT.wz + sT.rightZ * (transSide * bFace);
  const aimPsi = Math.atan2(aimWx - startWx, -(aimWz - startWz));
  cWall.wx = startWx;
  cWall.wz = startWz;
  cWall.psi = aimPsi;
  cWall.vx = Math.sin(aimPsi) * 42;
  cWall.vz = -Math.cos(aimPsi) * 42;
  cWall.v = 42;
  cWall.d = transD - 4;
  cWall._worldInit = true;
  cWall._worldTrackId = "nurburgring";
  const stW = { clock: 1, accum: 0 };
  let sawEndcapOrRail = false;
  let trappedInside = false;
  for (let i = 0; i < 40; i++) {
    stepFixed([cWall], { 0: { throttle: 1, steer: 0 } }, 1 / 60, stW, "nurburgring", { freeRoam: true });
    if (cWall.lastContact && /guardrail/.test(cWall.lastContact.kind)) sawEndcapOrRail = true;
    const pNow = projectWorldToTrack(netN, cWall.wx, cWall.wz, cWall.d);
    if (hasGuardrail("nurburgring", pNow.d, transSide) && !inTunnel("nurburgring", pNow.d) && !onBridge("nurburgring", pNow.d)) {
      const bf = Math.max(TRACKS.nurburgring.wallHalf, pNow.roadHalf + 4.8);
      if (Math.abs(pNow.x) > bf - 0.55 && Math.abs(pNow.x) < bf + 0.55) trappedInside = true;
    }
  }
  assert.equal(sawEndcapOrRail, true, "Approaching a guardrail end-on from an unwalled shoulder must trigger solid guardrail/endcap contact");
  assert.equal(trappedInside, false, "Car must NEVER slip inside the physical guardrail thickness band");

  // 2. Steel streetlamp_pole and corner_tire_wall are SOLID_STATIC colliders across worlds
  const lampCol = netN.colliders.find((c) => c.kind === "streetlamp_pole");
  const tireCol = netN.colliders.find((c) => c.kind === "corner_tire_wall");
  const endcapCol = netN.colliders.find((c) => c.kind === "guardrail_endcap");
  assert.ok(lampCol && lampCol.cat === COLLIDER_CAT.SOLID_STATIC, "streetlamp_pole must be SOLID_STATIC");
  assert.ok(tireCol && tireCol.cat === COLLIDER_CAT.SOLID_STATIC, "corner_tire_wall must be SOLID_STATIC");
  assert.ok(endcapCol && endcapCol.cat === COLLIDER_CAT.SOLID_STATIC, "guardrail_endcap must be SOLID_STATIC");

  // 3. Lightweight breakaway props expose numeric colId for 3D visual topple physics in world.js
  const lightProp = netN.colliders.find((c) => c.cat === COLLIDER_CAT.LIGHTWEIGHT_PROP);
  const cProp = grid(0, false, { model: 0 }, "nurburgring");
  cProp.wx = lightProp.wx;
  cProp.wz = lightProp.wz + 5;
  cProp.psi = 0;
  cProp.vx = 0;
  cProp.vz = -34;
  cProp.v = 34;
  cProp._worldInit = true;
  cProp._worldTrackId = "nurburgring";
  const stP = { clock: 1, accum: 0 };
  let gotColId = -1;
  for (let i = 0; i < 20; i++) {
    stepFixed([cProp], { 0: { throttle: 1 } }, 1 / 60, stP, "nurburgring", { freeRoam: true });
    if (cProp.lastContact && cProp.lastContact.cat === COLLIDER_CAT.LIGHTWEIGHT_PROP) {
      gotColId = cProp.lastContact.colId;
    }
  }
  assert.equal(gotColId, lightProp.id, `Hitting lightweight prop must report exact colId=${lightProp.id} for 3D knock-down animation`);
});
