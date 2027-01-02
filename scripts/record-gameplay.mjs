#!/usr/bin/env node
/**
 * Top Racing 4.0 — Headless Chrome CDP Interactive Gameplay Auditor & MP4 Video Recorder
 * Uses Chrome DevTools Protocol + ffmpeg to interactively playtest, inspect telemetry,
 * capture high-resolution PNG screenshots, and encode H.264 MP4 gameplay demonstration videos.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const args = process.argv.slice(2);
const getArg = (name, def) => {
  const pref = `--${name}=`;
  const hit = args.find((a) => a.startsWith(pref));
  return hit ? hit.slice(pref.length) : def;
};

const TARGET_URL = getArg("url", "");
const PORT = Number(getArg("port", "8811"));
const SCENARIO = getArg("scenario", "audit");
const OUT_DIR = getArg(
  "out",
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/baseline",
);
const VIDEO_NAME = getArg("video", `${SCENARIO}.mp4`);
const FFMPEG = fs.existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ];
  const found = candidates.find((p) => p && fs.existsSync(p));
  if (!found) throw new Error("Chrome executable not found");
  return found;
}

function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return Number(sorted[idx].toFixed(2));
}

async function startLocalServer(port) {
  const proc = spawn(process.execPath, ["local.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let ready = false;
  proc.stdout.on("data", (b) => {
    if (String(b).includes("running at")) ready = true;
  });
  for (let i = 0; i < 60 && !ready; i++) {
    await sleep(100);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`);
      if (r.ok) {
        ready = true;
        break;
      }
    } catch {}
  }
  if (!ready) {
    proc.kill();
    throw new Error(`local.js failed on port ${port}`);
  }
  return proc;
}

async function launchChrome() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "topracing-rec-"));
  const portFile = path.join(profile, "DevToolsActivePort");
  const proc = spawn(
    findChrome(),
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--hide-scrollbars",
      "--mute-audio",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-angle=metal",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let cdpPort = null;
  for (let i = 0; i < 120 && !cdpPort; i++) {
    await sleep(100);
    try {
      cdpPort = parseInt(fs.readFileSync(portFile, "utf8"), 10) || null;
    } catch {}
  }
  if (!cdpPort) {
    proc.kill();
    throw new Error("Chrome DevToolsActivePort did not appear");
  }
  const ver = await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.once("open", res);
    ws.once("error", rej);
  });

  let reqId = 0;
  const pending = new Map();
  const listeners = [];
  ws.on("message", (raw) => {
    const msg = JSON.parse(String(raw));
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else {
      for (const fn of listeners) fn(msg);
    }
  });
  const sendRaw = (method, params = {}, sessionId) =>
    new Promise((resolve) => {
      const id = ++reqId;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const targetId = (await sendRaw("Target.createTarget", { url: "about:blank" })).result.targetId;
  const sessionId = (await sendRaw("Target.attachToTarget", { targetId, flatten: true })).result
    .sessionId;

  const consoleErrors = [];
  const networkFailures = [];
  listeners.push((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === "Runtime.exceptionThrown") {
      const d = m.params.exceptionDetails;
      consoleErrors.push(d.exception?.description || d.text || "Runtime exception");
    } else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
      const txt = (m.params.args || []).map((a) => a.value ?? a.description ?? "").join(" ");
      consoleErrors.push(txt || "console.error");
    } else if (m.method === "Network.loadingFailed" && !m.params.canceled) {
      networkFailures.push(`${m.params.type || "req"}: ${m.params.errorText || "failed"}`);
    } else if (m.method === "Network.responseReceived") {
      const r = m.params.response;
      if (r.status >= 400 && !r.url.includes("favicon")) {
        networkFailures.push(`HTTP ${r.status} ${r.url}`);
      }
    }
  });

  const send = async (method, params = {}) => {
    const r = await sendRaw(method, params, sessionId);
    if (r.error) throw new Error(`${method}: ${r.error.message}`);
    return r.result;
  };
  const evalJs = async (expression) => {
    const res = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          "Evaluation error",
      );
    }
    return res.result?.value;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Performance.enable");

  const close = () => {
    try { ws.close(); } catch {}
    try { proc.kill("SIGKILL"); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  };

  return { send, evalJs, listeners, sessionId, consoleErrors, networkFailures, close };
}

async function setViewport(cdp, width, height, mobile = false) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
  });
}

async function navigate(cdp, url, width = 1440, height = 900) {
  await setViewport(cdp, width, height, width < 600);
  let loadFired = false;
  cdp.listeners.push((m) => {
    if (m.sessionId === cdp.sessionId && m.method === "Page.loadEventFired") loadFired = true;
  });
  const t0 = performance.now();
  await cdp.send("Page.navigate", { url });
  for (let i = 0; i < 300 && !loadFired; i++) await sleep(50);
  const loadMs = Math.round(performance.now() - t0);
  await cdp.evalJs("document.fonts ? document.fonts.ready.then(() => true) : true");
  await sleep(1600);
  return loadMs;
}

async function saveShot(cdp, name) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  const filePath = path.join(OUT_DIR, name);
  fs.writeFileSync(filePath, Buffer.from(data, "base64"));
  return filePath;
}

async function keyEvent(cdp, type, code, key) {
  await cdp.send("Input.dispatchKeyEvent", {
    type,
    code,
    key: key || code,
    windowsVirtualKeyCode: code.startsWith("Key") ? code.charCodeAt(3) : code === "Space" ? 32 : code === "ArrowUp" ? 38 : code === "ArrowDown" ? 40 : code === "ArrowLeft" ? 37 : code === "ArrowRight" ? 39 : 0,
  });
}

async function recordFrames(cdp, frameDir, frameIdxStart, durationMs, fps = 12, onTick = null) {
  fs.mkdirSync(frameDir, { recursive: true });
  const interval = Math.max(40, Math.round(1000 / fps));
  const steps = Math.max(1, Math.round(durationMs / interval));
  let idx = frameIdxStart;
  for (let i = 0; i < steps; i++) {
    const t0 = performance.now();
    if (onTick) await onTick(i, steps);
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 86,
    });
    fs.writeFileSync(path.join(frameDir, `f_${String(idx++).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
    const spent = performance.now() - t0;
    if (spent < interval) await sleep(interval - spent);
  }
  return idx;
}

function encodeVideo(frameDir, outPath, fps = 12) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  execFileSync(
    FFMPEG,
    [
      "-y",
      "-framerate",
      String(fps),
      "-i",
      path.join(frameDir, "f_%05d.jpg"),
      "-vf",
      "scale=1280:720:flags=lanczos",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-preset",
      "fast",
      "-crf",
      "21",
      "-movflags",
      "+faststart",
      outPath,
    ],
    { stdio: "pipe" },
  );
  return outPath;
}

async function samplePerf(cdp, count = 180) {
  return cdp.evalJs(`new Promise((resolve) => {
    const dts = [];
    let last = performance.now();
    let n = 0;
    function tick(now) {
      const dt = now - last;
      last = now;
      if (n > 5 && dt > 0 && dt < 500) dts.push(dt);
      n++;
      if (n >= ${count}) {
        dts.sort((a, b) => a - b);
        const avg = dts.reduce((a, b) => a + b, 0) / Math.max(1, dts.length);
        const longFrames = dts.filter((x) => x > 33.33).length;
        const pct = (p) => dts[Math.min(dts.length - 1, Math.floor((dts.length - 1) * p))] || 0;
        resolve({
          samples: dts.length,
          avgMs: Number(avg.toFixed(2)),
          avgFps: Number((1000 / Math.max(1, avg)).toFixed(1)),
          p50Ms: Number(pct(0.5).toFixed(2)),
          p95Ms: Number(pct(0.95).toFixed(2)),
          p99Ms: Number(pct(0.99).toFixed(2)),
          longFrames,
        });
      } else {
        requestAnimationFrame(tick);
      }
    }
    requestAnimationFrame(tick);
  })`);
}

async function runAudit(cdp, baseUrl) {
  const report = { url: baseUrl, scenario: SCENARIO, shots: [], checks: {} };
  const frameDir = fs.mkdtempSync(path.join(os.tmpdir(), "topracing-frames-"));
  let fIdx = 0;
  try {
    report.loadMs = await navigate(cdp, baseUrl, 1440, 900);
    await sleep(1200);
    report.shots.push(await saveShot(cdp, "01-dashboard.png"));

    // Inspect dashboard & mode cards
    report.checks.dashboard = await cdp.evalJs(`(() => {
      const chips = [...document.querySelectorAll('#mode-picker button, .mode-card, .mode-chip')];
      const imgs = chips.filter((el) => el.querySelector('img')).length;
      return {
        title: document.title,
        modeCount: chips.length,
        modeCardsWithArtwork: imgs,
        heroTitle: document.getElementById('hero-car-title')?.textContent?.trim(),
        heroMeta: document.getElementById('hero-car-meta')?.textContent?.trim(),
      };
    })()`);

    // Open Garage & inspect vehicles 0, 5, 9 + customization
    await cdp.evalJs(`document.getElementById('tab-garage')?.click()`);
    await sleep(900);
    report.shots.push(await saveShot(cdp, "02-garage-car0-gt3.png"));

    await cdp.evalJs(`(() => {
      const btns = [...document.querySelectorAll('#model-picker button')];
      if (btns[5]) btns[5].click();
    })()`);
    await sleep(800);
    report.shots.push(await saveShot(cdp, "03-garage-car5-muscle.png"));

    await cdp.evalJs(`(() => {
      const btns = [...document.querySelectorAll('#model-picker button')];
      if (btns[9]) btns[9].click();
    })()`);
    await sleep(800);
    report.shots.push(await saveShot(cdp, "04-garage-car9-concept.png"));

    // Switch back to car 0 and customize paint/finish
    await cdp.evalJs(`(() => {
      const btns = [...document.querySelectorAll('#model-picker button')];
      if (btns[0]) btns[0].click();
      document.querySelector('[data-gsub="paint"]')?.click();
    })()`);
    await sleep(400);
    await cdp.evalJs(`(() => {
      const sw = [...document.querySelectorAll('#livery-picker button')];
      if (sw[2]) sw[2].click();
      document.getElementById('garage-apply')?.click();
    })()`);
    await sleep(400);

    // Open Maps & select Sakura Summit
    await cdp.evalJs(`document.getElementById('tab-maps')?.click()`);
    await sleep(500);
    report.shots.push(await saveShot(cdp, "05-maps-panel.png"));
    await cdp.evalJs(`(() => {
      const m = document.querySelector('[data-track="sakura"]') || document.querySelector('#track-picker button');
      if (m) m.click();
    })()`);
    await sleep(1200);
    report.shots.push(await saveShot(cdp, "06-sakura-stage.png"));

    // Go back to Play tab -> start Free Roam or Circuit Race on Sakura Summit
    await cdp.evalJs(`(() => {
      document.getElementById('tab-race')?.click();
      const m = document.querySelector('[data-mode="circuit"]');
      if (m) m.click();
      const laps = document.querySelector('#laps-picker [data-laps="1"]');
      if (laps) laps.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(3400); // wait through 3s countdown
    report.shots.push(await saveShot(cdp, "07-race-chase.png"));

    // Record interactive driving clip: accelerate, steer (test false drift!), handbrake drift, boost, off-road, camera cycle
    await keyEvent(cdp, "keyDown", "KeyW", "w");
    fIdx = await recordFrames(cdp, frameDir, fIdx, 2000, 12);

    // Normal gripped lane change (NO handbrake!) — check if false drift banner fires!
    await keyEvent(cdp, "keyDown", "KeyD", "d");
    let falseDriftSeen = false;
    let maxNormalDriftText = "";
    fIdx = await recordFrames(cdp, frameDir, fIdx, 1400, 12, async () => {
      const st = await cdp.evalJs(`(() => {
        const dEl = document.getElementById('drift-pill') || document.getElementById('hud-drift') || document.querySelector('.drift-banner');
        const vis = dEl && !dEl.hidden && getComputedStyle(dEl).opacity !== '0' && dEl.textContent.trim().length > 0;
        const speed = document.getElementById('spd')?.textContent?.trim() || document.getElementById('hud-speed')?.textContent?.trim() || '';
        return { vis, text: dEl?.textContent?.trim() || '', speed };
      })()`);
      if (st?.vis && /DRIFT|\d+°/i.test(st.text)) {
        falseDriftSeen = true;
        maxNormalDriftText = st.text;
      }
    });
    await keyEvent(cdp, "keyUp", "KeyD", "d");
    report.shots.push(await saveShot(cdp, "08-normal-steer.png"));
    report.checks.normalSteerFalseDrift = { falseDriftSeen, bannerText: maxNormalDriftText };

    // Handbrake Drift + Countersteer
    await keyEvent(cdp, "keyDown", "KeyA", "a");
    await keyEvent(cdp, "keyDown", "Space", " ");
    fIdx = await recordFrames(cdp, frameDir, fIdx, 900, 12);
    await keyEvent(cdp, "keyUp", "Space", " ");
    await keyEvent(cdp, "keyUp", "KeyA", "a");
    await keyEvent(cdp, "keyDown", "KeyD", "d");
    fIdx = await recordFrames(cdp, frameDir, fIdx, 1200, 12);
    report.shots.push(await saveShot(cdp, "09-drift-action.png"));
    await keyEvent(cdp, "keyUp", "KeyD", "d");

    // Boost (X)
    await keyEvent(cdp, "keyDown", "KeyX", "x");
    fIdx = await recordFrames(cdp, frameDir, fIdx, 1200, 12);
    await keyEvent(cdp, "keyUp", "KeyX", "x");

    // Cycle to Hood & Cockpit cameras
    for (let k = 0; k < 5; k++) {
      await keyEvent(cdp, "keyDown", "KeyC", "c");
      await keyEvent(cdp, "keyUp", "KeyC", "c");
      await sleep(160);
    }
    fIdx = await recordFrames(cdp, frameDir, fIdx, 900, 12);
    report.shots.push(await saveShot(cdp, "10-cockpit-cam.png"));
    await keyEvent(cdp, "keyUp", "KeyW", "w");

    // Measure live race FPS & Heap
    report.perf = await samplePerf(cdp, 160);
    const perfMetrics = await cdp.send("Performance.getMetrics");
    const heap = (perfMetrics.metrics || []).find((m) => m.name === "JSHeapUsedSize");
    report.heapMB = heap ? Number((heap.value / 1048576).toFixed(2)) : 0;

    // Pause -> go home -> test Rain & Night weather + Multiplayer tab
    await keyEvent(cdp, "keyDown", "Escape", "Escape");
    await keyEvent(cdp, "keyUp", "Escape", "Escape");
    await sleep(300);
    await cdp.evalJs(`document.getElementById('pause-quit')?.click() || document.getElementById('leave')?.click()`);
    await sleep(700);

    await cdp.evalJs(`(() => {
      const sel = document.getElementById('weather-select');
      if (sel) { sel.value = 'rain'; sel.dispatchEvent(new Event('change')); }
    })()`);
    await sleep(900);
    report.shots.push(await saveShot(cdp, "11-rain-stage.png"));

    await cdp.evalJs(`(() => {
      const sel = document.getElementById('weather-select');
      if (sel) { sel.value = 'night'; sel.dispatchEvent(new Event('change')); }
    })()`);
    await sleep(900);
    report.shots.push(await saveShot(cdp, "12-night-stage.png"));

    await cdp.evalJs(`document.getElementById('tab-multi')?.click()`);
    await sleep(500);
    report.shots.push(await saveShot(cdp, "13-multiplayer-tab.png"));

    // Mobile portrait & landscape viewports
    await cdp.evalJs(`document.getElementById('tab-race')?.click()`);
    await setViewport(cdp, 390, 844, true);
    await sleep(600);
    report.shots.push(await saveShot(cdp, "14-mobile-portrait.png"));

    await setViewport(cdp, 844, 390, true);
    await sleep(600);
    report.shots.push(await saveShot(cdp, "15-mobile-landscape.png"));

    // Encode MP4 gameplay video
    if (fIdx > 0) {
      const videoPath = path.join(OUT_DIR, VIDEO_NAME);
      report.video = encodeVideo(frameDir, videoPath, 12);
      report.videoFrames = fIdx;
    }

    report.consoleErrors = cdp.consoleErrors;
    report.networkFailures = cdp.networkFailures;
    return report;
  } finally {
    try { fs.rmSync(frameDir, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  let srv = null;
  const baseUrl = TARGET_URL || `http://127.0.0.1:${PORT}`;
  if (!TARGET_URL) srv = await startLocalServer(PORT);
  const cdp = await launchChrome();
  try {
    const res = await runAudit(cdp, baseUrl);
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(path.join(OUT_DIR, `${SCENARIO}-report.json`), JSON.stringify(res, null, 2));
    console.log(JSON.stringify(res, null, 2));
  } finally {
    cdp.close();
    if (srv) srv.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
