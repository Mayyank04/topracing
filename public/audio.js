// Top Racing — FMOD-Style RTPC Parameter-Driven Multi-Layer Audio Engine
// Crossfades Forge Studio Engine/SFX/Music Samples + ElevenLabs British Race Engineer + WebAudio DSP

const STORAGE_KEY = "topracing_audio_v2";

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        sfxEnabled: p.sfxEnabled !== false,
        musicEnabled: p.musicEnabled !== false,
        voiceEnabled: p.voiceEnabled !== false,
        masterVol: Number.isFinite(p.masterVol) ? Math.max(0, Math.min(1, p.masterVol)) : 0.88,
        musicVol: Number.isFinite(p.musicVol) ? Math.max(0, Math.min(1, p.musicVol)) : 0.44,
        sfxVol: Number.isFinite(p.sfxVol) ? Math.max(0, Math.min(1, p.sfxVol)) : 0.88,
        musicStation: ["festival", "tokyo", "pulse", "off"].includes(p.musicStation)
          ? p.musicStation
          : "festival",
      };
    }
  } catch {}
  return {
    sfxEnabled: true,
    musicEnabled: true,
    voiceEnabled: true,
    masterVol: 0.88,
    musicVol: 0.44,
    sfxVol: 0.88,
    musicStation: "festival",
  };
}

