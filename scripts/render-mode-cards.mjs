#!/usr/bin/env node
/**
 * Top Racing 5.0 (Project Apex Dynamics) — Authentic In-Engine 800x500 WebP Mode Card Photographer
 * Waits for fail-closed Blender GLB load (window.__TOPRACING_VEHICLE_AUDIT__), stages every vehicle
 * cleanly on iconic V5 asphalt vistas / Drift Skidpads, hides all UI chrome including #asset-status,
 * exports all 10 public/assets/cards/*.webp files, and composites media/v5/mode-cards-contact-sheet.png.
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import WebSocket from "ws";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "assets", "cards");
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-cards-"));
const PROFILE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-cards-prof-"));
const SHEET_OUT =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/mode-cards-contact-sheet.png";
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.dirname(SHEET_OUT), { recursive: true });

const PORT = 4322;
const CDP_PORT = 9354;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CARDS = [
  { id: "freeroam", track: "hakone", weather: "golden", model: 0, mode: "freeroam", d: 60, x: 0, heading: 0, v: 24 },
  { id: "circuit", track: "nurburgring", weather: "clear", model: 0, mode: "circuit", d: 35, x: -2.2, heading: 0, v: 28 },
  { id: "timetrial", track: "nurburgring", weather: "sunrise", model: 1, mode: "timetrial", d: 420, x: -1.5, heading: 0.04, v: 34 },
  { id: "ghost", track: "tokyo", weather: "night", model: 2, mode: "freeroam", d: 110, x: -2.5, heading: 0, v: 32 },
  { id: "sprint", track: "bayside", weather: "sunset", model: 3, mode: "freeroam", d: 240, x: 1.5, heading: -0.05, v: 30 },
  { id: "drift", track: "drift_arena", weather: "sunset", model: 3, mode: "drift", plaza: 0, v: 18, doDrift: true },
  { id: "checkpoint", track: "derwent", weather: "overcast", model: 5, mode: "freeroam", d: 140, x: 0, heading: 0, v: 26 },
  { id: "rally", track: "frozen", weather: "snow", model: 6, mode: "freeroam", d: 180, x: 0.8, heading: 0.06, v: 24 },
  { id: "multiplayer", track: "desert", weather: "golden", model: 4, mode: "circuit", d: 40, x: 2.0, heading: 0, v: 28 },
  { id: "custom", studio: true, model: 9 },
];

const srv = spawn(process.execPath, ["local.js"], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT) },
  stdio: "ignore",
});

for (let i = 0; i < 60; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/health`);
    if (r.ok) break;
  } catch {}
  await sleep(120);
}

const chrome = spawn(
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  [
    "--headless=new",
    "--use-gl=angle",
    "--use-angle=metal",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--mute-audio",
    "--window-size=960,600",
    `--remote-debugging-port=${CDP_PORT}`,
    "--no-first-run",
    `--user-data-dir=${PROFILE_DIR}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

let wsUrl = "";
for (let i = 0; i < 80; i++) {
  try {
    const pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const p = pages.find((x) => x.type === "page");
    if (p?.webSocketDebuggerUrl) {
      wsUrl = p.webSocketDebuggerUrl;
      break;
    }
  } catch {}
  await sleep(120);
}
if (!wsUrl) throw new Error("Chrome CDP not ready");

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.once("open", r));
let cid = 0;
const pending = new Map();
const listeners = [];
ws.on("message", (raw) => {
  const m = JSON.parse(raw.toString());
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? rej(m.error) : res(m.result);
  } else {
    listeners.forEach((fn) => fn(m));
  }
});
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++cid;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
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
await send("Emulation.setDeviceMetricsOverride", {
  width: 960,
  height: 600,
  deviceScaleFactor: 1,
  mobile: false,
});

const HIDE_UI_JS = `(() => {
  let st = document.getElementById('qa-card-hide');
  if (!st) {
    st = document.createElement('style');
    st.id = 'qa-card-hide';
    st.textContent = '#hud,#topbar,#menu,#stage-hero,#orbit-hint,#shade,#panel,#photo-bar,#asset-status,#dev-telemetry{display:none!important;opacity:0!important;}';
    document.head.appendChild(st);
  }
})()`;

async function waitForCarModel(modelId) {
  for (let w = 0; w < 90; w++) {
    const a = await evalJs(`window.__TOPRACING_VEHICLE_AUDIT__?.[${modelId}] || null`);
    if (a && a.triangles > 0) return a;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for vehicle model ${modelId} GLB`);
}

try {
  for (const card of CARDS) {
    if (card.studio) {
      await goto(`http://127.0.0.1:${PORT}/?qa=garage&model=${card.model}`);
      await waitForCarModel(card.model);
      await sleep(750);
      await evalJs(HIDE_UI_JS);
      await sleep(200);
    } else {
      await goto(`http://127.0.0.1:${PORT}/?track=${card.track}&weather=${card.weather}&model=${card.model}`);
      await waitForCarModel(card.model);
      await sleep(550);
      await evalJs(`(() => {
        document.querySelector('[data-mode="${card.mode}"]')?.click();
        document.getElementById('solo')?.click();
      })()`);
      await sleep(500);
      await evalJs(`document.getElementById('skip-intro')?.click()`);
      await sleep(250);
      if (card.plaza !== undefined) {
        await evalJs(`window.__TOPRACING_QA__.placeInPlaza(${card.plaza}, ${card.v || 10})`);
        if (card.doDrift) {
          await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });
          await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyD", key: "d", windowsVirtualKeyCode: 68 });
          await send("Input.dispatchKeyEvent", { type: "keyDown", code: "Space", key: " ", windowsVirtualKeyCode: 32 });
          await sleep(360);
          await send("Input.dispatchKeyEvent", { type: "keyUp", code: "Space", key: " ", windowsVirtualKeyCode: 32 });
          await sleep(650);
        }
      } else {
        await evalJs(`window.__TOPRACING_QA__.place(${card.d}, ${card.x}, ${card.heading}, ${card.v})`);
        await sleep(320);
      }
      await evalJs(HIDE_UI_JS);
      await sleep(160);
      if (card.doDrift) {
        await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyD", key: "d", windowsVirtualKeyCode: 68 });
        await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });
      }
    }

    const shot = await send("Page.captureScreenshot", { format: "png" });
    const pngPath = path.join(TMP_DIR, `${card.id}.png`);
    const webpPath = path.join(OUT_DIR, `${card.id}.webp`);
    fs.writeFileSync(pngPath, Buffer.from(shot.data, "base64"));
    execFileSync("cwebp", ["-quiet", "-q", "84", "-resize", "800", "500", pngPath, "-o", webpPath], {
      stdio: "ignore",
    });
    const kb = (fs.statSync(webpPath).size / 1024).toFixed(1);
    console.log(`Captured ${card.id}.webp (${kb} KB)`);
  }

  execFileSync(
    "python3",
    [
      "-c",
      `
import pathlib
from PIL import Image, ImageDraw
src = pathlib.Path(${JSON.stringify(TMP_DIR)})
out = pathlib.Path(${JSON.stringify(SHEET_OUT)})
ids = ${JSON.stringify(CARDS.map((c) => c.id))}
tw, th = 400, 250
pad, hdr = 12, 40
sheet = Image.new("RGB", (5*tw + 6*pad, 2*th + 3*pad + hdr), (11, 13, 17))
draw = ImageDraw.Draw(sheet)
draw.text((pad, 12), "TOP RACING 5.0  |  ALL 10 IN-ENGINE 800x500 WEBP MODE CARDS (ON-ROAD V5 WORLDS & BLENDER VEHICLES)", fill=(243, 242, 238))
for idx, cid in enumerate(ids):
    r, c = divmod(idx, 5)
    im = Image.open(src / f"{cid}.png").resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + c * (tw + pad)
    y = hdr + pad + r * (th + pad)
    sheet.paste(im, (x, y))
    draw.rectangle([x, y, x + 150, y + 22], fill=(11, 12, 15))
    draw.text((x + 6, y + 5), cid.upper(), fill=(243, 242, 238))
sheet.save(out)
print("Saved mode cards contact sheet:", out, sheet.size)
`,
    ],
    { stdio: "inherit" },
  );
} finally {
  try { ws.close(); } catch {}
  try { chrome.kill("SIGKILL"); } catch {}
  try { srv.kill(); } catch {}
  try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
  try { fs.rmSync(PROFILE_DIR, { recursive: true, force: true }); } catch {}
}
console.log("All 10 authentic 800x500 WebP mode cards generated in public/assets/cards/");
