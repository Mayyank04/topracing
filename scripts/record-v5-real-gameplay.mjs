#!/usr/bin/env node
/**
 * Top Racing 5.0 (Project Apex Dynamics) — Real 1.0x Input-Driven Gameplay & Live Audio Recorder
 * Captures genuine 1.0x real-time gameplay driven purely via live CDP keyboard inputs
 * (Input.dispatchKeyEvent) while simultaneously recording:
 *   - Video: canvas.captureStream(30)
 *   - Audio: window.__TOPRACING_AUDIO__.getCaptureStream() (live Web Audio MediaStreamDestination!)
 * Outputs:
 *   1) media/v5/v5-driving-and-drift-gameplay.mp4  (H.264 + AAC live captured gameplay audio)
 *   2) media/v5/v5-before-after-comparison.mp4     (Side-by-side V4 vs V5 comparison with V5 live audio)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8854;
const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5";
const V4_REF =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v4/final/v4-showcase.mp4";
fs.mkdirSync(OUT_DIR, { recursive: true });
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-vid-"));
const PROFILE = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v5-vid-prof-"));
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
  const portFile = path.join(PROFILE, "DevToolsActivePort");
  // CRITICAL: Do NOT pass --mute-audio so live Web Audio MediaStreamDestination outputs real PCM!
  const chrome = spawn(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    [
      "--headless=new",
      `--user-data-dir=${PROFILE}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--autoplay-policy=no-user-gesture-required",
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
    const goto = async (url) => {
      let loaded = false;
      const fn = (m) => { if (m.method === "Page.loadEventFired") loaded = true; };
      listeners.push(fn);
      await send("Page.navigate", { url });
      for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
      listeners.splice(listeners.indexOf(fn), 1);
    };
    const keyDown = (code, key, vk) =>
      send("Input.dispatchKeyEvent", { type: "keyDown", code, key, windowsVirtualKeyCode: vk });
    const keyUp = (code, key, vk) =>
      send("Input.dispatchKeyEvent", { type: "keyUp", code, key, windowsVirtualKeyCode: vk });

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    // Seed all 10 vehicles unlocked + clean engine-forward audio mix
    await goto(`http://127.0.0.1:${PORT}/`);
    await evalJs(`(() => {
      const career = JSON.stringify({
        xp: 90000, credits: 500000, wins: 15, races: 24, bestLaps: {},
        ownedCars: [0,1,2,3,4,5,6,7,8,9], completedEvents: [], achievements: [], carMastery: {}
      });
      localStorage.setItem('topracing_career_v1', career);
      localStorage.setItem('topracing_career_v2', career);
    })()`);

    async function waitForModel(mid) {
      for (let w = 0; w < 90; w++) {
        const a = await evalJs(`window.__TOPRACING_VEHICLE_AUDIT__?.[${mid}] || null`);
        if (a && a.triangles > 0) return;
        await sleep(100);
      }
    }

    async function startRecording() {
      const res = await evalJs(`(async () => {
        await window.__TOPRACING_AUDIO__.unlock();
        window.__TOPRACING_AUDIO__.setPrefs({
          sfxEnabled: true,
          musicEnabled: false,
          musicStation: "off",
          masterVol: 0.96,
          engineVol: 1.0,
          effectsVol: 1.0,
          envVol: 0.88,
          uiVol: 0.72,
        });
        const canvas = document.querySelector('canvas');
        const vStream = canvas.captureStream(30);
        const aStream = window.__TOPRACING_AUDIO__.getCaptureStream();
        const tracks = [...vStream.getVideoTracks()];
        if (aStream) tracks.push(...aStream.getAudioTracks());
        const combined = new MediaStream(tracks);
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : 'video/webm;codecs=vp8,opus';
        window.__REC_CHUNKS__ = [];
        const mr = new MediaRecorder(combined, { mimeType: mime, videoBitsPerSecond: 6500000, audioBitsPerSecond: 160000 });
        mr.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) window.__REC_CHUNKS__.push(ev.data); };
        window.__MR__ = mr;
        mr.start(250);
        return { mime, vTracks: vStream.getVideoTracks().length, aTracks: aStream ? aStream.getAudioTracks().length : 0 };
      })()`);
      return res;
    }

    async function stopRecordingToFile(outPath) {
      const b64 = await evalJs(`(async () => {
        const mr = window.__MR__;
        await new Promise((res) => { mr.onstop = res; mr.stop(); });
        const blob = new Blob(window.__REC_CHUNKS__, { type: mr.mimeType || 'video/webm' });
        const buf = await blob.arrayBuffer();
        const u8 = new Uint8Array(buf);
        let bin = '';
        const step = 0x8000;
        for (let i = 0; i < u8.length; i += step) {
          bin += String.fromCharCode.apply(null, u8.subarray(i, i + step));
        }
        return btoa(bin);
      })()`);
      const raw = Buffer.from(b64, "base64");
      fs.writeFileSync(outPath, raw);
      return raw.length;
    }

    // Real-time 1.0x closed-loop human-style keyboard driver (dispatches ONLY genuine KeyW/KeyA/KeyD/Space/KeyX keys!)
    async function driveKeyboardSegment(durationMs, modeFn) {
      const held = { KeyW: false, KeyS: false, KeyA: false, KeyD: false, Space: false, KeyX: false };
      const vkMap = { KeyW: ["w", 87], KeyS: ["s", 83], KeyA: ["a", 65], KeyD: ["d", 68], Space: [" ", 32], KeyX: ["x", 88] };
      const setKey = async (code, want) => {
        if (held[code] === want) return;
        held[code] = want;
        const [k, vk] = vkMap[code];
        if (want) await keyDown(code, k, vk);
        else await keyUp(code, k, vk);
      };
      const tStart = Date.now();
      while (Date.now() - tStart < durationMs) {
        const elapsed = (Date.now() - tStart) / 1000;
        const st = await evalJs(`window.__TOPRACING_QA__.getState()`);
        const want = modeFn(st, elapsed);
        await setKey("KeyW", !!want.w);
        await setKey("KeyS", !!want.s);
        await setKey("KeyA", !!want.a);
        await setKey("KeyD", !!want.d);
        await setKey("Space", !!want.space);
        await setKey("KeyX", !!want.x);
        await sleep(55);
      }
      for (const code of Object.keys(held)) await setKey(code, false);
    }

    const clips = [];

    // =========================================================================
    // CLIP 1 (11s): SAKURA SUMMIT — CLEAN GRIPPED S-BEND -> HANDBRAKE DRIFT -> COUNTERSTEER (APEX GT3 RS)
    // =========================================================================
    await goto(`http://127.0.0.1:${PORT}/?track=hakone&weather=clear&model=0`);
    await waitForModel(0);
    await evalJs(`(() => {
      document.querySelector('[data-gfx="cinematic"]')?.click();
      document.querySelector('[data-mode="freeroam"]')?.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(600);
    await evalJs(`document.getElementById('skip-intro')?.click()`);
    await sleep(300);
    await evalJs(`window.__TOPRACING_QA__.place(30, 0, 0, 10)`);
    await sleep(250);

    const r1 = await startRecording();
    console.log("Clip 1 recorder:", JSON.stringify(r1));
    await driveKeyboardSegment(10500, (st, t) => {
      // Closed-loop road centerline follower via real keyboard taps:
      // 0..4.8s clean gripped high-speed drive through Torii/Pagoda & curves (ZERO smoke!)
      // 4.8..7.6s deliberate handbrake + power-oversteer drift through S-bend + countersteer recovery!
      // 7.6..10.5s clean boost exit!
      const x = st.x || 0;
      const errLat = -x; // positive => need to steer right (KeyD)
      if (t >= 4.8 && t < 5.32) {
        return { w: true, d: true, space: true };
      }
      if (t >= 5.32 && t < 6.45) {
        return { w: true, d: x < 3.5, a: x > 5.0 };
      }
      if (t >= 6.45 && t < 7.55) {
        return { w: true, a: x > -2.5, d: x < -4.0 };
      }
      return {
        w: (st.v || 0) < 62,
        a: errLat < -1.8,
        d: errLat > 1.8,
        x: t >= 8.2 && t < 9.8,
      };
    });
    await sleep(250);

    const c1Path = path.join(TMP_DIR, "clip1_sakura_grip_drift.webm");
    const c1Bytes = await stopRecordingToFile(c1Path);
    console.log("Saved Clip 1:", (c1Bytes / 1024).toFixed(1), "KB");
    clips.push({ file: c1Path, title: "SAKURA SUMMIT  |  GRIPPED S-BEND -> HANDBRAKE DRIFT -> COUNTERSTEER (APEX GT3 RS · LIVE AUDIO)" });

    // =========================================================================
    // CLIP 2 (10s): APEX CENTRAL DRIFT SKIDPAD — TIGHT 360 SMOKING DONUT INSIDE RING (IRONCLAD 427)
    // =========================================================================
    await goto(`http://127.0.0.1:${PORT}/?track=drift_arena&weather=golden&model=5`);
    await waitForModel(5);
    await evalJs(`(() => {
      document.querySelector('[data-mode="drift"]')?.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(600);
    await evalJs(`document.getElementById('skip-intro')?.click()`);
    await sleep(250);
    const pl0 = await evalJs(`window.__TOPRACING_QA__.placeInPlaza(0, 1)`);
    await sleep(250);

    const r2 = await startRecording();
    console.log("Clip 2 recorder:", JSON.stringify(r2));
    await driveKeyboardSegment(9600, (st, t) => {
      // Keep speed modulated (~12-20 m/s) so Ironclad 427 spins continuous tight 360 donuts RIGHT INSIDE the bullseye circle!
      const spd = st.v || 0;
      const distC = pl0 ? Math.hypot((st.wx || 0) - pl0.cx, (st.wz || 0) - pl0.cz) : 0;
      const inFirstDonut = t < 5.2;
      const kick = (t < 0.25) || (t >= 5.2 && t < 5.45);
      return {
        w: spd < (distC > 34 ? 14 : 21),
        s: distC > 44 && spd > 18,
        d: inFirstDonut,
        a: !inFirstDonut,
        space: kick,
      };
    });
    await sleep(250);

    const c2Path = path.join(TMP_DIR, "clip2_skidpad_donut.webm");
    const c2Bytes = await stopRecordingToFile(c2Path);
    console.log("Saved Clip 2:", (c2Bytes / 1024).toFixed(1), "KB");
    clips.push({ file: c2Path, title: "APEX CENTRAL DRIFT SKIDPAD  |  TIGHT 360 DONUT & FIGURE-8 INSIDE RING (IRONCLAD 427 V8 · LIVE AUDIO)" });

    // =========================================================================
    // CLIP 3 (10s): UNPUNISHED OFF-ROAD GRASS EXCURSION + LIVE CAR SWAP [B] (MISTRAL RALLY RS -> NOMAD TRAIL X)
    // =========================================================================
    await goto(`http://127.0.0.1:${PORT}/?track=hakone&weather=clear&model=6`);
    await waitForModel(6);
    await evalJs(`(() => {
      document.querySelector('[data-mode="freeroam"]')?.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(600);
    await evalJs(`document.getElementById('skip-intro')?.click()`);
    await sleep(250);
    await evalJs(`window.__TOPRACING_QA__.place(55, 0, 0, 14)`);
    await sleep(250);

    const r3 = await startRecording();
    console.log("Clip 3 recorder:", JSON.stringify(r3));
    let swapped = false;
    await driveKeyboardSegment(9600, (st, t) => {
      const x = st.x || 0;
      // 0..4.5s: smoothly cut right off tarmac onto open grass shoulder (target x = +16m), zero reset, zero sinking!
      // 4.5..9.6s: swap car live [B] to Nomad Trail X & steer cleanly back onto asphalt centerline (target x = 0m)!
      if (t >= 4.6 && !swapped) {
        swapped = true;
        keyDown("KeyB", "b", 66).then(() => sleep(100)).then(() => keyUp("KeyB", "b", 66));
      }
      const targetX = t < 4.5 ? 15.5 : 0.0;
      const err = targetX - x;
      return {
        w: (st.v || 0) < 38,
        d: err > 1.8,
        a: err < -1.8,
        x: t >= 7.2 && t < 8.8,
      };
    });
    await sleep(250);

    const c3Path = path.join(TMP_DIR, "clip3_offroad_swap.webm");
    const c3Bytes = await stopRecordingToFile(c3Path);
    console.log("Saved Clip 3:", (c3Bytes / 1024).toFixed(1), "KB");
    clips.push({ file: c3Path, title: "UNPUNISHED OFF-ROAD FREEDOM & LIVE CAR SWAP [B]  |  MISTRAL RALLY RS -> NOMAD TRAIL X (LIVE AUDIO)" });

    // Render crisp transparent PNG lower-third banners via PIL (no libfreetype/drawtext dependency!)
    const makeBannerPng = (w, h, text, outPng, accentRgb = [243, 242, 238]) => {
      execFileSync(
        "python3",
        [
          "-c",
          `
from PIL import Image, ImageDraw
im = Image.new("RGBA", (${w}, ${h}), (11, 13, 18, 212))
d = ImageDraw.Draw(im)
d.text((16, max(4, (${h} - 12)//2)), ${JSON.stringify(text)}, fill=(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 255))
im.save(${JSON.stringify(outPng)})
`,
        ],
        { stdio: "inherit" },
      );
    };

    // Normalize each captured .webm to uniform 1280x720@30fps H.264 + 48kHz stereo AAC with chapter lower-third banner
    const normPaths = [];
    for (let i = 0; i < clips.length; i++) {
      const norm = path.join(TMP_DIR, `norm_${i}.mp4`);
      const bannerPng = path.join(TMP_DIR, `banner_${i}.png`);
      makeBannerPng(1280, 34, clips[i].title, bannerPng, [243, 242, 238]);
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-i", clips[i].file,
          "-i", bannerPng,
          "-filter_complex", "[0:v]scale=1280:720:flags=lanczos,fps=30[bg];[bg][1:v]overlay=0:686[v]",
          "-map", "[v]", "-map", "0:a",
          "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
          "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k",
          "-movflags", "+faststart",
          norm,
        ],
        { stdio: "inherit" },
      );
      normPaths.push(norm);
    }

    const concatTxt = path.join(TMP_DIR, "concat.txt");
    fs.writeFileSync(concatTxt, normPaths.map((p) => `file '${p}'`).join("\n"));
    const finalMain = path.join(OUT_DIR, "v5-driving-and-drift-gameplay.mp4");
    execFileSync(
      "ffmpeg",
      ["-y", "-f", "concat", "-safe", "0", "-i", concatTxt, "-c", "copy", "-movflags", "+faststart", finalMain],
      { stdio: "inherit" },
    );

    // Measure live audio RMS via stderr volumedetect to deterministically prove genuine non-silent Web Audio capture!
    const astatsOut = execFileSync(
      "sh",
      ["-c", `ffmpeg -i "${finalMain}" -af volumedetect -f null - 2>&1`],
      { encoding: "utf8" },
    );
    const volLines = astatsOut.split("\n").filter((l) => l.includes("mean_volume") || l.includes("max_volume"));
    console.log("AUDIO VOLUMEDETECT:\n" + volLines.join("\n"));
    const meanMatch = astatsOut.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
    const meanDb = meanMatch ? Number(meanMatch[1]) : -91;
    if (!Number.isFinite(meanDb) || meanDb <= -48) {
      throw new Error(`Live Web Audio capture appears silent (mean_volume=${meanDb} dB)!`);
    }
    console.log("Saved V5 real gameplay video:", finalMain, `(mean_volume=${meanDb} dB)`);

    // Build side-by-side Before (V4) vs After (V5) comparison video (using V5 live audio!)
    const finalComp = path.join(OUT_DIR, "v5-before-after-comparison.mp4");
    if (fs.existsSync(V4_REF)) {
      const leftHdr = path.join(TMP_DIR, "hdr_left.png");
      const rightHdr = path.join(TMP_DIR, "hdr_right.png");
      makeBannerPng(640, 32, "BEFORE: V4.0 (1D TRACK-LANE PHYSICS)", leftHdr, [210, 214, 220]);
      makeBannerPng(640, 32, "AFTER: V5.0 APEX DYNAMICS (PACEJKA + BLENDER + LIVE AUDIO)", rightHdr, [255, 98, 78]);
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-t", "24", "-i", V4_REF,
          "-t", "24", "-i", finalMain,
          "-i", leftHdr,
          "-i", rightHdr,
          "-filter_complex",
          "[0:v]scale=640:360:flags=lanczos,fps=30[l0];[l0][2:v]overlay=0:0[left];" +
          "[1:v]scale=640:360:flags=lanczos,fps=30[r0];[r0][3:v]overlay=0:0[right];" +
          "[left][right]hstack=inputs=2[v]",
          "-map", "[v]", "-map", "1:a",
          "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
          "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k",
          "-shortest", "-movflags", "+faststart",
          finalComp,
        ],
        { stdio: "inherit" },
      );
      console.log("Saved V4-vs-V5 comparison video:", finalComp);
    }

    console.log("CONSOLE/JS ERRORS:", errors.length, errors);
    if (errors.length > 0) throw new Error(`Errors: ${errors.join(" | ")}`);
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.kill(); } catch {}
    try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
