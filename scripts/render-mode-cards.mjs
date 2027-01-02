#!/usr/bin/env node
/**
 * Top Racing 4.0 — Phase 08 Authentic In-Engine Mode Card Photographer
 * Captures 10 genuine 800x500 WebP key-art frames directly from the upgraded 4.0 WebGL2 engine
 * with all HUD/UI overlays hidden so zero text or chrome is baked into the photographs.
 */
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import WebSocket from "ws";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "assets", "cards");
const TMP_DIR = path.join(ROOT, "media-tmp", "cards");
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

const PORT = 4320;
const CDP_PORT = 9352;

const CARDS = [
  { id: "freeroam", url: "/?qa=wide&track=hakone&weather=golden&model=0" },
  { id: "circuit", url: "/?qa=chase&track=nurburgring&weather=clear&model=0" },
  { id: "timetrial", url: "/?qa=close&track=nurburgring&weather=sunrise&model=1" },
  { id: "ghost", url: "/?qa=chase&track=tokyo&weather=night&model=2" },
  { id: "sprint", url: "/?qa=close&track=bayside&weather=sunset&model=3" },
  { id: "drift", url: "/?qa=drift&track=drift_arena&weather=sunset&model=3" },
  { id: "checkpoint", url: "/?qa=chase&track=derwent&weather=overcast&model=5" },
  { id: "rally", url: "/?qa=chase&track=frozen&weather=snow&model=6" },
  { id: "multiplayer", url: "/?qa=far&track=desert&weather=golden&model=4" },
  { id: "custom", url: "/?qa=garage&model=9" },
];

const srv = spawn(process.execPath, ["local.js"], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT) },
  stdio: "ignore",
});

for (let i = 0; i < 60; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/`);
    if (r.ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 120));
}

const chrome = spawn(
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  [
    "--headless=new",
    "--use-gl=angle",
    "--use-angle=metal",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
    "--window-size=960,600",
    `--remote-debugging-port=${CDP_PORT}`,
    "--no-first-run",
    "--user-data-dir=/tmp/tr-mode-cards",
    "about:blank",
  ],
  { stdio: "ignore" },
);

let wsUrl = "";
for (let i = 0; i < 60; i++) {
  try {
    const pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const p = pages.find((x) => x.type === "page");
    if (p?.webSocketDebuggerUrl) {
      wsUrl = p.webSocketDebuggerUrl;
      break;
    }
  } catch {}
  await new Promise((r) => setTimeout(r, 120));
}
if (!wsUrl) throw new Error("Chrome CDP not ready");

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.once("open", r));
let cid = 0;
const pending = new Map();
ws.on("message", (raw) => {
  const m = JSON.parse(raw.toString());
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? rej(m.error) : res(m.result);
  }
});
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++cid;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });

await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: 960,
  height: 600,
  deviceScaleFactor: 1,
  mobile: false,
});

const HIDE_UI_JS = `(() => {
  for (const id of ['hud','topbar','menu','stage-hero','orbit-hint','shade','panel','photo-bar']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
})()`;

try {
  for (const card of CARDS) {
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}${card.url}` });
    await new Promise((r) => setTimeout(r, 2400));
    await send("Runtime.evaluate", { expression: HIDE_UI_JS });
    await new Promise((r) => setTimeout(r, 250));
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
} finally {
  ws.close();
  chrome.kill();
  srv.kill();
}
console.log("All 10 authentic 800x500 WebP mode cards generated in public/assets/cards/");
