#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8844;
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/worlds";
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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-worlds-"));
  const tmpShots = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-wpng-"));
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
          errors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "JS exception");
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
    const navigateAndWait = async (url, extraMs = 1500) => {
      let loaded = false;
      const fn = (m) => {
        if (m.method === "Page.loadEventFired") loaded = true;
      };
      listeners.push(fn);
      await send("Page.navigate", { url });
      for (let i = 0; i < 220 && !loaded; i++) await sleep(50);
      await sleep(extraMs);
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    const snap = async (name) => {
      const file = path.join(tmpShots, `${name}.png`);
      fs.writeFileSync(file, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
      return file;
    };

    const launchFreeRoam = async (track, weather = "golden", model = 0) => {
      await navigateAndWait(`http://127.0.0.1:${PORT}/?track=${track}&weather=${weather}&model=${model}`, 1200);
      await evalJs(`(() => {
        document.querySelector('[data-mode="freeroam"]')?.click();
        setTimeout(() => document.getElementById('solo')?.click(), 120);
      })()`);
      await sleep(1100);
    };

    // 1. SAKURA SUMMIT 4 KEY VISTAS (Start Vista, Blossom S-Bend Drift Zone, Crimson Bridge, Summit Open Drift Plaza!)
    await launchFreeRoam("hakone", "golden", 0);
    await evalJs(`window.__TOPRACING_QA__.place(30, 0, 0, 26)`);
    await sleep(600);
    const s1 = await snap("sak_1");

    await evalJs(`window.__TOPRACING_QA__.place(470, 0, 0, 34)`);
    await sleep(650);
    const s2 = await snap("sak_2");

    await evalJs(`window.__TOPRACING_QA__.place(1140, 0, 0, 30)`);
    await sleep(650);
    const s3 = await snap("sak_3");

    await evalJs(`window.__TOPRACING_QA__.placeInPlaza(0, 14)`);
    await evalJs(`window.__TOPRACING_QA__.setTelemetry(true)`);
    await sleep(650);
    const s4 = await snap("sak_4");
    const sakStats = await evalJs(`({ qa: window.__TOPRACING_QA__.getState(), gfx: window.__TOPRACING_STATS__ })`);
    console.log("SAKURA SUMMIT:", JSON.stringify(sakStats));

    execFileSync("ffmpeg", [
      "-y",
      "-i", s1, "-i", s2, "-i", s3, "-i", s4,
      "-filter_complex",
      "[0:v]scale=720:450[a];[1:v]scale=720:450[b];[2:v]scale=720:450[c];[3:v]scale=720:450[d];[a][b]hstack=inputs=2[top];[c][d]hstack=inputs=2[bot];[top][bot]vstack=inputs=2",
      path.join(OUT_DIR, "sakura-summit-4vistas.png"),
    ], { stdio: "ignore" });

    // 2. APEX DRIFT COMPLEX (136m Central Skidpad + Stadium) + OTHER 6 WORLDS
    const worldSpecs = [
      ["drift_arena", "clear", 5, true],
      ["nurburgring", "clear", 0, false],
      ["tokyo", "night", 2, false],
      ["bayside", "sunset", 1, false],
      ["frozen", "snow", 6, false],
      ["derwent", "clear", 3, false],
      ["desert", "golden", 7, false],
    ];
    const wFiles = [];
    for (const [tr, wx, mod, inPad] of worldSpecs) {
      await launchFreeRoam(tr, wx, mod);
      if (inPad) {
        await evalJs(`window.__TOPRACING_QA__.placeInPlaza(0, 16)`);
      } else {
        await evalJs(`window.__TOPRACING_QA__.place(80, 0, 0, 32)`);
      }
      await sleep(700);
      const st = await evalJs(`({ qa: window.__TOPRACING_QA__.getState(), gfx: window.__TOPRACING_STATS__ })`);
      console.log(`WORLD ${tr}:`, JSON.stringify(st));
      wFiles.push(await snap(`w_${tr}`));
    }

    // Save Apex Drift Complex Skidpad full-res + 6-world composite
    fs.copyFileSync(wFiles[0], path.join(OUT_DIR, "apex-drift-skidpad.png"));
    execFileSync("ffmpeg", [
      "-y",
      "-i", wFiles[1], "-i", wFiles[2], "-i", wFiles[3],
      "-i", wFiles[4], "-i", wFiles[5], "-i", wFiles[6],
      "-filter_complex",
      "[0:v]scale=560:350[a];[1:v]scale=560:350[b];[2:v]scale=560:350[c];[3:v]scale=560:350[d];[4:v]scale=560:350[e];[5:v]scale=560:350[f];[a][b][c]hstack=inputs=3[top];[d][e][f]hstack=inputs=3[bot];[top][bot]vstack=inputs=2",
      path.join(OUT_DIR, "other-6-worlds.png"),
    ], { stdio: "ignore" });

    console.log("CONSOLE/JS ERRORS:", errors.length, errors);
    if (errors.length > 0) process.exitCode = 1;
  } finally {
    if (ws) ws.close();
    chrome.kill("SIGKILL");
    srv.kill("SIGKILL");
    fs.rmSync(profile, { recursive: true, force: true });
    fs.rmSync(tmpShots, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
