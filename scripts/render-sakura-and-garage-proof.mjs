#!/usr/bin/env node
/**
 * Top Racing 4.0 — Step 2 Visual Proof Renderer
 * 1. sakura-cohesion-vistas.png (2x2 Sakura Summit cohesion + velocity-coupled drift VFX proof)
 * 2. garage-customization-proof.png (2x2 live Studio Showroom Garage customization proof)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8826;
const MEDIA_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v4";
const OUT_SAKURA = path.join(MEDIA_DIR, "sakura-cohesion-vistas.png");
const OUT_GARAGE = path.join(MEDIA_DIR, "garage-customization-proof.png");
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-step2-"));
  const tmpShots = fs.mkdtempSync(path.join(os.tmpdir(), "tr-step2-png-"));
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
      else listeners.forEach((fn) => fn(m));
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

    const navigateAndWait = async (url, extraMs = 1500) => {
      let loaded = false;
      const fn = (m) => { if (m.method === "Page.loadEventFired") loaded = true; };
      listeners.push(fn);
      await send("Page.navigate", { url });
      for (let i = 0; i < 220 && !loaded; i++) await sleep(50);
      await sleep(extraMs);
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    // Seed rich career credits so all cars, rims, wings, and upgrades can be customized freely
    await navigateAndWait(`http://127.0.0.1:${PORT}/?track=hakone&weather=golden&model=0`, 800);
    await evalJs(`(() => {
      localStorage.setItem('topracing_career_v1', JSON.stringify({
        credits: 500000, xp: 60000, level: 28,
        ownedCars: [0,1,2,3,4,5,6,7,8,9],
        completedEvents: [], achievements: [], carMastery: {}
      }));
    })()`);

    // =========================================================================
    // PART A: SAKURA SUMMIT COHESION & VELOCITY-COUPLED DRIFT VFX (4 PANELS)
    // =========================================================================
    // Panel 1: Start Straight -> Torii Gate -> 5-Tier Pagoda & Mt. Fuji Open Valley Vista
    await navigateAndWait(`http://127.0.0.1:${PORT}/?track=hakone&weather=golden&model=0`, 1400);
    await evalJs(`(() => {
      document.querySelector('[data-mode="freeroam"]')?.click();
      setTimeout(() => document.getElementById('solo')?.click(), 140);
      setTimeout(() => document.getElementById('skip-intro')?.click(), 650);
    })()`);
    await sleep(1750);
    // Hold W briefly (1.4s) so car rolls down start straight framing Torii (150m) + 5-Tier Pagoda (195m) + Mt. Fuji!
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "w", code: "KeyW", windowsVirtualKeyCode: 87 });
    await sleep(1400);
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "w", code: "KeyW", windowsVirtualKeyCode: 87 });
    await sleep(120);
    fs.writeFileSync(
      path.join(tmpShots, "sak_1.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"),
    );
    console.log("Captured sak_1 (Start Vista -> Torii, Pagoda & Mt. Fuji)");

    // Panel 2 & 3: Drive along Sakura Summit with qa=chase (auto-drive keeps racing line smoothly)
    await navigateAndWait(`http://127.0.0.1:${PORT}/?qa=chase&track=hakone&weather=golden&model=0`, 1000);
    // Capture right around Teahouse & 2nd Torii (~d=490m)
    await sleep(2200);
    fs.writeFileSync(
      path.join(tmpShots, "sak_2.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"),
    );
    console.log("Captured sak_2 (Teahouse, Toro Lanterns & Mid-Mountain Section)");

    // Continue along Sakura Summit right onto Crimson Arch Bridge & River Gorge (~d=950m)
    await sleep(5100);
    fs.writeFileSync(
      path.join(tmpShots, "sak_3.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"),
    );
    console.log("Captured sak_3 (Crimson Arch Bridge & Valley Gorge)");

    // Panel 4: Touge Drift Action with velocity-coupled 4-wheel tyre smoke & skid ribbons!
    await navigateAndWait(`http://127.0.0.1:${PORT}/?qa=drift&track=hakone&weather=golden&model=0`, 950);
    // Hold right turn + handbrake briefly for deep dramatic drift plume trailing along trajectory
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "w", code: "KeyW", windowsVirtualKeyCode: 87 });
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: "d", code: "KeyD", windowsVirtualKeyCode: 68 });
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: " ", code: "Space", windowsVirtualKeyCode: 32 });
    await sleep(650);
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32 });
    await sleep(420);
    fs.writeFileSync(
      path.join(tmpShots, "sak_4.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"),
    );
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "w", code: "KeyW", windowsVirtualKeyCode: 87 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "d", code: "KeyD", windowsVirtualKeyCode: 68 });
    console.log("Captured sak_4 (Velocity-Coupled Drift Smoke & Skid Ribbons)");

    // =========================================================================
    // PART B: LIVE GARAGE CUSTOMIZATION PROOF (4 PANELS IN STUDIO SHOWROOM)
    // =========================================================================
    await navigateAndWait(`http://127.0.0.1:${PORT}/?qa=garage&model=1`, 1400);

    // Panel 1: Paint & Livery (Cobalt/Emerald Metallic + Racing Stripes on Vendetta V8 GT)
    await evalJs(`(() => {
      document.querySelector('[data-gsub="paint"]')?.click();
      const paints = [...document.querySelectorAll('#livery-picker button')];
      if (paints[3]) paints[3].click();
      document.querySelector('#finish-picker [data-finish="0"]')?.click();
      document.querySelector('#pattern-picker [data-pattern="1"]')?.click();
    })()`);
    await sleep(950);
    fs.writeFileSync(
      path.join(tmpShots, "gar_1.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"),
    );
    console.log("Captured gar_1 (Custom Paint + Racing Livery)");

    // Panel 2: Wheels, Forged Rims & Colored Brake Calipers (live zoom to front wheel!)
    await evalJs(`(() => {
      document.querySelector('[data-gsub="wheels"]')?.click();
      document.querySelector('#wheel-picker [data-wheel="3"]')?.click();
      document.querySelector('#tyre-picker [data-tyre="1"]')?.click();
      const rims = [...document.querySelectorAll('#rim-picker button')];
      if (rims[2]) rims[2].click();
      const cals = [...document.querySelectorAll('#caliper-picker button')];
      if (cals[2]) cals[2].click();
    })()`);
    await sleep(1100);
    fs.writeFileSync(
      path.join(tmpShots, "gar_2.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"),
    );
    console.log("Captured gar_2 (Wheels, Forged Gold Rims & Colored Caliper Close-Up)");

    // Panel 3: Upgrades, Dual Carbon Aero Wing & Lowered Stance (orbit back to overview on Apex GT3 RS)
    await evalJs(`(() => {
      document.querySelector('[data-gsub="cars"]')?.click();
      const cars = [...document.querySelectorAll('#model-picker button')];
      if (cars[2]) cars[2].click(); // Raijin AWD-R with custom wing/stance/paint
    })()`);
    await sleep(600);
    await evalJs(`(() => {
      document.querySelector('[data-gsub="paint"]')?.click();
      const paints = [...document.querySelectorAll('#livery-picker button')];
      if (paints[1]) paints[1].click();
      document.querySelector('#pattern-picker [data-pattern="2"]')?.click();
      document.querySelector('[data-gsub="upgrades"]')?.click();
      document.querySelector('#wing-picker [data-wing="3"]')?.click();
      document.querySelector('#stance-picker [data-stance="0"]')?.click();
      document.querySelector('[data-gsub="cars"]')?.click(); // overview camera showing full wing + stance!
    })()`);
    await sleep(1050);
    fs.writeFileSync(
      path.join(tmpShots, "gar_3.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"),
    );
    console.log("Captured gar_3 (Custom Livery + Dual Carbon Wing + Lowered Stance)");

    // Panel 4: Live Twin-N2O / Mach Booster Plasma Jet Preview in Rear-3/4 Booster Focus!
    await evalJs(`(() => {
      document.querySelector('[data-gsub="upgrades"]')?.click();
      document.querySelector('#booster-picker [data-booster="3"]')?.click();
    })()`);
    await sleep(750);
    // Re-click Mach -> Twin-N2O right before screenshot so plasma preview flame is at peak luminance
    await evalJs(`(() => { document.querySelector('#booster-picker [data-booster="0"]')?.click(); })()`);
    await sleep(160);
    fs.writeFileSync(
      path.join(tmpShots, "gar_4.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"),
    );
    console.log("Captured gar_4 (Live Twin-N2O Plasma Booster Preview)");

    // Stitch both 2x2 high-res sheets with Pillow (caption bar cleanly ABOVE each frame so ZERO HUD/UI overlap!)
    execFileSync(
      "python3",
      [
        "-c",
        `
import pathlib
from PIL import Image, ImageDraw

src = pathlib.Path(${JSON.stringify(tmpShots)})

def stitch(pairs, title, out_path):
    tw, th = 920, 518
    cap_h = 28
    pad, hdr = 16, 46
    cell_h = th + cap_h
    im_out = Image.new("RGB", (2*tw + 3*pad, 2*cell_h + 3*pad + hdr), (11, 13, 17))
    draw = ImageDraw.Draw(im_out)
    draw.text((pad, 15), title, fill=(243, 242, 238))
    for i, (fn, label) in enumerate(pairs):
        r, c = divmod(i, 2)
        im = Image.open(src / fn).resize((tw, th), Image.Resampling.LANCZOS)
        x = pad + c * (tw + pad)
        y = hdr + pad + r * (cell_h + pad)
        draw.rectangle([x, y, x + tw, y + cap_h], fill=(20, 23, 30))
        draw.text((x + 10, y + 7), label, fill=(235, 232, 224))
        im_out.paste(im, (x, y + cap_h))
    pathlib.Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    im_out.save(out_path)
    print("Saved:", out_path, im_out.size)

stitch([
    ("sak_1.png", "01 START STRAIGHT -> TORII, 5-TIER PAGODA & MT. FUJI VALLEY VISTA"),
    ("sak_2.png", "02 MID-MOUNTAIN TOUGE -> TEAHOUSE, LANTERNS & SAKURA GROVE"),
    ("sak_3.png", "03 CRIMSON ARCH BRIDGE -> RIVER GORGE & STRATIFIED CLIFFS"),
    ("sak_4.png", "04 DRIFT ACTION -> VELOCITY-COUPLED 4-WHEEL SMOKE & SKID RIBBONS"),
], "TOP RACING 4.0  |  SAKURA SUMMIT COHESION & VELOCITY-COUPLED VFX PROOF", ${JSON.stringify(OUT_SAKURA)})

stitch([
    ("gar_1.png", "01 PAINT, METALLIC FINISH & RACING STRIPES (LIVE GARAGE UI)"),
    ("gar_2.png", "02 3D WHEELS, FORGED RIMS & COLORED CALIPERS (CLOSE-UP)"),
    ("gar_3.png", "03 CUSTOM LIVERY, DUAL CARBON AERO WING & LOWERED STANCE"),
    ("gar_4.png", "04 LIVE TWIN-N2O PLASMA BOOSTER EXHAUST PREVIEW"),
], "TOP RACING 4.0  |  STUDIO SHOWROOM GARAGE CUSTOMIZATION PROOF", ${JSON.stringify(OUT_GARAGE)})
`,
      ],
      { stdio: "inherit" },
    );
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.kill(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tmpShots, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
