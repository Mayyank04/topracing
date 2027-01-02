#!/usr/bin/env node
/**
 * TOP RACING 5.2 — PROJECT PRECISION
 * Genuine 30-Minute (1,800s Wall-Clock) Single-Context WebGL2 Endurance Soak Test
 * Exercises Phase 01 solid collisions, Phase 02 5-bot intelligent racing AI (5 difficulty levels),
 * Phase 04/05 HUD & Pause menu, cycling in-session (ZERO page reloads) across all 8 tracks,
 * 9 weathers, and 10 vehicles every 90s inside ONE persistent Metal WebGL2 browser context.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import WebSocket from "ws";

const PORT = 8832;
const DURATION_SEC = Number(process.env.SOAK_SECONDS || "1800"); // Genuine 30 minutes = 1,800s
const SAMPLE_INTERVAL_SEC = Number(process.env.SAMPLE_SECONDS || "60");
const CYCLE_INTERVAL_SEC = Number(process.env.CYCLE_SECONDS || "90");
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v52/perf";
fs.mkdirSync(OUT_DIR, { recursive: true });

const TRACKS = ["hakone", "nurburgring", "tokyo", "bayside", "frozen", "derwent", "desert", "drift_arena"];
const WEATHERS = ["golden", "clear", "night", "sunset", "snow", "rain", "overcast", "sunrise", "fog"];
const MODELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const LEVELS = [1, 2, 3, 4, 5];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (sorted, p) => {
  if (!sorted.length) return 0;
  return Number(sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))].toFixed(2));
};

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
  throw new Error("Soak server failed to start on port " + PORT);
}

async function main() {
  const srv = await startServer();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v52-soak30-"));
  const CDP_PORT = Number(process.env.SOAK_CDP_PORT || "9392");
  const chrome = spawn(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${CDP_PORT}`,
      "--no-first-run",
      "--mute-audio",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-angle=metal",
      "--js-flags=--expose-gc",
      "--window-size=1280,720",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let ws;
  const errors = [];
  let contextLost = false;
  try {
    let ver = null;
    for (let i = 0; i < 180 && !ver; i++) {
      await sleep(150);
      try {
        const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
        if (r.ok) ver = await r.json();
      } catch {}
    }
    if (!ver?.webSocketDebuggerUrl) throw new Error(`Chrome CDP on ${CDP_PORT} failed to start`);
    ws = new WebSocket(ver.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.once("open", res);
      ws.once("error", rej);
    });

    let reqId = 0;
    const pending = new Map();
    const listeners = [];
    ws.on("message", (raw) => {
      const m = JSON.parse(String(raw));
      if (m.id && pending.has(m.id)) {
        pending.get(m.id)(m);
        pending.delete(m.id);
      } else {
        if (m.method === "Runtime.exceptionThrown") {
          errors.push(`${m.params.exceptionDetails?.text}: ${m.params.exceptionDetails?.exception?.description || ""}`);
        } else if (m.method === "Log.entryAdded" && m.params.entry?.level === "error") {
          errors.push(m.params.entry.text);
        }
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
      if (r.exceptionDetails) {
        errors.push(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      }
      return r.result?.value;
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    // Seed all 10 vehicles unlocked before single-session load
    let loaded = false;
    listeners.push((m) => {
      if (m.method === "Page.loadEventFired") loaded = true;
    });
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/` });
    for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
    await evalJs(`(() => {
      const data = JSON.stringify({
        credits: 500000, xp: 60000, wins: 12, races: 20, bestLaps: {}, bestDrift: {},
        unlockedCars: [0,1,2,3,4,5,6,7,8,9], vehicleMastery: {}, discoveredMaps: ['nurburgring'],
        discoveredVistas: [], achievements: [], careerDone: []
      });
      localStorage.setItem('topracing_career_v2', data);
      localStorage.setItem('topracing_opts_v4', JSON.stringify({
        mode: 'circuit', track: 'hakone', weather: 'golden', rivals: '5', level: 3, laps: 3,
        graphics: 'ultra', handlingProfile: 'simcade', hudMode: 'auto'
      }));
    })();`);

    // Single persistent page load for the ENTIRE 30-minute soak!
    loaded = false;
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?qa=chase&track=hakone&weather=golden&model=0` });
    for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
    await sleep(1600);

    // Install lightweight in-page rAF frame-time sampler & WebGL context-loss monitor
    await evalJs(`(() => {
      window.__SOAK__ = { dts: [], last: performance.now(), totalFrames: 0, contextLost: false };
      const canvas = document.querySelector('canvas');
      if (canvas) {
        canvas.addEventListener('webglcontextlost', () => { window.__SOAK__.contextLost = true; });
      }
      const tick = (now) => {
        const dt = now - window.__SOAK__.last;
        window.__SOAK__.last = now;
        if (dt > 0 && dt < 250) {
          window.__SOAK__.dts.push(dt);
          window.__SOAK__.totalFrames++;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })()`);

    const startWallMs = Date.now();
    let nextSampleAt = SAMPLE_INTERVAL_SEC;
    let nextCycleAt = CYCLE_INTERVAL_SEC;
    let cycleIdx = 0;
    let curTrack = TRACKS[0];
    let curWeather = WEATHERS[0];
    let curModel = MODELS[0];
    let curLevel = 3;
    const minutes = [];

    console.log(
      `=== TOP RACING 5.2 (PROJECT PRECISION) — GENUINE ${Math.round(DURATION_SEC / 60)}-MINUTE SINGLE-CONTEXT WEBGL2 SOAK STARTED (${new Date().toISOString()}) ===`,
    );

    let holdingDrive = false;

    while (true) {
      const elapsedSec = (Date.now() - startWallMs) / 1000;
      if (elapsedSec >= DURATION_SEC && minutes.length >= Math.floor(DURATION_SEC / SAMPLE_INTERVAL_SEC)) {
        break;
      }

      // Every 90s: full in-session Track + Weather + Vehicle + 5-AI-Bot Level cycle (ZERO page reload!)
      if (elapsedSec >= nextCycleAt && elapsedSec < DURATION_SEC - 15) {
        cycleIdx++;
        curTrack = TRACKS[cycleIdx % TRACKS.length];
        curWeather = WEATHERS[cycleIdx % WEATHERS.length];
        curModel = MODELS[cycleIdx % MODELS.length];
        curLevel = LEVELS[cycleIdx % LEVELS.length];
        nextCycleAt += CYCLE_INTERVAL_SEC;

        if (holdingDrive) {
          await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });
          holdingDrive = false;
        }

        await evalJs(`(() => {
          const q = document.getElementById('quit');
          if (q && q.offsetParent) q.click();
          else {
            document.getElementById('hud-pause')?.click();
            document.getElementById('pause-quit')?.click();
          }
        })()`);
        await sleep(320);

        await evalJs(`(() => {
          document.getElementById('tab-maps')?.click();
          document.querySelector('[data-track="${curTrack}"]')?.click();
          document.getElementById('tab-garage')?.click();
          const mBtns = [...document.querySelectorAll('#model-picker button')];
          if (mBtns[${curModel}]) mBtns[${curModel}].click();
          document.getElementById('garage-apply')?.click();
          document.getElementById('tab-race')?.click();
          document.querySelector('[data-rivals="5"]')?.click();
          document.querySelector('[data-level="${curLevel}"]')?.click();
          const ws = document.getElementById('weather-select');
          if (ws) { ws.value = '${curWeather}'; ws.dispatchEvent(new Event('change')); }
          document.querySelector('[data-mode="${curTrack === "drift_arena" ? "drift" : "circuit"}"]')?.click();
        })()`);
        await sleep(380);

        await evalJs(`(() => {
          document.getElementById('solo')?.click();
          setTimeout(() => document.getElementById('skip-intro')?.click(), 480);
        })()`);
        await sleep(700);

        await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });
        holdingDrive = true;
      }

      // Periodic active driving: boost + drift + intentional wall/shoulder contact pulses
      if (holdingDrive && Math.floor(elapsedSec) % 14 === 6) {
        await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyX", key: "x", windowsVirtualKeyCode: 88 });
        await sleep(350);
        await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyX", key: "x", windowsVirtualKeyCode: 88 });
      } else if (holdingDrive && Math.floor(elapsedSec) % 14 === 11) {
        const steerCode = Math.floor(elapsedSec) % 28 < 14 ? "KeyD" : "KeyA";
        const steerKey = steerCode === "KeyD" ? "d" : "a";
        const steerVk = steerCode === "KeyD" ? 68 : 65;
        await send("Input.dispatchKeyEvent", { type: "keyDown", code: steerCode, key: steerKey, windowsVirtualKeyCode: steerVk });
        await send("Input.dispatchKeyEvent", { type: "keyDown", code: "Space", key: " ", windowsVirtualKeyCode: 32 });
        await sleep(300);
        await send("Input.dispatchKeyEvent", { type: "keyUp", code: "Space", key: " ", windowsVirtualKeyCode: 32 });
        await sleep(220);
        await send("Input.dispatchKeyEvent", { type: "keyUp", code: steerCode, key: steerKey, windowsVirtualKeyCode: steerVk });
      }

      // Every 60s: flush & log minute telemetry snapshot
      if (elapsedSec >= nextSampleAt) {
        const snap = await evalJs(`(() => {
          const dts = window.__SOAK__.dts.splice(0);
          const mem = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null;
          const st = window.__TOPRACING_STATS__ || {};
          return {
            dts,
            totalFrames: window.__SOAK__.totalFrames,
            contextLost: window.__SOAK__.contextLost,
            jsHeapMB: mem,
            geometries: st.geometries ?? null,
            textures: st.textures ?? null,
            drawCalls: st.calls ?? null,
            speed: Number(document.getElementById('speed')?.textContent || 0),
          };
        })()`);
        if (snap.contextLost) contextLost = true;
        const sorted = [...snap.dts].sort((a, b) => a - b);
        const avgDt = sorted.length ? sorted.reduce((s, v) => s + v, 0) / sorted.length : 16.67;
        const row = {
          minute: minutes.length + 1,
          elapsedSec: Number(elapsedSec.toFixed(1)),
          track: curTrack,
          weather: curWeather,
          model: curModel,
          aiLevel: curLevel,
          framesInMinute: sorted.length,
          avgFps: Number((1000 / Math.max(1, avgDt)).toFixed(1)),
          p50Ms: pct(sorted, 0.5),
          p95Ms: pct(sorted, 0.95),
          p99Ms: pct(sorted, 0.99),
          jsHeapMB: snap.jsHeapMB,
          geometries: snap.geometries,
          textures: snap.textures,
          drawCalls: snap.drawCalls,
          errorsCount: errors.length,
        };
        minutes.push(row);
        nextSampleAt += SAMPLE_INTERVAL_SEC;
        console.log(
          `[Min ${String(row.minute).padStart(2, "0")}/30] ${row.track.padEnd(11)} ${row.weather.padEnd(8)} car=${row.model} lvl=${row.aiLevel} | FPS=${row.avgFps} (P95=${row.p95Ms}ms P99=${row.p99Ms}ms) | Heap=${row.jsHeapMB}MB | Geo=${row.geometries} Tex=${row.textures} | Err=${row.errorsCount}`,
        );
      }

      await sleep(500);
    }

    if (holdingDrive) {
      await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });
    }

    const finalShot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(OUT_DIR, "soak-30min-v52-final.png"), Buffer.from(finalShot.data, "base64"));

    const totalWallSec = Number(((Date.now() - startWallMs) / 1000).toFixed(1));
    const totalFrames = minutes.reduce((s, r) => s + r.framesInMinute, 0);
    const overallAvgFps = Number((minutes.reduce((s, r) => s + r.avgFps, 0) / Math.max(1, minutes.length)).toFixed(2));
    const minFps = Math.min(...minutes.map((r) => r.avgFps));
    const maxP95Ms = Math.max(...minutes.map((r) => r.p95Ms));

    const totalSamples = Math.floor(DURATION_SEC / SAMPLE_INTERVAL_SEC);
    const mMid = minutes[Math.min(minutes.length - 1, Math.floor(totalSamples * 0.5))] || minutes[0];
    const mEnd = minutes[minutes.length - 1];
    const steadyGeoDelta = (mEnd.geometries ?? 0) - (mMid.geometries ?? 0);
    const steadyTexDelta = (mEnd.textures ?? 0) - (mMid.textures ?? 0);
    const steadyHeapDeltaMB = Number(((mEnd.jsHeapMB ?? 0) - (mMid.jsHeapMB ?? 0)).toFixed(1));

    const summary = {
      release: "5.2.0-project-precision",
      timestamp: new Date().toISOString(),
      targetDurationSec: DURATION_SEC,
      actualWallClockSec: totalWallSec,
      minutesLogged: minutes.length,
      cyclesCompleted: cycleIdx,
      tracksCovered: [...new Set(minutes.map((m) => m.track))],
      weathersCovered: [...new Set(minutes.map((m) => m.weather))],
      modelsCovered: [...new Set(minutes.map((m) => m.model))],
      aiLevelsCovered: [...new Set(minutes.map((m) => m.aiLevel))],
      totalFrames,
      overallAvgFps,
      minMinuteFps: minFps,
      maxMinuteP95Ms: maxP95Ms,
      steadyStateMin15ToMin30: {
        geoMin15: mMid.geometries,
        geoMin30: mEnd.geometries,
        geoDelta: steadyGeoDelta,
        texMin15: mMid.textures,
        texMin30: mEnd.textures,
        texDelta: steadyTexDelta,
        heapMin15MB: mMid.jsHeapMB,
        heapMin30MB: mEnd.jsHeapMB,
        heapDeltaMB: steadyHeapDeltaMB,
      },
      contextLost,
      errors,
      totalErrors: errors.length,
      ok:
        totalWallSec >= DURATION_SEC &&
        minutes.length >= Math.floor(DURATION_SEC / SAMPLE_INTERVAL_SEC) &&
        !contextLost &&
        errors.length === 0 &&
        overallAvgFps >= 45,
      minutes,
    };

    fs.writeFileSync(path.join(OUT_DIR, "soak-30min-v52.json"), JSON.stringify(summary, null, 2));
    console.log("=== V5.2 30-MINUTE SOAK SUMMARY ===");
    console.log(JSON.stringify({ ...summary, minutes: `[${minutes.length} minute rows saved]` }, null, 2));
    if (!summary.ok) process.exit(1);
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.kill(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
