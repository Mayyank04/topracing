#!/usr/bin/env node
/**
 * TOP RACING 5.2 — PROJECT PRECISION
 * Phase 03/04/05 Comprehensive Multi-Viewport Mobile HUD, Fullscreen, Pause & Touch Verification
 * Tests all 8 mobile resolutions (landscape + portrait = 16 mobile viewports) + tablet + 2 desktop viewports.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import WebSocket from "ws";

const PORT = 8868;
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v52/mobile";
fs.mkdirSync(OUT_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MOBILE_BASE = [
  [568, 320],
  [640, 360],
  [667, 375],
  [740, 360],
  [800, 360],
  [844, 390],
  [896, 414],
  [932, 430],
];

const VIEWPORTS = [
  { name: "1440x900-desktop", w: 1440, h: 900, mobile: false, dpr: 1 },
  { name: "1280x800-desktop", w: 1280, h: 800, mobile: false, dpr: 1 },
  ...MOBILE_BASE.map(([w, h]) => ({ name: `${w}x${h}-land`, w, h, mobile: true, dpr: 2 })),
  ...MOBILE_BASE.map(([w, h]) => ({ name: `${h}x${w}-port`, w: h, h: w, mobile: true, dpr: 2 })),
  { name: "768x1024-tablet", w: 768, h: 1024, mobile: true, dpr: 2 },
];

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

async function main() {
  const srv = await startServer();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v52-mob-"));
  const portFile = path.join(profile, "DevToolsActivePort");
  const chrome = spawn(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--mute-audio",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-angle=metal",
      "--window-size=1440,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let ws;
  const jsErrors = [];
  const report = {
    phase: "Phase 04/05 Mobile HUD, Fullscreen & Touch Verification",
    viewports: [],
    hudModes: {},
    fullscreen: {},
    pauseMenu: {},
    touchCustomization: {},
    multiTouch: {},
    menuAndGarage: {},
    jsErrors: [],
    allPassed: false,
  };

  try {
    let cdpPort = null;
    for (let i = 0; i < 120 && !cdpPort; i++) {
      await sleep(100);
      try {
        cdpPort = parseInt(fs.readFileSync(portFile, "utf8"), 10) || null;
      } catch {}
    }
    if (!cdpPort) throw new Error("Chrome DevToolsActivePort not found");
    const ver = await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json();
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
          jsErrors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
        } else if (m.method === "Log.entryAdded" && m.params.entry?.level === "error") {
          jsErrors.push(m.params.entry.text);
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
        throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      }
      return r.result?.value;
    };
    const goto = async (url) => {
      let loaded = false;
      const fn = (m) => {
        if (m.method === "Page.loadEventFired") loaded = true;
      };
      listeners.push(fn);
      await send("Page.navigate", { url });
      for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
      listeners.splice(listeners.indexOf(fn), 1);
    };
    const setVp = async (w, h, mobile = true, dpr = 2) => {
      await send("Emulation.setDeviceMetricsOverride", {
        width: w,
        height: h,
        deviceScaleFactor: dpr,
        mobile,
        screenOrientation: w >= h
          ? { type: "landscapePrimary", angle: 90 }
          : { type: "portraitPrimary", angle: 0 },
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: mobile ? 5 : 0 });
      await evalJs(`window.dispatchEvent(new Event('resize'));`);
      await sleep(220);
    };
    const shot = async (filename) => {
      const res = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(res.data, "base64"));
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");

    const MEASURE_HUD_JS = `(() => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const hud = document.getElementById('hud');
      const hudMode = hud ? hud.dataset.hudMode : '';
      const isVis = (el) => {
        if (!el) return false;
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) < 0.05) return false;
        if (el.closest('[hidden]')) return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1;
      };

      const hudGroups = [
        ['top-left', document.querySelector('.hud-top-left')],
        ['timing', document.querySelector('.hud-timing')],
        ['top-right', document.querySelector('.hud-top-right')],
        ['minimap', document.querySelector('.hud-minimap-wrap')],
        ['telemetry', document.querySelector('.hud-telemetry')],
        ['skill-feed', document.querySelector('.hud-skill-feed')],
      ];
      const rects = [];
      let hudArea = 0;
      let touchArea = 0;
      const clipped = [];

      for (const [name, el] of hudGroups) {
        if (!isVis(el)) continue;
        const r = el.getBoundingClientRect();
        hudArea += Math.max(0, r.width) * Math.max(0, r.height);
        rects.push({ name, kind: 'hud', l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height });
        if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) {
          clipped.push({ name, l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), W, H });
        }
      }

      const touchRoot = document.getElementById('touch-controls');
      if (isVis(touchRoot)) {
        const touchItems = [
          ...touchRoot.querySelectorAll('button, .touch-steer-pad, .touch-wheel, .touch-tilt-badge'),
        ];
        for (const el of touchItems) {
          if (!isVis(el)) continue;
          const r = el.getBoundingClientRect();
          touchArea += Math.max(0, r.width) * Math.max(0, r.height);
          const name = 'touch:' + (el.getAttribute('aria-label') || el.id || el.textContent.trim());
          rects.push({ name, kind: 'touch', l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height });
          if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) {
            clipped.push({ name, l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), W, H });
          }
        }
      }

      const overlaps = [];
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i], b = rects[j];
          const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
          const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
          if (ox > 1.5 && oy > 1.5) {
            overlaps.push({ a: a.name, b: b.name, ox: Math.round(ox), oy: Math.round(oy) });
          }
        }
      }

      // Central driving sightline box: 28%..72% W x 28%..72% H
      const cL = W * 0.28, cR = W * 0.72, cT = H * 0.28, cB = H * 0.72;
      const centerHits = [];
      for (const rc of rects) {
        const ox = Math.min(rc.r, cR) - Math.max(rc.l, cL);
        const oy = Math.min(rc.b, cB) - Math.max(rc.t, cT);
        if (ox > 2 && oy > 2) {
          centerHits.push({ name: rc.name, ox: Math.round(ox), oy: Math.round(oy) });
        }
      }

      const compactTime = document.getElementById('hud-compact-time')?.textContent?.trim() || '';
      const horizOverflow = document.documentElement.scrollWidth > W + 1;
      const totalArea = W * H;

      return {
        W,
        H,
        hudMode,
        hudCoveragePct: Number(((hudArea / totalArea) * 100).toFixed(1)),
        touchCoveragePct: Number(((touchArea / totalArea) * 100).toFixed(1)),
        totalUiCoveragePct: Number((((hudArea + touchArea) / totalArea) * 100).toFixed(1)),
        overlaps,
        clipped,
        centerHits,
        horizOverflow,
        compactTime,
      };
    })()`;

    // 1. Load live race once cleanly at Desktop first (true non-touch) then sweep all 19 viewports!
    await setVp(1440, 900, false, 1);
    await goto(`http://127.0.0.1:${PORT}/?qa=chase&track=hakone&weather=golden&model=0`);
    await sleep(1600);

    // Ensure clean default v4 prefs
    await evalJs(`(() => {
      localStorage.removeItem('topracing_opts_v4');
      localStorage.removeItem('topracing_opts_v3');
    })()`);
    await goto(`http://127.0.0.1:${PORT}/?qa=chase&track=hakone&weather=golden&model=0`);
    await sleep(1800);

    const CAPTURE_VPS = {
      "568x320-land": "after-hud-568x320.png",
      "640x360-land": "after-hud-640x360.png",
      "844x390-land": "after-hud-844x390-compact.png",
      "390x844-port": "after-hud-390x844-portrait.png",
      "1440x900-desktop": "after-hud-1440x900-desktop.png",
    };

    console.log("=== 1. 19-VIEWPORT HUD & TOUCH LAYOUT AUDIT ===");
    for (const vp of VIEWPORTS) {
      await setVp(vp.w, vp.h, vp.mobile, vp.dpr);
      const m = await evalJs(MEASURE_HUD_JS);
      const expectedMode = vp.w <= 960 || vp.h <= 520 ? "compact" : "standard";
      const pass =
        m.hudMode === expectedMode &&
        m.overlaps.length === 0 &&
        m.clipped.length === 0 &&
        m.centerHits.length === 0 &&
        !m.horizOverflow &&
        m.hudCoveragePct < (vp.mobile ? 14.0 : 18.0) &&
        m.totalUiCoveragePct < (vp.mobile ? 28.0 : 18.0);
      report.viewports.push({ name: vp.name, mobile: vp.mobile, ...m, pass });
      console.log(
        `  [${pass ? "PASS" : "FAIL"}] ${vp.name.padEnd(17)} mode=${m.hudMode.padEnd(8)} hud=${String(m.hudCoveragePct).padStart(4)}% touch=${String(m.touchCoveragePct).padStart(4)}% total=${String(m.totalUiCoveragePct).padStart(4)}% ov=${m.overlaps.length} clip=${m.clipped.length} ctr=${m.centerHits.length} time=${m.compactTime}`,
      );
      if (CAPTURE_VPS[vp.name]) await shot(CAPTURE_VPS[vp.name]);
    }

    // 2. Test Pause Menu & 3 HUD Modes (Minimal < Compact < Standard) at 844x390
    console.log("=== 2. PAUSE MENU & 3 HUD MODES (844x390) ===");
    await setVp(844, 390, true, 2);
    const tBeforePause = await evalJs(`document.getElementById('hud-compact-time')?.textContent`);
    await evalJs(`document.getElementById('hud-pause').click()`);
    await sleep(250);
    const pauseVisible = await evalJs(`!document.getElementById('pause-backdrop').hidden`);
    const tPause1 = await evalJs(`document.getElementById('hud-compact-time')?.textContent`);
    await sleep(450);
    const tPause2 = await evalJs(`document.getElementById('hud-compact-time')?.textContent`);
    await shot("after-hud-pause-844x390.png");

    // Switch to Minimal from Pause Menu
    await evalJs(`document.querySelector('#pause-hud-mode [data-hudmode="minimal"]').click(); document.getElementById('pause-resume').click();`);
    await sleep(250);
    const minM = await evalJs(MEASURE_HUD_JS);
    await shot("after-hud-844x390-minimal.png");

    // Switch to Compact
    await evalJs(`document.getElementById('hud-pause').click(); document.querySelector('#pause-hud-mode [data-hudmode="compact"]').click(); document.getElementById('pause-resume').click();`);
    await sleep(250);
    const cmpM = await evalJs(MEASURE_HUD_JS);

    // Switch to Standard
    await evalJs(`document.getElementById('hud-pause').click(); document.querySelector('#pause-hud-mode [data-hudmode="standard"]').click(); document.getElementById('pause-resume').click();`);
    await sleep(250);
    const stdM = await evalJs(MEASURE_HUD_JS);

    // Restore Auto (Compact on 844x390)
    await evalJs(`document.querySelector('#opt-hud-mode [data-hudmode="auto"]').click();`);
    await sleep(200);

    report.pauseMenu = {
      pauseVisible,
      clockFrozenDuringPause: tPause1 === tPause2,
      tBeforePause,
      tPause1,
      tPause2,
      pass: pauseVisible && tPause1 === tPause2,
    };
    report.hudModes = {
      minimalPct: minM.hudCoveragePct,
      compactPct: cmpM.hudCoveragePct,
      standardPct: stdM.hudCoveragePct,
      monotonic: minM.hudCoveragePct < cmpM.hudCoveragePct && cmpM.hudCoveragePct < stdM.hudCoveragePct,
      pass: minM.hudCoveragePct < cmpM.hudCoveragePct && cmpM.hudCoveragePct < stdM.hudCoveragePct && minM.overlaps.length === 0,
    };
    console.log(
      `  Pause visible=${pauseVisible} clockFrozen=${tPause1 === tPause2} | HUD modes: Minimal ${minM.hudCoveragePct}% < Compact ${cmpM.hudCoveragePct}% < Standard ${stdM.hudCoveragePct}%`,
    );

    // 3. Test Touch Customization (Left-Handed Mirror, Opacity, Scale, Modes, Reset)
    console.log("=== 3. TOUCH CUSTOMIZATION & LEFT-HANDED LAYOUT ===");
    const cust = await evalJs(`(() => {
      const steerZone = document.querySelector('.touch-steer-zone');
      const pedalGroup = document.querySelector('.touch-group');
      const rBefore = steerZone.getBoundingClientRect();
      const pBefore = pedalGroup.getBoundingClientRect();

      document.querySelector('#opt-handedness [data-hand="left"]').click();
      const rAfter = steerZone.getBoundingClientRect();
      const pAfter = pedalGroup.getBoundingClientRect();

      const op = document.getElementById('opt-touch-opacity');
      op.value = '55'; op.dispatchEvent(new Event('input'));
      const appliedOp = getComputedStyle(document.documentElement).getPropertyValue('--touch-opacity').trim();

      const sz = document.getElementById('opt-touch-size');
      sz.value = '115'; sz.dispatchEvent(new Event('input'));
      const appliedSz = getComputedStyle(document.documentElement).getPropertyValue('--touch-scale').trim();

      document.querySelector('#opt-touch-mode [data-touchmode="pad"]').click();
      const padVis = !document.getElementById('touch-steer-pad').hidden;
      document.querySelector('#opt-touch-mode [data-touchmode="wheel"]').click();
      const wheelVis = !document.getElementById('touch-steer-wheel').hidden;
      document.querySelector('#opt-touch-mode [data-touchmode="tilt"]').click();
      const tiltVis = !document.getElementById('touch-tilt-badge').hidden;
      document.querySelector('#opt-touch-mode [data-touchmode="buttons"]').click();

      return {
        rightHandedOk: rBefore.left < pBefore.left,
        leftHandedSwapped: rAfter.left > pAfter.left,
        appliedOp,
        appliedSz,
        padVis,
        wheelVis,
        tiltVis,
      };
    })()`);
    await sleep(200);
    await shot("after-hud-844x390-lefthanded.png");
    await evalJs(`document.getElementById('reset-touch-controls').click();`);
    await sleep(180);
    const resetOk = await evalJs(`(() => {
      return !document.body.classList.contains('left-handed-touch') &&
        getComputedStyle(document.documentElement).getPropertyValue('--touch-opacity').trim() === '0.78' &&
        !document.getElementById('touch-steer-btns').hidden;
    })()`);
    report.touchCustomization = { ...cust, resetOk, pass: cust.rightHandedOk && cust.leftHandedSwapped && cust.padVis && cust.wheelVis && cust.tiltVis && resetOk };
    console.log(`  Touch customization: ${JSON.stringify(report.touchCustomization)}`);

    // 4. Multi-Touch Simultaneous Steer + Gas + PointerCancel Cleanup (Zero Stuck Inputs)
    console.log("=== 4. MULTI-TOUCH SIMULTANEOUS INPUT & STUCK-RELEASE CHECK ===");
    await goto(`http://127.0.0.1:${PORT}/?track=nurburgring&weather=clear&model=0`);
    await sleep(1200);
    await evalJs(`document.getElementById('quick-freeroam').click()`);
    await sleep(700);
    const mt = await evalJs(`(async () => {
      const gasBtn = document.querySelector('#touch-controls [data-k="1"]');
      const rightBtn = document.querySelector('#touch-controls [data-k="8"]');
      const s0 = window.__TOPRACING_QA__.getState();
      const mkEv = (type, pid, el) => {
        const r = el.getBoundingClientRect();
        return new PointerEvent(type, {
          bubbles: true, cancelable: true, pointerId: pid, pointerType: 'touch',
          clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, isPrimary: pid === 11
        });
      };
      gasBtn.dispatchEvent(mkEv('pointerdown', 11, gasBtn));
      rightBtn.dispatchEvent(mkEv('pointerdown', 12, rightBtn));
      const pressedDuring = gasBtn.classList.contains('pressed') && rightBtn.classList.contains('pressed');
      await new Promise((r) => setTimeout(r, 900));
      const sDuring = window.__TOPRACING_QA__.getState();
      rightBtn.dispatchEvent(mkEv('pointercancel', 12, rightBtn));
      gasBtn.dispatchEvent(mkEv('pointerup', 11, gasBtn));
      const releasedClean = !gasBtn.classList.contains('pressed') && !rightBtn.classList.contains('pressed');
      await new Promise((r) => setTimeout(r, 450));
      const sAfter = window.__TOPRACING_QA__.getState();
      return {
        pressedDuring,
        releasedClean,
        v0: Number((s0?.v || 0).toFixed(2)),
        vDuring: Number((sDuring?.v || 0).toFixed(2)),
        vAfter: Number((sAfter?.v || 0).toFixed(2)),
        psiDelta: Number(Math.abs((sDuring?.psi || 0) - (s0?.psi || 0)).toFixed(3)),
      };
    })()`);
    report.multiTouch = {
      ...mt,
      pass: mt.pressedDuring && mt.releasedClean && mt.vDuring > mt.v0 + 6 && mt.psiDelta > 0.04,
    };
    console.log(`  Multi-touch: ${JSON.stringify(report.multiTouch)}`);

    // 5. Fullscreen Controls Presence & Unsupported Fallback Handling
    console.log("=== 5. FULLSCREEN TRIGGERS & FALLBACK HANDLING ===");
    const fsRes = await evalJs(`(async () => {
      const ids = ['btn-fullscreen', 'hud-fullscreen', 'pause-fullscreen', 'opt-fullscreen-btn'];
      const present = ids.every((id) => Boolean(document.getElementById(id)));
      const origDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'fullscreenEnabled');
      Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, get: () => false });
      document.getElementById('hud-fullscreen').click();
      await new Promise((r) => setTimeout(r, 150));
      const toastVisible = !document.getElementById('event-toast').hidden;
      const toastTitle = document.getElementById('takedown-title')?.textContent || '';
      if (origDesc) Object.defineProperty(Document.prototype, 'fullscreenEnabled', origDesc);
      else delete document.fullscreenEnabled;
      return { present, toastVisible, toastTitle };
    })()`);
    report.fullscreen = { ...fsRes, pass: fsRes.present && fsRes.toastVisible && fsRes.toastTitle.includes("FULLSCREEN") };
    console.log(`  Fullscreen: ${JSON.stringify(report.fullscreen)}`);

    // 6. Phase 05: Compact Mobile Main Menu, Collapsible Bottom-Sheet Garage & 7-Category Settings
    console.log("=== 6. PHASE 05: MOBILE MAIN MENU, COLLAPSIBLE GARAGE & 7-CAT SETTINGS ===");
    await goto(`http://127.0.0.1:${PORT}/?track=hakone&weather=golden&model=0`);
    await sleep(1400);

    // 6a. Mobile Portrait Main Menu (390x844)
    await setVp(390, 844, true, 2);
    const menuPort = await evalJs(`(() => {
      const tb = document.getElementById('topbar').getBoundingClientRect();
      const mn = document.getElementById('menu').getBoundingClientRect();
      return {
        topbarH: Math.round(tb.height),
        menuPct: Number(((mn.height / window.innerHeight) * 100).toFixed(1)),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    })()`);
    await shot("after-menu-390x844.png");

    // 6b. Mobile Portrait Garage Open (390x844)
    await evalJs(`document.getElementById('tab-garage').click()`);
    await sleep(450);
    const garPort = await evalJs(`(() => {
      const mn = document.getElementById('menu').getBoundingClientRect();
      return {
        menuPct: Number(((mn.height / window.innerHeight) * 100).toFixed(1)),
        stageVisiblePct: Number((((window.innerHeight - mn.height) / window.innerHeight) * 100).toFixed(1)),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    })()`);
    await shot("after-garage-open-390x844.png");

    // 6c. Mobile Landscape Garage Open & Collapsed (844x390)
    await setVp(844, 390, true, 2);
    await sleep(300);
    const garLandOpen = await evalJs(`(() => {
      const mn = document.getElementById('menu').getBoundingClientRect();
      return {
        menuPct: Number(((mn.height / window.innerHeight) * 100).toFixed(1)),
        stageVisiblePct: Number((((window.innerHeight - mn.height) / window.innerHeight) * 100).toFixed(1)),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    })()`);
    await shot("after-garage-open-844x390.png");

    await evalJs(`document.getElementById('dock-collapse-btn').click()`);
    await sleep(250);
    const garLandCollapsed = await evalJs(`(() => {
      const mn = document.getElementById('menu').getBoundingClientRect();
      return {
        menuPct: Number(((mn.height / window.innerHeight) * 100).toFixed(1)),
        stageVisiblePct: Number((((window.innerHeight - mn.height) / window.innerHeight) * 100).toFixed(1)),
        collapsed: document.body.classList.contains('dock-collapsed'),
      };
    })()`);
    await shot("after-garage-collapsed-844x390.png");

    // 6d. 7-Category Settings Modal on Mobile (844x390) & Desktop (1440x900)
    await evalJs(`document.getElementById('open-options').click()`);
    await sleep(260);
    const settingsAudit = await evalJs(`(() => {
      const cats = ['graphics', 'controls', 'hud', 'audio', 'gameplay', 'fullscreen', 'accessibility'];
      const results = {};
      for (const c of cats) {
        const tab = document.querySelector('#options-cat-tabs [data-optcat="' + c + '"]');
        tab?.click();
        const panel = document.querySelector('#options-modal [data-optpanel="' + c + '"]');
        results[c] = Boolean(tab && panel && !panel.hidden);
      }
      document.querySelector('#options-cat-tabs [data-optcat="controls"]')?.click();
      const modalR = document.getElementById('options-modal').getBoundingClientRect();
      return {
        catsPassed: Object.values(results).every(Boolean),
        results,
        modalFitsViewport: modalR.height <= window.innerHeight + 1 && modalR.width <= window.innerWidth + 1,
      };
    })()`);
    await sleep(220);
    await shot("after-settings-controls-844x390.png");

    // Desktop 1440x900 Settings Graphics Check
    await setVp(1440, 900, false, 1);
    await evalJs(`document.querySelector('#options-cat-tabs [data-optcat="graphics"]')?.click()`);
    await sleep(240);
    const gfxClip = await evalJs(`(() => {
      return [...document.querySelectorAll('#opt-graphics button')].filter(b => b.scrollWidth > b.clientWidth + 2).length;
    })()`);
    await shot("after-settings-graphics-1440x900.png");

    report.menuAndGarage = {
      menuPort,
      garPort,
      garLandOpen,
      garLandCollapsed,
      settingsAudit,
      gfxClip,
      pass:
        !menuPort.overflow &&
        menuPort.topbarH <= 48 &&
        !garPort.overflow &&
        garPort.menuPct <= 36 &&
        !garLandOpen.overflow &&
        garLandOpen.menuPct <= 36 &&
        garLandCollapsed.collapsed &&
        garLandCollapsed.menuPct <= 16 &&
        settingsAudit.catsPassed &&
        settingsAudit.modalFitsViewport &&
        gfxClip === 0,
    };
    console.log("  Menu/Garage/Settings:", JSON.stringify(report.menuAndGarage));

    report.jsErrors = jsErrors;
    const vpAllPass = report.viewports.every((v) => v.pass);
    report.allPassed =
      vpAllPass &&
      report.pauseMenu.pass &&
      report.hudModes.pass &&
      report.touchCustomization.pass &&
      report.multiTouch.pass &&
      report.fullscreen.pass &&
      report.menuAndGarage.pass &&
      jsErrors.length === 0;

    fs.writeFileSync(path.join(OUT_DIR, "mobile-ui-report.json"), JSON.stringify(report, null, 2));
    console.log(
      `\n=== PHASE 04 MOBILE UI VERDICT: ${report.allPassed ? "PASS" : "FAIL"} | VPs=${report.viewports.filter((v) => v.pass).length}/${report.viewports.length} | JS errors=${jsErrors.length} ===`,
    );
    if (!report.allPassed) {
      for (const v of report.viewports.filter((x) => !x.pass)) {
        console.error("  FAILED VP:", JSON.stringify(v));
      }
      if (jsErrors.length) console.error("  JS ERRORS:", jsErrors);
      process.exitCode = 1;
    }
  } finally {
    try { ws?.close(); } catch {}
    chrome.kill("SIGKILL");
    srv.kill("SIGKILL");
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