export function createAudioEngine() {
  const prefs = loadPrefs();
  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {}
  }

  // FMOD-style Real-Time Parameter Control (RTPC) bus
  const rtpc = {
    rpm: 0.16,
    load: 0,
    speed: 0,
    slip: 0,
    drift: 0,
    wetness: 0,
    booster: 0,
    model: 0,
    timeScale: 1.0,
  };

  let ctx = null;
  let masterBus = null;
  let sfxBus = null;
  let musicBus = null;
  let voiceBus = null;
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

  let musicPulseGain = null;
  let musicFestivalGain = null;
  let musicTokyoGain = null;

  // Procedural multi-oscillator harmonic synthesis (5 distinct car engine profiles!)
  let synthOsc1 = null;
  let synthOsc2 = null;
  let synthSub = null;
  let synthFilter = null;
  let synthGain = null;

  let windFilter = null;
  let windGain = null;
  let tyreNoiseFilter = null;
  let tyreNoiseGain = null;
  let curbOsc = null;
  let curbGain = null;
  let turboOsc = null;
  let turboGain = null;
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
    const ducking = performance.now() < voiceDuckUntil ? 0.34 : 1.0;
    masterBus.gain.setTargetAtTime(prefs.masterVol, now, 0.04);
    sfxBus.gain.setTargetAtTime(prefs.sfxEnabled ? prefs.sfxVol * ducking : 0, now, 0.05);
    voiceBus.gain.setTargetAtTime(prefs.voiceEnabled ? 1.0 : 0, now, 0.04);
    const musicOn = prefs.musicEnabled && prefs.musicStation !== "off";
    musicBus.gain.setTargetAtTime(musicOn ? prefs.musicVol * ducking : 0, now, 0.08);
    if (musicFestivalGain) {
      musicFestivalGain.gain.setTargetAtTime(prefs.musicStation === "festival" ? 0.42 : 0, now, 0.14);
    }
    if (musicTokyoGain) {
      musicTokyoGain.gain.setTargetAtTime(prefs.musicStation === "tokyo" ? 0.42 : 0, now, 0.14);
    }
    if (musicPulseGain) {
      musicPulseGain.gain.setTargetAtTime(prefs.musicStation === "pulse" ? 0.4 : 0, now, 0.14);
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
      tyreSampleSrc.connect(tyreSampleGain).connect(sfxBus);
      tyreSampleSrc.start();
    }
    if (buffers.driftScreech && !driftScreechSrc) {
      driftScreechSrc = ctx.createBufferSource();
      driftScreechSrc.buffer = buffers.driftScreech;
      driftScreechSrc.loop = true;
      driftScreechGain = ctx.createGain();
      driftScreechGain.gain.value = 0;
      driftScreechSrc.connect(driftScreechGain).connect(sfxBus);
      driftScreechSrc.start();
    }
    if (buffers.wetSpray && !wetSpraySrc) {
      wetSpraySrc = ctx.createBufferSource();
      wetSpraySrc.buffer = buffers.wetSpray;
      wetSpraySrc.loop = true;
      wetSprayGain = ctx.createGain();
      wetSprayGain.gain.value = 0;
      wetSpraySrc.connect(wetSprayGain).connect(sfxBus);
      wetSpraySrc.start();
    }
    if (buffers.boost && !boostSampleSrc) {
      boostSampleSrc = ctx.createBufferSource();
      boostSampleSrc.buffer = buffers.boost;
      boostSampleSrc.loop = true;
      boostSampleGain = ctx.createGain();
      boostSampleGain.gain.value = 0;
      boostSampleSrc.connect(boostSampleGain).connect(sfxBus);
      boostSampleSrc.start();
    }
    if (buffers.crowd && !crowdSampleSrc) {
      crowdSampleSrc = ctx.createBufferSource();
      crowdSampleSrc.buffer = buffers.crowd;
      crowdSampleSrc.loop = true;
      crowdSampleGain = ctx.createGain();
      crowdSampleGain.gain.value = 0;
      crowdSampleSrc.connect(crowdSampleGain).connect(sfxBus);
      crowdSampleSrc.start();
    }
    if (buffers.musicFestival && !musicFestivalGain) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.musicFestival;
      src.loop = true;
      musicFestivalGain = ctx.createGain();
      musicFestivalGain.gain.value = 0;
      src.connect(musicFestivalGain).connect(musicBus);
      src.start();
    }
    if (buffers.musicTokyo && !musicTokyoGain) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.musicTokyo;
      src.loop = true;
      musicTokyoGain = ctx.createGain();
      musicTokyoGain.gain.value = 0;
      src.connect(musicTokyoGain).connect(musicBus);
      src.start();
    }
    if (buffers.musicPulse && !musicPulseGain) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.musicPulse;
      src.loop = true;
      musicPulseGain = ctx.createGain();
      musicPulseGain.gain.value = 0;
      src.connect(musicPulseGain).connect(musicBus);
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
      sfxBus = ctx.createGain();
      musicBus = ctx.createGain();
      voiceBus = ctx.createGain();
      sfxBus.connect(masterBus);
      musicBus.connect(masterBus);
      voiceBus.connect(masterBus);
      masterBus.connect(ctx.destination);

      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 1800;
      engineFilter.connect(sfxBus);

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
      synthFilter.connect(synthGain).connect(sfxBus);
      synthOsc1.start();
      synthOsc2.start();
      synthSub.start();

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
      windSrc.connect(windFilter).connect(windGain).connect(sfxBus);
      windSrc.start();

      const tyreSrc = ctx.createBufferSource();
      tyreSrc.buffer = noiseBuf;
      tyreSrc.loop = true;
      tyreNoiseFilter = ctx.createBiquadFilter();
      tyreNoiseFilter.type = "bandpass";
      tyreNoiseFilter.frequency.value = 1480;
      tyreNoiseFilter.Q.value = 2.6;
      tyreNoiseGain = ctx.createGain();
      tyreNoiseGain.gain.value = 0;
      tyreSrc.connect(tyreNoiseFilter).connect(tyreNoiseGain).connect(sfxBus);
      tyreSrc.start();

      curbOsc = ctx.createOscillator();
      curbOsc.type = "square";
      curbOsc.frequency.value = 58;
      const curbFilter = ctx.createBiquadFilter();
      curbFilter.type = "lowpass";
      curbFilter.frequency.value = 190;
      curbGain = ctx.createGain();
      curbGain.gain.value = 0;
      curbOsc.connect(curbFilter).connect(curbGain).connect(sfxBus);
      curbOsc.start();

      turboOsc = ctx.createOscillator();
      turboOsc.type = "sine";
      turboOsc.frequency.value = 1600;
      turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain).connect(sfxBus);
      turboOsc.start();

      brakeSquealOsc = ctx.createOscillator();
      brakeSquealOsc.type = "sine";
      brakeSquealOsc.frequency.value = 2800;
      brakeSquealGain = ctx.createGain();
      brakeSquealGain.gain.value = 0;
      brakeSquealOsc.connect(brakeSquealGain).connect(sfxBus);
      brakeSquealOsc.start();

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

  function synthTone(type, fStart, fEnd, dur, gainVal) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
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
    osc.connect(g).connect(sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playUiClick() {
    synthTone("triangle", 640, 460, 0.045, 0.09);
  }

  function playUiTab() {
    synthTone("sine", 520, 780, 0.06, 0.085);
  }

  function playGarageCustomize() {
    synthTone("triangle", 420, 680, 0.075, 0.11);
    setTimeout(() => synthTone("sine", 860, 1120, 0.065, 0.075), 55);
  }

  function playCountdownBeep(isGo = false) {
    if (isGo) {
      synthTone("sawtooth", 880, 1175, 0.3, 0.15);
      synthTone("triangle", 440, 587, 0.32, 0.12);
    } else {
      synthTone("triangle", 440, 440, 0.14, 0.13);
    }
  }

  // Distinct per-booster activation sound signatures!
  function playNitroBlast(boosterIdx = 0) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    if (boosterIdx === 1) {
      // Hybrid ERS-K electric high-voltage turbine spin-up
      synthTone("sine", 680, 2600, 0.42, 0.13);
      synthTone("triangle", 340, 1280, 0.35, 0.09);
      return;
    }
    if (boosterIdx === 2) {
      // Anti-Lag Turbo violent exhaust bangs
      for (let i = 0; i < 3; i++) {
        setTimeout(() => synthTone("sawtooth", 210 - i * 25, 48, 0.06, 0.15), i * 55);
      }
      return;
    }
    if (buffers.nitroBlast) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.nitroBlast;
      src.playbackRate.value = boosterIdx === 3 ? 0.85 : 1.05;
      const g = ctx.createGain();
      g.gain.value = boosterIdx === 3 ? 0.68 : 0.56;
      src.connect(g).connect(sfxBus);
      src.start();
    } else {
      synthTone("sawtooth", 180, 620, 0.25, 0.14);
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
        synthTone("sawtooth", 190 + Math.random() * 90, 48, 0.048, intense ? 0.12 : 0.085);
      }, i * 62);
    }
  }

  function playLapSplit(isFinal = false) {
    synthTone("triangle", 660, 880, 0.12, 0.11);
    setTimeout(() => synthTone("triangle", 880, isFinal ? 1320 : 1100, 0.18, 0.12), 100);
  }

  function playSkillChime() {
    synthTone("sine", 784, 1046, 0.1, 0.09);
    setTimeout(() => synthTone("triangle", 1046, 1318, 0.14, 0.08), 85);
  }

  function playFinishFanfare(won = false) {
    const notes = won ? [523, 659, 784, 1046] : [440, 523, 659];
    notes.forEach((hz, i) => {
      setTimeout(() => synthTone("triangle", hz, hz, 0.36, 0.11), i * 95);
    });
  }

  function playShift(isDown = false) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    if (!isDown && buffers.shift) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.shift;
      const g = ctx.createGain();
      g.gain.value = 0.28;
      src.connect(g).connect(sfxBus);
      src.start();
      return;
    }
    if (isDown) synthTone("sawtooth", 115, 245, 0.08, 0.085);
    else synthTone("sawtooth", 140, 52, 0.065, 0.095);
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
      src.connect(g).connect(sfxBus);
      src.start();
    } else {
      synthTone("triangle", 150, 32, 0.2, vol * 0.45);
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
      src.connect(g).connect(sfxBus);
      src.start();
    }
    // Theatrical sub-bass slow-mo drop + crisp metallic crunch layer
    synthTone("sine", 132, 34, 0.58, 0.24);
    synthTone("sawtooth", 240, 52, 0.24, 0.14);
    setTimeout(() => synthTone("triangle", 820, 290, 0.16, 0.09), 60);
  }

  function playSlowMoWhoosh(entering = true) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    if (entering) {
      synthTone("sine", 168, 46, 0.42, 0.18);
      synthTone("triangle", 380, 120, 0.34, 0.07);
    } else {
      synthTone("sine", 54, 195, 0.26, 0.12);
    }
  }

  function playSideGrind(power = 0.5) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const nowMs = performance.now();
    if (nowMs - lastGrindAt < 180) return;
    lastGrindAt = nowMs;
    const v = Math.min(0.14, 0.04 + power * 0.1);
    synthTone("sawtooth", 980 + Math.random() * 520, 620, 0.08, v);
  }

  function playPassBy() {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const now = performance.now();
    if (now - lastPassAt < 1000) return;
    lastPassAt = now;
    synthTone("sine", 360, 115, 0.25, 0.085);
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
      Object.assign(prefs, patch);
      if (patch.musicStation === "off") prefs.musicEnabled = false;
      else if (["festival", "tokyo", "pulse"].includes(patch.musicStation)) {
        prefs.musicEnabled = true;
      }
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
      const order = ["festival", "tokyo", "pulse", "off"];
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
        windGain.gain.setTargetAtTime(0, now, 0.06);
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

      // Update FMOD-style RTPC parameter graph (including live Time-Warp & Drift Angle!)
      const ts = Math.max(0.22, Math.min(1.0, Number(timeScale) || 1.0));
      const isSlow = ts < 0.82;
      if (isSlow !== wasSlowMo) {
        playSlowMoWhoosh(isSlow);
        wasSlowMo = isSlow;
      }
      const warp = 0.7 + 0.3 * ts;

      rtpc.rpm = car.rpm || 0.18;
      rtpc.load = car.braking ? 0.15 : car.boost ? 1.0 : 0.72;
      rtpc.speed = Math.min(1, car.v / 106);
      rtpc.slip = Math.min(1.4, car.slip || 0);
      rtpc.drift = Math.min(1, Math.abs(car.driftAngle || 0) / 0.52);
      rtpc.wetness = weather === "wet" ? 1 : 0;
      rtpc.model = car.cfg?.model || 0;
      rtpc.booster = car.cfg?.booster || 0;
      rtpc.timeScale = ts;

      if (car.gear !== lastGear && car.v > 10) {
        playShift(car.gear < lastGear);
        lastGear = car.gear;
      }
      if (car.boost && !wasBoosting) {
        playNitroBlast(rtpc.booster);
      }
      wasBoosting = !!car.boost;

      if (car.overrun > 0.18) {
        playOverrunCrackle(rtpc.booster === 2);
      }
      if (car.sparkPower > 0.35) {
        playSideGrind(car.sparkPower);
      }
      if (car.collided > 0.22) {
        playCrash(car.collided);
      }

      if (car.v > 25 && allCars.length > 1) {
        for (const other of allCars) {
          if (other.id === car.id) continue;
          if (Math.abs(other.d - car.d) < 3.8 && Math.abs(other.x - car.x) < 3.8 && Math.abs(other.v - car.v) > 6) {
            playPassBy();
            break;
          }
        }
      }

      // 5 distinct harmonic profiles: 0=Flat-6 GT3, 1=V8 765LT, 2=V6 GT-R, 3=Rotary RX-7, 4=V12 Valkyrie
      const profiles = [
        { base: 56, span: 215, ratio: 1.5, gt3Mix: 0.85 },
        { base: 44, span: 170, ratio: 1.498, gt3Mix: 0.18 },
        { base: 50, span: 185, ratio: 1.335, gt3Mix: 0.25 },
        { base: 66, span: 235, ratio: 2.0, gt3Mix: 0.4 },
        { base: 68, span: 265, ratio: 1.667, gt3Mix: 0.92 },
      ];
      const prof = profiles[rtpc.model] || profiles[0];
      const baseHz = (prof.base + rtpc.rpm * prof.span + (car.boost ? 28 : 0)) * warp;
      synthOsc1.frequency.setTargetAtTime(baseHz, now, 0.025);
      synthOsc2.frequency.setTargetAtTime(baseHz * prof.ratio, now, 0.025);
      synthSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.025);
      synthFilter.frequency.setTargetAtTime((440 + rtpc.rpm * 2400 + (car.boost ? 850 : 0)) * (0.48 + 0.52 * ts), now, 0.04);

      const sampleRate = ((rtpc.model === 4 ? 0.88 : rtpc.model === 0 ? 0.78 : rtpc.model === 3 ? 0.82 : 0.62) + rtpc.rpm * 1.15 + (car.boost ? 0.14 : 0)) * warp;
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

      // Booster continuous turbine / electric ERS / Mach overdrive layer
      const boostActive = car.boost ? 1 : 0;
      if (boostSampleGain) {
        boostSampleGain.gain.setTargetAtTime(boostActive * (rtpc.booster === 3 ? 0.44 : 0.34), now, 0.05);
      }
      const turboFreq = ((rtpc.booster === 1 ? 1800 : 1150) + rtpc.rpm * 2000 + boostActive * (rtpc.booster === 1 ? 1450 : 1050)) * warp;
      turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.05);
      turboGain.gain.setTargetAtTime(boostActive * (rtpc.booster === 1 ? 0.055 : 0.04) + Math.max(0, rtpc.rpm - 0.65) * 0.015, now, 0.06);

      // Spatial Festival Grandstand Crowd swell near Start/Finish
      if (crowdSampleGain) {
        const modD = ((car.d % trackLength) + trackLength) % trackLength;
        const nearStart = Math.min(modD, trackLength - modD);
        const crowdLevel = nearStart < 65 ? (1 - nearStart / 65) * 0.24 : 0;
        crowdSampleGain.gain.setTargetAtTime(crowdLevel, now, 0.18);
      }

      // Wet After-Rain continuous tyre water spray hiss
      if (wetSprayGain) {
        const sprayAmt = rtpc.wetness * Math.pow(rtpc.speed, 1.45) * 0.36;
        wetSprayGain.gain.setTargetAtTime(sprayAmt, now, 0.08);
      }

      const squealLevel = car.braking && car.v > 32 && (car.brakeHeat || 0) > 0.4 ? 0.018 : 0;
      brakeSquealOsc.frequency.setTargetAtTime((2600 + rtpc.speed * 600) * warp, now, 0.05);
      brakeSquealGain.gain.setTargetAtTime(squealLevel, now, 0.06);

      const curbLevel = car.onCurb && car.v > 10 ? Math.min(1, car.v / 55) * 0.095 : 0;
      curbOsc.frequency.setTargetAtTime((48 + rtpc.speed * 58) * warp, now, 0.04);
      curbGain.gain.setTargetAtTime(curbLevel, now, 0.04);

      const windLevel = rtpc.speed * rtpc.speed * (car.boost ? 0.26 : car.drafting ? 0.22 : 0.17);
      windFilter.frequency.setTargetAtTime((240 + rtpc.speed * 1050) * warp, now, 0.08);
      windGain.gain.setTargetAtTime(windLevel, now, 0.08);

      const slipLevel =
        car.v > 8
          ? Math.min(
              1,
              Math.max(0, rtpc.slip - 0.34) * 1.25 +
                rtpc.drift * 0.85 +
                (car.braking && car.v > 35 ? 0.24 : 0),
            )
          : 0;
      if (driftScreechSrc && driftScreechGain) {
        driftScreechSrc.playbackRate.setTargetAtTime((0.88 + rtpc.drift * 0.28 + rtpc.speed * 0.14) * warp, now, 0.04);
        driftScreechGain.gain.setTargetAtTime(
          (car.v > 12 ? rtpc.drift : 0) * (rtpc.wetness ? 0.18 : 0.38),
          now,
          0.05,
        );
      }
      if (tyreSampleSrc && tyreSampleGain) {
        tyreSampleSrc.playbackRate.setTargetAtTime(warp, now, 0.04);
        tyreSampleGain.gain.setTargetAtTime(slipLevel * (rtpc.wetness ? 0.16 : 0.28), now, 0.05);
        tyreNoiseGain.gain.setTargetAtTime(0, now, 0.05);
      } else {
        tyreNoiseFilter.frequency.setTargetAtTime((rtpc.wetness ? 2200 : 1480 + slipLevel * 320) * warp, now, 0.05);
        tyreNoiseGain.gain.setTargetAtTime(slipLevel * 0.095, now, 0.05);
      }
    },
  };
}
