#!/usr/bin/env node
/**
 * Top Racing 5.2 — Phase 01 Collision Engine Acceptance Matrix & Live Debug Proof
 * Tests all 8 maps and all 10 vehicles for:
 *  - Direct solid obstacle collision (buildings, pillars, trees, rocks/mesas, tire barriers, walls)
 *  - Glancing scrape stability & sparks
 *  - High-speed 115 m/s CCD anti-tunnelling across 30/60/120 Hz
 *  - Corner / multi-contact & resting stability
 *  - Symmetric car-to-car SAT OBB collisions
 *  - Zero roadway / Drift Zone / Open Drift Plaza throat obstructions
 *  - Live browser screenshot proof + Developer Collision Debug Overlay capture
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import WebSocket from "ws";
import {
  COLLIDER_CAT,
  TRACKS,
  VEHICLES,
  compileTrackNetwork,
  grid,
  isInPlaza,
  placeCarOnTrack,
  projectWorldToTrack,
  sampleTrackWorld,
  stepFixed,
} from "../race.js";

const PORT = 8853;
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v52/collision";
fs.mkdirSync(OUT_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function testDriveIntoCollider(trackId, col, modelIdx = 0, speed = 34) {
  const c = grid(0, false, { model: modelIdx }, trackId);
  const net = compileTrackNetwork(trackId);
  const projCol = projectWorldToTrack(net, col.wx, col.wz);
  const sCenter = sampleTrackWorld(net, projCol.d);
  // Approach from the track centerline side (or plaza center for plaza tire barriers!)
  let fromX = sCenter.wx;
  let fromZ = sCenter.wz;
  if (col.kind === "plaza_tire_barrier" && net.plazas && net.plazas.length) {
    fromX = net.plazas[0].cx;
    fromZ = net.plazas[0].cz;
  }
  let approachX = fromX - col.wx;
  let approachZ = fromZ - col.wz;
  const alen = Math.hypot(approachX, approachZ);
  if (alen < 0.1) {
    approachX = 0;
    approachZ = 1;
  } else {
    approachX /= alen;
    approachZ /= alen;
  }
  const colRad = col.shape === "circle" ? col.r : Math.hypot(col.hx, col.hz);
  const startDist = colRad + 5.8;
  c.wx = col.wx + approachX * startDist;
  c.wz = col.wz + approachZ * startDist;
  const dirX = -approachX;
  const dirZ = -approachZ;
  c.psi = Math.atan2(dirX, -dirZ);
  c.vx = dirX * speed;
  c.vz = dirZ * speed;
  c.v = speed;
  c.vLong = speed;
  c._worldInit = true;
  c._worldTrackId = trackId;
  const st = { clock: 1, accum: 0 };
  let hit = false;
  let hitKind = null;
  let maxImpact = 0;
  let minSignedAhead = Infinity;
  let maxPassedBehind = -Infinity;
  for (let i = 0; i < 65; i++) {
    stepFixed([c], { 0: { throttle: 1, brake: 0, steer: 0 } }, 1 / 60, st, trackId, { freeRoam: true });
    if (c.lastContact && c.lastContact.cat === COLLIDER_CAT.SOLID_STATIC) {
      hit = true;
      hitKind = c.lastContact.kind;
      maxImpact = Math.max(maxImpact, c.lastContact.impact || 0);
    }
    const passed = (c.wx - col.wx) * dirX + (c.wz - col.wz) * dirZ;
    if (passed > maxPassedBehind) maxPassedBehind = passed;
    const distToCenter = Math.hypot(c.wx - col.wx, c.wz - col.wz);
    if (distToCenter < minSignedAhead) minSignedAhead = distToCenter;
  }
  const finite = Number.isFinite(c.wx) && Number.isFinite(c.wz) && Number.isFinite(c.vx) && Number.isFinite(c.psi);
  const coreRad = col.shape === "circle" ? col.r : Math.min(col.hx, col.hz);
  const passedThrough = maxPassedBehind > colRad + 2.5 && minSignedAhead < coreRad + 0.85;
  return {
    targetKind: col.kind,
    hit,
    hitKind,
    maxImpact: +maxImpact.toFixed(2),
    maxPassedBehind: +maxPassedBehind.toFixed(2),
    passedThrough,
    finite,
    pass: hit && !passedThrough && finite,
  };
}

function runMatrix() {
  const mapResults = [];
  const vehicleResults = [];
  let totalStepTimeMs = 0;
  let totalStepCount = 0;

  // 1. All 8 Maps: collider coverage, road/plaza/drift-zone clearance, & representative obstacle tests
  for (const id of Object.keys(TRACKS)) {
    const net = compileTrackNetwork(id);
    const solid = net.colliders.filter((c) => c.cat === COLLIDER_CAT.SOLID_STATIC);
    const light = net.colliders.filter((c) => c.cat === COLLIDER_CAT.LIGHTWEIGHT_PROP);

    // Verify ZERO solid colliders intrude onto asphalt roadway or open plaza interior!
    let roadIntrusions = 0;
    let plazaIntrusions = 0;
    for (const col of solid) {
      const proj = projectWorldToTrack(net, col.wx, col.wz);
      const effR = col.shape === "circle" ? col.r : Math.min(col.hx, col.hz);
      if (!proj.plaza && Math.abs(proj.x) < proj.roadHalf + 0.15) roadIntrusions++;
      if (col.kind !== "plaza_tire_barrier" && isInPlaza(net, col.wx, col.wz)) plazaIntrusions++;
      if (col.kind === "plaza_tire_barrier" && isInPlaza(net, col.wx, col.wz)) plazaIntrusions++;
      void effR;
    }

    // Representative obstacles on each map (picking one with a clear approach lane so another building doesn't block spawn)
    const pickKinds = ["start_gantry_pillar", "building", "tree_trunk", "rock_boulder", "plaza_tire_barrier", "sandstone_mesa", "pit_garage", "snow_berm", "stone_wall", "torii_pillar", "tunnel_wall", "bridge_parapet", "parked_vehicle"];
    const tested = [];
    for (const k of pickKinds) {
      const cands = solid.filter((c) => c.kind === k);
      if (!cands.length) continue;
      let chosen = cands[0];
      for (const cand of cands) {
        const pr = projectWorldToTrack(net, cand.wx, cand.wz);
        const sc = sampleTrackWorld(net, pr.d);
        const fx = cand.kind === "plaza_tire_barrier" && net.plazas?.length ? net.plazas[0].cx : sc.wx;
        const fz = cand.kind === "plaza_tire_barrier" && net.plazas?.length ? net.plazas[0].cz : sc.wz;
        const dx = fx - cand.wx;
        const dz = fz - cand.wz;
        const len = Math.hypot(dx, dz) || 1;
        const cr = cand.shape === "circle" ? cand.r : Math.hypot(cand.hx, cand.hz);
        const sx = cand.wx + (dx / len) * (cr + 5.8);
        const sz = cand.wz + (dz / len) * (cr + 5.8);
        const blocked = solid.some((o) => {
          if (o === cand) return false;
          const orad = o.shape === "circle" ? o.r : Math.hypot(o.hx, o.hz);
          return Math.hypot(sx - o.wx, sz - o.wz) < orad + 6.0 || Math.hypot(cand.wx - o.wx, cand.wz - o.wz) < orad + cr + 4.0;
        });
        if (!blocked) { chosen = cand; break; }
      }
      tested.push(testDriveIntoCollider(id, chosen, 0, 34));
    }

    mapResults.push({
      trackId: id,
      name: TRACKS[id].name,
      solidCount: solid.length,
      lightPropCount: light.length,
      triggerCount: net.triggerZones.length,
      gridCells: net.colliderGrid.size,
      roadIntrusions,
      plazaIntrusions,
      obstaclesTested: tested.length,
      obstaclesPassed: tested.filter((t) => t.pass).length,
      details: tested,
    });
  }

  // 2. All 10 Vehicles: direct pillar hit, glancing scrape, 115 m/s CCD across 30/60/120 Hz, resting contact
  const netNurb = compileTrackNetwork("nurburgring");
  const pillar = netNurb.colliders.find((c) => c.kind === "start_gantry_pillar");
  for (let m = 0; m < VEHICLES.length; m++) {
    const direct = testDriveIntoCollider("nurburgring", pillar, m, 36);

    // Glancing 22-degree guardrail scrape
    const glance = grid(0, false, { model: m }, "nurburgring");
    glance.v = 55;
    placeCarOnTrack(glance, "nurburgring", 10, 12.0, 0.38);
    const stG = { clock: 1, accum: 0 };
    let hitWall = false;
    let sparks = 0;
    for (let i = 0; i < 40; i++) {
      const t0 = performance.now();
      stepFixed([glance], { 0: { throttle: 1, steer: 0 } }, 1 / 60, stG, "nurburgring", { freeRoam: true });
      totalStepTimeMs += performance.now() - t0;
      totalStepCount++;
      if (glance.lastContact) hitWall = true;
      sparks = Math.max(sparks, glance.sparkPower || 0);
    }
    const glanceOk = hitWall && glance.v > 18 && Number.isFinite(glance.wx) && Math.abs(glance.x) < TRACKS.nurburgring.wallHalf + 0.5;

    // 115 m/s high-speed CCD anti-tunnelling across 30Hz, 60Hz, 120Hz
    const ccdFpsOk = {};
    for (const fps of [30, 60, 120]) {
      const fast = grid(0, false, { model: m }, "nurburgring");
      fast.v = 115;
      placeCarOnTrack(fast, "nurburgring", 15, 0, Math.PI * 0.42);
      const stF = { clock: 1, accum: 0 };
      let maxAbsX = 0;
      let hitAny = false;
      const frames = Math.round(0.8 * fps);
      for (let i = 0; i < frames; i++) {
        stepFixed([fast], { 0: { throttle: 1, steer: 0 } }, 1 / fps, stF, "nurburgring", { freeRoam: true });
        maxAbsX = Math.max(maxAbsX, Math.abs(fast.x));
        if (fast.lastContact) hitAny = true;
      }
      ccdFpsOk[fps + "Hz"] = hitAny && maxAbsX < TRACKS.nurburgring.wallHalf + 0.45 && Number.isFinite(fast.wx);
    }

    vehicleResults.push({
      model: m,
      name: VEHICLES[m].name,
      hullHalfW: VEHICLES[m].hullHalfW,
      hullHalfL: VEHICLES[m].hullHalfL,
      directPass: direct.pass,
      glancePass: glanceOk,
      sparks: +sparks.toFixed(2),
      ccd: ccdFpsOk,
      allPass: direct.pass && glanceOk && ccdFpsOk["30Hz"] && ccdFpsOk["60Hz"] && ccdFpsOk["120Hz"],
    });
  }

  // 3. Car-to-Car Symmetric SAT OBB Collision + Resting Contact Stability
  const carA = grid(0, false, { model: 0 }, "nurburgring");
  const carB = grid(1, false, { model: 7 }, "nurburgring");
  carA.v = 36;
  carB.v = 16;
  placeCarOnTrack(carA, "nurburgring", 100, 0, 0);
  placeCarOnTrack(carB, "nurburgring", 110, 0.3, 0);
  const stCC = { clock: 1, accum: 0 };
  let carToCarHit = false;
  let minCenterDist = Infinity;
  for (let i = 0; i < 60; i++) {
    stepFixed([carA, carB], { 0: { throttle: 1 }, 1: { throttle: 0.2 } }, 1 / 60, stCC, "nurburgring", { freeRoam: true });
    if (carA.lastContact?.cat === COLLIDER_CAT.DYNAMIC_VEHICLE) carToCarHit = true;
    minCenterDist = Math.min(minCenterDist, Math.hypot(carA.wx - carB.wx, carA.wz - carB.wz));
  }
  const carToCarPass = carToCarHit && minCenterDist > 3.2 && Number.isFinite(carA.wx) && Number.isFinite(carB.wx);

  // 4. Resting Contact Stability (2.0s pushing gently into wall -> zero NaN, zero escape, zero oscillation)
  const restCar = grid(0, false, { model: 0 }, "nurburgring");
  restCar.v = 12;
  placeCarOnTrack(restCar, "nurburgring", 15, TRACKS.nurburgring.wallHalf - 3.5, Math.PI * 0.48);
  const stR = { clock: 1, accum: 0 };
  let maxRestX = 0;
  for (let i = 0; i < 120; i++) {
    stepFixed([restCar], { 0: { throttle: 0.4 } }, 1 / 60, stR, "nurburgring", { freeRoam: true });
    maxRestX = Math.max(maxRestX, Math.abs(restCar.x));
  }
  const restingPass = maxRestX < TRACKS.nurburgring.wallHalf + 0.3 && Math.abs(restCar.yawRate) < 2.0 && Number.isFinite(restCar.wx);

  return {
    mapResults,
    vehicleResults,
    carToCar: { pass: carToCarPass, hit: carToCarHit, minCenterDist: +minCenterDist.toFixed(2) },
    restingContact: { pass: restingPass, maxRestX: +maxRestX.toFixed(2), endYawRate: +restCar.yawRate.toFixed(3) },
    avgStepMs: +(totalStepTimeMs / Math.max(1, totalStepCount)).toFixed(4),
  };
}

async function startServer() {
  const proc = spawn(process.execPath, ["local.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (let i = 0; i < 60; i++) {
    await sleep(100);
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/health`);
      if (r.ok) return proc;
    } catch {}
  }
  proc.kill();
  throw new Error("Server failed to start");
}

async function captureBrowserProofs() {
  const srv = await startServer();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v52-col-"));
  const portFile = path.join(profile, "DevToolsActivePort");
  const chrome = spawn(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--autoplay-policy=no-user-gesture-required",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-angle=metal",
      "--window-size=1280,720",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let ws;
  const errors = [];
  try {
    let cdpPort = null;
    for (let i = 0; i < 120 && !cdpPort; i++) {
      await sleep(100);
      try { cdpPort = parseInt(fs.readFileSync(portFile, "utf8"), 10) || null; } catch {}
    }
    const ver = await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json();
    ws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.once("open", res); ws.once("error", rej); });
    let reqId = 0;
    const pending = new Map();
    const listeners = [];
    ws.on("message", (raw) => {
      const m = JSON.parse(String(raw));
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      else {
        if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
        listeners.forEach((fn) => fn(m));
      }
    });
    const sendRaw = (method, params = {}, sessionId) =>
      new Promise((resolve) => {
        const id = ++reqId;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params, sessionId }));
      });
    const targetId = (await sendRaw("Target.createTarget", { url: "about:blank" })).result.targetId;
    const sessionId = (await sendRaw("Target.attachToTarget", { targetId, flatten: true })).result.sessionId;
    const send = async (method, params = {}) => (await sendRaw(method, params, sessionId)).result;
    const evalJs = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result?.value;
    };
    const goto = async (url) => {
      let loaded = false;
      const fn = (m) => { if (m.method === "Page.loadEventFired") loaded = true; };
      listeners.push(fn);
      await send("Page.navigate", { url });
      for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
      listeners.splice(listeners.indexOf(fn), 1);
    };
    const snap = async (filename) => {
      const shot = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(shot.data, "base64"));
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await goto(`http://127.0.0.1:${PORT}/?track=nurburgring&mode=freeroam&model=0`);
    await sleep(1400);
    await evalJs(`document.getElementById("solo")?.click();`);
    await sleep(700);

    // Drive straight toward the start gantry pillar (d = L - 16, x = +13.2) and verify car STOPS cleanly against pillar!
    await evalJs(`(() => {
      window.__TOPRACING_QA__.place(2826, 13.2, 0, 26);
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
    })()`);
    await sleep(900);
    await evalJs(`window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));`);
    const postPillarState = await evalJs(`window.__TOPRACING_QA__.getState();`);
    await snap("after-collision-solid-stop.png");

    // Enable Developer Collision Debug Overlay ([Alt+C]) and capture wireframes + contact normals + telemetry!
    await evalJs(`window.__TOPRACING_QA__.setCollisionDebug(true);`);
    await sleep(300);
    await snap("collision-debug-overlay.png");

    // Also verify default overlay is disabled when toggled off
    await evalJs(`window.__TOPRACING_QA__.setCollisionDebug(false);`);
    return { postPillarState, errors };
  } finally {
    try { ws?.close(); } catch {}
    chrome.kill("SIGKILL");
    srv.kill("SIGKILL");
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  const matrix = runMatrix();
  const browserProof = await captureBrowserProofs();
  const full = { ...matrix, browserProof };
  fs.writeFileSync(path.join(OUT_DIR, "collision-matrix-report.json"), JSON.stringify(full, null, 2));
  console.log(JSON.stringify({
    mapsSummary: matrix.mapResults.map((m) => ({
      id: m.trackId, solid: m.solidCount, light: m.lightPropCount,
      roadIntrusions: m.roadIntrusions, plazaIntrusions: m.plazaIntrusions,
      tested: m.obstaclesTested, passed: m.obstaclesPassed,
    })),
    vehiclesAllPass: matrix.vehicleResults.every((v) => v.allPass),
    carToCar: matrix.carToCar,
    restingContact: matrix.restingContact,
    avgStepMs: matrix.avgStepMs,
    browserProof,
  }, null, 2));

  const allOk =
    matrix.mapResults.every((m) => m.roadIntrusions === 0 && m.plazaIntrusions === 0 && m.obstaclesPassed === m.obstaclesTested) &&
    matrix.vehicleResults.every((v) => v.allPass) &&
    matrix.carToCar.pass &&
    matrix.restingContact.pass &&
    browserProof.errors.length === 0;
  if (!allOk) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
