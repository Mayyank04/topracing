// Top Racing 4.0 — Phase 07 Acoustic Reality Engine
// Multi-Band Synthesized PCM Powertrain Engine (7 ICE Architectures + Pure Quad-EV),
// Stereo ConvolverNode Tunnel Acoustics, Surface/Mechanical SFX, Biome Beds & 5-Station Radio.
// Note: No FMOD browser WASM/MCP runtime is installed in this environment;
// this engine implements equivalent live telemetry-driven RTPC audio natively via Web Audio API.

const STORAGE_KEY = "topracing_audio_v3";
const LEGACY_KEY = "topracing_audio_v2";

const STATION_ALIASES = {
  festival: "electronic",
  tokyo: "synthwave",
  pulse: "racing",
};

export const RADIO_STATIONS = [
  {
    id: "electronic",
    name: "Electronic",
    bpm: 128,
    tracks: ["Horizon Pulse — Atelier FM", "Apex Telemetry — Kinetic Mix", "Carbon Drift — Night Session"],
  },
  {
    id: "synthwave",
    name: "Synthwave",
    bpm: 114,
    tracks: ["Wangan Midnight Run — Neon FM", "Shuto Overpass — Chrome Drive", "Bayshore Reflections — Tape 84"],
  },
  {
    id: "racing",
    name: "Racing",
    bpm: 140,
    tracks: ["Redline Sector 3 — Pitwall Radio", "Full Throttle — Grid Start", "Slipstream Break — Telemetry Mix"],
  },
  {
    id: "cinematic",
    name: "Cinematic",
    bpm: 96,
    tracks: ["Eifel Dawn Overture — Studio Strings", "Sakura Valley Mist — Horizon Suite", "Alpine Pass — Brass & Pulse"],
  },
  {
    id: "chill",
    name: "Chill",
    bpm: 86,
    tracks: ["Pacific Golden Hour — Coastline", "Paddock Espresso — Lo-Fi Keys", "Twilight Showroom — Atelier Lounge"],
  },
  {
    id: "off",
    name: "Off",
    bpm: 0,
    tracks: ["Radio Off"],
  },
];

// 7 Distinct ICE Multi-Band PCM Architectures + 1 Pure Electric Hyper-EV Architecture (mapped to vehicles 0..9)
const ENGINE_ARCHITECTURES = {
  flat6_gt3: {
    baseHz: [54, 108, 185, 290],
    harmonics: [
      [1, 0.95], [1.5, 0.72], [2, 0.65], [3, 0.58], [4.5, 0.34], [6, 0.28], [9, 0.16],
    ],
    drive: 1.85,
    flutter: 0.08,
    gt3Mix: 0.78,
    whine: 0.028,
    turbo: false,
    ev: false,
  },
  tt_v8: {
    baseHz: [42, 84, 148, 232],
    harmonics: [
      [0.5, 0.55], [1, 1.0], [1.5, 0.42], [2, 0.78], [2.5, 0.34], [3, 0.48], [4, 0.32], [6, 0.15],
    ],
    drive: 2.15,
    flutter: 0.12,
    gt3Mix: 0.18,
    whine: 0.014,
    turbo: true,
    ev: false,
  },
  tt_i6: {
    baseHz: [48, 96, 168, 264],
    harmonics: [
      [1, 0.92], [1.5, 0.85], [2, 0.52], [3, 0.68], [4.5, 0.38], [6, 0.24],
    ],
    drive: 1.65,
    flutter: 0.07,
    gt3Mix: 0.24,
    whine: 0.02,
    turbo: true,
    ev: false,
  },
  rotary_jdm: {
    baseHz: [68, 136, 238, 372],
    harmonics: [
      [1, 0.82], [2, 0.95], [3, 0.64], [4, 0.52], [5, 0.34], [6, 0.26], [8, 0.16],
    ],
    drive: 2.05,
    flutter: 0.05,
    gt3Mix: 0.36,
    whine: 0.022,
    turbo: true,
    ev: false,
  },
  sc_v8_muscle: {
    baseHz: [35, 70, 124, 198],
    harmonics: [
      [0.5, 0.82], [1, 1.0], [1.25, 0.45], [2, 0.72], [2.5, 0.38], [3, 0.44], [4, 0.25],
    ],
    drive: 2.45,
    flutter: 0.16,
    gt3Mix: 0.08,
    whine: 0.044,
    turbo: false,
    ev: false,
  },
  rally_als: {
    baseHz: [52, 104, 180, 276],
    harmonics: [
      [0.5, 0.48], [1, 0.98], [2, 0.84], [3, 0.46], [4, 0.42], [5, 0.28], [6, 0.18],
    ],
    drive: 2.25,
    flutter: 0.14,
    gt3Mix: 0.28,
    whine: 0.036,
    turbo: true,
    ev: false,
  },
  v12_classic: {
    baseHz: [62, 124, 224, 355],
    harmonics: [
      [1, 0.88], [1.5, 0.76], [2, 0.74], [3, 0.78], [4, 0.46], [6, 0.36], [9, 0.22],
    ],
    drive: 1.75,
    flutter: 0.06,
    gt3Mix: 0.72,
    whine: 0.024,
    turbo: false,
    ev: false,
  },
  hyper_ev: {
    baseHz: [185, 390, 740, 1240],
    harmonics: [
      [0.5, 0.26], [1, 0.92], [2, 0.48], [2.015, 0.34], [3, 0.22], [4, 0.14],
    ],
    drive: 1.05,
    flutter: 0.0,
    gt3Mix: 0,
    whine: 0.072,
    turbo: false,
    ev: true,
  },
};

const MODEL_TO_ARCH = [
  "flat6_gt3",    // 0: Apex GT3 RS
  "tt_v8",        // 1: Vendetta V8 GT
  "tt_i6",        // 2: Raijin AWD-R
  "rotary_jdm",   // 3: Kitsune Coupe
  "hyper_ev",     // 4: Voltara Hyper-EV
  "sc_v8_muscle", // 5: Ironclad 427
  "rally_als",    // 6: Mistral Rally RS
  "tt_v8",        // 7: Nomad Trail X (deepened V6/V8 raid pitch)
  "v12_classic",  // 8: Monza 68 Classic V12
  "v12_classic",  // 9: Aether Concept X (high-rev hybrid turbine)
];

const BIOME_BED_PROFILES = {
  hakone: { freq: 520, q: 0.9, gain: 0.024, surf: false },
  tokyo: { freq: 210, q: 0.65, gain: 0.028, surf: false },
  bayside: { freq: 340, q: 0.75, gain: 0.032, surf: true },
  frozen: { freq: 880, q: 1.5, gain: 0.026, surf: false },
  derwent: { freq: 480, q: 0.85, gain: 0.022, surf: false },
  desert: { freq: 620, q: 1.15, gain: 0.02, surf: false },
  nurburgring: { freq: 440, q: 0.8, gain: 0.02, surf: false },
  drift_arena: { freq: 390, q: 0.75, gain: 0.02, surf: false },
};

function clamp01(v, def) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : def;
}

