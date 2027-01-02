#!/usr/bin/env node
/**
 * Top Racing 4.0 — Flagship Car (Apex GT3 RS) 8-Angle Inspection Sheet Renderer
 * Captures 8 studio showroom angles including a dedicated wheel/brake-caliper close-up.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8824;
const OUT_IMG =
  process.argv[2] ||
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v4/flagship-gt3-8angles.png";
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-gt3-"));
  const tmpShots = fs.mkdtempSync(path.join(os.tmpdir(), "tr-gt3-png-"));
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

    const dragOrbit = async (dxTotal, dyTotal = 0) => {
      const steps = 12;
      const sx = 640;
      const sy = 360;
      await send("Input.dispatchMouseEvent", { type: "mousePressed", x: sx, y: sy, button: "left", clickCount: 1 });
      for (let s = 1; s <= steps; s++) {
        await send("Input.dispatchMouseEvent", {
          type: "mouseMoved",
          x: sx + (dxTotal * s) / steps,
          y: sy + (dyTotal * s) / steps,
          buttons: 1,
        });
        await sleep(20);
      }
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: sx + dxTotal, y: sy + dyTotal, button: "left", clickCount: 1 });
      await sleep(550);
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    let loaded = false;
    listeners.push((m) => { if (m.method === "Page.loadEventFired") loaded = true; });
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?qa=garage&model=0` });
    for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
    await sleep(1600);

    // Hide UI chrome cleanly so full Studio Showroom GT3 fills viewport
    await evalJs(`(() => {
      const s = document.createElement('style');
      s.id = 'qa-hide-chrome';
      s.textContent = '#topbar,#menu,#stage-hero,#orbit-hint,#shade,#panel{opacity:0!important;pointer-events:none!important;}';
      document.head.appendChild(s);
    })()`);
    await sleep(300);

    // 7 orbit angles (each 45-60 deg around the car + elevated 3/4)
    // Starting orbitYaw=0 => ang = baseYaw + 0.78*PI (Rear-Left 3/4).
    // dragOrbit(dx): orbitYaw -= dx * 0.008. So dx = -98.17 => +45 deg CCW.
    const shots = [
      { id: "01_rear_left", label: "01 REAR-LEFT 3/4 (TAILS & WING)", dx: 0, dy: 0 },
      { id: "02_rear_straight", label: "02 STRAIGHT REAR (DIFFUSER & LAMPS)", dx: -86, dy: -12 },
      { id: "03_rear_right", label: "03 REAR-RIGHT 3/4", dx: -115, dy: 12 },
      { id: "04_right_profile", label: "04 RIGHT PROFILE (SILHOUETTE)", dx: -98, dy: 0 },
      { id: "05_front_right", label: "05 FRONT-RIGHT 3/4 (HERO)", dx: -98, dy: 0 },
      { id: "06_front_straight", label: "06 STRAIGHT FRONT (LED & SPLITTER)", dx: -98, dy: -12 },
      { id: "07_front_left_high", label: "07 HIGH FRONT-LEFT 3/4 (ROOF & HOOD)", dx: -98, dy: 105 },
    ];

    for (const sh of shots) {
      if (sh.dx !== 0 || sh.dy !== 0) {
        await dragOrbit(sh.dx, sh.dy);
      }
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(tmpShots, `${sh.id}.png`), Buffer.from(data, "base64"));
      console.log(`Captured ${sh.id}`);
    }

    // 8th shot: dedicated Wheel, Tyre & Brake Caliper Close-Up via qa=wheels
    loaded = false;
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?qa=wheels&model=0` });
    for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
    await sleep(1600);
    await evalJs(`(() => {
      const s = document.createElement('style');
      s.textContent = '#topbar,#menu,#stage-hero,#orbit-hint,#shade,#panel{opacity:0!important;pointer-events:none!important;}';
      document.head.appendChild(s);
    })()`);
    await sleep(300);
    const { data: wheelData } = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(tmpShots, "08_wheel_brake.png"), Buffer.from(wheelData, "base64"));
    console.log("Captured 08_wheel_brake");

    const allMeta = [
      ...shots.map((s) => [s.id, s.label]),
      ["08_wheel_brake", "08 WHEEL, TYRE & BRAKE CALIPER CLOSE-UP"],
    ];

    // Stitch 4 cols x 2 rows high-res sheet (2560 x 790)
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
meta = ${JSON.stringify(allMeta)}
tw, th = 620, 349
pad = 14
header = 44
sheet = Image.new("RGB", (4*tw + 5*pad, 2*th + 3*pad + header), (11, 13, 17))
draw = ImageDraw.Draw(sheet)
draw.text((pad, 14), "TOP RACING 4.0  |  FLAGSHIP APEX GT3 RS — 8-ANGLE STUDIO INSPECTION", fill=(243, 242, 238))
for idx, (sid, label) in enumerate(meta):
    r, c = divmod(idx, 4)
    im = Image.open(src / f"{sid}.png").resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + c * (tw + pad)
    y = header + pad + r * (th + pad)
    sheet.paste(im, (x, y))
    draw.rectangle([x, y, x + 310, y + 24], fill=(11, 12, 15))
    draw.text((x + 8, y + 6), label, fill=(243, 242, 238))
sheet.save(out)
print("Saved 8-angle flagship sheet:", out, sheet.size)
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
