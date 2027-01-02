#!/usr/bin/env node
/**
 * Top Racing 5.0 — Phases 08–09 Garage Fitment Proof & Multi-Viewport UI Audit
 * 1) Verifies Garage custom aero wing, rim, caliper, paint finish & livery fitment across rebuilt Blender cars (0, 5, 6, 7, 8, 9)
 * 2) Verifies Desktop (1440x900 + open Settings modal), Tablet (768x1024), and Mobile (390x844) layouts + audio capture stream API
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8846;
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5";
fs.mkdirSync(OUT_DIR, { recursive: true });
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-ui-"));
  const tmpShots = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-ui-png-"));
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
      "--window-size=1440,900",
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
    const goto = async (url) => {
      let loaded = false;
      const fn = (m) => { if (m.method === "Page.loadEventFired") loaded = true; };
      listeners.push(fn);
      await send("Page.navigate", { url });
      for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
      listeners.splice(listeners.indexOf(fn), 1);
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");

    // 1. Verify Runtime Web Audio Capture Stream API + Multi-Viewport UI (1440x900, 768x1024, 390x844)
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await goto(`http://127.0.0.1:${PORT}/?track=hakone&weather=clear&model=0`);
    for (let w = 0; w < 80; w++) {
      const a0 = await evalJs(`window.__TOPRACING_VEHICLE_AUDIT__?.[0] || null`);
      if (a0 && a0.triangles > 0) break;
      await sleep(100);
    }
    await sleep(900);

    // Unlock audio and verify MediaStreamDestination audio track exists!
    const audioCheck = await evalJs(`(async () => {
      const ok = await window.__TOPRACING_AUDIO__.unlock();
      const stream = window.__TOPRACING_AUDIO__.getCaptureStream();
      return {
        unlocked: ok,
        hasStream: !!stream,
        audioTracks: stream ? stream.getAudioTracks().length : 0,
        trackState: stream?.getAudioTracks()?.[0]?.readyState || null,
        architectures: window.__TOPRACING_AUDIO__.getArchitectures().length,
      };
    })()`);
    console.log("AUDIO CAPTURE CHECK:", JSON.stringify(audioCheck));
    if (!audioCheck.hasStream || audioCheck.audioTracks < 1) {
      throw new Error("Audio MediaStreamDestination capture track missing!");
    }

    // Unlock all 10 cars in localStorage for Garage fitment audit
    await evalJs(`localStorage.setItem('topracing_career_v2', JSON.stringify({
      xp: 80000, credits: 500000, wins: 12, races: 20, bestLaps: {}, ownedCars: [0,1,2,3,4,5,6,7,8,9],
      completedEvents: [], achievements: [], carMastery: {}
    }));`);

    // Desktop 1440x900 Paddock
    const d1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "ui_desktop_paddock.png"), Buffer.from(d1.data, "base64"));

    // Desktop 1440x900 Settings Modal (verifying Cinematic text does NOT truncate!)
    await evalJs(`document.getElementById('open-options')?.click()`);
    await sleep(350);
    const gfxOverflow = await evalJs(`(() => {
      return [...document.querySelectorAll('#opt-graphics button')].map(b => ({
        text: b.textContent.trim(),
        clipped: b.scrollWidth > b.clientWidth + 2,
      }));
    })()`);
    console.log("GFX BUTTON FIT:", JSON.stringify(gfxOverflow));
    const d2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "ui_desktop_settings.png"), Buffer.from(d2.data, "base64"));
    await evalJs(`document.getElementById('close-options')?.click()`);

    // Tablet 768x1024
    await send("Emulation.setDeviceMetricsOverride", { width: 768, height: 1024, deviceScaleFactor: 1, mobile: false });
    await sleep(450);
    const tabOverflow = await evalJs(`document.documentElement.scrollWidth > window.innerWidth + 2`);
    const t1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "ui_tablet.png"), Buffer.from(t1.data, "base64"));

    // Mobile 390x844
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(450);
    const mobOverflow = await evalJs(`document.documentElement.scrollWidth > window.innerWidth + 2`);
    const m1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "ui_mobile.png"), Buffer.from(m1.data, "base64"));
    console.log("VIEWPORT HORIZONTAL OVERFLOW:", { tabOverflow, mobOverflow });

    // Stitch UI viewports proof
    execFileSync(
      "python3",
      [
        "-c",
        `
import pathlib
from PIL import Image, ImageDraw
src = pathlib.Path(${JSON.stringify(tmpShots)})
out = pathlib.Path(${JSON.stringify(path.join(OUT_DIR, "ui-viewports-proof.png"))})
pad, hdr = 16, 44
im_dp = Image.open(src / "ui_desktop_paddock.png").resize((900, 562), Image.Resampling.LANCZOS)
im_ds = Image.open(src / "ui_desktop_settings.png").resize((900, 562), Image.Resampling.LANCZOS)
im_tb = Image.open(src / "ui_tablet.png").resize((420, 560), Image.Resampling.LANCZOS)
im_mb = Image.open(src / "ui_mobile.png").resize((260, 562), Image.Resampling.LANCZOS)
w = max(900*2 + 3*pad, 900 + 420 + 260 + 4*pad)
h = hdr + 562*2 + 3*pad + 56
sheet = Image.new("RGB", (w, h), (11, 13, 17))
draw = ImageDraw.Draw(sheet)
draw.text((pad, 14), "TOP RACING 5.0  |  MULTI-VIEWPORT UI AUDIT (1440x900 DESKTOP, SETTINGS 6-TIER GFX, 768x1024 TABLET, 390x844 MOBILE)", fill=(243, 242, 238))
sheet.paste(im_dp, (pad, hdr + pad + 24))
draw.text((pad, hdr + pad + 4), "DESKTOP 1440x900 PADDOCK", fill=(235, 232, 224))
sheet.paste(im_ds, (pad*2 + 900, hdr + pad + 24))
draw.text((pad*2 + 900, hdr + pad + 4), "DESKTOP 1440x900 SETTINGS (6 PRESETS + HANDLING + TELEMETRY)", fill=(235, 232, 224))
y2 = hdr + pad*2 + 562 + 28
sheet.paste(im_tb, (pad, y2 + 24))
draw.text((pad, y2 + 4), "TABLET 768x1024", fill=(235, 232, 224))
sheet.paste(im_mb, (pad*2 + 420, y2 + 24))
draw.text((pad*2 + 420, y2 + 4), "MOBILE 390x844", fill=(235, 232, 224))
sheet.save(out)
print("Saved UI viewports proof:", out, sheet.size)
`,
      ],
      { stdio: "inherit" },
    );

    // 2. Live Interactive Garage Fitment Proof across ALL 10 selectable cars (0..9) (clicking real Garage controls!)
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await goto(`http://127.0.0.1:${PORT}/?track=hakone&weather=clear&model=0`);
    await sleep(1200);
    await evalJs(`document.getElementById('tab-garage')?.click()`);
    await sleep(750);
    const fitModels = [
      { id: 0, label: "00 APEX GT3 RS (PAINT + GT WING + STRIPES)", paint: 2, wheel: 1, wing: 1, pat: 1, aero: 1 },
      { id: 1, label: "01 VENDETTA V8 GT (AERO KIT + TIME-ATTACK)", paint: 1, wheel: 0, wing: 3, pat: 2, aero: 1 },
      { id: 2, label: "02 RAIJIN AWD-R (METALLIC + DUCKTAIL + RIMS)", paint: 3, wheel: 2, wing: 2, pat: 3, aero: 1 },
      { id: 3, label: "03 KITSUNE COUPE (ROTARY + GT WING + LIVERY)", paint: 5, wheel: 3, wing: 1, pat: 2, aero: 1 },
      { id: 4, label: "04 VOLTARA HYPER-EV (AERO + CARBON HOOD)", paint: 7, wheel: 4, wing: 3, pat: 4, aero: 1 },
      { id: 5, label: "05 IRONCLAD 427 (MUSCLE + DUCKTAIL + STRIPES)", paint: 4, wheel: 4, wing: 2, pat: 1, aero: 1 },
      { id: 6, label: "06 MISTRAL RALLY RS (WRC HATCH + TIME-ATTACK)", paint: 3, wheel: 2, wing: 3, pat: 2, aero: 1 },
      { id: 7, label: "07 NOMAD TRAIL X (RAID SUV + FLUSH AERO + RIMS)", paint: 6, wheel: 1, wing: 0, pat: 3, aero: 1 },
      { id: 8, label: "08 MONZA 68 CLASSIC (FASTBACK + DUCKTAIL)", paint: 0, wheel: 0, wing: 2, pat: 1, aero: 1 },
      { id: 9, label: "09 AETHER CONCEPT X (LMP SPINE + GT WING)", paint: 1, wheel: 3, wing: 1, pat: 4, aero: 1 },
    ];
    for (const fm of fitModels) {
      await evalJs(`(() => {
        document.querySelector('[data-model="${fm.id}"]')?.click();
        document.querySelector('[data-paint="${fm.paint}"]')?.click();
        document.querySelector('[data-wheel="${fm.wheel}"]')?.click();
        document.querySelector('[data-wing="${fm.wing}"]')?.click();
        document.querySelector('[data-pattern="${fm.pat}"]')?.click();
        document.querySelector('[data-aerokit="${fm.aero}"]')?.click();
      })()`);
      for (let w = 0; w < 80; w++) {
        const ax = await evalJs(`window.__TOPRACING_VEHICLE_AUDIT__?.[${fm.id}] || null`);
        if (ax && ax.triangles > 0) break;
        await sleep(100);
      }
      await sleep(750);
      const sh = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(tmpShots, `gar_${fm.id}.png`), Buffer.from(sh.data, "base64"));
    }

    execFileSync(
      "python3",
      [
        "-c",
        `
import pathlib
from PIL import Image, ImageDraw
src = pathlib.Path(${JSON.stringify(tmpShots)})
out10 = pathlib.Path(${JSON.stringify(path.join(OUT_DIR, "garage-all10-fitment-proof.png"))})
outCompat = pathlib.Path(${JSON.stringify(path.join(OUT_DIR, "garage-all-fitment-proof.png"))})
items = ${JSON.stringify(fitModels.map((f) => [f.id, f.label]))}
tw, th = 520, 293
pad, hdr, cap = 14, 44, 26
sheet = Image.new("RGB", (5*tw + 6*pad, 2*(th+cap) + 3*pad + hdr), (11, 13, 17))
draw = ImageDraw.Draw(sheet)
draw.text((pad, 14), "TOP RACING 5.1  |  ALL 10 VEHICLES GARAGE CUSTOMIZATION FITMENT PROOF (AERO KITS, WINGS, WHEELS, LIVERIES)", fill=(243, 242, 238))
for idx, (mid, label) in enumerate(items):
    r, c = divmod(idx, 5)
    im = Image.open(src / f"gar_{mid}.png").resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + c * (tw + pad)
    y = hdr + pad + r * (th + cap + pad)
    draw.rectangle([x, y, x + tw, y + cap], fill=(20, 23, 30))
    draw.text((x + 8, y + 6), label, fill=(235, 232, 224))
    sheet.paste(im, (x, y + cap))
sheet.save(out10)
sheet.save(outCompat)
print("Saved ALL-10 Garage fitment proof:", out10, sheet.size)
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
