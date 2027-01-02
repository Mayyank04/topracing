#!/usr/bin/env node
/**
 * Top Racing — Phase 06 Multiplayer Latency, Jitter, Packet-Loss, Concurrency & Reconnect Benchmark
 * Spawns local.js and drives real WebSocket clients through an in-process RTT/jitter/loss proxy.
 */
import { spawn } from "node:child_process";
import WebSocket from "ws";
import { TRACKS, grid, step, stepFixed } from "../race.js";

const PORT = Number(process.env.NET_BENCH_PORT || 8891);
const BASE_HTTP = `http://127.0.0.1:${PORT}`;
const BASE_WS = `ws://127.0.0.1:${PORT}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pct(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return Number(s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))].toFixed(3));
}

async function startServer() {
  const proc = spawn(process.execPath, ["local.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(PORT) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let ready = false;
  proc.stdout.on("data", (d) => {
    if (String(d).includes("running at")) ready = true;
  });
  for (let i = 0; i < 60 && !ready; i++) {
    await sleep(80);
    try {
      const r = await fetch(`${BASE_HTTP}/health`);
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {}
  }
  if (!ready) {
    proc.kill("SIGKILL");
    throw new Error("local.js failed to start for net-bench");
  }
  return proc;
}

function createImpairedClient(url, { rttMs = 50, jitterMs = 0, lossRate = 0, inputHz = 30 } = {}) {
  const oneWay = rttMs / 2;
  const ws = new WebSocket(url);
  const client = {
    ws,
    id: null,
    reconnectToken: "",
    phase: "lobby",
    trackId: "nurburgring",
    weather: "clear",
    cars: [],
    clock: -3,
    physState: { clock: -3, accum: 0 },
    inputSeq: 0,
    inputHistory: [],
    bytesSent: 0,
    bytesRecv: 0,
    ticksRecv: 0,
    reconErrorsM: [],
    openPromise: null,
    closed: false,
    timers: new Set(),
    sendRaw(str) {
      if (this.closed || ws.readyState !== 1) return;
      const isData = str.startsWith("i:");
      if (isData && lossRate > 0 && Math.random() < lossRate) return;
      this.bytesSent += Buffer.byteLength(str);
      const delay = isData
        ? Math.max(0, oneWay + (Math.random() - 0.5) * jitterMs)
        : Math.max(0, oneWay * 0.5);
      if (delay <= 1) {
        if (ws.readyState === 1) ws.send(str);
      } else {
        const t = setTimeout(() => {
          this.timers.delete(t);
          if (!this.closed && ws.readyState === 1) ws.send(str);
        }, delay);
        this.timers.add(t);
      }
    },
    sendInput(ctrl) {
      if (this.closed || ws.readyState !== 1) return;
      this.inputSeq += 1;
      const now = performance.now();
      this.inputHistory.push({ seq: this.inputSeq, ts: now, clk: this.clock, ctrl: { ...ctrl } });
      if (this.inputHistory.length > 64) this.inputHistory.shift();
      const flags = (ctrl.boost ? 16 : 0) | (ctrl.handbrake ? 32 : 0);
      this.sendRaw(
        `i:${this.inputSeq},${Math.round(now)},${ctrl.throttle.toFixed(2)},${ctrl.brake.toFixed(2)},${ctrl.steer.toFixed(2)},${flags}`,
      );
    },
    close() {
      this.closed = true;
      for (const t of this.timers) clearTimeout(t);
      this.timers.clear();
      try {
        ws.close();
      } catch {}
    },
  };

  let onReadyResolve;
  client.openPromise = new Promise((res, rej) => {
    onReadyResolve = res;
    ws.once("error", rej);
  });

  const handleParsed = (data) => {
    if ("id" in data) {
      client.id = data.id;
      client.reconnectToken = data.reconnectToken || "";
      onReadyResolve(client);
      return;
    }
    if (data.p === "m") {
      client.phase = data.phase;
      client.trackId = data.trackId || "nurburgring";
      client.weather = data.weather || "clear";
      client.clock = data.time;
      client.physState = { clock: data.time, accum: 0 };
      client.cars = (data.cars || []).map((c) => ({ ...c }));
      client.inputHistory = [];
      return;
    }
    if (data.p === "t") {
      client.ticksRecv += 1;
      const nowMs = performance.now();
      const ackSeq = Number((data.ack && data.ack[client.id]) || 0);
      if (ackSeq > 0) {
        const acked = client.inputHistory.find((it) => it.seq === ackSeq);
        if (acked) client.lastAckTs = acked.ts;
        client.inputHistory = client.inputHistory.filter((it) => it.seq > ackSeq);
      }
      const row = (data.c || []).find((r) => r[0] === client.id);
      const localCar = client.cars.find((c) => c.id === client.id);
      if (row && localCar && data.t > 0.25) {
        const [, d, x, v, dx, , gear, rpm, fuel, , , , finTime, driftAngle = 0, nextCp = 0, wx, wz, psi = 0, vx = 0, vz = 0, yawRate = 0] = row;
        const hasWorld = Number.isFinite(wx) && Number.isFinite(wz);
        let targetD = d;
        let targetX = x;
        let targetV = v;
        let targetDx = dx;
        let targetWx = wx;
        let targetWz = wz;
        let targetPsi = psi;
        let targetVx = vx;
        let targetVz = vz;
        let targetYawRate = yawRate;
        let nextClock = data.t;
        let nextAccum = 0;
        if (!finTime) {
          const snap = {
            ...localCar,
            d,
            x,
            v,
            dx,
            gear,
            rpm,
            fuel,
            yawOffset: driftAngle,
            driftAngle,
            slipBeta: driftAngle,
            nextCp,
            ...(hasWorld
              ? { _worldInit: true, _worldTrackId: client.trackId, wx, wz, psi, vx, vz, yawRate }
              : {}),
          };
          const predState = { clock: data.t, accum: 0 };
          const stepOpts = {
            laps: TRACKS[client.trackId].laps,
            weather: client.weather,
            boostAllowed: true,
          };
          if (client.lastAckTs > 0) {
            const sampleOneWay = Math.max(8, Math.min(200, (nowMs - client.lastAckTs) * 0.5));
            client.ewmaOneWayMs =
              client.ewmaOneWayMs === undefined
                ? sampleOneWay
                : client.ewmaOneWayMs * 0.85 + sampleOneWay * 0.15;
          }
          const replaySec = Math.max(0, Math.min(0.22, (client.ewmaOneWayMs || 25) / 1000));
          const lastCtrl = { throttle: 0.9, brake: 0, steer: 0, boost: false, handbrake: false };
          if (replaySec > 0.002) {
            const unacked = client.inputHistory.length > 0 ? client.inputHistory : [{ ts: nowMs, ctrl: lastCtrl }];
            const windowStart = nowMs - replaySec * 1000;
            let accSec = 0;
            for (let k = 0; k < unacked.length && accSec < replaySec; k++) {
              const cur = unacked[k];
              const t0 = Math.max(windowStart, cur.ts);
              const t1 = k + 1 < unacked.length ? Math.min(nowMs, unacked[k + 1].ts) : nowMs;
              const dtSlice = Math.max(0, Math.min(replaySec - accSec, (t1 - t0) / 1000));
              if (dtSlice > 0.0005) {
                stepFixed([snap], { [client.id]: cur.ctrl }, dtSlice, predState, client.trackId, stepOpts);
                accSec += dtSlice;
              }
            }
            if (replaySec - accSec > 0.001) {
              stepFixed([snap], { [client.id]: unacked[0].ctrl }, replaySec - accSec, predState, client.trackId, stepOpts);
            }
          }
          targetD = snap.d;
          targetX = snap.x;
          targetV = snap.v;
          targetDx = snap.dx;
          if (hasWorld && snap._worldInit) {
            targetWx = snap.wx;
            targetWz = snap.wz;
            targetPsi = snap.psi;
            targetVx = snap.vx;
            targetVz = snap.vz;
            targetYawRate = snap.yawRate;
          }
          nextClock = predState.clock;
          nextAccum = predState.accum;
        }
        const err =
          hasWorld && Number.isFinite(localCar.wx) && Number.isFinite(targetWx)
            ? Math.hypot(targetWx - localCar.wx, targetWz - localCar.wz)
            : Math.hypot(targetD - localCar.d, targetX - localCar.x);
        client.reconErrorsM.push(err);
        localCar.d = targetD;
        localCar.x = targetX;
        localCar.v = targetV;
        localCar.dx = targetDx;
        if (hasWorld && Number.isFinite(targetWx)) {
          localCar.wx = targetWx;
          localCar.wz = targetWz;
          localCar.psi = targetPsi;
          localCar.vx = targetVx;
          localCar.vz = targetVz;
          localCar.yawRate = targetYawRate;
          localCar._worldInit = true;
          localCar._worldTrackId = client.trackId;
        }
        client.clock = nextClock;
        client.physState.clock = nextClock;
        client.physState.accum = nextAccum;
      } else if (data.t <= 0.25) {
        client.clock = data.t;
      }
    }
  };

  ws.on("message", (buf) => {
    const str = String(buf);
    client.bytesRecv += Buffer.byteLength(str);
    const data = JSON.parse(str);
    const isTick = data.p === "t";
    if (isTick && lossRate > 0 && Math.random() < lossRate) return;
    const delay = isTick
      ? Math.max(0, oneWay + (Math.random() - 0.5) * jitterMs)
      : Math.max(0, oneWay * 0.5);
    if (delay <= 1) {
      handleParsed(data);
    } else {
      const t = setTimeout(() => {
        client.timers.delete(t);
        if (!client.closed) handleParsed(data);
      }, delay);
      client.timers.add(t);
    }
  });

  client.inputHz = inputHz;
  return client;
}

async function runFourPlayerTier(code, opts) {
  const clients = [];
  const c0 = createImpairedClient(`${BASE_WS}/room/${code}?create=1`, { ...opts, inputHz: opts.mixed ? 30 : 30 });
  await c0.openPromise;
  clients.push(c0);
  for (let i = 1; i < 4; i++) {
    const hz = opts.mixed && i >= 2 ? 20 : 30;
    const c = createImpairedClient(`${BASE_WS}/room/${code}`, { ...opts, inputHz: hz });
    await c.openPromise;
    clients.push(c);
  }
  clients.forEach((c, idx) => {
    c.sendRaw(`name:0${idx + 1}:Racer_${idx + 1}`);
    c.sendRaw("ready:1");
  });
  await sleep(120);
  c0.sendRaw("start");

  // Wait for race countdown to go green (-3s -> 0s) and drive live for 2.2s
  const startWall = performance.now();
  const simIntervals = [];
  for (const c of clients) {
    let lastLocal = performance.now();
    const tLocal = setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastLocal) / 1000);
      lastLocal = now;
      if (c.phase !== "race") return;
      const ctrl = { throttle: 0.9, brake: 0, steer: 0, boost: false, handbrake: false };
      c.clock += dt;
      const myCar = c.cars.find((v) => v.id === c.id);
      if (c.clock > 0 && myCar) {
        c.physState.clock = c.clock;
        stepFixed([myCar], { [c.id]: ctrl }, dt, c.physState, c.trackId, {
          laps: TRACKS[c.trackId].laps,
          weather: c.weather,
          boostAllowed: true,
        });
        c.clock = c.physState.clock;
      }
    }, 16);
    const tNet = setInterval(() => {
      if (c.phase !== "race" || c.clock <= 0) return;
      c.sendInput({ throttle: 0.9, brake: 0, steer: 0, boost: false, handbrake: false });
    }, Math.round(1000 / c.inputHz));
    simIntervals.push(tLocal, tNet);
  }

  await sleep(5200);
  for (const id of simIntervals) clearInterval(id);
  const elapsedSec = (performance.now() - startWall) / 1000;

  const allErrs = clients.flatMap((c) => c.reconErrorsM);
  const totalBytesRecv = clients.reduce((a, c) => a + c.bytesRecv, 0);
  const totalBytesSent = clients.reduce((a, c) => a + c.bytesSent, 0);
  const avgTicks = clients.reduce((a, c) => a + c.ticksRecv, 0) / clients.length;
  const zeroBots = clients.every((c) => c.cars.length === 4 && c.cars.every((v) => !v.bot));
  const avgDist =
    clients.reduce((a, c) => a + ((c.cars.find((v) => v.id === c.id)?.d) || 0), 0) / clients.length;

  clients.forEach((c) => c.close());
  await sleep(120);

  if (!zeroBots) throw new Error(`${opts.label}: expected 4 human cars with 0 bots`);
  if (avgTicks < 40) throw new Error(`${opts.label}: too few ticks received (${avgTicks})`);
  if (avgDist < 20) throw new Error(`${opts.label}: cars did not advance (${avgDist.toFixed(1)}m)`);

  return {
    tier: opts.label,
    rttMs: opts.rttMs,
    jitterMs: opts.jitterMs,
    lossPct: Number((opts.lossRate * 100).toFixed(1)),
    players: 4,
    botsInRoom: 0,
    ticksPerClient: Math.round(avgTicks),
    reconErrMedianM: pct(allErrs, 0.5),
    reconErrP95M: pct(allErrs, 0.95),
    avgInKBps: Number((totalBytesRecv / clients.length / 1024 / elapsedSec).toFixed(2)),
    avgOutKBps: Number((totalBytesSent / clients.length / 1024 / elapsedSec).toFixed(2)),
    avgDistanceM: Number(avgDist.toFixed(1)),
  };
}

async function runConcurrencyTest() {
  const codes = ["CON01", "CON02", "CON03"];
  const allClients = [];
  for (const code of codes) {
    const host = createImpairedClient(`${BASE_WS}/room/${code}?create=1`, { rttMs: 60, jitterMs: 10 });
    await host.openPromise;
    allClients.push(host);
    for (let i = 1; i < 4; i++) {
      const peer = createImpairedClient(`${BASE_WS}/room/${code}`, { rttMs: 60, jitterMs: 10 });
      await peer.openPromise;
      allClients.push(peer);
    }
    host.sendRaw("start");
  }
  await sleep(3600);
  const minTicks = Math.min(...allClients.map((c) => c.ticksRecv));
  allClients.forEach((c) => c.close());
  await sleep(100);
  if (minTicks < 35) throw new Error(`Concurrent 3x4 rooms failed: minTicks=${minTicks}`);
  return { rooms: 3, totalPlayers: 12, minTicksPerClient: minTicks, ok: true };
}

async function runReconnectTest() {
  const code = "REC77";
  const host = createImpairedClient(`${BASE_WS}/room/${code}?create=1`, { rttMs: 50 });
  await host.openPromise;
  const p2 = createImpairedClient(`${BASE_WS}/room/${code}`, { rttMs: 50 });
  await p2.openPromise;
  const origSeat = p2.id;
  const origToken = p2.reconnectToken;
  if (!origToken) throw new Error("Missing reconnectToken on initial join");

  host.sendRaw("start");
  await sleep(3500);
  host.sendInput({ throttle: 1, brake: 0, steer: 0, boost: false, handbrake: false });
  p2.sendInput({ throttle: 1, brake: 0, steer: 0, boost: false, handbrake: false });
  await sleep(600);

  // Drop Player 2 mid-race
  p2.close();
  await sleep(700);

  // Reconnect Player 2 using saved reconnectToken
  const p2Back = createImpairedClient(
    `${BASE_WS}/room/${code}?reconnect=${encodeURIComponent(origToken)}`,
    { rttMs: 50 },
  );
  await p2Back.openPromise;
  await sleep(500);

  const ok =
    p2Back.id === origSeat &&
    p2Back.phase === "race" &&
    p2Back.ticksRecv >= 5 &&
    p2Back.cars.some((c) => c.id === origSeat && c.d > 0);
  host.close();
  p2Back.close();
  await sleep(100);
  if (!ok) {
    throw new Error(
      `Mid-race reconnect failed: seat=${p2Back.id}/${origSeat}, phase=${p2Back.phase}, ticks=${p2Back.ticksRecv}`,
    );
  }
  return { restoredSeatId: p2Back.id, phase: p2Back.phase, resumedTicks: p2Back.ticksRecv, ok: true };
}

async function runMatchmakeMixedTest() {
  const r1 = await (await fetch(`${BASE_HTTP}/matchmake`, { method: "POST" })).json();
  if (!r1.ok || !r1.create || !/^[A-Z0-9]{5}$/.test(r1.code)) {
    throw new Error(`Matchmake #1 failed: ${JSON.stringify(r1)}`);
  }
  const host = createImpairedClient(`${BASE_WS}/room/${r1.code}?create=1&public=1`, { rttMs: 80, inputHz: 30 });
  await host.openPromise;
  await sleep(80);

  const r2 = await (await fetch(`${BASE_HTTP}/matchmake`, { method: "POST" })).json();
  if (!r2.ok || r2.create !== false || r2.code !== r1.code) {
    host.close();
    throw new Error(`Matchmake #2 should join open public room ${r1.code}, got ${JSON.stringify(r2)}`);
  }
  const mobilePeer = createImpairedClient(`${BASE_WS}/room/${r2.code}`, { rttMs: 120, jitterMs: 20, inputHz: 20 });
  await mobilePeer.openPromise;
  host.sendRaw("start");
  await sleep(3500);
  for (let i = 0; i < 6; i++) {
    host.sendInput({ throttle: 1, brake: 0, steer: 0, boost: false, handbrake: false });
    mobilePeer.sendInput({ throttle: 0.85, brake: 0, steer: 0.05, boost: false, handbrake: false });
    await sleep(90);
  }
  const ok = host.ticksRecv >= 35 && mobilePeer.ticksRecv >= 30;
  host.close();
  mobilePeer.close();
  if (!ok) throw new Error(`Matchmake mixed desktop/mobile failed: ${host.ticksRecv}/${mobilePeer.ticksRecv}`);
  return { matchedCode: r1.code, desktopTicks: host.ticksRecv, mobileTicks: mobilePeer.ticksRecv, ok: true };
}

