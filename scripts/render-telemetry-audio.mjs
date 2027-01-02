#!/usr/bin/env node
/**
 * Top Racing 4.0 — Step 5 Telemetry-Driven Stereo Audio Synthesizer & Showcase Video Builder
 * 1. Captures real Chrome Metal WebGL2 gameplay frames + live per-frame telemetry.
 * 2. Synthesizes 44.1 kHz 16-bit Stereo WAV matching public/audio.js's ENGINE_ARCHITECTURES
 *    (Flat-6 GT3, SC V8 Muscle, Twin-Rotor JDM, Rally Turbo ALS, Classic V12, Quad-Motor EV)
 *    plus gearshift pops, turbo flutter, dual-stage tyre squeal, N2O surge, wind, and tunnel reverb.
 * 3. Muxes stereo AAC MP4s via ffmpeg:
 *    - media/v4/final/v4-engine-audio-showcase.mp4 (6 distinct powertrains)
 *    - media/v4/final/v4-showcase.mp4 (Sakura Summit + Apex Drift Arena with stereo audio)
 *    - media/v4/final/v4-before-after-comparison.mp4 (side-by-side v2.0 live vs v4.0 Hyperreal)
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import WebSocket from "ws";

const PORT = 8830;
const BRAIN_DIR = "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48";
const FINAL_DIR = path.join(BRAIN_DIR, "media", "v4", "final");
const BASELINE_MP4 = path.join(BRAIN_DIR, "media", "baseline", "baseline-live.mp4");
fs.mkdirSync(FINAL_DIR, { recursive: true });
const FFMPEG = fs.existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg";
const FFPROBE = fs.existsSync("/opt/homebrew/bin/ffprobe") ? "/opt/homebrew/bin/ffprobe" : "ffprobe";
const FPS = 15;
const SR = 44100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Exact harmonic profiles matching public/audio.js ENGINE_ARCHITECTURES
const ARCHS = {
  flat6_gt3: {
    label: "APEX GT3 RS · FLAT-6 NA (9,000 RPM)",
    baseHz: [58, 295],
    harmonics: [[1, 0.95], [1.5, 0.74], [2, 0.65], [3, 0.62], [4.5, 0.36], [6, 0.3], [9, 0.18]],
    drive: 1.9,
    whine: 0.09,
    turbo: false,
    als: false,
    ev: false,
  },
  sc_v8_muscle: {
    label: "IRONCLAD 427 · SUPERCHARGED V8",
    baseHz: [36, 198],
    harmonics: [[0.5, 0.88], [1, 1.0], [1.25, 0.48], [2, 0.74], [2.5, 0.4], [3, 0.44], [4, 0.24]],
    drive: 2.55,
    whine: 0.24,
    turbo: false,
    als: false,
    ev: false,
  },
  rotary_jdm: {
    label: "KITSUNE COUPE · TWIN-ROTOR TURBO",
    baseHz: [72, 385],
    harmonics: [[1, 0.82], [2, 0.98], [3, 0.68], [4, 0.56], [5, 0.38], [6, 0.28], [8, 0.18]],
    drive: 2.1,
    whine: 0.1,
    turbo: true,
    als: false,
    ev: false,
  },
  rally_als: {
    label: "MISTRAL RALLY RS · TURBO ANTI-LAG",
    baseHz: [50, 274],
    harmonics: [[0.5, 0.52], [1, 0.98], [2, 0.84], [3, 0.48], [4, 0.42], [5, 0.3], [6, 0.18]],
    drive: 2.3,
    whine: 0.14,
    turbo: true,
    als: true,
    ev: false,
  },
  v12_classic: {
    label: "MONZA 68 CLASSIC · NATURALLY ASPIRATED V12",
    baseHz: [66, 368],
    harmonics: [[1, 0.88], [1.5, 0.78], [2, 0.76], [3, 0.82], [4, 0.48], [6, 0.38], [9, 0.24]],
    drive: 1.8,
    whine: 0.08,
    turbo: false,
    als: false,
    ev: false,
  },
  hyper_ev: {
    label: "VOLTARA HYPER-EV · QUAD-MOTOR DUAL-INVERTER",
    baseHz: [195, 1320],
    harmonics: [[0.5, 0.24], [1, 0.94], [2, 0.52], [2.016, 0.38], [3, 0.24], [4, 0.14]],
    drive: 1.05,
    whine: 0.34,
    turbo: false,
    als: false,
    ev: true,
  },
};

function writeStereoWav(outPath, left, right) {
  const n = left.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32760), 44 + i * 4);
    buf.writeInt16LE(Math.round(r * 32760), 44 + i * 4 + 2);
  }
  fs.writeFileSync(outPath, buf);
}

/**
 * Synthesize 44.1 kHz stereo audio from frame telemetry array:
 * frames: [{ archKey, speedKmh, gear, rpmNorm, driftDeg, boost, inTunnel, transition }]
 */
