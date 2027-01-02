#!/usr/bin/env node
/**
 * Top Racing 4.0 — 10-Vehicle Multi-Angle Contact Sheet Renderer (Front-3/4, Profile, Rear-3/4)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8822;
const OUT_IMG =
  process.argv[2] ||
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v4/v4-vehicle-contact-sheet.png";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CAR_NAMES = [
  "0: Apex GT3 RS",
  "1: Vendetta V8 GT",
  "2: Raijin AWD-R",
  "3: Kitsune Coupe",
  "4: Voltara Hyper-EV",
  "5: Ironclad 427",
  "6: Mistral Rally RS",
  "7: Nomad Trail X",
  "8: Monza 68 Classic",
  "9: Aether Concept X",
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-sheet-"));
  const tmpShots = fs.mkdtempSync(path.join(os.tmpdir(), "tr-sheet-png-"));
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

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });

    // Load a clean inline viewer page using the exact Three.js + GLTFLoader + our world.js PBR materials!
    let loaded = false;
    listeners.push((m) => { if (m.method === "Page.loadEventFired") loaded = true; });
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/` });
    for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
    await sleep(1200);

    // Hide UI chrome & set clean studio inspection angles using the real app's garage + orbit drag
    await evalJs(`(() => {
      // Unlock all 10 vehicles in memory via garage preview & hide UI dock so full car fills viewport
      localStorage.setItem('topracing_career_v1', JSON.stringify({
        credits: 500000, xp: 50000, level: 25,
        ownedCars: [0,1,2,3,4,5,6,7,8,9],
        completedEvents: [], achievements: [], carMastery: {}
      }));
    })()`);
    loaded = false;
    await send("Page.reload", { ignoreCache: true });
    for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
    await sleep(1200);

    // Open garage so we can switch cars cleanly
    await evalJs(`(() => {
      document.getElementById('tab-garage')?.click();
      // Temporarily collapse UI chrome visually for pure clean vehicle shots
      const s = document.createElement('style');
      s.textContent = '#topbar,#menu,#stage-hero,#orbit-hint,#shade{opacity:0!important;pointer-events:none!important;}';
      document.head.appendChild(s);
    })()`);
    await sleep(400);

    const angles = [
      { tag: "front34", dx: -165 },
      { tag: "profile", dx: -145 },
      { tag: "rear34", dx: -145 },
    ];

    // Capture 3 angles for all 10 cars
    for (let idx = 0; idx < 10; idx++) {
      await evalJs(`(() => {
        const btns = [...document.querySelectorAll('#model-picker button')];
        if (btns[${idx}]) btns[${idx}].click();
      })()`);
      await sleep(750);
      // Capture 3 distinct views: Rear-3/4 -> Left Profile -> Front-3/4
      const shotNames = ["a0", "a1", "a2"];
      for (let a = 0; a < 3; a++) {
        if (a > 0) {
          await send("Input.dispatchMouseEvent", { type: "mousePressed", x: 480, y: 260, button: "left", clickCount: 1 });
          for (let step = 1; step <= 8; step++) {
            await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 480 - step * 26, y: 260, buttons: 1 });
            await sleep(22);
          }
          await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 480 - 208, y: 260, button: "left", clickCount: 1 });
          await sleep(300);
        }
        const { data } = await send("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(path.join(tmpShots, `car_${idx}_${shotNames[a]}.png`), Buffer.from(data, "base64"));
      }
      // Reset orbit back by dragging opposite
      await send("Input.dispatchMouseEvent", { type: "mousePressed", x: 260, y: 260, button: "left", clickCount: 1 });
      for (let step = 1; step <= 16; step++) {
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 260 + step * 26, y: 260, buttons: 1 });
        await sleep(16);
      }
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 260 + 416, y: 260, button: "left", clickCount: 1 });
      await sleep(180);
    }

    // Stitch 10 rows x 3 columns contact sheet with Pillow
    execFileSync("python3", [
      "-c",
      `
import pathlib
from PIL import Image, ImageDraw
src = pathlib.Path(${JSON.stringify(tmpShots)})
out = pathlib.Path(${JSON.stringify(OUT_IMG)})
out.parent.mkdir(parents=True, exist_ok=True)
names = ${JSON.stringify(CAR_NAMES)}
tw, th = 420, 236
pad = 10
sheet = Image.new("RGB", (3*tw + 4*pad, 10*th + 11*pad), (14, 16, 20))
draw = ImageDraw.Draw(sheet)
for r in range(10):
    for c in range(3):
        im = Image.open(src / f"car_{r}_a{c}.png").resize((tw, th), Image.Resampling.LANCZOS)
        x = pad + c * (tw + pad)
        y = pad + r * (th + pad)
        sheet.paste(im, (x, y))
        if c == 0:
            draw.rectangle([x, y, x + 210, y + 24], fill=(11, 12, 15))
            draw.text((x + 8, y + 6), names[r], fill=(243, 242, 238))
sheet.save(out)
print("Saved contact sheet:", out, sheet.size)
`,
    ], { stdio: "inherit" });
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.kill(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tmpShots, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