function normalizeStation(raw) {
  const mapped = STATION_ALIASES[raw] || raw;
  return RADIO_STATIONS.some((s) => s.id === mapped) ? mapped : "electronic";
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        sfxEnabled: p.sfxEnabled !== false,
        musicEnabled: p.musicEnabled !== false,
        voiceEnabled: p.voiceEnabled !== false,
        masterVol: clamp01(p.masterVol, 0.88),
        engineVol: clamp01(p.engineVol ?? p.sfxVol, 0.86),
        musicVol: clamp01(p.musicVol, 0.44),
        envVol: clamp01(p.envVol ?? p.sfxVol, 0.78),
        uiVol: clamp01(p.uiVol ?? p.sfxVol, 0.75),
        effectsVol: clamp01(p.effectsVol ?? p.sfxVol, 0.85),
        voiceVol: clamp01(p.voiceVol, 0.92),
        musicStation: normalizeStation(p.musicStation),
      };
    }
  } catch {}
  return {
    sfxEnabled: true,
    musicEnabled: true,
    voiceEnabled: true,
    masterVol: 0.88,
    engineVol: 0.86,
    musicVol: 0.44,
    envVol: 0.78,
    uiVol: 0.75,
    effectsVol: 0.85,
    voiceVol: 0.92,
    musicStation: "electronic",
  };
}