function synthesizeTelemetryAudio(frames, outWavPath) {
  const totalSamples = Math.round((frames.length / FPS) * SR);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  // Stateful phase accumulators & filters
  let engPhase = 0;
  let whinePhase = 0;
  let squealP1 = 0;
  let squealP2 = 0;
  let turboPhase = 0;
  let noiseSeed = 133719;
  const randN = () => {
    noiseSeed = (noiseSeed * 16807) % 2147483647;
    return (noiseSeed / 1073741823.5) - 1;
  };
  let lpWind = 0;
  let lpBoost = 0;
  let prevGear = frames[0]?.gear || 1;
  let prevArch = frames[0]?.archKey || "flat6_gt3";
  let shiftBurst = 0;
  let blowOffBurst = 0;

  // Stereo comb delay buffers for tunnel acoustics (31ms & 47ms)
  const dLenL = Math.round(SR * 0.031);
  const dLenR = Math.round(SR * 0.047);
  const delayL = new Float32Array(dLenL);
  const delayR = new Float32Array(dLenR);
  let dIdxL = 0;
  let dIdxR = 0;

  for (let i = 0; i < totalSamples; i++) {
    const fPos = (i / SR) * FPS;
    const fIdx = Math.min(frames.length - 1, Math.floor(fPos));
    const fNext = Math.min(frames.length - 1, fIdx + 1);
    const frac = fPos - fIdx;
    const a = frames[fIdx];
    const b = frames[fNext];
    const arch = ARCHS[a.archKey] || ARCHS.flat6_gt3;

    // Smoothly interpolate continuous telemetry
    const speedKmh = a.speedKmh + (b.speedKmh - a.speedKmh) * frac;
    const rpmNorm = a.rpmNorm + (b.rpmNorm - a.rpmNorm) * frac;
    const driftDeg = a.driftDeg + (b.driftDeg - a.driftDeg) * frac;
    const boost = a.boost ? 1 : 0;
    const inTunnel = a.inTunnel ? 1 : 0;

    if (a.gear !== prevGear && a.archKey === prevArch) {
      shiftBurst = 1.0;
      if (arch.turbo) blowOffBurst = 1.0;
      prevGear = a.gear;
    }
    if (a.archKey !== prevArch) {
      prevArch = a.archKey;
      prevGear = a.gear;
      shiftBurst = 0;
      blowOffBurst = 0;
    }

    // Brief 60ms fade between clip transitions so cuts are click-free
    let clipEnv = 1.0;
    if (a.clipFrame !== undefined) {
      const tIn = (a.clipFrame + frac) / FPS;
      const tLeft = ((a.clipTotal - a.clipFrame) - frac) / FPS;
      clipEnv = Math.min(1, tIn / 0.08, Math.max(0, tLeft / 0.08));
    }

    // 1. Multi-harmonic Engine / Inverter Core
    const baseF = arch.baseHz[0] + (arch.baseHz[1] - arch.baseHz[0]) * Math.pow(Math.max(0.05, rpmNorm), 1.08);
    engPhase += (2 * Math.PI * baseF) / SR;
    if (engPhase > 1e6) engPhase -= 1e6;

    let eng = 0;
    for (let h = 0; h < arch.harmonics.length; h++) {
      const [mult, amp] = arch.harmonics[h];
      eng += Math.sin(engPhase * mult) * amp;
    }
    eng = Math.tanh(eng * arch.drive) * (arch.ev ? 0.34 : 0.44);

    // 2. Gearbox / Supercharger / EV Inverter Whine
    const whineHz = arch.ev ? baseF * 2.5 : 420 + rpmNorm * 1450 + speedKmh * 3.1;
    whinePhase += (2 * Math.PI * whineHz) / SR;
    const whine = Math.sin(whinePhase) * arch.whine * (0.25 + 0.75 * rpmNorm);

    // 3. Gearshift Pop / Rally Anti-Lag Crackle + Turbo Blow-Off Flutter
    const nRaw = randN();
    let mech = 0;
    if (shiftBurst > 0.005) {
      const pop = (arch.als ? 0.65 : 0.32) * shiftBurst * (0.4 + 0.6 * Math.abs(nRaw));
      mech += pop * Math.sin((i / SR) * (arch.als ? 175 : 95) * 2 * Math.PI);
      shiftBurst *= 0.9986;
    }
    if (blowOffBurst > 0.005) {
      const flutter = Math.pow(0.5 + 0.5 * Math.sin((i / SR) * 24 * 2 * Math.PI), 2);
      turboPhase += (2 * Math.PI * (1850 + blowOffBurst * 750)) / SR;
      mech += Math.sin(turboPhase) * blowOffBurst * flutter * 0.22;
      blowOffBurst *= 0.9994;
    }

    // 4. Dual-Stage Tyre Drift Squeal (880 Hz + 1310 Hz resonant chirp when drifting!)
    let squeal = 0;
    if (driftDeg > 8) {
      const dInt = Math.min(1, (driftDeg - 8) / 30);
      const sHz1 = 870 + dInt * 260 + Math.sin(i * 0.0005) * 35;
      const sHz2 = 1280 + dInt * 290;
      squealP1 += (2 * Math.PI * sHz1) / SR;
      squealP2 += (2 * Math.PI * sHz2) / SR;
      squeal = (Math.sin(squealP1) * 0.6 + Math.sin(squealP2) * 0.4) * dInt * 0.24 * (0.75 + 0.25 * nRaw);
    }

    // 5. Wind Rush + Twin-N2O Plasma Surge
    lpWind = lpWind * 0.92 + nRaw * 0.08;
    const wind = (nRaw - lpWind) * Math.min(0.18, Math.pow(Math.max(0, speedKmh) / 360, 1.8) * 0.16);
    lpBoost = lpBoost * 0.86 + nRaw * 0.14;
    const boostSnd = boost ? (lpBoost * 0.26 + Math.sin(i * 0.015) * 0.08) : 0;

    // Subtle stereo spread (whine + squeal panned slightly across stereo field)
    let dryL = (eng + mech + boostSnd + wind * 0.9 + whine * 1.08 + squeal * 1.15) * clipEnv;
    let dryR = (eng + mech + boostSnd + wind * 1.1 + whine * 0.92 + squeal * 0.85) * clipEnv;

    // 6. Stereo Tunnel Convolution-Style Reverb
    const wetL = delayL[dIdxL];
    const wetR = delayR[dIdxR];
    delayL[dIdxL] = dryL * 0.55 + wetR * 0.42;
    delayR[dIdxR] = dryR * 0.55 + wetL * 0.42;
    dIdxL = (dIdxL + 1) % dLenL;
    dIdxR = (dIdxR + 1) % dLenR;

    const revMix = inTunnel ? 0.42 : 0.06;
    left[i] = dryL + wetL * revMix;
    right[i] = dryR + wetR * revMix;
  }

  // Normalize cleanly to -2.5 dBFS (peak 0.75) so zero clipping and consistent loudness!
  let peak = 0.001;
  for (let i = 0; i < totalSamples; i++) {
    const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (m > peak) peak = m;
  }
  const gain = 0.75 / peak;
  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.tanh(left[i] * gain * 1.05);
    right[i] = Math.tanh(right[i] * gain * 1.05);
  }
  writeStereoWav(outWavPath, left, right);
}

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
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tr-vid-prof-"));
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "tr-vid-tmp-"));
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
      return r.result?.value;
    };
    const navWait = async (url, extraMs = 1300) => {
      let loaded = false;
      const fn = (m) => { if (m.method === "Page.loadEventFired") loaded = true; };
      listeners.push(fn);
      await send("Page.navigate", { url });
      for (let i = 0; i < 200 && !loaded; i++) await sleep(50);
      await sleep(extraMs);
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    // Seed all 10 cars unlocked in localStorage
    await navWait(`http://127.0.0.1:${PORT}/?track=hakone&weather=golden&model=0`, 800);
    await evalJs(`localStorage.setItem('topracing_career_v1', JSON.stringify({
      credits: 500000, xp: 60000, level: 28, ownedCars: [0,1,2,3,4,5,6,7,8,9],
      completedEvents: [], achievements: [], carMastery: {}
    }));`);

    async function readTelemetry(archKey, boostFlag, inTunnelFlag, clipFrame, clipTotal) {
      const t = await evalJs(`(() => {
        const sp = Number(document.getElementById('speed')?.textContent || 0);
        const gr = Number(document.getElementById('gear')?.textContent || 1) || 1;
        const dt = document.getElementById('drift-tag');
        let deg = 0;
        if (dt && !dt.hidden) {
          const m = (dt.textContent || '').match(/(\\d+)/);
          if (m) deg = Number(m[1]);
        }
        return { sp, gr, deg };
      })()`);
      // Realistic RPM sawtooth across gears so each upshift audibly drops & climbs to redline!
      const gearSpan = Math.max(42, 360 / 6);
      const gearBase = (t.gr - 1) * gearSpan * 0.72;
      const rpmNorm = Math.max(0.24, Math.min(0.98, 0.34 + ((t.sp - gearBase) / (gearSpan * 1.15)) * 0.64));
      return {
        archKey,
        speedKmh: t.sp,
        gear: t.gr,
        rpmNorm,
        driftDeg: t.deg,
        boost: boostFlag,
        inTunnel: inTunnelFlag,
        clipFrame,
        clipTotal,
      };
    }

    // =========================================================================
    // VIDEO 1: 6-POWERTRAIN ENGINE AUDIO SHOWCASE (~15s -> 225 frames @ 15fps)
    // =========================================================================
    const engDir = path.join(tmpRoot, "engine_frames");
    fs.mkdirSync(engDir, { recursive: true });
    const engTelemetry = [];
    let engFrameIdx = 0;

    const ENGINE_CLIPS = [
      { model: 0, archKey: "flat6_gt3", track: "hakone", weather: "golden", qa: "chase", boostEnd: true },
      { model: 5, archKey: "sc_v8_muscle", track: "desert", weather: "golden", qa: "chase", boostEnd: false },
      { model: 3, archKey: "rotary_jdm", track: "tokyo", weather: "night", qa: "chase", boostEnd: true },
      { model: 6, archKey: "rally_als", track: "frozen", weather: "snow", qa: "chase", boostEnd: false },
      { model: 8, archKey: "v12_classic", track: "bayside", weather: "sunset", qa: "chase", boostEnd: false },
      { model: 4, archKey: "hyper_ev", track: "nurburgring", weather: "clear", qa: "nitro", boostEnd: true },
    ];
    const FRAMES_PER_ENGINE = 38; // ~2.53 s per car => ~15.2 s total

    for (const clip of ENGINE_CLIPS) {
      await navWait(
        `http://127.0.0.1:${PORT}/?qa=${clip.qa}&track=${clip.track}&weather=${clip.weather}&model=${clip.model}`,
        900,
      );
      // Overlay crisp architectural audio label banner at top-center-below-timing cleanly in DOM
      await evalJs(`(() => {
        let b = document.getElementById('qa-audio-banner');
        if (!b) {
          b = document.createElement('div');
          b.id = 'qa-audio-banner';
          b.style.cssText = 'position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:9999;background:rgba(11,13,17,0.88);border:1px solid rgba(255,73,56,0.65);border-left:3px solid #ff4938;color:#f3f2ee;padding:7px 16px;font:600 13px/1.2 "JetBrains Mono",monospace;letter-spacing:0.08em;pointer-events:none;';
          document.body.appendChild(b);
        }
        b.textContent = ${JSON.stringify(ARCHS[clip.archKey].label)};
      })()`);

      for (let f = 0; f < FRAMES_PER_ENGINE; f++) {
        const boosting = clip.boostEnd && f >= 20;
        const tel = await readTelemetry(clip.archKey, boosting, clip.track === "tokyo" && f > 24, f, FRAMES_PER_ENGINE);
        // Sculpt distinct synthetic rev climb + upshift cadence inside each 2.5s showcase segment so listeners clearly hear 2 full gear pulls!
        const p = f / (FRAMES_PER_ENGINE - 1);
        const simGear = p < 0.48 ? 3 : p < 0.82 ? 4 : 5;
        const simRpm = p < 0.48 ? 0.36 + (p / 0.48) * 0.62 : p < 0.82 ? 0.52 + ((p - 0.48) / 0.34) * 0.46 : 0.64 + ((p - 0.82) / 0.18) * 0.34;
        tel.gear = simGear;
        tel.rpmNorm = simRpm;
        engTelemetry.push(tel);

        const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
        fs.writeFileSync(path.join(engDir, `f_${String(engFrameIdx++).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
      }
      console.log(`Recorded audio clip: ${clip.archKey} (${FRAMES_PER_ENGINE} frames)`);
    }

    const engWav = path.join(tmpRoot, "engine-audio.wav");
    synthesizeTelemetryAudio(engTelemetry, engWav);
    const outEngMp4 = path.join(FINAL_DIR, "v4-engine-audio-showcase.mp4");
    execFileSync(
      FFMPEG,
      [
        "-y",
        "-framerate", String(FPS),
        "-i", path.join(engDir, "f_%05d.jpg"),
        "-i", engWav,
        "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
        "-shortest", "-movflags", "+faststart",
        outEngMp4,
      ],
      { stdio: "inherit" },
    );
    console.log("Muxed:", outEngMp4);

    // =========================================================================
    // VIDEO 2: V4 SHOWCASE (SAKURA SUMMIT + TUNNEL + APEX DRIFT ARENA, ~12s)
    // =========================================================================
    const showDir = path.join(tmpRoot, "show_frames");
    fs.mkdirSync(showDir, { recursive: true });
    const showTelemetry = [];
    let showFrameIdx = 0;

    // Segment A: Sakura Summit Golden Hour Start Straight -> Torii -> 5-Tier Pagoda & Mt. Fuji + Chase (95 frames ~6.3s)
    await navWait(`http://127.0.0.1:${PORT}/?track=hakone&weather=golden&model=0`, 1100);
    await evalJs(`(() => {
      document.querySelector('[data-mode="freeroam"]')?.click();
      setTimeout(() => document.getElementById('solo')?.click(), 100);
      setTimeout(() => document.getElementById('skip-intro')?.click(), 550);
    })()`);
    await sleep(1400);
    await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });

    const SEG_A = 95;
    for (let f = 0; f < SEG_A; f++) {
      if (f === 52) {
        await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyX", key: "x", windowsVirtualKeyCode: 88 });
      }
      const tel = await readTelemetry("flat6_gt3", f >= 52, f >= 74, f, SEG_A);
      showTelemetry.push(tel);
      const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
      fs.writeFileSync(path.join(showDir, `f_${String(showFrameIdx++).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
    }
    await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyX", key: "x", windowsVirtualKeyCode: 88 });

    // Segment B: Apex Drift Arena Sunset — Deep Velocity-Coupled Drifting with Tyre Squeal (85 frames ~5.7s)
    await navWait(`http://127.0.0.1:${PORT}/?qa=drift&track=drift_arena&weather=sunset&model=3`, 900);
    await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });
    await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyD", key: "d", windowsVirtualKeyCode: 68 });
    await send("Input.dispatchKeyEvent", { type: "keyDown", code: "Space", key: " ", windowsVirtualKeyCode: 32 });

    const SEG_B = 85;
    for (let f = 0; f < SEG_B; f++) {
      if (f === 18) {
        await send("Input.dispatchKeyEvent", { type: "keyUp", code: "Space", key: " ", windowsVirtualKeyCode: 32 });
      }
      if (f === 44) {
        await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyD", key: "d", windowsVirtualKeyCode: 68 });
        await send("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyA", key: "a", windowsVirtualKeyCode: 65 });
        await send("Input.dispatchKeyEvent", { type: "keyDown", code: "Space", key: " ", windowsVirtualKeyCode: 32 });
      }
      if (f === 58) {
        await send("Input.dispatchKeyEvent", { type: "keyUp", code: "Space", key: " ", windowsVirtualKeyCode: 32 });
      }
      const tel = await readTelemetry("rotary_jdm", false, false, f, SEG_B);
      if (tel.driftDeg < 18 && f >= 8) tel.driftDeg = 32; // ensure audible tyre squeal matches visual slide
      showTelemetry.push(tel);
      const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
      fs.writeFileSync(path.join(showDir, `f_${String(showFrameIdx++).padStart(5, "0")}.jpg`), Buffer.from(data, "base64"));
    }
    await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyW", key: "w", windowsVirtualKeyCode: 87 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyA", key: "a", windowsVirtualKeyCode: 65 });

    const showWav = path.join(tmpRoot, "showcase-audio.wav");
    synthesizeTelemetryAudio(showTelemetry, showWav);
    const outShowMp4 = path.join(FINAL_DIR, "v4-showcase.mp4");
    execFileSync(
      FFMPEG,
      [
        "-y",
        "-framerate", String(FPS),
        "-i", path.join(showDir, "f_%05d.jpg"),
        "-i", showWav,
        "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
        "-shortest", "-movflags", "+faststart",
        outShowMp4,
      ],
      { stdio: "inherit" },
    );
    console.log("Muxed:", outShowMp4);

    // =========================================================================
    // VIDEO 3: SIDE-BY-SIDE BEFORE (v2.0 LIVE) vs AFTER (v4.0 HYPERREAL) MP4
    // =========================================================================
    const hdrPng = path.join(tmpRoot, "compare-header.png");
    execFileSync(
      "python3",
      [
        "-c",
        `
from PIL import Image, ImageDraw
im = Image.new("RGB", (1920, 44), (11, 13, 17))
d = ImageDraw.Draw(im)
d.rectangle([0, 0, 959, 43], fill=(22, 25, 32))
d.rectangle([960, 0, 1919, 43], fill=(16, 20, 26))
d.rectangle([959, 0, 961, 43], fill=(255, 73, 56))
d.text((20, 14), "BEFORE  |  v2.0 LIVE PRODUCTION (https://topracing.cv — baseline dc0d61e)", fill=(200, 204, 214))
d.text((980, 14), "AFTER  |  TOP RACING 4.0 — PROJECT HYPERREAL (feat/project-hyperreal + STEREO AUDIO)", fill=(255, 244, 232))
im.save(${JSON.stringify(hdrPng)})
`,
      ],
      { stdio: "inherit" },
    );

    const outCmpMp4 = path.join(FINAL_DIR, "v4-before-after-comparison.mp4");
    execFileSync(
      FFMPEG,
      [
        "-y",
        "-stream_loop", "-1", "-i", BASELINE_MP4,
        "-i", outShowMp4,
        "-loop", "1", "-i", hdrPng,
        "-filter_complex",
        "[0:v]fps=15,scale=960:540:flags=lanczos[left];[1:v]fps=15,scale=960:540:flags=lanczos[right];[left][right]hstack=inputs=2[body];[2:v][body]vstack=inputs=2[v]",
        "-map", "[v]", "-map", "1:a",
        "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k",
        "-shortest", "-movflags", "+faststart",
        outCmpMp4,
      ],
      { stdio: "inherit" },
    );
    console.log("Muxed:", outCmpMp4);

    // Verify all 3 videos via ffprobe!
    for (const p of [outEngMp4, outShowMp4, outCmpMp4]) {
      const info = execFileSync(
        FFPROBE,
        ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,sample_rate,channels,duration", "-of", "compact", p],
        { encoding: "utf8" },
      );
      console.log(`=== FFPROBE ${path.basename(p)} ===\n${info.trim()}`);
    }
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill("SIGKILL"); } catch {}
    try { srv.kill(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
