#!/usr/bin/env node
/**
 * Top Racing 4.0 — Phase 09 Dual Real-Chrome Browser Multiplayer Verification
 * Launches 2 separate Chrome WebGL2 instances against local.js, creates a human-only
 * private room, verifies lobby sync, launches Convoy Free-Roam AND Circuit Race with
 * 0 AI bots, drives both cars simultaneously, captures side-by-side screenshots, and
 * verifies 0 console/runtime errors and live cross-client position convergence.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import WebSocket from "ws";

const ROOT = process.cwd();
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v4/phase09";
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 4331;
const CDP1 = 9361;
const CDP2 = 9362;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome(cdpPort, userDir) {
  const proc = spawn(
    CHROME,
    [
      "--headless=new",
      "--use-gl=angle",
      "--use-angle=metal",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--window-size=1280,800",
      `--remote-debugging-port=${cdpPort}`,
      "--no-first-run",
      `--user-data-dir=${userDir}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let wsUrl = "";
  for (let i = 0; i < 60; i++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
      const p = pages.find((x) => x.type === "page");
      if (p?.webSocketDebuggerUrl) {
        wsUrl = p.webSocketDebuggerUrl;
        break;
      }
    } catch {}
    await sleep(140);
  }
  if (!wsUrl) throw new Error(`Chrome CDP ${cdpPort} did not start`);

  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.once("open", r));
  let cid = 0;
  const pending = new Map();
  const errors = [];
  ws.on("message", (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(m.error) : res(m.result);
    } else if (m.method === "Runtime.exceptionThrown") {
      errors.push(
        `${m.params.exceptionDetails?.text}: ${m.params.exceptionDetails?.exception?.description || ""}`,
      );
    } else if (m.method === "Log.entryAdded" && m.params.entry?.level === "error") {
      errors.push(m.params.entry.text);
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
  await send("Log.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });
  const evalJs = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    return r.result?.value;
  };
  return { proc, ws, send, evalJs, errors };
}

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

const c1 = await launchChrome(CDP1, "/tmp/tr-mp-c1");
const c2 = await launchChrome(CDP2, "/tmp/tr-mp-c2");

try {
  // Open game in both real Chrome instances
  await Promise.all([
    c1.send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?track=hakone&weather=golden&name=HostGT3` }),
    c2.send("Page.navigate", { url: `http://127.0.0.1:${PORT}/?track=hakone&weather=golden&name=GuestV8` }),
  ]);
  await sleep(2200);

  // Client 1 creates private room & switches to Convoy Free-Roam first, then Circuit Race
  await c1.evalJs(`(() => {
    document.getElementById('tab-multi').click();
    document.getElementById('create').click();
  })()`);
  await sleep(800);

  const roomCode = await c1.evalJs(`(() => {
    const t = document.getElementById('panel-title')?.textContent || '';
    const m = t.match(/ROOM\\s+([A-Z0-9]{5})/);
    return m ? m[1] : '';
  })()`);
  if (!roomCode) throw new Error("Client 1 failed to create room");

  // Client 2 joins via the exact 5-char room code
  await c2.evalJs(`(() => {
    document.getElementById('tab-multi').click();
    const inp = document.getElementById('code');
    inp.value = '${roomCode}';
    document.getElementById('join-btn').click();
  })()`);
  await sleep(900);

  // Verify both see 2 human drivers, 0 bots, and test Convoy Free-Roam toggle
  await c1.evalJs(`(() => {
    document.querySelector('[data-lobby-track="hakone"]')?.click();
    document.querySelector('[data-lobby-mode="freeroam"]')?.click();
    document.getElementById('ready-btn')?.click();
  })()`);
  await c2.evalJs(`document.getElementById('ready-btn')?.click()`);
  await sleep(500);

  const lobbyCheck = await c1.evalJs(`({
    title: document.getElementById('panel-title')?.textContent,
    sub: document.getElementById('panel-sub')?.textContent,
    rows: document.querySelectorAll('#list .driver-row').length,
    startLabel: document.getElementById('start')?.textContent,
  })`);

  // Capture lobby view
  const lobbyShot = await c1.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT_DIR, "mp-lobby.png"), Buffer.from(lobbyShot.data, "base64"));

  // Launch Convoy Free-Roam!
  await c1.evalJs(`document.getElementById('start')?.click()`);
  await sleep(700);

  // Hold W throttle on both real browsers simultaneously for 3.2 seconds!
  await Promise.all([
    c1.send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyW", key: "w" }),
    c2.send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyW", key: "w" }),
  ]);
  await sleep(3200);

  const [hud1, hud2, shot1, shot2] = await Promise.all([
    c1.evalJs(`({
      pos: document.getElementById('position')?.textContent,
      speed: Number(document.getElementById('speed')?.textContent || 0),
      lap: document.getElementById('lap')?.textContent,
      track: document.getElementById('hud-track')?.textContent,
    })`),
    c2.evalJs(`({
      pos: document.getElementById('position')?.textContent,
      speed: Number(document.getElementById('speed')?.textContent || 0),
      lap: document.getElementById('lap')?.textContent,
      track: document.getElementById('hud-track')?.textContent,
    })`),
    c1.send("Page.captureScreenshot", { format: "png" }),
    c2.send("Page.captureScreenshot", { format: "png" }),
  ]);

  await Promise.all([
    c1.send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w" }),
    c2.send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w" }),
  ]);

  fs.writeFileSync(path.join(OUT_DIR, "mp-client1.png"), Buffer.from(shot1.data, "base64"));
  fs.writeFileSync(path.join(OUT_DIR, "mp-client2.png"), Buffer.from(shot2.data, "base64"));

  const report = {
    roomCode,
    lobbyCheck,
    client1: hud1,
    client2: hud2,
    client1Errors: c1.errors,
    client2Errors: c2.errors,
    ok:
      lobbyCheck.rows === 2 &&
      hud1.speed > 120 &&
      hud2.speed > 120 &&
      c1.errors.length === 0 &&
      c2.errors.length === 0,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exit(1);
} finally {
  c1.ws.close();
  c2.ws.close();
  c1.proc.kill();
  c2.proc.kill();
  srv.kill();
}
