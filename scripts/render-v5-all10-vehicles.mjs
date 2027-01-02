#!/usr/bin/env node
/**
 * Top Racing 5.0 (Project Apex Dynamics) — Phase 05 All-10-Vehicle 8-Angle Studio Audit
 * Captures 8 studio showroom angles (including dedicated wheel/tyre/caliper close-up)
 * for ALL 10 selectable vehicles (0..9) in real Chrome Metal WebGL2, verifying fail-closed
 * Blender GLB loading (fallbackUsed === false, triangles >= 8500, 0 console/JS errors).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8835;
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/vehicles";
fs.mkdirSync(OUT_DIR, { recursive: true });

const CARS = [
  { id: 0, slug: "car-00-gt3", name: "Apex GT3 RS" },
  { id: 1, slug: "car-01-supercar", name: "Vendetta V8 GT" },
  { id: 2, slug: "car-02-gtr", name: "Raijin AWD-R" },
  { id: 3, slug: "car-03-jdm", name: "Kitsune Coupe" },
  { id: 4, slug: "car-04-hypercar", name: "Voltara Hyper-EV" },
  { id: 5, slug: "car-05-muscle", name: "Ironclad 427" },
  { id: 6, slug: "car-06-rally", name: "Mistral Rally RS" },
  { id: 7, slug: "car-07-suv", name: "Nomad Trail X" },
  { id: 8, slug: "car-08-classic", name: "Monza 68 Classic" },
  { id: 9, slug: "car-09-concept", name: "Aether Concept X" },
];

// Optional CLI filter e.g. `node scripts/render-v5-all10-vehicles.mjs 5 6 7 8 9`
const requestedIds = process.argv.slice(2).map((x) => Number(x)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 9);
const targetCars = requestedIds.length ? CARS.filter((c) => requestedIds.includes(c.id)) : CARS;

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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-cars-"));
  const tmpShots = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-cars-png-"));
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
  const runtimeErrors = [];
  const auditResults = {};

  try {
    let cdpPort = null;
    for (let i = 0; i < 120 && !cdpPort; i++) {
      await sleep(100);
      try {
        cdpPort = parseInt(fs.readFileSync(portFile, "utf8"), 10) || null;
      } catch {}
    }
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
          runtimeErrors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || "Runtime exception");
        } else if (m.method === "Log.entryAdded" && m.params.entry?.level === "error") {
          runtimeErrors.push(m.params.entry.text || "Log error");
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
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result?.value;
    };

    const dragOrbit = async (dxTotal, dyTotal = 0) => {
      const steps = 10;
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
        await sleep(18);
      }
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: sx + dxTotal, y: sy + dyTotal, button: "left", clickCount: 1 });
      await sleep(480);
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    const shots = [
      { id: "01_rear_left", label: "01 REAR-LEFT 3/4", dx: 0, dy: 0 },
      { id: "02_rear_straight", label: "02 STRAIGHT REAR (LAMPS & PLATE)", dx: -86, dy: -12 },
      { id: "03_rear_right", label: "03 REAR-RIGHT 3/4", dx: -115, dy: 12 },
      { id: "04_right_profile", label: "04 RIGHT PROFILE (ARCHES & STANCE)", dx: -98, dy: 0 },
      { id: "05_front_right", label: "05 FRONT-RIGHT 3/4 HERO", dx: -98, dy: 0 },
      { id: "06_front_straight", label: "06 STRAIGHT FRONT (HEADLAMPS)", dx: -98, dy: -12 },
      { id: "07_high_top_34", label: "07 HIGH TOP 3/4 (CABIN & GLASS)", dx: -98, dy: 112 },
    ];

    for (const car of targetCars) {
      let loaded = false;
      const loadFn = (m) => {
        if (m.method === "Page.loadEventFired") loaded = true;
      };
      listeners.push(loadFn);
      await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?qa=garage&model=${car.id}` });
      for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
      listeners.splice(listeners.indexOf(loadFn), 1);

      // Wait for fail-closed GLB to finish loading into window.__TOPRACING_VEHICLE_AUDIT__[car.id]
      let audit = null;
      for (let w = 0; w < 80; w++) {
        audit = await evalJs(`window.__TOPRACING_VEHICLE_AUDIT__?.[${car.id}] || null`);
        if (audit && (audit.triangles > 0 || audit.error)) break;
        await sleep(100);
      }
      await sleep(750);

      const statusInfo = await evalJs(`(() => {
        const el = document.getElementById('asset-status');
        return { hidden: !el || el.hidden, isError: !!(el && el.classList.contains('error')), text: el ? el.textContent : '' };
      })()`);

      if (!audit || audit.error || audit.fallbackUsed !== false || (audit.triangles || 0) < 8500 || statusInfo.isError) {
        throw new Error(`Vehicle ${car.id} (${car.name}) failed fail-closed audit: ${JSON.stringify({ audit, statusInfo })}`);
      }
      auditResults[car.id] = { ...car, ...audit, statusInfo };

      // Hide menu chrome for unobstructed 8-angle studio capture
      await evalJs(`(() => {
        let s = document.getElementById('qa-hide-chrome');
        if (!s) {
          s = document.createElement('style');
          s.id = 'qa-hide-chrome';
          s.textContent = '#topbar,#menu,#stage-hero,#orbit-hint,#shade,#panel,#asset-status{opacity:0!important;pointer-events:none!important;}';
          document.head.appendChild(s);
        }
      })()`);
      await sleep(220);

      const carDir = path.join(tmpShots, car.slug);
      fs.mkdirSync(carDir, { recursive: true });

      for (const sh of shots) {
        if (sh.dx !== 0 || sh.dy !== 0) {
          await dragOrbit(sh.dx, sh.dy);
        }
        const { data } = await send("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(path.join(carDir, `${sh.id}.png`), Buffer.from(data, "base64"));
      }

      // 8th shot: dedicated Wheel, Tyre & Brake Caliper Close-Up via qa=wheels
      loaded = false;
      const loadFn2 = (m) => {
        if (m.method === "Page.loadEventFired") loaded = true;
      };
      listeners.push(loadFn2);
      await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?qa=wheels&model=${car.id}` });
      for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
      listeners.splice(listeners.indexOf(loadFn2), 1);

      for (let w = 0; w < 80; w++) {
        const a2 = await evalJs(`window.__TOPRACING_VEHICLE_AUDIT__?.[${car.id}] || null`);
        if (a2 && a2.triangles > 0) break;
        await sleep(100);
      }
      await sleep(750);
      await evalJs(`(() => {
        const s = document.createElement('style');
        s.textContent = '#topbar,#menu,#stage-hero,#orbit-hint,#shade,#panel,#asset-status{opacity:0!important;pointer-events:none!important;}';
        document.head.appendChild(s);
      })()`);
      await sleep(220);
      const { data: wheelData } = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(carDir, "08_wheel_brake.png"), Buffer.from(wheelData, "base64"));

      const allMeta = [
        ...shots.map((s) => [s.id, s.label]),
        ["08_wheel_brake", "08 WHEEL, ARCH & CALIPER CLOSE-UP"],
      ];
      const outImg = path.join(OUT_DIR, `${car.slug}.png`);
      const headerTxt = `TOP RACING 5.0  |  #${String(car.id).padStart(2, "0")} ${car.name.toUpperCase()}  |  ${audit.triangles.toLocaleString()} TRIS · ${audit.meshes} MESHES · ${audit.bbox.width}x${audit.bbox.length}x${audit.bbox.height}m · FAIL-CLOSED OK`;

      execFileSync(
        "python3",
        [
          "-c",
          `
import pathlib
from PIL import Image, ImageDraw
src = pathlib.Path(${JSON.stringify(carDir)})
out = pathlib.Path(${JSON.stringify(outImg)})
meta = ${JSON.stringify(allMeta)}
tw, th = 620, 349
pad = 14
header = 44
sheet = Image.new("RGB", (4*tw + 5*pad, 2*th + 3*pad + header), (11, 13, 17))
draw = ImageDraw.Draw(sheet)
draw.text((pad, 14), ${JSON.stringify(headerTxt)}, fill=(243, 242, 238))
for idx, (sid, label) in enumerate(meta):
    r, c = divmod(idx, 4)
    im = Image.open(src / f"{sid}.png").resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + c * (tw + pad)
    y = header + pad + r * (th + pad)
    sheet.paste(im, (x, y))
    draw.rectangle([x, y, x + 310, y + 24], fill=(11, 12, 15))
    draw.text((x + 8, y + 6), label, fill=(243, 242, 238))
sheet.save(out)
print("Saved:", out, sheet.size)
`,
        ],
        { stdio: "inherit" },
      );
      console.log(`PASS car #${car.id} (${car.name}): ${audit.triangles} tris, fallbackUsed=${audit.fallbackUsed}`);
    }

    const reportPath = path.join(OUT_DIR, "all10-vehicles-audit.json");
    let existing = {};
    try { existing = JSON.parse(fs.readFileSync(reportPath, "utf8")); } catch {}
    const merged = { ...existing, ...auditResults };
    fs.writeFileSync(reportPath, JSON.stringify({ updatedAt: new Date().toISOString(), errors: runtimeErrors, vehicles: merged }, null, 2));

    console.log("CONSOLE/JS ERRORS:", runtimeErrors.length, runtimeErrors);
    if (runtimeErrors.length > 0) {
      throw new Error(`Runtime errors detected during vehicle studio audit: ${runtimeErrors.join(" | ")}`);
    }
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.kill(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tmpShots, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
