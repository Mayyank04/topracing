#!/usr/bin/env node
/**
 * Top Racing 5.2 — Phase 00 Baseline Bug Reproduction Harness (V5.1 ea6914c)
 * Reproduces and records quantitative + screenshot evidence for all 6 owner-reported bugs
 * BEFORE implementing Project Precision fixes.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import WebSocket from "ws";
import {
  LEVELS,
  TRACKS,
  compileTrackNetwork,
  grid,
  placeCarOnTrack,
  stepFixed,
} from "../race.js";

const PORT = 8852;
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v52/baseline";
fs.mkdirSync(OUT_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runPhysicsBaselineAudit() {
  // 1. Reproduce Plaza Tire Barrier + Pavilion pass-through on drift_arena
  const netArena = compileTrackNetwork("drift_arena");
  const pl = netArena.plazas[0];
  const carPlaza = grid(0, false, { model: 0 }, "drift_arena");
  // Place inside plaza facing outer edge (side = +1, so heading along plaza +rightX/+rightZ)
  const outYaw = Math.atan2(pl.cosA, -pl.sinA); // world heading pointing along +localX
  carPlaza.wx = pl.cx + pl.cosA * (pl.rx - 14);
  carPlaza.wz = pl.cz + pl.sinA * (pl.rx - 14);
  carPlaza.wy = pl.elev;
  carPlaza.psi = outYaw;
  carPlaza.vx = Math.sin(outYaw) * 28;
  carPlaza.vz = -Math.cos(outYaw) * 28;
  carPlaza.v = 28;
  carPlaza.vLong = 28;
  carPlaza._worldInit = true;
  carPlaza._worldTrackId = "drift_arena";
  const st1 = { clock: 1, accum: 0 };
  let maxCollidedPlaza = 0;
  let maxLocalX = -Infinity;
  for (let i = 0; i < 180; i++) {
    stepFixed([carPlaza], { 0: { throttle: 1, brake: 0, steer: 0 } }, 1 / 60, st1, "drift_arena", { freeRoam: true });
    maxCollidedPlaza = Math.max(maxCollidedPlaza, carPlaza.collided || 0);
    const lx = (carPlaza.wx - pl.cx) * pl.cosA + (carPlaza.wz - pl.cz) * pl.sinA;
    if (lx > maxLocalX) maxLocalX = lx;
  }

  // 2. Reproduce Start Gantry Pillar (d=0, x=rHalf+2.2) pass-through on nurburgring
  const netNurb = compileTrackNetwork("nurburgring");
  const carGantry = grid(0, false, { model: 0 }, "nurburgring");
  const gantryX = netNurb.roadHalf + 2.2;
  placeCarOnTrack(carGantry, "nurburgring", netNurb.length - 16, gantryX, 0);
  carGantry.v = 34;
  placeCarOnTrack(carGantry, "nurburgring", netNurb.length - 16, gantryX, 0);
  const st2 = { clock: 1, accum: 0 };
  let maxCollidedGantry = 0;
  let crossedStartLine = false;
  for (let i = 0; i < 90; i++) {
    stepFixed([carGantry], { 0: { throttle: 1, brake: 0, steer: 0 } }, 1 / 60, st2, "nurburgring", { freeRoam: true });
    maxCollidedGantry = Math.max(maxCollidedGantry, carGantry.collided || 0);
    if (carGantry.d > netNurb.length + 6) crossedStartLine = true;
  }

  // 3. Reproduce Bot 2.0s teleport reset when held stalled
  const bot = grid(1, true, { model: 1 }, "nurburgring");
  placeCarOnTrack(bot, "nurburgring", 80, 0, 0);
  const startD = bot.d;
  const st3 = { clock: 2.5, accum: 0 };
  // Pin bot at low speed for 2.1s by placing a human blocker directly in front at v=0
  const blocker = grid(0, false, { model: 0 }, "nurburgring");
  placeCarOnTrack(blocker, "nurburgring", 84.8, 0, 0);
  let teleportDetected = false;
  let maxJumpM = 0;
  for (let i = 0; i < 160; i++) {
    const prevWx = bot.wx;
    const prevWz = bot.wz;
    stepFixed([blocker, bot], { 0: { throttle: 0, brake: 1, steer: 0 } }, 1 / 60, st3, "nurburgring", { level: 2 });
    const jump = Math.hypot(bot.wx - prevWx, bot.wz - prevWz);
    if (jump > maxJumpM) maxJumpM = jump;
    if (jump > 1.5 && bot.v >= 15) teleportDetected = true;
    // Keep blocker parked
    blocker.vx = 0;
    blocker.vz = 0;
    blocker.v = 0;
  }

  return {
    plazaPassThrough: {
      plazaId: pl.id,
      tireBarrierLocalX: +(pl.rx + 1.4).toFixed(2),
      pavilionLocalX: +(pl.rx + 10.5).toFixed(2),
      carFinalLocalX: +maxLocalX.toFixed(2),
      maxCollided: +maxCollidedPlaza.toFixed(3),
      passedThroughTireWallAndPavilion: maxLocalX > pl.rx + 14 && maxCollidedPlaza === 0,
    },
    gantryPillarPassThrough: {
      pillarX: +gantryX.toFixed(2),
      finalD: +carGantry.d.toFixed(2),
      crossedStartLine,
      maxCollided: +maxCollidedGantry.toFixed(3),
      passedThroughPillar: crossedStartLine && maxCollidedGantry === 0,
    },
    botAudit: {
      levelCount: LEVELS.length,
      levelNames: LEVELS.map((l) => l.name),
      hasStaticColliderGrid: Boolean(netNurb.colliderGrid),
      colliderCount: Array.isArray(netNurb.colliders) ? netNurb.colliders.length : 0,
      stalledBotTeleportDetected: teleportDetected,
      stalledBotMaxSingleStepJumpM: +maxJumpM.toFixed(2),
      botEndD: +bot.d.toFixed(2),
      startD,
    },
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

async function main() {
  const physAudit = runPhysicsBaselineAudit();
  const srv = await startServer();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v52-base-"));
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
      "--window-size=1280,800",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let ws;
  const mobileAudit = {};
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

    // A. Capture live visual screenshot of car clipping right through Apex Drift Complex outer tire wall
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await goto(`http://127.0.0.1:${PORT}/?track=drift_arena&mode=freeroam&model=0`);
    await sleep(1400);
    await evalJs(`document.getElementById("solo")?.click();`);
    await sleep(700);
    // Drive into outer tire-stack barrier on plaza (+localX = rx + 1.4)
    const clipInfo = await evalJs(`(async () => {
      const p = window.__TOPRACING_QA__.placeInPlaza(0, 0);
      // Place directly overlapping outer tire stack row (pl.rx + 1.4)
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
      return p;
    })()`);
    await sleep(450);
    // Measure pass-through in browser via placeInPlaza + driving through right edge
    await evalJs(`(() => {
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
      const st = window.__TOPRACING_QA__.place(0, 17.7, 0, 12);
      return st;
    })()`);
    await sleep(300);
    await snap("baseline-obstacle-passthrough.png");

    // B. Mobile Fullscreen + HUD Obstruction + Menu/Garage Baseline across representative viewports
    const viewports = [
      { key: "568x320_land", w: 568, h: 320, mobile: true },
      { key: "640x360_land", w: 640, h: 360, mobile: true },
      { key: "844x390_land", w: 844, h: 390, mobile: true },
      { key: "390x844_port", w: 390, h: 844, mobile: true },
    ];

    for (const vp of viewports) {
      await send("Emulation.setDeviceMetricsOverride", {
        width: vp.w,
        height: vp.h,
        deviceScaleFactor: 2,
        mobile: vp.mobile,
      });
      await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      await goto(`http://127.0.0.1:${PORT}/?track=nurburgring&mode=circuit&model=0`);
      await sleep(1100);

      // Measure Main Menu & Fullscreen button presence
      const menuStats = await evalJs(`(() => {
        const vw = window.innerWidth, vh = window.innerHeight;
        const menu = document.getElementById("menu")?.getBoundingClientRect();
        const top = document.getElementById("topbar")?.getBoundingClientRect();
        const fsBtns = document.querySelectorAll("[id*='fullscreen'], [data-fullscreen]").length;
        const overflowX = document.documentElement.scrollWidth > vw + 1;
        return {
          vw, vh,
          fullscreenButtonsFound: fsBtns,
          menuHeightPct: menu ? +(menu.height / vh * 100).toFixed(1) : 0,
          topbarHeightPct: top ? +(top.height / vh * 100).toFixed(1) : 0,
          overflowX,
        };
      })()`);

      if (vp.key === "390x844_port") await snap("baseline-mobile-menu-390x844.png");
      if (vp.key === "844x390_land") {
        await evalJs(`document.getElementById("tab-garage")?.click();`);
        await sleep(500);
        const garStats = await evalJs(`(() => {
          const vh = window.innerHeight;
          const m = document.getElementById("menu")?.getBoundingClientRect();
          const t = document.getElementById("topbar")?.getBoundingClientRect();
          return { garageDockPct: m ? +(m.height / vh * 100).toFixed(1) : 0, topPct: t ? +(t.height / vh * 100).toFixed(1) : 0 };
        })()`);
        menuStats.garage = garStats;
        await snap("baseline-mobile-garage-844x390.png");
        await evalJs(`document.getElementById("tab-race")?.click();`);
        await sleep(300);
      }

      // Launch Race & Measure Opaque HUD Viewport Coverage
      await evalJs(`document.getElementById("solo")?.click();`);
      await sleep(900);
      const hudStats = await evalJs(`(() => {
        const vw = window.innerWidth, vh = window.innerHeight;
        const totalArea = vw * vh;
        const selectors = [
          ".hud-top-left", ".hud-timing", ".hud-top-right",
          ".hud-minimap-wrap", ".hud-telemetry", "#touch-steer-pad",
          "#touch-steer-btns", "#touch-steer-wheel", ".touch-group"
        ];
        // Sample pixel grid (4px) to get exact union area without double-counting overlaps
        const step = 4;
        const rects = [];
        for (const sel of selectors) {
          const el = document.querySelector(sel);
          if (!el || el.hidden) continue;
          const cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) <= 0.02) continue;
          const r = el.getBoundingClientRect();
          if (r.width > 1 && r.height > 1) rects.push({ sel, x1: r.left, y1: r.top, x2: r.right, y2: r.bottom, w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
        }
        let covered = 0, totalSamples = 0, centerCovered = 0, centerSamples = 0;
        const cx1 = vw * 0.25, cx2 = vw * 0.75, cy1 = vh * 0.22, cy2 = vh * 0.78;
        for (let y = 2; y < vh; y += step) {
          for (let x = 2; x < vw; x += step) {
            totalSamples++;
            const inCenter = x >= cx1 && x <= cx2 && y >= cy1 && y <= cy2;
            if (inCenter) centerSamples++;
            let hit = false;
            for (let k = 0; k < rects.length; k++) {
              const r = rects[k];
              if (x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2) { hit = true; break; }
            }
            if (hit) {
              covered++;
              if (inCenter) centerCovered++;
            }
          }
        }
        // Check pairwise overlaps between HUD modules
        const overlaps = [];
        for (let i = 0; i < rects.length; i++) {
          for (let j = i + 1; j < rects.length; j++) {
            const a = rects[i], b = rects[j];
            const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
            const oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
            if (ox > 4 && oy > 4) overlaps.push(a.sel + " <-> " + b.sel + " (" + Math.round(ox) + "x" + Math.round(oy) + ")");
          }
        }
        return {
          vw, vh,
          hudCoveragePct: +(covered / totalSamples * 100).toFixed(1),
          centralZoneBlockedPct: +(centerCovered / centerSamples * 100).toFixed(1),
          visibleModules: rects.map(r => r.sel + ":" + r.w + "x" + r.h),
          overlaps,
          hasCompactHudMode: Boolean(document.getElementById("hud")?.dataset.hudMode),
          hasPauseModal: Boolean(document.getElementById("pause-modal")),
        };
      })()`);

      if (vp.key === "568x320_land") await snap("baseline-mobile-hud-568x320.png");
      if (vp.key === "640x360_land") await snap("baseline-mobile-hud-640x360.png");
      if (vp.key === "844x390_land") await snap("baseline-mobile-hud-844x390.png");
      if (vp.key === "390x844_port") await snap("baseline-mobile-hud-390x844.png");

      mobileAudit[vp.key] = { menu: menuStats, hud: hudStats };
    }

    const report = {
      capturedAt: new Date().toISOString(),
      gitBaseline: "ea6914c (v5.1.0-precision-baseline)",
      physicsAndAiAudit: physAudit,
      clipInfo,
      mobileAudit,
      errors,
    };
    fs.writeFileSync(path.join(OUT_DIR, "baseline-report.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    try { ws?.close(); } catch {}
    chrome.kill("SIGKILL");
    srv.kill("SIGKILL");
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
