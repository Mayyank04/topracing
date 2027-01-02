#!/usr/bin/env node
/**
 * Top Racing 5.0 — Phases 06–07 Verification & Visual Proof
 * Captures 4-panel Chrome Metal WebGL2 proof (media/v5/cinematic-shadows-and-drift-vfx.png):
 *   01: Cinematic 2048px PCFSoft dappled canopy shadows + clean gripped S-bend (ZERO smoke!)
 *   02: Active handbrake/power-oversteer drift on Sakura Summit (dual rear smoke + skid marks!)
 *   03: Smoking 360-degree donut on Apex Central Drift Skidpad (arena_central_pad)
 *   04: Settings modal showing all 6 named Graphics Presets (Perf/Low/Med/High/Ultra/Cinematic + Auto)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8842;
const OUT_IMG =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/cinematic-shadows-and-drift-vfx.png";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-gfx-"));
  const tmpShots = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-gfx-png-"));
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
        else if (m.method === "Log.entryAdded" && m.params.entry?.level === "error") errors.push(m.params.entry.text);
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

    const keyDown = (code, key, vk) =>
      send("Input.dispatchKeyEvent", { type: "keyDown", code, key, windowsVirtualKeyCode: vk });
    const keyUp = (code, key, vk) =>
      send("Input.dispatchKeyEvent", { type: "keyUp", code, key, windowsVirtualKeyCode: vk });

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    let loaded = false;
    listeners.push((m) => { if (m.method === "Page.loadEventFired") loaded = true; });
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?track=hakone&weather=clear&model=0` });
    for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
    await sleep(1800);

    // 04: Open Settings modal (#open-options!) & select Cinematic preset + verify all 6 presets + Auto
    await evalJs(`(() => {
      document.getElementById('open-options')?.click();
      document.querySelector('[data-gfx="cinematic"]')?.click();
    })()`);
    await sleep(450);
    const gfxCheck = await evalJs(`(() => ({
      buttons: [...document.querySelectorAll('#opt-graphics button')].map(b => ({ gfx: b.dataset.gfx, label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') })),
      stats: window.__TOPRACING_STATS__ || null,
    }))()`);
    console.log("Graphics presets:", JSON.stringify(gfxCheck));
    if (gfxCheck.buttons.length !== 7) throw new Error("Expected 7 graphics buttons (6 presets + Auto)");
    const s4 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "04_settings_gfx.png"), Buffer.from(s4.data, "base64"));

    // Close Settings and start Solo Free Roam on Sakura Summit under Cinematic preset!
    await evalJs(`(() => {
      document.getElementById('close-options')?.click();
      document.querySelector('[data-mode="freeroam"]')?.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(900);
    await evalJs(`document.getElementById('skip-intro')?.click()`);
    await sleep(600);

    // 01: Clean gripped driving through Sakura Summit dappled canopy shade (W + gentle D)
    await keyDown("KeyW", "w", 87);
    await sleep(1900);
    await keyDown("KeyD", "d", 68);
    await sleep(550);
    const gripState = await evalJs(`(() => {
      const s = window.__TOPRACING_QA__.getState();
      return { kmh: Math.round((s.v || 0) * 3.6), drifting: s.drifting, quality: window.__TOPRACING_STATS__?.quality };
    })()`);
    console.log("01 Gripped Turn State:", JSON.stringify(gripState));
    const s1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "01_cinematic_grip.png"), Buffer.from(s1.data, "base64"));
    await keyUp("KeyD", "d", 68);

    // 02: Active handbrake + power-oversteer drift on Sakura Summit Blossom S-Bend (dual smoke + skid marks!)
    await evalJs(`window.__TOPRACING_QA__.place(355, -2, 0.28, 32)`);
    await sleep(80);
    await keyDown("KeyD", "d", 68);
    await keyDown("Space", " ", 32);
    await sleep(360);
    await keyUp("Space", " ", 32);
    await sleep(420);
    await keyUp("KeyD", "d", 68);
    await keyDown("KeyA", "a", 65);
    await sleep(220);
    const driftState = await evalJs(`(() => {
      const s = window.__TOPRACING_QA__.getState();
      return { kmh: Math.round((s.v || 0) * 3.6), drifting: s.drifting, driftAngleDeg: Math.round((s.driftAngle || 0) * 57.3) };
    })()`);
    console.log("02 Active Drift State:", JSON.stringify(driftState));
    const s2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "02_active_drift_vfx.png"), Buffer.from(s2.data, "base64"));
    await keyUp("KeyA", "a", 65);
    await keyUp("KeyW", "w", 87);

    // 03: Smoking 360-degree Donut inside Apex Central Drift Skidpad (arena_central_pad) with Ironclad 427!
    loaded = false;
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?track=drift_arena&weather=clear&model=5` });
    for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
    await sleep(1500);
    await evalJs(`(() => {
      document.querySelector('[data-mode="drift"]')?.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(750);
    await evalJs(`document.getElementById('skip-intro')?.click()`);
    await sleep(250);
    await evalJs(`window.__TOPRACING_QA__.placeInPlaza(0, 3)`);
    await sleep(140);
    await keyDown("KeyW", "w", 87);
    await keyDown("KeyD", "d", 68);
    await keyDown("Space", " ", 32);
    await sleep(220);
    await keyUp("Space", " ", 32);
    await sleep(2100);
    const donutState = await evalJs(`(() => {
      const s = window.__TOPRACING_QA__.getState();
      return { kmh: Math.round((s.v || 0) * 3.6), drifting: s.drifting, driftAngleDeg: Math.round((s.driftAngle || 0) * 57.3) };
    })()`);
    console.log("03 Skidpad Donut State:", JSON.stringify(donutState));
    const s3 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "03_skidpad_donut_vfx.png"), Buffer.from(s3.data, "base64"));
    await keyUp("KeyD", "d", 68);
    await keyUp("KeyW", "w", 87);

    const meta = [
      ["01_cinematic_grip.png", "01 CINEMATIC 2048px DAPPLED SHADOWS + GRIPPED TURN (0 SMOKE)"],
      ["02_active_drift_vfx.png", "02 SAKURA S-BEND DRIFT (SLIP-GATED SMOKE & DUAL SKID MARKS)"],
      ["03_skidpad_donut_vfx.png", "03 APEX CENTRAL SKIDPAD 360 DONUT (IRONCLAD 427 BLENDER V5)"],
      ["04_settings_gfx.png", "04 SETTINGS: 6 GRAPHICS PRESETS (PERF..CINEMATIC + AUTO)"],
    ];
    execFileSync(
      "python3",
      [
        "-c",
        `
import pathlib
from PIL import Image, ImageDraw
src = pathlib.Path(${JSON.stringify(tmpShots)})
out = pathlib.Path(${JSON.stringify(OUT_IMG)})
out.parent.mkdir(parents=True, exist_ok=True)
meta = ${JSON.stringify(meta)}
tw, th = 920, 518
pad, hdr, cap = 14, 44, 28
sheet = Image.new("RGB", (2*tw + 3*pad, 2*(th+cap) + 3*pad + hdr), (11, 13, 17))
draw = ImageDraw.Draw(sheet)
draw.text((pad, 14), "TOP RACING 5.0  |  PHASES 06-07: CINEMATIC SHADOWS, GROUNDED CHASE CAM & SLIP-GATED VFX", fill=(243, 242, 238))
for idx, (fn, label) in enumerate(meta):
    r, c = divmod(idx, 2)
    im = Image.open(src / fn).resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + c * (tw + pad)
    y = hdr + pad + r * (th + cap + pad)
    draw.rectangle([x, y, x + tw, y + cap], fill=(20, 23, 30))
    draw.text((x + 10, y + 7), label, fill=(235, 232, 224))
    sheet.paste(im, (x, y + cap))
sheet.save(out)
print("Saved:", out, sheet.size)
`,
      ],
      { stdio: "inherit" },
    );

    console.log("CONSOLE/JS ERRORS:", errors.length, errors);
    if (errors.length > 0) throw new Error(`Errors: ${errors.join(" | ")}`);
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.kill(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tmpShots, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