export function createAudioEngine() {
  const prefs = loadPrefs();
  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {}
  }

  // Live Real-Time Parameter Control (RTPC) telemetry graph
  const rtpc = {
    rpm: 0.16,
    load: 0,
    speed: 0,
    slip: 0,
    drift: 0,
    wetness: 0,
    inTunnel: 0,
    surface: "asphalt",
    booster: 0,
    model: 0,
    architecture: "flat6_gt3",
    timeScale: 1.0,
  };

  let ctx = null;
  let captureDest = null;
  let masterBus = null;
  let engineBus = null;
  let musicBus = null;
  let envBus = null;
  let uiBus = null;
  let effectsBus = null;
  let voiceBus = null;

  // Stereo Impulse-Response ConvolverNode Tunnel Reverb Bus
  let tunnelSendGain = null;
  let tunnelConvolver = null;
  let tunnelWetFilter = null;
  let tunnelReturnGain = null;

  let loaded = false;
  let voiceDuckUntil = 0;
  let currentTrackIdx = 0;
  let radioTrackCycleTimer = null;

  const buffers = {
    engine: null,
    engineGt3: null,
    tyre: null,
    driftScreech: null,
    wetSpray: null,
    crash: null,
    takedown: null,
    boost: null,
    nitroBlast: null,
    shift: null,
    crowd: null,
    musicPulse: null,
    musicFestival: null,
    musicTokyo: null,
    voiceGrid: null,
    voiceFinalLap: null,
    voiceWin: null,
    voiceOvertake: null,
    voiceRecord: null,
  };

  // Multi-Band Synthesized PCM Engine Loop Cache (lazily synthesized per architecture, 4 bands: idle/low/mid/high)
  const pcmEngineCache = new Map();
  let activeArchKey = null;
  let pcmBandNodes = []; // [{ src, gain, baseHz }]
  let pcmEngineMasterFilter = null;
  let pcmEngineMasterGain = null;

  let engineSampleSrc = null;
  let engineSampleGain = null;
  let engineGt3Src = null;
  let engineGt3Gain = null;
  let engineFilter = null;
  let tyreSampleSrc = null;
  let tyreSampleGain = null;
  let driftScreechSrc = null;
  let driftScreechGain = null;
  let wetSpraySrc = null;
  let wetSprayGain = null;
  let boostSampleSrc = null;
  let boostSampleGain = null;
  let crowdSampleSrc = null;
  let crowdSampleGain = null;

  let musicElectronicGain = null;
  let musicSynthwaveGain = null;
  let musicRacingGain = null;
  let genRadioTimer = null;
  let genStep = 0;

  let windFilter = null;
  let windGain = null;
  let biomeFilter = null;
  let biomeGain = null;
  let offroadFilter = null;
  let offroadGain = null;
  let rainAmbFilter = null;
  let rainAmbGain = null;
  let garageAmbFilter = null;
  let garageAmbGain = null;
  let tyreScrubFilter = null;
  let tyreScrubGain = null;
  let tyreSquealFilter = null;
  let tyreSquealGain = null;
  let kerbNoiseFilter = null;
  let kerbNoiseGain = null;
  let turboFilter = null;
  let turboGain = null;
  let transWhineFilter = null;
  let transWhineGain = null;
  let brakeSquealOsc = null;
  let brakeSquealGain = null;

  let lastGear = 1;
  let lastCrashAt = 0;
  let lastPassAt = 0;
  let lastOverrunAt = 0;
  let lastTakedownAt = 0;
  let lastGrindAt = 0;
  let lastGravelPingAt = 0;
  let lastSuspThudAt = 0;
  let lastBovAt = 0;
  let prevEngineLoad = 0;
  let prevSpeed = 0;
  let prevOnCurb = false;
  let wasBoosting = false;
  let wasSlowMo = false;

  function makeNoiseBuffer(audioCtx) {
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Synthesize stereo acoustic tunnel impulse response (concrete wall early slapback + damped diffuse tail)
  function makeTunnelImpulseResponse(audioCtx) {
    const sr = audioCtx.sampleRate;
    const duration = 1.35;
    const len = Math.floor(sr * duration);
    const ir = audioCtx.createBuffer(2, len, sr);
    const taps = [
      [0.019, 0.58, 0.36],
      [0.036, 0.32, 0.54],
      [0.058, 0.44, 0.41],
      [0.087, 0.28, 0.33],
      [0.124, 0.22, 0.25],
    ];
    for (let ch = 0; ch < 2; ch++) {
      const out = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 4.2) * (1 - Math.exp(-t * 65));
        const white = Math.random() * 2 - 1;
        // Progressive high-frequency air absorption along concrete tunnel walls
        const alpha = 0.24 - Math.min(0.18, t * 0.14);
        lp += (white - lp) * alpha;
        out[i] = lp * env * 0.46;
      }
      for (const [delayS, gainL, gainR] of taps) {
        const idx = Math.floor(delayS * sr);
        if (idx < len) out[idx] += (ch === 0 ? gainL : gainR) * 0.65;
      }
    }
    return ir;
  }

  // Synthesize seamless multi-harmonic PCM loop buffer for one RPM band of an engine architecture
  function synthesizeEngineBandBuffer(audioCtx, arch, bandIndex) {
    const sr = audioCtx.sampleRate;
    const baseHz = arch.baseHz[bandIndex];
    // Snap cycle length to exact integer period count so loop seam is mathematically phase-continuous!
    const targetDur = 0.85;
    const cycles = Math.max(8, Math.round(baseHz * targetDur));
    const len = Math.max(1024, Math.round((cycles / baseHz) * sr));
    const exactHz = (cycles * sr) / len;
    const buf = audioCtx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    const bandBright = 0.62 + bandIndex * 0.24;
    const drive = arch.drive * (0.85 + bandIndex * 0.14);

    let peak = 0.001;
    for (let i = 0; i < len; i++) {
      const phase = (i / len) * cycles * Math.PI * 2;
      const slowPhase = (i / len) * Math.PI * 2;
      let sample = 0;
      for (let h = 0; h < arch.harmonics.length; h++) {
        const [mult, amp] = arch.harmonics[h];
        const freq = exactHz * mult;
        if (freq > sr * 0.42) continue;
        // Slight firing-order amplitude modulation for organic combustion richness
        const mod = arch.ev ? 1 : 1 + arch.flutter * Math.sin(slowPhase * (2 + (h % 3)) + h * 1.1);
        const tilt = Math.pow(bandBright, h * 0.25);
        sample += Math.sin(phase * mult + h * 0.47) * amp * mod * tilt;
      }
      if (!arch.ev) {
        // Subtle intake pulse & nonlinear exhaust manifold saturation
        sample += (Math.sin(phase * 0.5) * 0.14 + Math.sin(phase * 3.5) * 0.05) * (bandIndex >= 1 ? 1 : 0.6);
        sample = Math.tanh(sample * drive);
      } else {
        // Pure clean quad-motor PWM inverter harmonic sheen (zero combustion grit)
        sample = Math.tanh(sample * 0.92);
      }
      data[i] = sample;
      const a = Math.abs(sample);
      if (a > peak) peak = a;
    }
    const norm = 0.72 / peak;
    for (let i = 0; i < len; i++) data[i] *= norm;
    return buf;
  }

  function getOrBuildArchBuffers(archKey) {
    if (pcmEngineCache.has(archKey)) return pcmEngineCache.get(archKey);
    const arch = ENGINE_ARCHITECTURES[archKey] || ENGINE_ARCHITECTURES.flat6_gt3;
    const bandBufs = [0, 1, 2, 3].map((bi) => synthesizeEngineBandBuffer(ctx, arch, bi));
    pcmEngineCache.set(archKey, bandBufs);
    return bandBufs;
  }

  function ensureActiveEngineArch(archKey) {
    if (!ctx || activeArchKey === archKey) return;
    activeArchKey = archKey;
    rtpc.architecture = archKey;
    // Stop previous band sources smoothly
    const now = ctx.currentTime;
    for (const node of pcmBandNodes) {
      try {
        node.gain.gain.setTargetAtTime(0, now, 0.03);
        node.src.stop(now + 0.12);
      } catch {}
    }
    pcmBandNodes = [];

    const arch = ENGINE_ARCHITECTURES[archKey] || ENGINE_ARCHITECTURES.flat6_gt3;
    const bandBufs = getOrBuildArchBuffers(archKey);
    for (let i = 0; i < 4; i++) {
      const src = ctx.createBufferSource();
      src.buffer = bandBufs[i];
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(g).connect(pcmEngineMasterFilter);
      src.start(now);
      pcmBandNodes.push({ src, gain: g, baseHz: arch.baseHz[i] });
    }
  }

  async function tryLoadBuffer(url) {
    try {
      const resp = await fetch(url);
      if (!resp.ok) return null;
      const arr = await resp.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }

  function applyBusVolumes() {
    if (!ctx) return;
    const now = ctx.currentTime;
    // Smooth -9 dB ducking (10^(-9/20) = 0.355) during Race Engineer voice callouts
    const isDucking = performance.now() < voiceDuckUntil;
    const duckMusic = isDucking ? 0.355 : 1.0;
    const duckSfx = isDucking ? 0.62 : 1.0;
    const duckTau = isDucking ? 0.08 : 0.22;
    const sfxGate = prefs.sfxEnabled ? 1 : 0;

    masterBus.gain.setTargetAtTime(prefs.masterVol, now, 0.04);
    engineBus.gain.setTargetAtTime(sfxGate * prefs.engineVol * duckSfx, now, duckTau);
    envBus.gain.setTargetAtTime(sfxGate * prefs.envVol * duckSfx, now, duckTau);
    effectsBus.gain.setTargetAtTime(sfxGate * prefs.effectsVol * duckSfx, now, duckTau);
    uiBus.gain.setTargetAtTime(sfxGate * prefs.uiVol, now, 0.03);
    voiceBus.gain.setTargetAtTime(prefs.voiceEnabled ? prefs.voiceVol : 0, now, 0.04);

    const musicOn = prefs.musicEnabled && prefs.musicStation !== "off";
    musicBus.gain.setTargetAtTime(musicOn ? prefs.musicVol * duckMusic : 0, now, 0.12);
    // Smooth 240 ms station crossfade
    if (musicElectronicGain) {
      musicElectronicGain.gain.setTargetAtTime(prefs.musicStation === "electronic" ? 0.44 : 0, now, 0.24);
    }
    if (musicSynthwaveGain) {
      musicSynthwaveGain.gain.setTargetAtTime(prefs.musicStation === "synthwave" ? 0.44 : 0, now, 0.24);
    }
    if (musicRacingGain) {
      musicRacingGain.gain.setTargetAtTime(prefs.musicStation === "racing" ? 0.42 : 0, now, 0.24);
    }
  }

  // Original generative WebAudio loops for Cinematic & Chill radio stations
  function stepGenerativeRadio() {
    if (!ctx || ctx.state !== "running") return;
    if (!prefs.musicEnabled) return;
    const st = prefs.musicStation;
    if (st !== "cinematic" && st !== "chill") return;
    const now = ctx.currentTime;
    const stepIdx = genStep++ % 16;

    if (st === "cinematic") {
      const bassNotes = [110, 110, 130.81, 98, 110, 110, 87.31, 98];
      const arpNotes = [220, 261.63, 329.63, 392, 440, 392, 329.63, 293.66];
      if (stepIdx % 2 === 0) {
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(bassNotes[(stepIdx >> 1) % bassNotes.length], now);
        flt.type = "lowpass";
        flt.frequency.setValueAtTime(380, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
        osc.connect(flt).connect(g).connect(musicBus);
        osc.start(now);
        osc.stop(now + 0.96);
      }
      const lead = ctx.createOscillator();
      const lg = ctx.createGain();
      lead.type = "triangle";
      lead.frequency.setValueAtTime(arpNotes[stepIdx % arpNotes.length], now);
      lg.gain.setValueAtTime(0.001, now);
      lg.gain.linearRampToValueAtTime(0.055, now + 0.04);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      lead.connect(lg).connect(musicBus);
      lead.start(now);
      lead.stop(now + 0.48);
    } else if (st === "chill") {
      const chords = [
        [261.63, 329.63, 392.0, 493.88],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0],
      ];
      if (stepIdx % 4 === 0) {
        const chord = chords[(stepIdx >> 2) % chords.length];
        for (const hz of chord) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(hz, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.045, now + 0.14);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
          osc.connect(g).connect(musicBus);
          osc.start(now);
          osc.stop(now + 1.9);
        }
      }
    }
  }

  function startSampleLoops() {
    if (buffers.engine && !engineSampleSrc) {
      engineSampleSrc = ctx.createBufferSource();
      engineSampleSrc.buffer = buffers.engine;
      engineSampleSrc.loop = true;
      engineSampleGain = ctx.createGain();
      engineSampleGain.gain.value = 0;
      engineSampleSrc.connect(engineSampleGain).connect(engineFilter);
      engineSampleSrc.start();
    }
    if (buffers.engineGt3 && !engineGt3Src) {
      engineGt3Src = ctx.createBufferSource();
      engineGt3Src.buffer = buffers.engineGt3;
      engineGt3Src.loop = true;
      engineGt3Gain = ctx.createGain();
      engineGt3Gain.gain.value = 0;
      engineGt3Src.connect(engineGt3Gain).connect(engineFilter);
      engineGt3Src.start();
    }
    if (buffers.tyre && !tyreSampleSrc) {
      tyreSampleSrc = ctx.createBufferSource();
      tyreSampleSrc.buffer = buffers.tyre;
      tyreSampleSrc.loop = true;
      tyreSampleGain = ctx.createGain();
      tyreSampleGain.gain.value = 0;
      tyreSampleSrc.connect(tyreSampleGain).connect(effectsBus);
      tyreSampleSrc.start();
    }
    if (buffers.driftScreech && !driftScreechSrc) {
      driftScreechSrc = ctx.createBufferSource();
      driftScreechSrc.buffer = buffers.driftScreech;
      driftScreechSrc.loop = true;
      driftScreechGain = ctx.createGain();
      driftScreechGain.gain.value = 0;
      driftScreechSrc.connect(driftScreechGain).connect(effectsBus);
      driftScreechSrc.start();
    }
    if (buffers.wetSpray && !wetSpraySrc) {
      wetSpraySrc = ctx.createBufferSource();
      wetSpraySrc.buffer = buffers.wetSpray;
      wetSpraySrc.loop = true;
      wetSprayGain = ctx.createGain();
      wetSprayGain.gain.value = 0;
      wetSpraySrc.connect(wetSprayGain).connect(envBus);
      wetSpraySrc.start();
    }
    if (buffers.boost && !boostSampleSrc) {
      boostSampleSrc = ctx.createBufferSource();
      boostSampleSrc.buffer = buffers.boost;
      boostSampleSrc.loop = true;
      boostSampleGain = ctx.createGain();
      boostSampleGain.gain.value = 0;
      boostSampleSrc.connect(boostSampleGain).connect(effectsBus);
      boostSampleSrc.start();
    }
    if (buffers.crowd && !crowdSampleSrc) {
      crowdSampleSrc = ctx.createBufferSource();
      crowdSampleSrc.buffer = buffers.crowd;
      crowdSampleSrc.loop = true;
      crowdSampleGain = ctx.createGain();
      crowdSampleGain.gain.value = 0;
      crowdSampleSrc.connect(crowdSampleGain).connect(envBus);
      crowdSampleSrc.start();
    }
    if (buffers.musicFestival && !musicElectronicGain) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.musicFestival;
      src.loop = true;
      musicElectronicGain = ctx.createGain();
      musicElectronicGain.gain.value = 0;
      src.connect(musicElectronicGain).connect(musicBus);
      src.start();
    }
    if (buffers.musicTokyo && !musicSynthwaveGain) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.musicTokyo;
      src.loop = true;
      musicSynthwaveGain = ctx.createGain();
      musicSynthwaveGain.gain.value = 0;
      src.connect(musicSynthwaveGain).connect(musicBus);
      src.start();
    }
    if (buffers.musicPulse && !musicRacingGain) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.musicPulse;
      src.loop = true;
      musicRacingGain = ctx.createGain();
      musicRacingGain.gain.value = 0;
      src.connect(musicRacingGain).connect(musicBus);
      src.start();
    }
    applyBusVolumes();
  }

  async function loadAllAssets() {
    if (loaded) return;
    loaded = true;
    const entries = [
      ["engine", "/assets/audio/engine.mp3"],
      ["engineGt3", "/assets/audio/engine-gt3.mp3"],
      ["tyre", "/assets/audio/tyre.mp3"],
      ["driftScreech", "/assets/audio/drift-screech.mp3"],
      ["wetSpray", "/assets/audio/wet-spray.mp3"],
      ["crash", "/assets/audio/crash.mp3"],
      ["takedown", "/assets/audio/takedown.mp3"],
      ["boost", "/assets/audio/boost.mp3"],
      ["nitroBlast", "/assets/audio/nitro-blast.mp3"],
      ["shift", "/assets/audio/shift.mp3"],
      ["crowd", "/assets/audio/festival-crowd.mp3"],
      ["musicFestival", "/assets/audio/music-festival.mp3"],
      ["musicTokyo", "/assets/audio/music-tokyo.mp3"],
      ["musicPulse", "/assets/audio/music.mp3"],
      ["voiceGrid", "/assets/audio/voice-grid.mp3"],
      ["voiceFinalLap", "/assets/audio/voice-finallap.mp3"],
      ["voiceWin", "/assets/audio/voice-win.mp3"],
      ["voiceOvertake", "/assets/audio/voice-overtake.mp3"],
      ["voiceRecord", "/assets/audio/voice-record.mp3"],
    ];
    await Promise.all(
      entries.map(async ([k, url]) => {
        buffers[k] = await tryLoadBuffer(url);
      }),
    );
    startSampleLoops();
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();

      masterBus = ctx.createGain();
      engineBus = ctx.createGain();
      musicBus = ctx.createGain();
      envBus = ctx.createGain();
      uiBus = ctx.createGain();
      effectsBus = ctx.createGain();
      voiceBus = ctx.createGain();

      engineBus.connect(masterBus);
      musicBus.connect(masterBus);
      envBus.connect(masterBus);
      uiBus.connect(masterBus);
      effectsBus.connect(masterBus);
      voiceBus.connect(masterBus);
      masterBus.connect(ctx.destination);
      if (typeof ctx.createMediaStreamDestination === "function") {
        captureDest = ctx.createMediaStreamDestination();
        masterBus.connect(captureDest);
      }

      // Stereo Synthetic-Impulse ConvolverNode Tunnel Acoustics
      tunnelSendGain = ctx.createGain();
      tunnelSendGain.gain.value = 0;
      tunnelConvolver = ctx.createConvolver();
      tunnelConvolver.buffer = makeTunnelImpulseResponse(ctx);
      tunnelWetFilter = ctx.createBiquadFilter();
      tunnelWetFilter.type = "bandpass";
      tunnelWetFilter.frequency.value = 920;
      tunnelWetFilter.Q.value = 0.65;
      tunnelReturnGain = ctx.createGain();
      tunnelReturnGain.gain.value = 0.85;
      engineBus.connect(tunnelSendGain);
      effectsBus.connect(tunnelSendGain);
      tunnelSendGain.connect(tunnelConvolver).connect(tunnelWetFilter).connect(tunnelReturnGain).connect(masterBus);

      // Layered sampled engine filter
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 1850;
      engineFilter.connect(engineBus);

      // Multi-Band Synthesized PCM Powertrain Master Chain (zero raw oscillator drones!)
      pcmEngineMasterFilter = ctx.createBiquadFilter();
      pcmEngineMasterFilter.type = "lowpass";
      pcmEngineMasterFilter.frequency.value = 1600;
      pcmEngineMasterFilter.Q.value = 1.1;
      pcmEngineMasterGain = ctx.createGain();
      pcmEngineMasterGain.gain.value = 0;
      pcmEngineMasterFilter.connect(pcmEngineMasterGain).connect(engineBus);
      ensureActiveEngineArch("flat6_gt3");

      const noiseBuf = makeNoiseBuffer(ctx);

      // Straight-cut motorsport transmission / supercharger whine (narrow-Q filtered resonant noise!)
      const transSrc = ctx.createBufferSource();
      transSrc.buffer = noiseBuf;
      transSrc.loop = true;
      transWhineFilter = ctx.createBiquadFilter();
      transWhineFilter.type = "bandpass";
      transWhineFilter.frequency.value = 820;
      transWhineFilter.Q.value = 18;
      transWhineGain = ctx.createGain();
      transWhineGain.gain.value = 0;
      transSrc.connect(transWhineFilter).connect(transWhineGain).connect(engineBus);
      transSrc.start();

      // Turbocharger compressor spool (narrow-Q swept air whistle, non-oscillator!)
      const turboSrc = ctx.createBufferSource();
      turboSrc.buffer = noiseBuf;
      turboSrc.loop = true;
      turboFilter = ctx.createBiquadFilter();
      turboFilter.type = "bandpass";
      turboFilter.frequency.value = 2200;
      turboFilter.Q.value = 14;
      turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboSrc.connect(turboFilter).connect(turboGain).connect(engineBus);
      turboSrc.start();

      // High-speed aerodynamic wind rush
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.value = 440;
      windFilter.Q.value = 0.7;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter).connect(windGain).connect(envBus);
      windSrc.start();

      // Biome ambient bed (forest breeze, coastal surf, urban hum, alpine wind)
      const biomeSrc = ctx.createBufferSource();
      biomeSrc.buffer = noiseBuf;
      biomeSrc.loop = true;
      biomeFilter = ctx.createBiquadFilter();
      biomeFilter.type = "bandpass";
      biomeFilter.frequency.value = 480;
      biomeFilter.Q.value = 0.85;
      biomeGain = ctx.createGain();
      biomeGain.gain.value = 0;
      biomeSrc.connect(biomeFilter).connect(biomeGain).connect(envBus);
      biomeSrc.start();

      // Off-road gravel / grass / sand / snow continuous tyre roll texture
      const offSrc = ctx.createBufferSource();
      offSrc.buffer = noiseBuf;
      offSrc.loop = true;
      offroadFilter = ctx.createBiquadFilter();
      offroadFilter.type = "bandpass";
      offroadFilter.frequency.value = 980;
      offroadFilter.Q.value = 1.1;
      offroadGain = ctx.createGain();
      offroadGain.gain.value = 0;
      offSrc.connect(offroadFilter).connect(offroadGain).connect(envBus);
      offSrc.start();

      // Rain canopy ambience bed
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      rainAmbFilter = ctx.createBiquadFilter();
      rainAmbFilter.type = "highpass";
      rainAmbFilter.frequency.value = 1400;
      rainAmbGain = ctx.createGain();
      rainAmbGain.gain.value = 0;
      rainSrc.connect(rainAmbFilter).connect(rainAmbGain).connect(envBus);
      rainSrc.start();

      // Architectural studio showroom air-handling room tone (soft filtered noise, not raw sine)
      const garSrc = ctx.createBufferSource();
      garSrc.buffer = noiseBuf;
      garSrc.loop = true;
      garageAmbFilter = ctx.createBiquadFilter();
      garageAmbFilter.type = "lowpass";
      garageAmbFilter.frequency.value = 160;
      garageAmbGain = ctx.createGain();
      garageAmbGain.gain.value = 0;
      garSrc.connect(garageAmbFilter).connect(garageAmbGain).connect(envBus);
      garSrc.start();

      // Dual-Stage Tyre Acoustics: Stage 1 Rubber Scrub + Stage 2 High-Slip Resonant Squeal
      const scrubSrc = ctx.createBufferSource();
      scrubSrc.buffer = noiseBuf;
      scrubSrc.loop = true;
      tyreScrubFilter = ctx.createBiquadFilter();
      tyreScrubFilter.type = "bandpass";
      tyreScrubFilter.frequency.value = 640;
      tyreScrubFilter.Q.value = 1.8;
      tyreScrubGain = ctx.createGain();
      tyreScrubGain.gain.value = 0;
      scrubSrc.connect(tyreScrubFilter).connect(tyreScrubGain).connect(effectsBus);
      scrubSrc.start();

      const squealSrc = ctx.createBufferSource();
      squealSrc.buffer = noiseBuf;
      squealSrc.loop = true;
      tyreSquealFilter = ctx.createBiquadFilter();
      tyreSquealFilter.type = "bandpass";
      tyreSquealFilter.frequency.value = 1640;
      tyreSquealFilter.Q.value = 6.5;
      tyreSquealGain = ctx.createGain();
      tyreSquealGain.gain.value = 0;
      squealSrc.connect(tyreSquealFilter).connect(tyreSquealGain).connect(effectsBus);
      squealSrc.start();

      // Speed-synced rumble strip kerb noise thump
      const kerbSrc = ctx.createBufferSource();
      kerbSrc.buffer = noiseBuf;
      kerbSrc.loop = true;
      kerbNoiseFilter = ctx.createBiquadFilter();
      kerbNoiseFilter.type = "lowpass";
      kerbNoiseFilter.frequency.value = 175;
      kerbNoiseGain = ctx.createGain();
      kerbNoiseGain.gain.value = 0;
      kerbSrc.connect(kerbNoiseFilter).connect(kerbNoiseGain).connect(effectsBus);
      kerbSrc.start();

      // Hot carbon-ceramic brake pad squeal
      brakeSquealOsc = ctx.createOscillator();
      brakeSquealOsc.type = "sine";
      brakeSquealOsc.frequency.value = 2850;
      brakeSquealGain = ctx.createGain();
      brakeSquealGain.gain.value = 0;
      brakeSquealOsc.connect(brakeSquealGain).connect(effectsBus);
      brakeSquealOsc.start();

      if (!genRadioTimer) {
        genRadioTimer = setInterval(stepGenerativeRadio, 500);
      }
      if (!radioTrackCycleTimer) {
        radioTrackCycleTimer = setInterval(() => {
          currentTrackIdx = (currentTrackIdx + 1) % 3;
        }, 75000);
      }

      applyBusVolumes();
      loadAllAssets();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  const unlockOnce = () => {
    ensureContext();
    applyBusVolumes();
  };
  window.addEventListener("pointerdown", unlockOnce, { passive: true });
  window.addEventListener("keydown", unlockOnce, { passive: true });

  function synthTone(type, fStart, fEnd, dur, gainVal, targetBus = null) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const bus = targetBus || effectsBus;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, now);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + dur);
    }
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g).connect(bus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playTurboFlutter() {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const nowMs = performance.now();
    if (nowMs - lastBovAt < 650) return;
    lastBovAt = nowMs;
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        synthTone("triangle", 2650 - i * 320, 1420 - i * 180, 0.055, 0.032 - i * 0.008, engineBus);
      }, i * 58);
    }
  }

  function playGravelPing() {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const nowMs = performance.now();
    if (nowMs - lastGravelPingAt < 85) return;
    lastGravelPingAt = nowMs;
    synthTone("triangle", 1600 + Math.random() * 1400, 720, 0.026, 0.028, envBus);
  }

  function playSuspensionThud(intensity = 0.5) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const nowMs = performance.now();
    if (nowMs - lastSuspThudAt < 210) return;
    lastSuspThudAt = nowMs;
    synthTone("sine", 112, 38, 0.11, Math.min(0.16, 0.06 + intensity * 0.1), effectsBus);
  }

  function playUiClick() {
    synthTone("triangle", 640, 460, 0.042, 0.085, uiBus);
  }

  function playUiTab() {
    synthTone("sine", 520, 780, 0.055, 0.08, uiBus);
  }

  function playGarageCustomize() {
    synthTone("triangle", 420, 680, 0.072, 0.105, uiBus);
    setTimeout(() => synthTone("sine", 860, 1120, 0.06, 0.07, uiBus), 52);
  }

  function playCountdownBeep(isGo = false) {
    if (isGo) {
      synthTone("sawtooth", 880, 1175, 0.28, 0.14, effectsBus);
      synthTone("triangle", 440, 587, 0.3, 0.11, effectsBus);
    } else {
      synthTone("triangle", 440, 440, 0.13, 0.125, effectsBus);
    }
  }

  function playNitroBlast(boosterIdx = 0) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    if (boosterIdx === 1) {
      synthTone("sine", 680, 2600, 0.42, 0.13, effectsBus);
      synthTone("triangle", 340, 1280, 0.35, 0.09, effectsBus);
      return;
    }
    if (boosterIdx === 2) {
      for (let i = 0; i < 3; i++) {
        setTimeout(() => synthTone("sawtooth", 210 - i * 25, 48, 0.06, 0.15, effectsBus), i * 55);
      }
      return;
    }
    if (buffers.nitroBlast) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.nitroBlast;
      src.playbackRate.value = boosterIdx === 3 ? 0.85 : 1.05;
      const g = ctx.createGain();
      g.gain.value = boosterIdx === 3 ? 0.68 : 0.56;
      src.connect(g).connect(effectsBus);
      src.start();
    } else {
      synthTone("sawtooth", 180, 620, 0.25, 0.14, effectsBus);
    }
  }

  function playOverrunCrackle(intense = false) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const now = performance.now();
    if (now - lastOverrunAt < (intense ? 175 : 310)) return;
    lastOverrunAt = now;
    const pops = intense ? 3 : 2;
    for (let i = 0; i < pops; i++) {
      setTimeout(() => {
        synthTone("sawtooth", 185 + Math.random() * 95, 46, 0.045, intense ? 0.115 : 0.08, effectsBus);
      }, i * 58);
    }
  }

  function playLapSplit(isFinal = false) {
    synthTone("triangle", 660, 880, 0.12, 0.11, uiBus);
    setTimeout(() => synthTone("triangle", 880, isFinal ? 1320 : 1100, 0.18, 0.12, uiBus), 100);
  }

  function playSkillChime() {
    synthTone("sine", 784, 1046, 0.1, 0.09, uiBus);
    setTimeout(() => synthTone("triangle", 1046, 1318, 0.14, 0.08, uiBus), 85);
  }

  function playFinishFanfare(won = false) {
    const notes = won ? [523, 659, 784, 1046] : [440, 523, 659];
    notes.forEach((hz, i) => {
      setTimeout(() => synthTone("triangle", hz, hz, 0.36, 0.11, uiBus), i * 95);
    });
  }

  function playShift(isDown = false) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    // Brief ignition-cut torque dip on upshift / rev-match blip on downshift
    if (pcmEngineMasterGain) {
      const now = ctx.currentTime;
      pcmEngineMasterGain.gain.setTargetAtTime(isDown ? 0.42 : 0.05, now, 0.014);
      pcmEngineMasterGain.gain.setTargetAtTime(0.32, now + 0.065, 0.03);
    }
    if (!isDown && buffers.shift) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.shift;
      const g = ctx.createGain();
      g.gain.value = 0.28;
      src.connect(g).connect(effectsBus);
      src.start();
      return;
    }
    if (isDown) synthTone("sawtooth", 118, 252, 0.075, 0.082, effectsBus);
    else synthTone("sawtooth", 142, 54, 0.06, 0.09, effectsBus);
  }

  function playCrash(intensity = 0.6) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const now = performance.now();
    if (now - lastCrashAt < 240) return;
    lastCrashAt = now;
    const vol = Math.max(0.22, Math.min(0.9, intensity * 0.78));
    if (buffers.crash) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.crash;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(g).connect(effectsBus);
      src.start();
    } else {
      synthTone("triangle", 150, 32, 0.2, vol * 0.45, effectsBus);
    }
  }

  function playTakedownImpact() {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const nowMs = performance.now();
    if (nowMs - lastTakedownAt < 350) return;
    lastTakedownAt = nowMs;
    if (buffers.takedown) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.takedown;
      const g = ctx.createGain();
      g.gain.value = 0.85;
      src.connect(g).connect(effectsBus);
      src.start();
    }
    synthTone("sine", 132, 34, 0.58, 0.24, effectsBus);
    synthTone("sawtooth", 240, 52, 0.24, 0.14, effectsBus);
    setTimeout(() => synthTone("triangle", 820, 290, 0.16, 0.09, effectsBus), 60);
  }

  function playSlowMoWhoosh(entering = true) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    if (entering) {
      synthTone("sine", 168, 46, 0.42, 0.18, effectsBus);
      synthTone("triangle", 380, 120, 0.34, 0.07, effectsBus);
    } else {
      synthTone("sine", 54, 195, 0.26, 0.12, effectsBus);
    }
  }

  function playSideGrind(power = 0.5) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const nowMs = performance.now();
    if (nowMs - lastGrindAt < 180) return;
    lastGrindAt = nowMs;
    const v = Math.min(0.14, 0.04 + power * 0.1);
    synthTone("sawtooth", 980 + Math.random() * 520, 620, 0.08, v, effectsBus);
  }

  function playPassBy() {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const now = performance.now();
    if (now - lastPassAt < 950) return;
    lastPassAt = now;
    synthTone("sine", 360, 115, 0.24, 0.085, effectsBus);
  }

  function playVoice(cue) {
    if (!prefs.voiceEnabled || !ensureContext()) return;
    const map = {
      grid: buffers.voiceGrid,
      finallap: buffers.voiceFinalLap,
      win: buffers.voiceWin,
      overtake: buffers.voiceOvertake,
      record: buffers.voiceRecord,
    };
    const buf = map[cue];
    if (!buf) return;
    voiceDuckUntil = performance.now() + buf.duration * 1000 + 260;
    applyBusVolumes();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(voiceBus);
    src.start();
    setTimeout(applyBusVolumes, buf.duration * 1000 + 300);
  }

  function getCurrentTrackInfo() {
    const st = RADIO_STATIONS.find((s) => s.id === prefs.musicStation) || RADIO_STATIONS[0];
    const title = st.tracks[currentTrackIdx % st.tracks.length] || st.name;
    return {
      stationId: st.id,
      stationName: st.name,
      trackTitle: title,
      bpm: st.bpm,
      playing: prefs.musicEnabled && st.id !== "off",
    };
  }

  return {
    getPrefs: () => ({ ...prefs }),
    getRtpc: () => ({ ...rtpc }),
    getCurrentTrackInfo,
    getArchitectures: () => Object.keys(ENGINE_ARCHITECTURES),
    async unlock() {
      if (!ensureContext()) return false;
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {}
      }
      applyBusVolumes();
      return ctx.state === "running";
    },
    getCaptureStream() {
      if (!ensureContext()) return null;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return captureDest ? captureDest.stream : null;
    },
    setPrefs(patch) {
      const next = { ...patch };
      if ("musicStation" in next) {
        next.musicStation = normalizeStation(next.musicStation);
        next.musicEnabled = next.musicStation !== "off";
        currentTrackIdx = (currentTrackIdx + 1) % 3;
      }
      if ("sfxVol" in next && !("engineVol" in next)) {
        next.engineVol = next.sfxVol;
        next.effectsVol = next.sfxVol;
      }
      Object.assign(prefs, next);
      savePrefs();
      ensureContext();
      applyBusVolumes();
      return { ...prefs };
    },
    toggleSfx() {
      prefs.sfxEnabled = !prefs.sfxEnabled;
      savePrefs();
      ensureContext();
      applyBusVolumes();
      return prefs.sfxEnabled;
    },
    cycleMusic() {
      const order = RADIO_STATIONS.map((s) => s.id);
      const next = order[(order.indexOf(prefs.musicStation) + 1) % order.length];
      prefs.musicStation = next;
      prefs.musicEnabled = next !== "off";
      currentTrackIdx = (currentTrackIdx + 1) % 3;
      savePrefs();
      ensureContext();
      applyBusVolumes();
      return { enabled: prefs.musicEnabled, station: prefs.musicStation, track: getCurrentTrackInfo() };
    },
    playUiClick,
    playUiTab,
    playGarageCustomize,
    playCountdownBeep,
    playNitroBlast,
    playLapSplit,
    playSkillChime,
    playFinishFanfare,
    playTakedownImpact,
    playSlowMoWhoosh,
    playSideGrind,
    playVoice,
    playPassBy,
    update(car, inRace, allCars = [], trackLength = 2350, weather = "clear", timeScale = 1.0, trackId = "nurburgring") {
      if (!ctx || !car) return;
      const now = ctx.currentTime;
      applyBusVolumes();

      if (!prefs.sfxEnabled || !inRace) {
        pcmEngineMasterGain.gain.setTargetAtTime(0, now, 0.06);
        transWhineGain.gain.setTargetAtTime(0, now, 0.06);
        windGain.gain.setTargetAtTime(0, now, 0.06);
        biomeGain.gain.setTargetAtTime(0, now, 0.14);
        offroadGain.gain.setTargetAtTime(0, now, 0.06);
        rainAmbGain.gain.setTargetAtTime(0, now, 0.08);
        garageAmbGain.gain.setTargetAtTime(prefs.sfxEnabled ? 0.024 : 0, now, 0.25);
        tunnelSendGain.gain.setTargetAtTime(0, now, 0.08);
        tyreScrubGain.gain.setTargetAtTime(0, now, 0.06);
        tyreSquealGain.gain.setTargetAtTime(0, now, 0.06);
        kerbNoiseGain.gain.setTargetAtTime(0, now, 0.05);
        turboGain.gain.setTargetAtTime(0, now, 0.05);
        brakeSquealGain.gain.setTargetAtTime(0, now, 0.05);
        if (engineSampleGain) engineSampleGain.gain.setTargetAtTime(0, now, 0.06);
        if (engineGt3Gain) engineGt3Gain.gain.setTargetAtTime(0, now, 0.06);
        if (tyreSampleGain) tyreSampleGain.gain.setTargetAtTime(0, now, 0.06);
        if (driftScreechGain) driftScreechGain.gain.setTargetAtTime(0, now, 0.06);
        if (wetSprayGain) wetSprayGain.gain.setTargetAtTime(0, now, 0.06);
        if (boostSampleGain) boostSampleGain.gain.setTargetAtTime(0, now, 0.06);
        if (crowdSampleGain) crowdSampleGain.gain.setTargetAtTime(0, now, 0.15);
        wasBoosting = false;
        wasSlowMo = false;
        return;
      }

      garageAmbGain.gain.setTargetAtTime(0, now, 0.15);
      const ts = Math.max(0.22, Math.min(1.0, Number(timeScale) || 1.0));
      const isSlow = ts < 0.82;
      if (isSlow !== wasSlowMo) {
        playSlowMoWhoosh(isSlow);
        wasSlowMo = isSlow;
      }
      const warp = 0.72 + 0.28 * ts;

      const isRain = weather === "rain" || weather === "wet";
      const speedAbs = Math.abs(car.v || 0);
      const accelEst = (speedAbs - prevSpeed) * 60;
      prevSpeed = speedAbs;

      rtpc.rpm = Math.max(0.12, Math.min(1.05, car.rpm || 0.18));
      rtpc.load = car.braking ? 0.12 : car.boost ? 1.0 : accelEst > 1.2 ? 0.92 : accelEst < -2.0 ? 0.24 : 0.65;
      rtpc.speed = Math.min(1, speedAbs / 106);
      rtpc.slip = Math.min(1.4, car.slip || 0);
      rtpc.drift = Math.min(1, Math.abs(car.driftAngle || 0) / 0.52);
      rtpc.wetness = isRain && !car.inTunnel ? 1 : 0;
      rtpc.inTunnel = car.inTunnel ? 1 : 0;
      rtpc.surface = car.surface || "asphalt";
      rtpc.model = car.cfg?.model || 0;
      rtpc.booster = car.cfg?.booster || 0;
      rtpc.timeScale = ts;

      // Switch multi-band synthesized PCM architecture cleanly per vehicle
      const archKey = MODEL_TO_ARCH[rtpc.model] || "flat6_gt3";
      ensureActiveEngineArch(archKey);
      const arch = ENGINE_ARCHITECTURES[archKey];
      const modelPitchBias = rtpc.model === 7 ? 0.86 : rtpc.model === 9 ? 1.18 : 1.0;

      // Stereo ConvolverNode Tunnel Reverb Wet Send
      tunnelSendGain.gain.setTargetAtTime(car.inTunnel ? 0.64 : 0, now, 0.08);
      rainAmbGain.gain.setTargetAtTime(rtpc.wetness ? 0.068 : 0, now, 0.16);

      // Biome Ambient Bed (subtle outdoor environment presence, ducked inside tunnels)
      const bProf = BIOME_BED_PROFILES[trackId] || BIOME_BED_PROFILES.nurburgring;
      const surfWave = bProf.surf ? 0.72 + 0.28 * Math.sin(now * 0.55) : 1.0;
      biomeFilter.frequency.setTargetAtTime(bProf.freq * (0.9 + rtpc.speed * 0.35), now, 0.2);
      biomeFilter.Q.setTargetAtTime(bProf.q, now, 0.2);
      biomeGain.gain.setTargetAtTime((car.inTunnel ? 0.004 : bProf.gain * surfWave) * (1 - rtpc.speed * 0.35), now, 0.2);

      // Turbo blow-off flutter on rapid throttle lift at high RPM
      if (arch.turbo && !arch.ev && prevEngineLoad > 0.62 && rtpc.load < 0.28 && rtpc.rpm > 0.54) {
        playTurboFlutter();
      }
      prevEngineLoad = rtpc.load;

      if (car.gear !== lastGear && speedAbs > 8) {
        if (!arch.ev) playShift(car.gear < lastGear);
        lastGear = car.gear;
      }
      if (car.boost && !wasBoosting) {
        playNitroBlast(rtpc.booster);
      }
      wasBoosting = !!car.boost;

      // Overrun exhaust crackles — strictly disabled on EVs!
      if (car.overrun > 0.18 && !arch.ev) {
        playOverrunCrackle(rtpc.booster === 2 || rtpc.model === 6);
      }
      if (car.sparkPower > 0.35) {
        playSideGrind(car.sparkPower);
      }
      if (car.collided > 0.22) {
        playCrash(car.collided);
      }
      // Suspension compression thud when landing/striking sharp kerbs or uneven off-road shoulders
      if ((car.onCurb && !prevOnCurb && speedAbs > 24) || (car.pitch && Math.abs(car.pitch) > 0.055 && speedAbs > 30)) {
        playSuspensionThud(Math.min(1, speedAbs / 80));
      }
      prevOnCurb = !!car.onCurb;

      if (speedAbs > 25 && allCars.length > 1) {
        for (const other of allCars) {
          if (other.id === car.id) continue;
          if (Math.abs(other.d - car.d) < 3.8 && Math.abs(other.x - car.x) < 3.8 && Math.abs(other.v - car.v) > 6) {
            playPassBy();
            break;
          }
        }
      }

      // 4-Band Equal-Power Crossfade across [idle, low, mid, high] PCM buffers!
      const bandPos = arch.ev ? rtpc.speed * 3.0 : Math.max(0, Math.min(3, (rtpc.rpm - 0.12) / 0.285));
      for (let bi = 0; bi < pcmBandNodes.length; bi++) {
        const dist = Math.abs(bandPos - bi);
        const w = dist < 1.15 ? Math.cos((dist / 1.15) * (Math.PI * 0.5)) : 0;
        const localRate = (0.76 + (bandPos - bi) * 0.26 + (car.boost ? 0.09 : 0)) * modelPitchBias * warp;
        pcmBandNodes[bi].src.playbackRate.setTargetAtTime(Math.max(0.45, Math.min(2.2, localRate)), now, 0.025);
        pcmBandNodes[bi].gain.gain.setTargetAtTime(w * w * (0.68 + rtpc.load * 0.32), now, 0.03);
      }

      const cutoffHz = arch.ev
        ? (1300 + rtpc.speed * 4200 + (car.boost ? 900 : 0)) * (0.5 + 0.5 * ts)
        : (540 + rtpc.rpm * 2900 * (0.55 + rtpc.load * 0.45) + (car.boost ? 950 : 0)) * (0.48 + 0.52 * ts);
      pcmEngineMasterFilter.frequency.setTargetAtTime(cutoffHz, now, 0.035);
      pcmEngineMasterGain.gain.setTargetAtTime(
        arch.ev ? 0.08 + rtpc.speed * 0.14 + (car.boost ? 0.04 : 0) : 0.17 + rtpc.rpm * 0.11 + rtpc.load * 0.06,
        now,
        0.04,
      );

      // Optional subtle texture layering from recorded engine samples for ICE cars only
      if (arch.ev) {
        if (engineSampleGain) engineSampleGain.gain.setTargetAtTime(0, now, 0.04);
        if (engineGt3Gain) engineGt3Gain.gain.setTargetAtTime(0, now, 0.04);
      } else {
        const sampleRate = ((arch.gt3Mix > 0.6 ? 0.8 : 0.66) + rtpc.rpm * 1.12 + (car.boost ? 0.12 : 0)) * modelPitchBias * warp;
        engineFilter.frequency.setTargetAtTime((800 + rtpc.rpm * 3300) * (0.45 + 0.55 * ts), now, 0.05);
        if (engineSampleSrc && engineSampleGain) {
          engineSampleSrc.playbackRate.setTargetAtTime(sampleRate, now, 0.03);
          engineSampleGain.gain.setTargetAtTime((0.2 + rtpc.rpm * 0.14) * (1 - arch.gt3Mix * 0.65), now, 0.05);
        }
        if (engineGt3Src && engineGt3Gain) {
          engineGt3Src.playbackRate.setTargetAtTime(sampleRate * 1.05, now, 0.03);
          engineGt3Gain.gain.setTargetAtTime((0.22 + rtpc.rpm * 0.16) * arch.gt3Mix, now, 0.05);
        }
      }

      // Straight-cut gearbox / supercharger / EV whine (filtered noise resonance)
      transWhineFilter.frequency.setTargetAtTime((420 + rtpc.speed * 1850 + rtpc.rpm * 480) * warp, now, 0.04);
      transWhineGain.gain.setTargetAtTime(rtpc.speed * arch.whine * 2.4 * (car.reversing ? 1.7 : 1.0), now, 0.06);

      // Booster & Turbo Spool
      const boostActive = car.boost ? 1 : 0;
      if (boostSampleGain) {
        boostSampleGain.gain.setTargetAtTime(boostActive * (rtpc.booster === 3 ? 0.44 : 0.34), now, 0.05);
      }
      const turboFreq =
        ((rtpc.booster === 1 ? 2100 : 1450) + rtpc.rpm * 2400 + boostActive * (rtpc.booster === 1 ? 1500 : 1100)) * warp;
      turboFilter.frequency.setTargetAtTime(turboFreq, now, 0.05);
      turboGain.gain.setTargetAtTime(
        boostActive * (rtpc.booster === 1 ? 0.14 : 0.11) + (arch.turbo ? Math.max(0, rtpc.rpm - 0.48) * rtpc.load * 0.095 : 0),
        now,
        0.06,
      );

      // Off-road surface roll + gravel stone pinging + grass rustle
      const isOffroadSurf = ["grass", "gravel", "dirt", "sand", "snow"].includes(rtpc.surface);
      const offFreq =
        rtpc.surface === "gravel"
          ? 1720
          : rtpc.surface === "grass"
            ? 1240
            : rtpc.surface === "sand"
              ? 840
              : rtpc.surface === "snow"
                ? 620
                : 1050;
      offroadFilter.frequency.setTargetAtTime((offFreq + rtpc.speed * 540) * warp, now, 0.06);
      offroadGain.gain.setTargetAtTime(isOffroadSurf ? Math.min(0.25, rtpc.speed * 0.34) : 0, now, 0.06);
      if ((rtpc.surface === "gravel" || rtpc.surface === "dirt") && speedAbs > 14 && Math.random() < Math.min(0.35, rtpc.speed * 0.4)) {
        playGravelPing();
      }

      // Grandstand crowd near Start/Finish
      if (crowdSampleGain) {
        const modD = ((car.d % trackLength) + trackLength) % trackLength;
        const nearStart = Math.min(modD, trackLength - modD);
        const crowdLevel = nearStart < 65 ? (1 - nearStart / 65) * 0.24 : 0;
        crowdSampleGain.gain.setTargetAtTime(crowdLevel, now, 0.18);
      }

      if (wetSprayGain) {
        const sprayAmt = rtpc.wetness * Math.pow(rtpc.speed, 1.45) * 0.38;
        wetSprayGain.gain.setTargetAtTime(sprayAmt, now, 0.08);
      }

      const squealLevel = car.braking && speedAbs > 32 && (car.brakeHeat || 0) > 0.4 ? 0.016 : 0;
      brakeSquealOsc.frequency.setTargetAtTime((2650 + rtpc.speed * 620) * warp, now, 0.05);
      brakeSquealGain.gain.setTargetAtTime(squealLevel, now, 0.06);

      // Speed-synced rumble strip kerb pulse
      const kerbPulse = car.onCurb && speedAbs > 8 ? 0.55 + 0.45 * Math.sin(now * (14 + speedAbs * 1.15) * Math.PI * 2) : 0;
      kerbNoiseFilter.frequency.setTargetAtTime((140 + rtpc.speed * 130) * warp, now, 0.04);
      kerbNoiseGain.gain.setTargetAtTime(kerbPulse * Math.min(0.24, (speedAbs / 50) * 0.22), now, 0.025);

      const windLevel = rtpc.speed * rtpc.speed * (car.boost ? 0.26 : car.drafting ? 0.22 : 0.17);
      windFilter.frequency.setTargetAtTime((240 + rtpc.speed * 1050) * warp, now, 0.08);
      windGain.gain.setTargetAtTime(windLevel, now, 0.08);

      // Dual-Stage Tyre Acoustics: Stage 1 Scrub (early slip), Stage 2 Squeal (drift / hard slip)
      const slipRaw = speedAbs > 8 ? Math.max(0, rtpc.slip - 0.24) + rtpc.drift * 0.95 + (car.braking && speedAbs > 34 ? 0.22 : 0) : 0;
      const scrubLevel = Math.min(1, slipRaw * 0.85);
      const squealDrift = Math.min(1, Math.max(0, slipRaw - 0.32) * 1.15);
      const surfDamp = rtpc.wetness || isOffroadSurf ? 0.42 : 1.0;

      if (driftScreechSrc && driftScreechGain) {
        driftScreechSrc.playbackRate.setTargetAtTime((0.88 + rtpc.drift * 0.28 + rtpc.speed * 0.14) * warp, now, 0.04);
        driftScreechGain.gain.setTargetAtTime((speedAbs > 12 ? rtpc.drift : 0) * 0.38 * surfDamp, now, 0.05);
      }
      if (tyreSampleGain) {
        tyreSampleGain.gain.setTargetAtTime(Math.max(0, scrubLevel - rtpc.drift * 0.4) * 0.3 * surfDamp, now, 0.05);
      }
      tyreScrubFilter.frequency.setTargetAtTime((560 + scrubLevel * 420) * warp, now, 0.05);
      tyreScrubGain.gain.setTargetAtTime(scrubLevel * 0.075 * surfDamp, now, 0.05);
      tyreSquealFilter.frequency.setTargetAtTime((1480 + squealDrift * 640 + rtpc.speed * 220) * warp, now, 0.04);
      tyreSquealGain.gain.setTargetAtTime(squealDrift * 0.085 * surfDamp, now, 0.04);
    },
  };
}