async function main() {
  const srv = await startServer();
  try {
    const tiers = [
      { label: "50ms RTT (LAN/Fiber)", code: "NET50", rttMs: 50, jitterMs: 8, lossRate: 0, mixed: false },
      { label: "100ms RTT (Regional)", code: "NT100", rttMs: 100, jitterMs: 15, lossRate: 0, mixed: false },
      { label: "150ms RTT (Cross-Region)", code: "NT150", rttMs: 150, jitterMs: 20, lossRate: 0, mixed: false },
      { label: "200ms RTT (Intercontinental)", code: "NT200", rttMs: 200, jitterMs: 20, lossRate: 0, mixed: true },
      { label: "150ms RTT + 5% Loss + ±30ms Jitter", code: "NTLOS", rttMs: 150, jitterMs: 60, lossRate: 0.05, mixed: true },
    ];

    const results = [];
    for (const t of tiers) {
      results.push(await runFourPlayerTier(t.code, t));
    }
    const concurrency = await runConcurrencyTest();
    const reconnect = await runReconnectTest();
    const matchmakeMixed = await runMatchmakeMixedTest();

    const report = {
      timestamp: new Date().toISOString(),
      latencyTiers: results,
      concurrency,
      reconnect,
      matchmakeMixed,
    };
    console.log(JSON.stringify(report, null, 2));
  } finally {
    srv.kill("SIGKILL");
  }
}

main().catch((err) => {
  console.error("NET-BENCH FAILED:", err.message);
  process.exit(1);
});
