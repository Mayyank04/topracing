// Top Racing — Full Studio Audio Engine (Forge Samples + ElevenLabs British Race Engineer + jsfxr Procedural SFX)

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

  let ctx = null;
  let masterBus = null;
  let sfxBus = null;
  let musicBus = null;
  let voiceBus = null;
  let loaded = false;
  let voiceDuckUntil = 0;

  const buffers = {
    engine: null,
    tyre: null,
    crash: null,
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
  let engineFilter = null;
  let tyreSampleSrc = null;
  let tyreSampleGain = null;
  let boostSampleSrc = null;
  let boostSampleGain = null;
  let crowdSampleSrc = null;
  let crowdSampleGain = null;

  let musicPulseGain = null;
  let musicFestivalGain = null;
  let musicTokyoGain = null;

  // Procedural WebAudio driving layers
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
  let wasBoosting = false;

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
    if (!ctx || !masterBus) return;
    const now = ctx.currentTime;
    const duck = performance.now() < voiceDuckUntil ? 0.38 : 1.0;
    masterBus.gain.setTargetAtTime(prefs.masterVol, now, 0.04);
    sfxBus.gain.setTargetAtTime(prefs.sfxEnabled ? prefs.sfxVol : 0, now, 0.04);
    musicBus.gain.setTargetAtTime(
      prefs.musicEnabled && prefs.musicStation !== "off" ? prefs.musicVol * duck : 0,
      now,
      0.14,
    );
    voiceBus.gain.setTargetAtTime(prefs.voiceEnabled ? 0.94 : 0, now, 0.04);

    if (musicFestivalGain) {
      musicFestivalGain.gain.setTargetAtTime(prefs.musicStation === "festival" ? 0.62 : 0, now, 0.25);
    }
    if (musicTokyoGain) {
      musicTokyoGain.gain.setTargetAtTime(prefs.musicStation === "tokyo" ? 0.62 : 0, now, 0.25);
    }
    if (musicPulseGain) {
      musicPulseGain.gain.setTargetAtTime(prefs.musicStation === "pulse" ? 0.62 : 0, now, 0.25);
    }
  }

  function startLoopNode(buf, dest) {
    if (!buf) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(g).connect(dest);
    src.start();
    return { src, gain: g };
  }

  async function loadSamples() {
    if (loaded || !ctx || location.protocol === "file:") return;
    loaded = true;
    const [
      eng,
      tyre,
      crash,
      boost,
      nitroBlast,
      shift,
      crowd,
      mPulse,
      mFest,
      mTokyo,
      vGrid,
      vFinal,
      vWin,
      vOvertake,
      vRecord,
    ] = await Promise.all([
      tryLoadBuffer("/assets/audio/engine.mp3"),
      tryLoadBuffer("/assets/audio/tyre.mp3"),
      tryLoadBuffer("/assets/audio/crash.mp3"),
      tryLoadBuffer("/assets/audio/boost.mp3"),
      tryLoadBuffer("/assets/audio/nitro-blast.mp3"),
      tryLoadBuffer("/assets/audio/shift.mp3"),
      tryLoadBuffer("/assets/audio/festival-crowd.mp3"),
      tryLoadBuffer("/assets/audio/music.mp3"),
      tryLoadBuffer("/assets/audio/music-festival.mp3"),
      tryLoadBuffer("/assets/audio/music-tokyo.mp3"),
      tryLoadBuffer("/assets/audio/voice-grid.mp3"),
      tryLoadBuffer("/assets/audio/voice-finallap.mp3"),
      tryLoadBuffer("/assets/audio/voice-win.mp3"),
      tryLoadBuffer("/assets/audio/voice-overtake.mp3"),
      tryLoadBuffer("/assets/audio/voice-record.mp3"),
    ]);

    Object.assign(buffers, {
      engine: eng,
      tyre,
      crash,
      boost,
      nitroBlast,
      shift,
      crowd,
      musicPulse: mPulse,
      musicFestival: mFest,
      musicTokyo: mTokyo,
      voiceGrid: vGrid,
      voiceFinalLap: vFinal,
      voiceWin: vWin,
      voiceOvertake: vOvertake,
      voiceRecord: vRecord,
    });

    if (eng && !engineSampleSrc) {
      engineSampleSrc = ctx.createBufferSource();
      engineSampleSrc.buffer = eng;
      engineSampleSrc.loop = true;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 1500;
      engineSampleGain = ctx.createGain();
      engineSampleGain.gain.value = 0;
      engineSampleSrc.connect(engineFilter).connect(engineSampleGain).connect(sfxBus);
      engineSampleSrc.start();
    }

    const tNode = startLoopNode(tyre, sfxBus);
    if (tNode) {
      tyreSampleSrc = tNode.src;
      tyreSampleGain = tNode.gain;
    }

    const bNode = startLoopNode(boost, sfxBus);
    if (bNode) {
      boostSampleSrc = bNode.src;
      boostSampleGain = bNode.gain;
    }

    const cNode = startLoopNode(crowd, sfxBus);
    if (cNode) {
      crowdSampleSrc = cNode.src;
      crowdSampleGain = cNode.gain;
    }

    const mp = startLoopNode(mPulse, musicBus);
    if (mp) musicPulseGain = mp.gain;
    const mf = startLoopNode(mFest, musicBus);
    if (mf) musicFestivalGain = mf.gain;
    const mt = startLoopNode(mTokyo, musicBus);
    if (mt) musicTokyoGain = mt.gain;

    applyBusVolumes();
  }

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();

      masterBus = ctx.createGain();
      sfxBus = ctx.createGain();
      musicBus = ctx.createGain();
      voiceBus = ctx.createGain();
      sfxBus.connect(masterBus);
      musicBus.connect(masterBus);
      voiceBus.connect(masterBus);
      masterBus.connect(ctx.destination);

      // Multi-harmonic V8 / V6 / Rotary synth core
      synthOsc1 = ctx.createOscillator();
      synthOsc2 = ctx.createOscillator();
      synthSub = ctx.createOscillator();
      synthOsc1.type = "sawtooth";
      synthOsc2.type = "sawtooth";
      synthSub.type = "triangle";

      synthFilter = ctx.createBiquadFilter();
      synthFilter.type = "lowpass";
      synthFilter.Q.value = 2.4;
      synthFilter.frequency.value = 650;

      synthGain = ctx.createGain();
      synthGain.gain.value = 0;

      synthOsc1.connect(synthFilter);
      synthOsc2.connect(synthFilter);
      synthSub.connect(synthFilter);
      synthFilter.connect(synthGain).connect(sfxBus);
      synthOsc1.start();
      synthOsc2.start();
      synthSub.start();

      // FIA Curb rumble oscillator
      curbOsc = ctx.createOscillator();
      curbOsc.type = "sawtooth";
      curbOsc.frequency.value = 62;
      const curbFilter = ctx.createBiquadFilter();
      curbFilter.type = "lowpass";
      curbFilter.frequency.value = 180;
      curbGain = ctx.createGain();
      curbGain.gain.value = 0;
      curbOsc.connect(curbFilter).connect(curbGain).connect(sfxBus);
      curbOsc.start();

      // Turbo spool whistle
      turboOsc = ctx.createOscillator();
      turboOsc.type = "sine";
      turboOsc.frequency.value = 1400;
      turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain).connect(sfxBus);
      turboOsc.start();

      // Carbon-ceramic high-speed brake rotor squeal
      brakeSquealOsc = ctx.createOscillator();
      brakeSquealOsc.type = "sine";
      brakeSquealOsc.frequency.value = 2850;
      brakeSquealGain = ctx.createGain();
      brakeSquealGain.gain.value = 0;
      brakeSquealOsc.connect(brakeSquealGain).connect(sfxBus);
      brakeSquealOsc.start();

      const noiseBuf = makeNoiseBuffer(ctx);

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.value = 420;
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
      tyreNoiseFilter.Q.value = 4.0;
      tyreNoiseGain = ctx.createGain();
      tyreNoiseGain.gain.value = 0;
      tyreSrc.connect(tyreNoiseFilter).connect(tyreNoiseGain).connect(sfxBus);
      tyreSrc.start();

      applyBusVolumes();
      loadSamples();
    }
    if (ctx.state === "suspended" && (prefs.sfxEnabled || prefs.musicEnabled || prefs.voiceEnabled)) {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  if (typeof window !== "undefined") {
    const unlock = () => ensureContext();
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true, passive: true });
    window.addEventListener("touchstart", unlock, { once: true, passive: true });
  }

  function synthTone(type, freqStart, freqEnd, dur, vol = 0.12) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    }
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(g).connect(sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playUiClick() {
    synthTone("triangle", 760, 420, 0.045, 0.09);
  }

  function playUiTab() {
    synthTone("sine", 520, 780, 0.055, 0.08);
  }

  function playGarageCustomize() {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    synthTone("square", 320, 640, 0.04, 0.05);
    setTimeout(() => synthTone("triangle", 880, 620, 0.05, 0.06), 45);
  }

  function playCountdownBeep(isGo = false) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    if (isGo) {
      synthTone("sawtooth", 880, 885, 0.34, 0.13);
      synthTone("triangle", 1320, 1325, 0.38, 0.12);
    } else {
      synthTone("sine", 520, 510, 0.16, 0.15);
      synthTone("triangle", 260, 255, 0.16, 0.08);
    }
  }

  function playNitroBlast() {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    if (buffers.nitroBlast) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.nitroBlast;
      const g = ctx.createGain();
      g.gain.value = 0.45;
      src.connect(g).connect(sfxBus);
      src.start();
    } else {
      synthTone("sawtooth", 190, 620, 0.28, 0.12);
      synthTone("triangle", 95, 42, 0.34, 0.14);
    }
  }

  function playOverrunCrackle() {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const now = performance.now();
    if (now - lastOverrunAt < 420) return;
    lastOverrunAt = now;
    [0, 75, 160].forEach((delay, idx) => {
      setTimeout(() => {
        synthTone("sawtooth", 150 - idx * 20, 42, 0.055, 0.075);
      }, delay);
    });
  }

  function playLapSplit(isFinalLap = false) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    synthTone("triangle", 660, 660, 0.11, 0.12);
    setTimeout(() => synthTone("triangle", isFinalLap ? 990 : 880, isFinalLap ? 1180 : 880, 0.22, 0.13), 100);
  }

  function playSkillChime() {
    synthTone("sine", 820, 1080, 0.09, 0.07);
  }

  function playFinishFanfare(isWin = false) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const notes = isWin ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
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
    playVoice,
    playPassBy,
    update(car, inRace, allCars = [], trackLength = 2150) {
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
        if (tyreSampleGain) tyreSampleGain.gain.setTargetAtTime(0, now, 0.06);
        if (boostSampleGain) boostSampleGain.gain.setTargetAtTime(0, now, 0.06);
        if (crowdSampleGain) crowdSampleGain.gain.setTargetAtTime(0, now, 0.15);
        wasBoosting = false;
        return;
      }

      const rpm = car.rpm || 0.18;
      const speedFrac = Math.min(1, car.v / 98);
      const modelIdx = car.cfg?.model || 0;

      if (car.gear !== lastGear && car.v > 10) {
        playShift(car.gear < lastGear);
        lastGear = car.gear;
      }
      if (car.boost && !wasBoosting) {
        playNitroBlast();
      }
      wasBoosting = !!car.boost;

      if (car.overrun > 0.18) {
        playOverrunCrackle();
      }
      if (car.collided > 0.22) {
        playCrash(car.collided);
      }

      // Close rival/traffic pass-by Doppler
      if (car.v > 25 && allCars.length > 1) {
        for (const other of allCars) {
          if (other.id === car.id) continue;
          if (Math.abs(other.d - car.d) < 3.8 && Math.abs(other.x - car.x) < 3.8 && Math.abs(other.v - car.v) > 6) {
            playPassBy();
            break;
          }
        }
      }

      // Engine harmonic profile: 0 = V8 deep roar, 1 = V6 twin-turbo, 2 = high-rev Rotary whine!
      const baseHz =
        (modelIdx === 2 ? 64 : modelIdx === 1 ? 50 : 44) +
        rpm * (modelIdx === 2 ? 225 : modelIdx === 1 ? 182 : 168) +
        (car.boost ? 28 : 0);
      const harmRatio = modelIdx === 2 ? 2.0 : modelIdx === 1 ? 1.335 : 1.498;
      synthOsc1.frequency.setTargetAtTime(baseHz, now, 0.028);
      synthOsc2.frequency.setTargetAtTime(baseHz * harmRatio, now, 0.028);
      synthSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.028);
      synthFilter.frequency.setTargetAtTime(420 + rpm * 2100 + (car.boost ? 800 : 0), now, 0.04);

      if (engineSampleSrc && engineSampleGain) {
        const rate = (modelIdx === 2 ? 0.78 : modelIdx === 1 ? 0.64 : 0.58) + rpm * 1.12 + (car.boost ? 0.14 : 0);
        engineSampleSrc.playbackRate.setTargetAtTime(rate, now, 0.032);
        engineFilter.frequency.setTargetAtTime(720 + rpm * 3000, now, 0.05);
        engineSampleGain.gain.setTargetAtTime(0.28 + rpm * 0.18, now, 0.05);
        synthGain.gain.setTargetAtTime(0.032 + rpm * 0.028, now, 0.05);
      } else {
        synthGain.gain.setTargetAtTime(0.068 + rpm * 0.05, now, 0.05);
      }

      // Nitro Boost continuous turbine roar + whistle
      const boostActive = car.boost ? 1 : 0;
      if (boostSampleGain) {
        boostSampleGain.gain.setTargetAtTime(boostActive * 0.36, now, 0.05);
      }
      turboOsc.frequency.setTargetAtTime(1150 + rpm * 1950 + boostActive * 1050, now, 0.05);
      turboGain.gain.setTargetAtTime(boostActive * 0.04 + Math.max(0, rpm - 0.65) * 0.015, now, 0.06);

      // Spatial Festival Grandstand Crowd swell near start/finish arch!
      if (crowdSampleGain) {
        const modD = ((car.d % trackLength) + trackLength) % trackLength;
        const nearStart = Math.min(modD, trackLength - modD);
        const crowdLevel = nearStart < 65 ? (1 - nearStart / 65) * 0.24 : 0;
        crowdSampleGain.gain.setTargetAtTime(crowdLevel, now, 0.18);
      }

      // High-speed carbon brake squeal
      const squealLevel = car.braking && car.v > 32 && (car.brakeHeat || 0) > 0.4 ? 0.018 : 0;
      brakeSquealOsc.frequency.setTargetAtTime(2600 + speedFrac * 600, now, 0.05);
      brakeSquealGain.gain.setTargetAtTime(squealLevel, now, 0.06);

      // FIA curb rumble strip thrum
      const curbLevel = car.onCurb && car.v > 10 ? Math.min(1, car.v / 55) * 0.095 : 0;
      curbOsc.frequency.setTargetAtTime(48 + speedFrac * 58, now, 0.04);
      curbGain.gain.setTargetAtTime(curbLevel, now, 0.04);

      // Wind rush scales with speed^2 (+ extra in slipstream draft or Nitro!)
      const windLevel = speedFrac * speedFrac * (car.boost ? 0.26 : car.drafting ? 0.22 : 0.17);
      windFilter.frequency.setTargetAtTime(240 + speedFrac * 1050, now, 0.08);
      windGain.gain.setTargetAtTime(windLevel, now, 0.08);

      // Asphalt tyre screech vs snow/ice hiss vs gravel crunch
      const slipLevel =
        car.v > 8
          ? Math.min(
              1,
              Math.max(0, (car.slip || 0) - 0.32) * 1.25 +
                (car.offTrack ? 0.38 : 0) +
                (car.braking && car.v > 35 ? 0.26 : 0),
            )
          : 0;
      const isSnow = car.surface === "snow";
      if (tyreSampleGain) {
        tyreSampleGain.gain.setTargetAtTime(car.offTrack ? slipLevel * 0.1 : slipLevel * 0.3, now, 0.05);
        tyreNoiseFilter.frequency.setTargetAtTime(isSnow ? 2150 : 540, now, 0.05);
        tyreNoiseGain.gain.setTargetAtTime(car.offTrack ? slipLevel * 0.13 : 0, now, 0.05);
      } else {
        tyreNoiseFilter.frequency.setTargetAtTime(
          isSnow ? 2150 : car.offTrack ? 520 : 1480 + slipLevel * 320,
          now,
          0.05,
        );
        tyreNoiseGain.gain.setTargetAtTime(slipLevel * 0.095, now, 0.05);
      }
    },
  };
}
