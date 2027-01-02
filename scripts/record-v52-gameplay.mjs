#!/usr/bin/env node
/**
 * TOP RACING 5.2 — PROJECT PRECISION
 * Normal-Speed 1.0x Live-Audio Gameplay & Before/After Video Recorder
 * Captures genuine 1.0x real-time gameplay driven purely via live CDP keyboard inputs
 * while recording canvas.captureStream(30) + live Web Audio MediaStreamDestination PCM.
 * Outputs:
 *   1) media/v52/videos/v52-collision-ai-gameplay.mp4
 *   2) media/v52/videos/v52-before-after-comparison.mp4
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8855;
const MEDIA_ROOT =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v52";
const OUT_DIR = path.join(MEDIA_ROOT, "videos");
const BASE_DIR = path.join(MEDIA_ROOT, "baseline");
fs.mkdirSync(OUT_DIR, { recursive: true });
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v52-vid-"));
const PROFILE = fs.mkdtempSync(path.join(os.tmpdir(), "tr-v52-vid-prof-"));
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
  throw new Error("Video recorder server failed to start");
}

function makeBannerPng(w, h, text, outPng, accentRgb = [243, 242, 238]) {
  execFileSync(
    "python3",
    [
      "-c",
      `
from PIL import Image, ImageDraw
im = Image.new("RGBA", (${w}, ${h}), (11, 13, 18, 224))
d = ImageDraw.Draw(im)
d.text((16, max(4, (${h} - 12)//2)), ${JSON.stringify(text)}, fill=(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 255))
im.save(${JSON.stringify(outPng)})
`,
    ],
    { stdio: "inherit" },
  );
}

async function main() {
  const srv = await startServer();
  const portFile = path.join(PROFILE, "DevToolsActivePort");
  // Unmuted headless Chrome so Web Audio MediaStreamDestination produces live PCM audio!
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
          errors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
        } else if (m.method === "Log.entryAdded" && m.params.entry?.level === "error") {
          errors.push(m.params.entry.text);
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
    const goto = async (url) => {
      let loaded = false;
      const fn = (m) => {
        if (m.method === "Page.loadEventFired") loaded = true;
      };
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

    await goto(`http://127.0.0.1:${PORT}/`);
    await evalJs(`(() => {
      localStorage.setItem('topracing_career_v2', JSON.stringify({
        xp: 90000, credits: 500000, wins: 15, races: 24, bestLaps: {}, bestDrift: {},
        unlockedCars: [0,1,2,3,4,5,6,7,8,9], vehicleMastery: {}, discoveredMaps: ['nurburgring'],
        discoveredVistas: [], achievements: [], careerDone: []
      }));
    })()`);

    async function waitForModel(mid) {
      for (let w = 0; w < 90; w++) {
        const a = await evalJs(`window.__TOPRACING_VEHICLE_AUDIT__?.[${mid}] || null`);
        if (a && a.triangles > 0) return;
        await sleep(100);
      }
    }

    async function startRecording() {
      return await evalJs(`(async () => {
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
        const want = modeFn(st || {}, elapsed);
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
    // CLIP 1 (9s): SOLID OBSTACLE COLLISION & REVERSE RECOVERY (APEX CIRCUIT)
    // =========================================================================
    await goto(`http://127.0.0.1:${PORT}/?track=nurburgring&weather=golden&model=0`);
    await waitForModel(0);
    await evalJs(`(() => {
      document.querySelector('[data-mode="freeroam"]')?.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(550);
    await evalJs(`window.__TOPRACING_QA__.place(8, 5.5, 0.38, 12)`);
    await sleep(250);

    const r1 = await startRecording();
    console.log("Clip 1 recorder:", JSON.stringify(r1));
    await driveKeyboardSegment(9000, (st, t) => {
      // 0..3.6s: accelerate firmly into solid pit wall / gantry barrier -> solid impact + sparks (NO pass-through!)
      // 3.6..5.8s: engage Reverse [S] + turn left [A] to back cleanly away from barrier
      // 5.8..9.0s: accelerate cleanly back onto circuit centerline with Boost!
      if (t < 3.6) return { w: true, d: (st.x || 0) < 12 };
      if (t < 5.8) return { s: true, a: true };
      const err = -(st.x || 0);
      return { w: true, a: err < -1.5, d: err > 1.5, x: t > 7.2 };
    });
    await sleep(200);
    const c1Path = path.join(TMP_DIR, "clip1_solid_collision.webm");
    await stopRecordingToFile(c1Path);
    clips.push({ file: c1Path, title: "V5.2 SOLID COLLISION ENGINE  |  PHYSICAL BARRIER STOP, SPARKS & REVERSE RECOVERY (LIVE AUDIO)" });

    // =========================================================================
    // CLIP 2 (10s): 5-BOT INTELLIGENT RACING PACK & CLEAN OVERTAKING (SAKURA SUMMIT)
    // =========================================================================
    await goto(`http://127.0.0.1:${PORT}/?track=hakone&weather=clear&model=1`);
    await waitForModel(1);
    await evalJs(`(() => {
      document.querySelector('[data-mode="circuit"]')?.click();
      document.querySelector('[data-rivals="5"]')?.click();
      document.querySelector('[data-level="3"]')?.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(600);
    await evalJs(`document.getElementById('skip-intro')?.click()`);
    await sleep(450);

    const r2 = await startRecording();
    console.log("Clip 2 recorder:", JSON.stringify(r2));
    await driveKeyboardSegment(10000, (st, t) => {
      const x = st.x || 0;
      const err = -x;
      return {
        w: (st.v || 0) < 68,
        a: err < -1.6,
        d: err > 1.6,
        x: t > 3.0 && t < 5.5,
      };
    });
    await sleep(200);
    const c2Path = path.join(TMP_DIR, "clip2_intelligent_rivals.webm");
    await stopRecordingToFile(c2Path);
    clips.push({ file: c2Path, title: "V5.2 INTELLIGENT RIVALS  |  6-CAR PACK, 5 PHYSICS-HONEST DIFFICULTIES & CLEAN OVERTAKING (LIVE AUDIO)" });

    // =========================================================================
    // CLIP 3 (8s): DRIFT ARENA — COMPACT HUD & SKIDPAD DRIFTING
    // =========================================================================
    await goto(`http://127.0.0.1:${PORT}/?track=drift_arena&weather=sunset&model=5`);
    await waitForModel(5);
    await evalJs(`(() => {
      document.querySelector('#opt-hud-mode [data-hudmode="compact"]')?.click();
      document.querySelector('[data-mode="drift"]')?.click();
      document.getElementById('solo')?.click();
    })()`);
    await sleep(550);
    await evalJs(`document.getElementById('skip-intro')?.click()`);
    await sleep(250);
    await evalJs(`window.__TOPRACING_QA__.placeInPlaza(0, 2)`);
    await sleep(250);

    const r3 = await startRecording();
    console.log("Clip 3 recorder:", JSON.stringify(r3));
    await driveKeyboardSegment(8000, (st, t) => {
      const spd = st.v || 0;
      return {
        w: spd < 22,
        d: t < 4.2,
        a: t >= 4.2,
        space: t < 0.3 || (t >= 4.2 && t < 4.5),
      };
    });
    await sleep(200);
    const c3Path = path.join(TMP_DIR, "clip3_compact_hud_drift.webm");
    await stopRecordingToFile(c3Path);
    clips.push({ file: c3Path, title: "V5.2 COMPACT HUD & DRIFT PHYSICS  |  UNOBSTRUCTED VIEWPORT & REAL-TIME SLIP ANGLE (LIVE AUDIO)" });

    // Normalize clips to 1280x720@30fps H.264 + AAC 48kHz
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
    const finalMain = path.join(OUT_DIR, "v52-collision-ai-gameplay.mp4");
    execFileSync(
      "ffmpeg",
      ["-y", "-f", "concat", "-safe", "0", "-i", concatTxt, "-c", "copy", "-movflags", "+faststart", finalMain],
      { stdio: "inherit" },
    );

    const astatsOut = execFileSync("sh", ["-c", `ffmpeg -i "${finalMain}" -af volumedetect -f null - 2>&1`], {
      encoding: "utf8",
    });
    const meanMatch = astatsOut.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
    const meanDb = meanMatch ? Number(meanMatch[1]) : -91;
    console.log("V5.2 AUDIO VOLUMEDETECT:", meanDb, "dB");
    if (!Number.isFinite(meanDb) || meanDb <= -48) {
      throw new Error(`Live Web Audio capture appears silent (mean_volume=${meanDb} dB)!`);
    }

    // Build side-by-side Before (V5.1 Baseline evidence) vs After (V5.2 Project Precision) comparison video!
    const baseImg1 = path.join(BASE_DIR, "baseline-obstacle-passthrough.png");
    const baseImg2 = path.join(BASE_DIR, "baseline-mobile-hud-568x320.png");
    const baseImg3 = path.join(BASE_DIR, "baseline-mobile-garage-844x390.png");
    const finalComp = path.join(OUT_DIR, "v52-before-after-comparison.mp4");
    if (fs.existsSync(baseImg1) && fs.existsSync(baseImg2) && fs.existsSync(baseImg3)) {
      const leftSeq = path.join(TMP_DIR, "before_seq.mp4");
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-loop", "1", "-t", "9", "-i", baseImg1,
          "-loop", "1", "-t", "9", "-i", baseImg2,
          "-loop", "1", "-t", "10", "-i", baseImg3,
          "-filter_complex",
          "[0:v]scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2:color=#0b0c0f,setsar=1,fps=30[b0];" +
            "[1:v]scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2:color=#0b0c0f,setsar=1,fps=30[b1];" +
            "[2:v]scale=640:360:force_original_aspect_ratio=decrease,pad=640:360:(ow-iw)/2:(oh-ih)/2:color=#0b0c0f,setsar=1,fps=30[b2];" +
            "[b0][b1][b2]concat=n=3:v=1:a=0[v]",
          "-map", "[v]",
          "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
          leftSeq,
        ],
        { stdio: "inherit" },
      );

      const leftHdr = path.join(TMP_DIR, "hdr_left.png");
      const rightHdr = path.join(TMP_DIR, "hdr_right.png");
      makeBannerPng(640, 32, "BEFORE: V5.1 (0 COLLIDERS · 51.4% HUD · 44% GARAGE)", leftHdr, [210, 214, 220]);
      makeBannerPng(640, 32, "AFTER: V5.2 PROJECT PRECISION (SOLID WORLD · 5-TIER AI)", rightHdr, [255, 98, 78]);
      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-i", leftSeq,
          "-i", finalMain,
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
      console.log("Saved V5.2 Before/After comparison video:", finalComp);
    }

    console.log("V5.2 VIDEO RECORDER ERRORS:", errors.length, errors);
    if (errors.length > 0) throw new Error(`Errors: ${errors.join(" | ")}`);
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.kill(); } catch {}
    try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
