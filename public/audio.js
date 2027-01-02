// Top Racing — 7-Bus WebAudio RTPC Audio Engine & 5-Station Instrumental Radio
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
  { id: "electronic", name: "Electronic" },
  { id: "synthwave", name: "Synthwave" },
  { id: "racing", name: "Racing" },
  { id: "cinematic", name: "Cinematic" },
  { id: "chill", name: "Chill" },
  { id: "off", name: "Off" },
];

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
    timeScale: 1.0,
  };

  let ctx = null;
  let masterBus = null;
  let engineBus = null;
  let musicBus = null;
  let envBus = null;
  let uiBus = null;
  let effectsBus = null;
  let voiceBus = null;

  // Real-time tunnel acoustic reflection send bus
  let tunnelSendGain = null;
  let tunnelDelay = null;
  let tunnelFilter = null;
  let tunnelFeedback = null;

  let loaded = false;
  let voiceDuckUntil = 0;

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

  // Procedural multi-oscillator engine + EV inverter synthesis (10 distinct vehicle profiles!)
  let synthOsc1 = null;
  let synthOsc2 = null;
  let synthSub = null;
  let synthFilter = null;
  let synthGain = null;

  let windFilter = null;
  let windGain = null;
  let offroadFilter = null;
  let offroadGain = null;
  let rainAmbFilter = null;
  let rainAmbGain = null;
  let garageAmbGain = null;
  let tyreNoiseFilter = null;
  let tyreNoiseGain = null;
  let curbOsc = null;
  let curbGain = null;
  let turboOsc = null;
  let turboGain = null;
  let transWhineOsc = null;
  let transWhineGain = null;
  let brakeSquealOsc = null;
  let brakeSquealGain = null;

  let lastGear = 1;
  let lastCrashAt = 0;
  let lastPassAt = 0;
  let lastOverrunAt = 0;
  let lastTakedownAt = 0;
  let lastGrindAt = 0;
  let wasBoosting = false;
  let wasSlowMo = false;

  function makeNoiseBuffer(audioCtx) {
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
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
    const ducking = performance.now() < voiceDuckUntil ? 0.36 : 1.0;
    const sfxGate = prefs.sfxEnabled ? 1 : 0;
    masterBus.gain.setTargetAtTime(prefs.masterVol, now, 0.04);
    engineBus.gain.setTargetAtTime(sfxGate * prefs.engineVol * ducking, now, 0.05);
    envBus.gain.setTargetAtTime(sfxGate * prefs.envVol * ducking, now, 0.05);
    effectsBus.gain.setTargetAtTime(sfxGate * prefs.effectsVol * ducking, now, 0.05);
    uiBus.gain.setTargetAtTime(sfxGate * prefs.uiVol, now, 0.03);
    voiceBus.gain.setTargetAtTime(prefs.voiceEnabled ? prefs.voiceVol : 0, now, 0.04);

    const musicOn = prefs.musicEnabled && prefs.musicStation !== "off";
    musicBus.gain.setTargetAtTime(musicOn ? prefs.musicVol * ducking : 0, now, 0.08);
    if (musicElectronicGain) {
      musicElectronicGain.gain.setTargetAtTime(prefs.musicStation === "electronic" ? 0.42 : 0, now, 0.14);
    }
    if (musicSynthwaveGain) {
      musicSynthwaveGain.gain.setTargetAtTime(prefs.musicStation === "synthwave" ? 0.42 : 0, now, 0.14);
    }
    if (musicRacingGain) {
      musicRacingGain.gain.setTargetAtTime(prefs.musicStation === "racing" ? 0.4 : 0, now, 0.14);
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
      // Atmospheric Eifel Overture: minor-9th pulse + warm brass fifths
      const bassNotes = [110, 110, 130.81, 98, 110, 110, 87.31, 98];
      const arpNotes = [220, 261.63, 329.63, 392, 440, 392, 329.63, 293.66];
      if (stepIdx % 2 === 0) {
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(bassNotes[(stepIdx >> 1) % bassNotes.length], now);
        flt.type = "lowpass";
        flt.frequency.setValueAtTime(420, now);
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
      lg.gain.linearRampToValueAtTime(0.06, now + 0.04);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      lead.connect(lg).connect(musicBus);
      lead.start(now);
      lead.stop(now + 0.48);
    } else if (st === "chill") {
      // Warm Pacific Lo-Fi Rhodes / Sine chord progression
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

      // Tunnel Acoustic Slapback Reverb Network
      tunnelSendGain = ctx.createGain();
      tunnelSendGain.gain.value = 0;
      tunnelDelay = ctx.createDelay(0.4);
      tunnelDelay.delayTime.value = 0.095;
      tunnelFilter = ctx.createBiquadFilter();
      tunnelFilter.type = "bandpass";
      tunnelFilter.frequency.value = 880;
      tunnelFilter.Q.value = 0.9;
      tunnelFeedback = ctx.createGain();
      tunnelFeedback.gain.value = 0.44;
      engineBus.connect(tunnelSendGain);
      effectsBus.connect(tunnelSendGain);
      tunnelSendGain.connect(tunnelDelay);
      tunnelDelay.connect(tunnelFilter);
      tunnelFilter.connect(tunnelFeedback);
      tunnelFeedback.connect(tunnelDelay);
      tunnelFilter.connect(masterBus);

      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 1800;
      engineFilter.connect(engineBus);

      synthFilter = ctx.createBiquadFilter();
      synthFilter.type = "lowpass";
      synthFilter.frequency.value = 900;
      synthGain = ctx.createGain();
      synthGain.gain.value = 0;

      synthOsc1 = ctx.createOscillator();
      synthOsc2 = ctx.createOscillator();
      synthSub = ctx.createOscillator();
      synthOsc1.type = "sawtooth";
      synthOsc2.type = "triangle";
      synthSub.type = "sine";
      synthOsc1.connect(synthFilter);
      synthOsc2.connect(synthFilter);
      synthSub.connect(synthFilter);
      synthFilter.connect(synthGain).connect(engineBus);
      synthOsc1.start();
      synthOsc2.start();
      synthSub.start();

      // Straight-cut motorsport transmission whine
      transWhineOsc = ctx.createOscillator();
      transWhineOsc.type = "sine";
      transWhineOsc.frequency.value = 460;
      transWhineGain = ctx.createGain();
      transWhineGain.gain.value = 0;
      transWhineOsc.connect(transWhineGain).connect(engineBus);
      transWhineOsc.start();

      const noiseBuf = makeNoiseBuffer(ctx);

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

      // Off-road gravel / grass / sand / snow surface scrub
      const offSrc = ctx.createBufferSource();
      offSrc.buffer = noiseBuf;
      offSrc.loop = true;
      offroadFilter = ctx.createBiquadFilter();
      offroadFilter.type = "bandpass";
      offroadFilter.frequency.value = 950;
      offroadFilter.Q.value = 1.1;
      offroadGain = ctx.createGain();
      offroadGain.gain.value = 0;
      offSrc.connect(offroadFilter).connect(offroadGain).connect(envBus);
      offSrc.start();

      // Rain ambience bed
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

      // Subtle garage showroom room tone
      const garOsc = ctx.createOscillator();
      garOsc.type = "sine";
      garOsc.frequency.value = 64;
      garageAmbGain = ctx.createGain();
      garageAmbGain.gain.value = 0;
      garOsc.connect(garageAmbGain).connect(envBus);
      garOsc.start();

      const tyreSrc = ctx.createBufferSource();
      tyreSrc.buffer = noiseBuf;
      tyreSrc.loop = true;
      tyreNoiseFilter = ctx.createBiquadFilter();
      tyreNoiseFilter.type = "bandpass";
      tyreNoiseFilter.frequency.value = 1480;
      tyreNoiseFilter.Q.value = 2.6;
      tyreNoiseGain = ctx.createGain();
      tyreNoiseGain.gain.value = 0;
      tyreSrc.connect(tyreNoiseFilter).connect(tyreNoiseGain).connect(effectsBus);
      tyreSrc.start();

      curbOsc = ctx.createOscillator();
      curbOsc.type = "square";
      curbOsc.frequency.value = 58;
      const curbFilter = ctx.createBiquadFilter();
      curbFilter.type = "lowpass";
      curbFilter.frequency.value = 190;
      curbGain = ctx.createGain();
      curbGain.gain.value = 0;
      curbOsc.connect(curbFilter).connect(curbGain).connect(effectsBus);
      curbOsc.start();

      turboOsc = ctx.createOscillator();
      turboOsc.type = "sine";
      turboOsc.frequency.value = 1600;
      turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain).connect(engineBus);
      turboOsc.start();

      brakeSquealOsc = ctx.createOscillator();
      brakeSquealOsc.type = "sine";
      brakeSquealOsc.frequency.value = 2800;
      brakeSquealGain = ctx.createGain();
      brakeSquealGain.gain.value = 0;
      brakeSquealOsc.connect(brakeSquealGain).connect(effectsBus);
      brakeSquealOsc.start();

      if (!genRadioTimer) {
        genRadioTimer = setInterval(stepGenerativeRadio, 500);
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

  function playUiClick() {
    synthTone("triangle", 640, 460, 0.045, 0.09, uiBus);
  }

  function playUiTab() {
    synthTone("sine", 520, 780, 0.06, 0.085, uiBus);
  }

  function playGarageCustomize() {
    synthTone("triangle", 420, 680, 0.075, 0.11, uiBus);
    setTimeout(() => synthTone("sine", 860, 1120, 0.065, 0.075, uiBus), 55);
  }

  function playCountdownBeep(isGo = false) {
    if (isGo) {
      synthTone("sawtooth", 880, 1175, 0.3, 0.15, effectsBus);
      synthTone("triangle", 440, 587, 0.32, 0.12, effectsBus);
    } else {
      synthTone("triangle", 440, 440, 0.14, 0.13, effectsBus);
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
    if (now - lastOverrunAt < (intense ? 180 : 320)) return;
    lastOverrunAt = now;
    const pops = intense ? 3 : 2;
    for (let i = 0; i < pops; i++) {
      setTimeout(() => {
        synthTone("sawtooth", 190 + Math.random() * 90, 48, 0.048, intense ? 0.12 : 0.085, effectsBus);
      }, i * 62);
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
    if (!isDown && buffers.shift) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.shift;
      const g = ctx.createGain();
      g.gain.value = 0.28;
      src.connect(g).connect(effectsBus);
      src.start();
      return;
    }
    if (isDown) synthTone("sawtooth", 115, 245, 0.08, 0.085, effectsBus);
    else synthTone("sawtooth", 140, 52, 0.065, 0.095, effectsBus);
  }

  function playCrash(intensity = 0.6) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const now = performance.now();
    if (now - lastCrashAt < 250) return;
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
    if (now - lastPassAt < 1000) return;
    lastPassAt = now;
    synthTone("sine", 360, 115, 0.25, 0.085, effectsBus);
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
    voiceDuckUntil = performance.now() + buf.duration * 1000 + 250;
    applyBusVolumes();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(voiceBus);
    src.start();
    setTimeout(applyBusVolumes, buf.duration * 1000 + 300);
  }

  return {
    getPrefs: () => ({ ...prefs }),
    getRtpc: () => ({ ...rtpc }),
    setPrefs(patch) {
      const next = { ...patch };
      if ("musicStation" in next) {
        next.musicStation = normalizeStation(next.musicStation);
        next.musicEnabled = next.musicStation !== "off";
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
      savePrefs();
      ensureContext();
      applyBusVolumes();
      return { enabled: prefs.musicEnabled, station: prefs.musicStation };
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
    update(car, inRace, allCars = [], trackLength = 2350, weather = "clear", timeScale = 1.0) {
      if (!ctx || !car) return;
      const now = ctx.currentTime;
      applyBusVolumes();

      if (!prefs.sfxEnabled || !inRace) {
        synthGain.gain.setTargetAtTime(0, now, 0.06);
        transWhineGain.gain.setTargetAtTime(0, now, 0.06);
        windGain.gain.setTargetAtTime(0, now, 0.06);
        offroadGain.gain.setTargetAtTime(0, now, 0.06);
        rainAmbGain.gain.setTargetAtTime(0, now, 0.08);
        garageAmbGain.gain.setTargetAtTime(prefs.sfxEnabled ? 0.016 : 0, now, 0.25);
        tunnelSendGain.gain.setTargetAtTime(0, now, 0.08);
        tyreNoiseGain.gain.setTargetAtTime(0, now, 0.06);
        curbGain.gain.setTargetAtTime(0, now, 0.05);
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
      const warp = 0.7 + 0.3 * ts;

      const isRain = weather === "rain" || weather === "wet";
      rtpc.rpm = car.rpm || 0.18;
      rtpc.load = car.braking ? 0.15 : car.boost ? 1.0 : 0.74;
      rtpc.speed = Math.min(1, Math.abs(car.v || 0) / 106);
      rtpc.slip = Math.min(1.4, car.slip || 0);
      rtpc.drift = Math.min(1, Math.abs(car.driftAngle || 0) / 0.52);
      rtpc.wetness = isRain && !car.inTunnel ? 1 : 0;
      rtpc.inTunnel = car.inTunnel ? 1 : 0;
      rtpc.surface = car.surface || "asphalt";
      rtpc.model = car.cfg?.model || 0;
      rtpc.booster = car.cfg?.booster || 0;
      rtpc.timeScale = ts;

      // Tunnel Acoustics slapback reverb send
      tunnelSendGain.gain.setTargetAtTime(car.inTunnel ? 0.52 : 0, now, 0.08);
      rainAmbGain.gain.setTargetAtTime(rtpc.wetness ? 0.065 : 0, now, 0.16);

      if (car.gear !== lastGear && Math.abs(car.v) > 8) {
        if (rtpc.model !== 4) playShift(car.gear < lastGear);
        lastGear = car.gear;
      }
      if (car.boost && !wasBoosting) {
        playNitroBlast(rtpc.booster);
      }
      wasBoosting = !!car.boost;

      if (car.overrun > 0.18 && rtpc.model !== 4) {
        playOverrunCrackle(rtpc.booster === 2 || rtpc.model === 6);
      }
      if (car.sparkPower > 0.35) {
        playSideGrind(car.sparkPower);
      }
      if (car.collided > 0.22) {
        playCrash(car.collided);
      }

      if (Math.abs(car.v) > 25 && allCars.length > 1) {
        for (const other of allCars) {
          if (other.id === car.id) continue;
          if (Math.abs(other.d - car.d) < 3.8 && Math.abs(other.x - car.x) < 3.8 && Math.abs(other.v - car.v) > 6) {
            playPassBy();
            break;
          }
        }
      }

      // 10 distinct harmonic profiles (4 = Pure Quad-Motor EV Inverter Whine!)
      const profiles = [
        { base: 56, span: 215, ratio: 1.5, gt3Mix: 0.85, ev: false, wh: 0.025 }, // 0: Apex GT3 RS Flat-6
        { base: 44, span: 170, ratio: 1.498, gt3Mix: 0.18, ev: false, wh: 0.012 }, // 1: Vendetta V8
        { base: 50, span: 185, ratio: 1.335, gt3Mix: 0.25, ev: false, wh: 0.018 }, // 2: Raijin I6 Turbo
        { base: 66, span: 235, ratio: 2.0, gt3Mix: 0.4, ev: false, wh: 0.02 },     // 3: Kitsune Rotary
        { base: 240, span: 1380, ratio: 2.02, gt3Mix: 0, ev: true, wh: 0.075 },    // 4: Voltara Hyper-EV
        { base: 36, span: 145, ratio: 1.25, gt3Mix: 0.08, ev: false, wh: 0.042 },  // 5: Ironclad SC V8 Muscle
        { base: 58, span: 205, ratio: 1.5, gt3Mix: 0.32, ev: false, wh: 0.036 },   // 6: Mistral Rally 2.0T
        { base: 42, span: 155, ratio: 1.33, gt3Mix: 0.1, ev: false, wh: 0.014 },   // 7: Nomad Raid V6 SUV
        { base: 62, span: 240, ratio: 1.667, gt3Mix: 0.78, ev: false, wh: 0.022 }, // 8: Monza 68 Classic V12
        { base: 92, span: 360, ratio: 1.75, gt3Mix: 0.55, ev: false, wh: 0.055 },  // 9: Aether Hybrid Turbine
      ];
      const prof = profiles[rtpc.model] || profiles[0];

      if (prof.ev) {
        // Pure Electric Hypercar dual-inverter whine (zero combustion engine samples!)
        const evHz = (prof.base + rtpc.speed * prof.span + (car.boost ? 220 : 0)) * warp;
        synthOsc1.type = "sine";
        synthOsc2.type = "triangle";
        synthOsc1.frequency.setTargetAtTime(evHz, now, 0.025);
        synthOsc2.frequency.setTargetAtTime(evHz * prof.ratio, now, 0.025);
        synthSub.frequency.setTargetAtTime(evHz * 0.25, now, 0.025);
        synthFilter.frequency.setTargetAtTime((1200 + rtpc.speed * 3400) * (0.5 + 0.5 * ts), now, 0.04);
        synthGain.gain.setTargetAtTime(0.05 + rtpc.speed * 0.095 + (car.boost ? 0.03 : 0), now, 0.04);
        if (engineSampleGain) engineSampleGain.gain.setTargetAtTime(0, now, 0.04);
        if (engineGt3Gain) engineGt3Gain.gain.setTargetAtTime(0, now, 0.04);
      } else {
        synthOsc1.type = "sawtooth";
        synthOsc2.type = "triangle";
        const baseHz = (prof.base + rtpc.rpm * prof.span + (car.boost ? 28 : 0)) * warp;
        synthOsc1.frequency.setTargetAtTime(baseHz, now, 0.025);
        synthOsc2.frequency.setTargetAtTime(baseHz * prof.ratio, now, 0.025);
        synthSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.025);
        synthFilter.frequency.setTargetAtTime(
          (440 + rtpc.rpm * 2400 * rtpc.load + (car.boost ? 850 : 0)) * (0.48 + 0.52 * ts),
          now,
          0.04,
        );
        const sampleRate =
          ((prof.gt3Mix > 0.7 ? 0.8 : 0.65) + rtpc.rpm * 1.15 + (car.boost ? 0.14 : 0)) * warp;
        engineFilter.frequency.setTargetAtTime((750 + rtpc.rpm * 3200) * (0.42 + 0.58 * ts), now, 0.05);
        if (engineSampleSrc && engineSampleGain) {
          engineSampleSrc.playbackRate.setTargetAtTime(sampleRate, now, 0.03);
          engineSampleGain.gain.setTargetAtTime((0.28 + rtpc.rpm * 0.18) * (1 - prof.gt3Mix * 0.65), now, 0.05);
        }
        if (engineGt3Src && engineGt3Gain) {
          engineGt3Src.playbackRate.setTargetAtTime(sampleRate * 1.06, now, 0.03);
          engineGt3Gain.gain.setTargetAtTime((0.26 + rtpc.rpm * 0.2) * prof.gt3Mix, now, 0.05);
        }
        synthGain.gain.setTargetAtTime(
          engineSampleSrc ? 0.034 + rtpc.rpm * 0.03 : 0.068 + rtpc.rpm * 0.05,
          now,
          0.05,
        );
      }

      // Straight-cut transmission / supercharger / EV inverter whine
      transWhineOsc.frequency.setTargetAtTime((360 + rtpc.speed * 1650 + rtpc.rpm * 420) * warp, now, 0.04);
      transWhineGain.gain.setTargetAtTime(rtpc.speed * prof.wh * (car.reversing ? 1.8 : 1.0), now, 0.06);

      // Booster continuous turbine
      const boostActive = car.boost ? 1 : 0;
      if (boostSampleGain) {
        boostSampleGain.gain.setTargetAtTime(boostActive * (rtpc.booster === 3 ? 0.44 : 0.34), now, 0.05);
      }
      const turboFreq =
        ((rtpc.booster === 1 ? 1800 : 1150) + rtpc.rpm * 2000 + boostActive * (rtpc.booster === 1 ? 1450 : 1050)) * warp;
      turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.05);
      turboGain.gain.setTargetAtTime(
        boostActive * (rtpc.booster === 1 ? 0.055 : 0.04) + Math.max(0, rtpc.rpm - 0.65) * 0.015,
        now,
        0.06,
      );

      // Off-road gravel / grass / dirt / sand / snow surface scrub sound!
      const isOffroadSurf = ["grass", "gravel", "dirt", "sand", "snow"].includes(rtpc.surface);
      const offFreq =
        rtpc.surface === "gravel"
          ? 1650
          : rtpc.surface === "sand"
            ? 820
            : rtpc.surface === "snow"
              ? 640
              : 1050;
      offroadFilter.frequency.setTargetAtTime((offFreq + rtpc.speed * 500) * warp, now, 0.06);
      offroadGain.gain.setTargetAtTime(isOffroadSurf ? Math.min(0.24, rtpc.speed * 0.32) : 0, now, 0.06);

      // Grandstand crowd near Start/Finish
      if (crowdSampleGain) {
        const modD = ((car.d % trackLength) + trackLength) % trackLength;
        const nearStart = Math.min(modD, trackLength - modD);
        const crowdLevel = nearStart < 65 ? (1 - nearStart / 65) * 0.24 : 0;
        crowdSampleGain.gain.setTargetAtTime(crowdLevel, now, 0.18);
      }

      if (wetSprayGain) {
        const sprayAmt = rtpc.wetness * Math.pow(rtpc.speed, 1.45) * 0.36;
        wetSprayGain.gain.setTargetAtTime(sprayAmt, now, 0.08);
      }

      const squealLevel = car.braking && Math.abs(car.v) > 32 && (car.brakeHeat || 0) > 0.4 ? 0.018 : 0;
      brakeSquealOsc.frequency.setTargetAtTime((2600 + rtpc.speed * 600) * warp, now, 0.05);
      brakeSquealGain.gain.setTargetAtTime(squealLevel, now, 0.06);

      const curbLevel = car.onCurb && Math.abs(car.v) > 10 ? Math.min(1, Math.abs(car.v) / 55) * 0.095 : 0;
      curbOsc.frequency.setTargetAtTime((48 + rtpc.speed * 58) * warp, now, 0.04);
      curbGain.gain.setTargetAtTime(curbLevel, now, 0.04);

      const windLevel = rtpc.speed * rtpc.speed * (car.boost ? 0.26 : car.drafting ? 0.22 : 0.17);
      windFilter.frequency.setTargetAtTime((240 + rtpc.speed * 1050) * warp, now, 0.08);
      windGain.gain.setTargetAtTime(windLevel, now, 0.08);

      const slipLevel =
        Math.abs(car.v) > 8
          ? Math.min(
              1,
              Math.max(0, rtpc.slip - 0.34) * 1.25 +
                rtpc.drift * 0.85 +
                (car.braking && Math.abs(car.v) > 35 ? 0.24 : 0),
            )
          : 0;
      if (driftScreechSrc && driftScreechGain) {
        driftScreechSrc.playbackRate.setTargetAtTime((0.88 + rtpc.drift * 0.28 + rtpc.speed * 0.14) * warp, now, 0.04);
        driftScreechGain.gain.setTargetAtTime(
          (Math.abs(car.v) > 12 ? rtpc.drift : 0) * (rtpc.wetness || isOffroadSurf ? 0.16 : 0.38),
          now,
          0.05,
        );
      }
      if (tyreSampleGain) {
        tyreSampleGain.gain.setTargetAtTime(
          Math.max(0, slipLevel - rtpc.drift * 0.45) * (rtpc.wetness || isOffroadSurf ? 0.16 : 0.32),
          now,
          0.05,
        );
      }
      tyreNoiseFilter.frequency.setTargetAtTime((1250 + slipLevel * 620) * warp, now, 0.05);
      tyreNoiseGain.gain.setTargetAtTime(slipLevel * (rtpc.wetness ? 0.032 : 0.068), now, 0.05);
    },
  };
}
