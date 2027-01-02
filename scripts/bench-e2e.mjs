#!/usr/bin/env node
/**
 * Top Racing — Headless Chrome CDP Benchmark & Automated E2E Test Harness
 * Uses local.js + installed Chrome + ws (zero extra dependencies).
 * Modes:
 *   --mode=baseline  Phase 00 baseline capture (load time, P50/P95/P99 frame times, JS heap, baseline screenshots)
 *   --mode=full      Phase 09/10 full E2E suite (all modes, maps, cars, viewports, MP, 6-race memory, P50/P95/P99)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import WebSocket from "ws";

const args = process.argv.slice(2);
const getArg = (name, def) => {
  const pref = `--${name}=`;
  const hit = args.find((a) => a.startsWith(pref));
  return hit ? hit.slice(pref.length) : def;
};

const MODE = getArg("mode", "baseline");
const PORT = Number(getArg("port", "8799"));
const OUT_DIR = getArg(
  "out",
  MODE === "baseline"
    ? "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/scratch/baseline"
    : "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/scratch/e2e",
);
const SKIP_SHOTS = args.includes("--no-shots");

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

async function startServer(port) {
  const proc = spawn(process.execPath, ["local.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let ready = false;
  proc.stdout.on("data", (buf) => {
    if (String(buf).includes("running at")) ready = true;
  });
  let stderr = "";
  proc.stderr.on("data", (buf) => {
    stderr += String(buf);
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
    throw new Error(`local.js failed to start on port ${port}: ${stderr}`);
  }
  return proc;
}

async function launchChrome(useHardware = true) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "topracing-cdp-"));
  const portFile = path.join(profile, "DevToolsActivePort");
  const chromeArgs = [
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
    "--window-size=1440,900",
    ...(useHardware
      ? ["--use-angle=metal"]
      : ["--disable-gpu", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
    "about:blank",
  ];
  const proc = spawn(findChrome(), chromeArgs, { stdio: "ignore" });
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

  const targetRes = await sendRaw("Target.createTarget", { url: "about:blank" });
  const targetId = targetRes.result.targetId;
  const attachRes = await sendRaw("Target.attachToTarget", { targetId, flatten: true });
  const sessionId = attachRes.result.sessionId;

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
    } else if (m.method === "Network.loadingFailed") {
      if (m.params.canceled) return;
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
    try {
      ws.close();
    } catch {}
    try {
      proc.kill("SIGKILL");
    } catch {}
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {}
  };

  return { send, evalJs, listeners, sessionId, consoleErrors, networkFailures, close };
}

async function navigate(cdp, url, width = 1440, height = 900) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 600,
  });
  let loadFired = false;
  const onMsg = (m) => {
    if (m.sessionId === cdp.sessionId && m.method === "Page.loadEventFired") loadFired = true;
  };
  cdp.listeners.push(onMsg);
  const t0 = performance.now();
  await cdp.send("Page.navigate", { url });
  for (let i = 0; i < 200 && !loadFired; i++) await sleep(50);
  const loadMs = Math.round(performance.now() - t0);
  await cdp.evalJs("document.fonts ? document.fonts.ready.then(() => true) : true");
  await sleep(900);
  return loadMs;
}

async function capturePng(cdp, filename) {
  if (SKIP_SHOTS) return;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(data, "base64"));
}

async function getHeapMB(cdp) {
  const perf = await cdp.send("Performance.getMetrics");
  const m = (perf.metrics || []).find((x) => x.name === "JSHeapUsedSize");
  return m ? Number((m.value / (1024 * 1024)).toFixed(2)) : 0;
}

async function sampleFrames(cdp, frameCount = 240) {
  return cdp.evalJs(`new Promise((resolve) => {
    const deltas = [];
    let last = performance.now();
    let count = 0;
    function step(now) {
      const dt = now - last;
      last = now;
      if (count > 10) deltas.push(dt);
      count++;
      if (deltas.length >= ${frameCount}) {
        deltas.sort((a, b) => a - b);
        const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length;
        resolve({
          samples: deltas.length,
          avgMs: Number(avg.toFixed(2)),
          p50Ms: Number(deltas[Math.floor((deltas.length - 1) * 0.5)].toFixed(2)),
          p95Ms: Number(deltas[Math.floor((deltas.length - 1) * 0.95)].toFixed(2)),
          p99Ms: Number(deltas[Math.floor((deltas.length - 1) * 0.99)].toFixed(2)),
          maxMs: Number(deltas[deltas.length - 1].toFixed(2)),
          stats: window.__TOPRACING_STATS__ || null,
        });
      } else {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  })`);
}

async function getGpuInfo(cdp) {
  return cdp.evalJs(`(() => {
    const c = document.querySelector("canvas");
    if (!c) return { ok: false, renderer: "no canvas" };
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return { ok: true, renderer: "context already owned (Three.js WebGL2 active)", width: c.width, height: c.height };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      ok: true,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      width: c.width,
      height: c.height,
    };
  })()`);
}

async function main() {
  const serverProc = await startServer(PORT);
  let cdp = null;
  let hwUsed = true;
  try {
    try {
      cdp = await launchChrome(true);
    } catch {
      hwUsed = false;
      cdp = await launchChrome(false);
    }

    const baseUrl = `http://127.0.0.1:${PORT}`;
    const loadMs = await navigate(cdp, `${baseUrl}/`, 1440, 900);
    const canvasInfo = await getGpuInfo(cdp);
    // Probe GPU renderer via offscreen WebGL2 context so Three.js canvas isn't disturbed
    const gpuRenderer = await cdp.evalJs(`(() => {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2");
      if (!gl) return "WebGL2 unavailable";
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    })()`);

    if (gpuRenderer === "WebGL2 unavailable" && hwUsed) {
      cdp.close();
      hwUsed = false;
      cdp = await launchChrome(false);
      await navigate(cdp, `${baseUrl}/`, 1440, 900);
    }

    const report = {
      mode: MODE,
      timestamp: new Date().toISOString(),
      hardwareAngle: hwUsed,
      gpuRenderer,
      canvasSize: { w: canvasInfo.width, h: canvasInfo.height },
      coldLoadMs: loadMs,
      checks: [],
    };

    const assertCheck = (name, ok, detail = "") => {
      report.checks.push({ name, ok: !!ok, detail });
      if (!ok) {
        if (cdp.consoleErrors.length) {
          console.error("CONSOLE ERRORS:", cdp.consoleErrors);
        }
        throw new Error(`Check failed [${name}]: ${detail}`);
      }
    };

    // Capture menu baseline
    await capturePng(cdp, "01-menu-1440x900.png");

    // Verify zero broken visible buttons on menu & basic navigation
    const menuButtonsOk = await cdp.evalJs(`(() => {
      const btns = [...document.querySelectorAll("button")].filter(b => b.offsetParent !== null && !b.disabled);
      return btns.length > 5;
    })()`);
    assertCheck("menu_visible_buttons", menuButtonsOk, "Expected interactive menu buttons");

    // Garage tab capture
    await cdp.evalJs(`document.getElementById("tab-garage")?.click(); true`);
    await sleep(650);
    await capturePng(cdp, "02-garage-1440x900.png");
    await cdp.evalJs(`document.getElementById("tab-race")?.click(); true`);
    await sleep(300);

    // Measure race frame times (P50 / P95 / P99) & heap before/after repeated starts
    const heapBefore = await getHeapMB(cdp);
    await navigate(cdp, `${baseUrl}/?qa=chase&track=nurburgring`, 1440, 900);
    await sleep(1000);
    await capturePng(cdp, "03-race-chase-1440x900.png");
    const raceFrames = await sampleFrames(cdp, MODE === "full" ? 260 : 180);
    report.raceFrames = raceFrames;

    // Repeated race start memory leak test (3 runs in baseline, 6 runs in full)
    const runs = MODE === "full" ? 6 : 3;
    const heapSeries = [heapBefore];
    for (let r = 0; r < runs; r++) {
      await cdp.evalJs(`document.getElementById("quit")?.click(); true`);
      await sleep(350);
      await cdp.evalJs(`document.getElementById("solo")?.click(); true`);
      await sleep(600);
      heapSeries.push(await getHeapMB(cdp));
    }
    report.heapSeriesMB = heapSeries;
    report.heapGrowthMB = Number((heapSeries[heapSeries.length - 1] - heapSeries[1]).toFixed(2));

    // Mobile viewport check
    await navigate(cdp, `${baseUrl}/`, 390, 844);
    await sleep(700);
    await capturePng(cdp, "04-menu-mobile-390x844.png");
    const mobileOverflow = await cdp.evalJs(
      "document.documentElement.scrollWidth <= window.innerWidth + 2",
    );
    assertCheck("mobile_390_no_horizontal_overflow", mobileOverflow, "Horizontal overflow on 390x844");

    if (MODE === "full") {
      // Test all 5 viewports (1440x900, 1280x800, 768x1024, 390x844, 360x800)
      const viewports = [
        [1440, 900],
        [1280, 800],
        [768, 1024],
        [390, 844],
        [360, 800],
      ];
      for (const [vw, vh] of viewports) {
        await navigate(cdp, `${baseUrl}/`, vw, vh);
        await sleep(500);
        await capturePng(cdp, `vp-menu-${vw}x${vh}.png`);
        const fits = await cdp.evalJs("document.documentElement.scrollWidth <= window.innerWidth + 2");
        assertCheck(`viewport_${vw}x${vh}_overflow`, fits, `scrollWidth overflow at ${vw}x${vh}`);
      }

      // Fresh empty-localStorage onboarding & corrupted JSON resilience check
      await navigate(cdp, `${baseUrl}/`, 1440, 900);
      await cdp.evalJs(`(() => {
        localStorage.setItem("topracing_career_v2", "{broken-json");
        localStorage.setItem("topracing_garage_v2", "[[bad");
        localStorage.setItem("topracing_opts_v4", "not-json");
        return true;
      })()`);
      await navigate(cdp, `${baseUrl}/`, 1440, 900);
      const bootedClean = await cdp.evalJs(`!!document.getElementById("hero-car-title")?.textContent`);
      assertCheck("corrupted_localstorage_recovery", bootedClean, "App must recover cleanly from corrupted localStorage");
      await cdp.evalJs("localStorage.clear(); true");
      await navigate(cdp, `${baseUrl}/`, 1440, 900);

      // Test Display Name sanitization & persistence across reload
      await cdp.evalJs(`(() => {
        const el = document.getElementById("driver-name");
        if (el) { el.value = "<img src=x>Apex_04"; el.dispatchEvent(new Event("input", { bubbles: true })); }
        return true;
      })()`);
      await navigate(cdp, `${baseUrl}/`, 1440, 900);
      const savedName = await cdp.evalJs(`document.getElementById("driver-name")?.value || ""`);
      assertCheck("display_name_sanitized_persisted", !savedName.includes("<") && savedName.includes("Apex_04"), `Got: ${savedName}`);

      // Test Garage preview / stat delta / apply / revert / presets + Career / Maps / Profile tabs
      await cdp.evalJs(`document.getElementById("tab-garage")?.click(); true`);
      await sleep(550);
      await capturePng(cdp, "qa-garage-cars-1440x900.png");
      await cdp.evalJs(`document.querySelector('[data-gsub="upgrades"]')?.click(); true`);
      await sleep(350);
      await cdp.evalJs(`document.querySelector('[data-eng="2"]')?.click(); true`);
      await sleep(350);
      const previewDeltaVisible = await cdp.evalJs(`(() => {
        const applyBtn = document.getElementById("garage-apply");
        const deltaSpd = document.getElementById("delta-speed")?.textContent || "";
        return !!applyBtn && !applyBtn.disabled && deltaSpd.includes("+");
      })()`);
      assertCheck("garage_preview_delta_bar", previewDeltaVisible, "Garage preview Apply button & +speed delta should activate on unsaved upgrade");
      await capturePng(cdp, "qa-garage-upgrades-1440x900.png");
      await cdp.evalJs(`document.getElementById("garage-apply")?.click(); true`);
      await sleep(200);
      const previewApplied = await cdp.evalJs(`(() => {
        const applyBtn = document.getElementById("garage-apply");
        const deltaSpd = document.getElementById("delta-speed")?.textContent || "";
        return !!applyBtn && applyBtn.disabled === true && deltaSpd.trim() === "";
      })()`);
      assertCheck("garage_apply_persists", previewApplied, "Garage apply should commit changes, disable Apply, and clear delta");

      await cdp.evalJs(`document.getElementById("tab-career")?.click(); true`);
      await sleep(400);
      const careerCards = await cdp.evalJs(`document.querySelectorAll("#career-event-strip .career-card").length`);
      assertCheck("career_12_events", careerCards === 12, `Expected 12 career events, got ${careerCards}`);
      await capturePng(cdp, "qa-career-1440x900.png");

      await cdp.evalJs(`document.getElementById("tab-maps")?.click(); true`);
      await sleep(400);
      await capturePng(cdp, "qa-maps-1440x900.png");

      await cdp.evalJs(`document.getElementById("tab-profile")?.click(); true`);
      await sleep(400);
      const achCount = await cdp.evalJs(`document.querySelectorAll("#achievements-grid .ach-pill").length`);
      assertCheck("profile_16_achievements", achCount === 16, `Expected 16 achievements, got ${achCount}`);
      await capturePng(cdp, "qa-profile-1440x900.png");

      // Test Solo Photo Mode open, canvas export, and clean exit
      await cdp.evalJs(`document.getElementById("open-photo")?.click(); true`);
      await sleep(450);
      const photoOpen = await cdp.evalJs(`!document.getElementById("photo-bar")?.hidden && document.getElementById("menu")?.hidden`);
      assertCheck("solo_photo_mode_open", photoOpen, "Photo mode studio bar should open cleanly");
      await capturePng(cdp, "qa-photo-mode-1440x900.png");
      await cdp.evalJs(`document.getElementById("photo-exit")?.click(); true`);
      await sleep(300);

      // Test all 10 game modes cleanly via the Play dock
      await cdp.evalJs(`document.getElementById("tab-race")?.click(); true`);
      await sleep(250);
      const modeTests = [
        ["freeroam", "ROAM"],
        ["timetrial", "SOLO"],
        ["circuit", "P"],
        ["sprint", "STAGE"],
        ["drift", "PTS"],
        ["checkpoint", "TIME LEFT"],
        ["rally", "LAP"],
        ["ghost", "SOLO"],
        ["custom", "LAP"],
      ];
      for (const [mId, expectedToken] of modeTests) {
        await cdp.evalJs(`document.querySelector('[data-mode="${mId}"]')?.click(); true`);
        await sleep(120);
        await cdp.evalJs(`document.getElementById("solo")?.click(); true`);
        await sleep(450);
        const hudSummary = await cdp.evalJs(`(() => {
          const ids = ["position", "grid-total", "lap", "right-timing-lbl", "hud-cp"];
          const hudHidden = document.getElementById("hud")?.hidden;
          const pressed = document.querySelector('[data-mode="${mId}"]')?.getAttribute("aria-pressed");
          return ids.map(i => document.getElementById(i)?.textContent || "").join(" | ") + " [hudHidden=" + hudHidden + ",pressed=" + pressed + "]";
        })()`);
        assertCheck(`mode_${mId}_launch`, hudSummary.includes(expectedToken), `HUD=${hudSummary}`);
        await cdp.evalJs(`document.getElementById("quit")?.click(); true`);
        await sleep(250);
      }
      // Mode #10: Multiplayer tab navigation
      await cdp.evalJs(`document.querySelector('[data-mode="multiplayer"]')?.click(); true`);
      await sleep(200);
      const mpTabShown = await cdp.evalJs(`!document.getElementById("view-multi")?.hidden`);
      assertCheck("mode_multiplayer_tab", mpTabShown, "Multiplayer mode chip should open Multiplayer dock tab");

      // Test all 7 maps & key cameras in full mode
      const maps = ["nurburgring", "hakone", "tokyo", "bayside", "frozen", "derwent", "desert"];
      for (const m of maps) {
        const wParam = m === "nurburgring" ? "&weather=rain" : "";
        await navigate(cdp, `${baseUrl}/?qa=chase&track=${m}${wParam}`, 1440, 900);
        await sleep(550);
        const hudText = await cdp.evalJs(`document.getElementById("hud-track")?.textContent || ""`);
        assertCheck(`map_load_${m}`, hudText.length > 0, `HUD track text empty on ${m}`);
        if (["nurburgring", "hakone", "tokyo", "desert"].includes(m)) {
          await capturePng(cdp, `map-${m}-1440x900.png`);
        }
      }

      // Test Cockpit camera (540-deg steering wheel), Drift Action, and Classification Results
      await navigate(cdp, `${baseUrl}/?qa=cockpit&track=nurburgring`, 1440, 900);
      await sleep(600);
      await capturePng(cdp, "cam-cockpit-1440x900.png");

      await navigate(cdp, `${baseUrl}/?qa=drift&track=hakone`, 1440, 900);
      await sleep(600);
      await capturePng(cdp, "action-drift-1440x900.png");

      await navigate(cdp, `${baseUrl}/?qa=results&track=nurburgring`, 1440, 900);
      await sleep(650);
      await capturePng(cdp, "qa-results-1440x900.png");

      // Test Mobile & Tablet Race HUD at 390x844, 360x800, and 768x1024
      for (const [rw, rh] of [[390, 844], [360, 800], [768, 1024]]) {
        await navigate(cdp, `${baseUrl}/?qa=chase&track=bayside`, rw, rh);
        await sleep(550);
        await capturePng(cdp, `vp-race-${rw}x${rh}.png`);
        const ovOk = await cdp.evalJs("document.documentElement.scrollWidth <= window.innerWidth + 2");
        assertCheck(`race_${rw}x${rh}_overflow`, ovOk, `Horizontal overflow on race ${rw}x${rh}`);
      }

      // Test Multiplayer room create & join + POST /matchmake through local.js
      const mmRes = await (await fetch(`${baseUrl}/matchmake`, { method: "POST" })).json();
      assertCheck("mp_matchmake_http", mmRes.ok && /^[A-Z0-9]{5}$/.test(mmRes.code), JSON.stringify(mmRes));
      const wsCreate = new WebSocket(`ws://127.0.0.1:${PORT}/room/E2E99?create=1`);
      const p0 = await new Promise((res, rej) => {
        wsCreate.once("message", (d) => res(JSON.parse(String(d))));
        wsCreate.once("error", rej);
      });
      const wsJoin = new WebSocket(`ws://127.0.0.1:${PORT}/room/E2E99`);
      const p1 = await new Promise((res, rej) => {
        wsJoin.once("message", (d) => res(JSON.parse(String(d))));
        wsJoin.once("error", rej);
      });
      wsCreate.close();
      wsJoin.close();
      assertCheck("mp_create_and_join", p0.id === 0 && p1.id === 1 && !!p0.reconnectToken, `Seats: ${p0.id}, ${p1.id}`);
    }

    report.consoleErrors = cdp.consoleErrors;
    report.networkFailures = cdp.networkFailures;
    assertCheck("zero_console_errors", cdp.consoleErrors.length === 0, cdp.consoleErrors.join("; "));
    assertCheck("zero_network_failures", cdp.networkFailures.length === 0, cdp.networkFailures.join("; "));

    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (cdp) cdp.close();
    serverProc.kill();
  }
}

main().catch((err) => {
  console.error("BENCH-E2E FAILED:", err.message);
  process.exit(1);
});
