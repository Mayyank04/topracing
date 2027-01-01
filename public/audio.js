// Top Racing — Studio Audio Engine (Forge Samples + ElevenLabs British Race Engineer + jsfxr Procedural SFX)

const STORAGE_KEY = "topracing_audio_v1";

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        sfxEnabled: p.sfxEnabled !== false,
        musicEnabled: p.musicEnabled !== false,
        voiceEnabled: p.voiceEnabled !== false,
        masterVol: Number.isFinite(p.masterVol) ? Math.max(0, Math.min(1, p.masterVol)) : 0.85,
        musicVol: Number.isFinite(p.musicVol) ? Math.max(0, Math.min(1, p.musicVol)) : 0.42,
        sfxVol: Number.isFinite(p.sfxVol) ? Math.max(0, Math.min(1, p.sfxVol)) : 0.85,
        musicStation: p.musicStation === "pulse" || p.musicStation === "off" ? p.musicStation : "festival",
      };
    }
  } catch {}
  return {
    sfxEnabled: true,
    musicEnabled: true,
    voiceEnabled: true,
    masterVol: 0.85,
    musicVol: 0.42,
    sfxVol: 0.85,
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
    shift: null,
    musicPulse: null,
    musicFestival: null,
    voiceGrid: null,
    voiceFinalLap: null,
    voiceWin: null,
  };

  let engineSampleSrc = null;
  let engineSampleGain = null;
  let engineFilter = null;
  let tyreSampleSrc = null;
  let tyreSampleGain = null;
  let boostSampleSrc = null;
  let boostSampleGain = null;

  let musicPulseSrc = null;
  let musicPulseGain = null;
  let musicFestivalSrc = null;
  let musicFestivalGain = null;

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

  let lastGear = 1;
  let lastCrashAt = 0;
  let lastPassAt = 0;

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
    const duck = performance.now() < voiceDuckUntil ? 0.42 : 1.0;
    masterBus.gain.setTargetAtTime(prefs.masterVol, now, 0.04);
    sfxBus.gain.setTargetAtTime(prefs.sfxEnabled ? prefs.sfxVol : 0, now, 0.04);
    musicBus.gain.setTargetAtTime(
      prefs.musicEnabled && prefs.musicStation !== "off" ? prefs.musicVol * duck : 0,
      now,
      0.14,
    );
    voiceBus.gain.setTargetAtTime(prefs.voiceEnabled ? 0.92 : 0, now, 0.04);

    if (musicFestivalGain && musicPulseGain) {
      musicFestivalGain.gain.setTargetAtTime(prefs.musicStation === "festival" ? 0.6 : 0, now, 0.25);
      musicPulseGain.gain.setTargetAtTime(prefs.musicStation === "pulse" ? 0.6 : 0, now, 0.25);
    }
  }

  async function loadSamples() {
    if (loaded || !ctx || location.protocol === "file:") return;
    loaded = true;
    const [
      eng,
      tyre,
      crash,
      boost,
      shift,
      mPulse,
      mFest,
      vGrid,
      vFinal,
      vWin,
    ] = await Promise.all([
      tryLoadBuffer("/assets/audio/engine.mp3"),
      tryLoadBuffer("/assets/audio/tyre.mp3"),
      tryLoadBuffer("/assets/audio/crash.mp3"),
      tryLoadBuffer("/assets/audio/boost.mp3"),
      tryLoadBuffer("/assets/audio/shift.mp3"),
      tryLoadBuffer("/assets/audio/music.mp3"),
      tryLoadBuffer("/assets/audio/music-festival.mp3"),
      tryLoadBuffer("/assets/audio/voice-grid.mp3"),
      tryLoadBuffer("/assets/audio/voice-finallap.mp3"),
      tryLoadBuffer("/assets/audio/voice-win.mp3"),
    ]);

    buffers.engine = eng;
    buffers.tyre = tyre;
    buffers.crash = crash;
    buffers.boost = boost;
    buffers.shift = shift;
    buffers.musicPulse = mPulse;
    buffers.musicFestival = mFest;
    buffers.voiceGrid = vGrid;
    buffers.voiceFinalLap = vFinal;
    buffers.voiceWin = vWin;

    if (eng && !engineSampleSrc) {
      engineSampleSrc = ctx.createBufferSource();
      engineSampleSrc.buffer = eng;
      engineSampleSrc.loop = true;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 1400;
      engineSampleGain = ctx.createGain();
      engineSampleGain.gain.value = 0;
      engineSampleSrc.connect(engineFilter).connect(engineSampleGain).connect(sfxBus);
      engineSampleSrc.start();
    }

    if (tyre && !tyreSampleSrc) {
      tyreSampleSrc = ctx.createBufferSource();
      tyreSampleSrc.buffer = tyre;
      tyreSampleSrc.loop = true;
      tyreSampleGain = ctx.createGain();
      tyreSampleGain.gain.value = 0;
      tyreSampleSrc.connect(tyreSampleGain).connect(sfxBus);
      tyreSampleSrc.start();
    }

    if (boost && !boostSampleSrc) {
      boostSampleSrc = ctx.createBufferSource();
      boostSampleSrc.buffer = boost;
      boostSampleSrc.loop = true;
      boostSampleGain = ctx.createGain();
      boostSampleGain.gain.value = 0;
      boostSampleSrc.connect(boostSampleGain).connect(sfxBus);
      boostSampleSrc.start();
    }

    if (mPulse && !musicPulseSrc) {
      musicPulseSrc = ctx.createBufferSource();
      musicPulseSrc.buffer = mPulse;
      musicPulseSrc.loop = true;
      musicPulseGain = ctx.createGain();
      musicPulseGain.gain.value = 0;
      musicPulseSrc.connect(musicPulseGain).connect(musicBus);
      musicPulseSrc.start();
    }

    if (mFest && !musicFestivalSrc) {
      musicFestivalSrc = ctx.createBufferSource();
      musicFestivalSrc.buffer = mFest;
      musicFestivalSrc.loop = true;
      musicFestivalGain = ctx.createGain();
      musicFestivalGain.gain.value = 0;
      musicFestivalSrc.connect(musicFestivalGain).connect(musicBus);
      musicFestivalSrc.start();
    }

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

      // Multi-harmonic twin-turbo V8 / V6 core
      synthOsc1 = ctx.createOscillator();
      synthOsc2 = ctx.createOscillator();
      synthSub = ctx.createOscillator();
      synthOsc1.type = "sawtooth";
      synthOsc2.type = "sawtooth";
      synthSub.type = "triangle";

      synthFilter = ctx.createBiquadFilter();
      synthFilter.type = "lowpass";
      synthFilter.Q.value = 2.2;
      synthFilter.frequency.value = 600;

      synthGain = ctx.createGain();
      synthGain.gain.value = 0;

      synthOsc1.connect(synthFilter);
      synthOsc2.connect(synthFilter);
      synthSub.connect(synthFilter);
      synthFilter.connect(synthGain).connect(sfxBus);
      synthOsc1.start();
      synthOsc2.start();
      synthSub.start();

      // Curb rumble oscillator (105 Hz low thrum on FIA rumble strips)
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

      // Turbocharger spool whistle oscillator (high-RPM boost whine)
      turboOsc = ctx.createOscillator();
      turboOsc.type = "sine";
      turboOsc.frequency.value = 1400;
      turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain).connect(sfxBus);
      turboOsc.start();

      // Filtered noise for wind & surface scrub (gravel / winter snow)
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

  // Unlock AudioContext automatically on the player's very first interaction
  if (typeof window !== "undefined") {
    const unlock = () => {
      ensureContext();
    };
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true, passive: true });
    window.addEventListener("touchstart", unlock, { once: true, passive: true });
  }

  // jsfxr-inspired procedural micro-SFX helpers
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
    // Tactile pneumatic ratchet + subtle clearcoat spray cue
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

  function playLapSplit(isFinalLap = false) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    synthTone("triangle", 660, 660, 0.11, 0.12);
    setTimeout(() => synthTone("triangle", isFinalLap ? 990 : 880, isFinalLap ? 1180 : 880, 0.22, 0.13), 100);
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
      g.gain.value = 0.26;
      src.connect(g).connect(sfxBus);
      src.start();
      return;
    }
    if (isDown) {
      synthTone("sawtooth", 110, 235, 0.08, 0.08);
    } else {
      synthTone("sawtooth", 135, 52, 0.065, 0.09);
    }
  }

  function playCrash(intensity = 0.6) {
    if (!prefs.sfxEnabled || !ensureContext()) return;
    const now = performance.now();
    if (now - lastCrashAt < 260) return;
    lastCrashAt = now;
    const vol = Math.max(0.2, Math.min(0.88, intensity * 0.75));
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
    if (now - lastPassAt < 1100) return;
    lastPassAt = now;
    synthTone("sine", 340, 120, 0.24, 0.08);
  }

  function playVoice(cue) {
    if (!prefs.voiceEnabled || !ensureContext()) return;
    const map = {
      grid: buffers.voiceGrid,
      finallap: buffers.voiceFinalLap,
      win: buffers.voiceWin,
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
      else if (patch.musicStation === "festival" || patch.musicStation === "pulse") {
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
      const order = ["festival", "pulse", "off"];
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
    playLapSplit,
    playFinishFanfare,
    playVoice,
    playPassBy,
    update(car, inRace, allCars = []) {
      if (!ctx || !car) return;
      const now = ctx.currentTime;
      applyBusVolumes();

      if (!prefs.sfxEnabled || !inRace) {
        synthGain.gain.setTargetAtTime(0, now, 0.06);
        windGain.gain.setTargetAtTime(0, now, 0.06);
        tyreNoiseGain.gain.setTargetAtTime(0, now, 0.06);
        curbGain.gain.setTargetAtTime(0, now, 0.05);
        turboGain.gain.setTargetAtTime(0, now, 0.05);
        if (engineSampleGain) engineSampleGain.gain.setTargetAtTime(0, now, 0.06);
        if (tyreSampleGain) tyreSampleGain.gain.setTargetAtTime(0, now, 0.06);
        if (boostSampleGain) boostSampleGain.gain.setTargetAtTime(0, now, 0.06);
        return;
      }

      const rpm = car.rpm || 0.18;
      const speedFrac = Math.min(1, car.v / 88);
      const isGtr = (car.cfg?.model || 0) === 1;

      if (car.gear !== lastGear && car.v > 10) {
        playShift(car.gear < lastGear);
        lastGear = car.gear;
      }
      if (car.collided > 0.22) {
        playCrash(car.collided);
      }

      // Rival close pass-by Doppler check
      if (car.v > 25 && allCars.length > 1) {
        for (const other of allCars) {
          if (other.id === car.id) continue;
          if (Math.abs(other.d - car.d) < 3.6 && Math.abs(other.x - car.x) < 3.8 && Math.abs(other.v - car.v) > 5) {
            playPassBy();
            break;
          }
        }
      }

      // Engine harmonic pitch (V8 deeper rumble vs V6 slightly higher pitch harmonic)
      const baseHz = (isGtr ? 50 : 44) + rpm * (isGtr ? 178 : 165) + (car.boost ? 24 : 0);
      synthOsc1.frequency.setTargetAtTime(baseHz, now, 0.03);
      synthOsc2.frequency.setTargetAtTime(baseHz * (isGtr ? 1.335 : 1.498), now, 0.03);
      synthSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.03);
      synthFilter.frequency.setTargetAtTime(380 + rpm * 1950 + (car.boost ? 750 : 0), now, 0.04);

      if (engineSampleSrc && engineSampleGain) {
        const rate = (isGtr ? 0.64 : 0.58) + rpm * 1.08 + (car.boost ? 0.12 : 0);
        engineSampleSrc.playbackRate.setTargetAtTime(rate, now, 0.035);
        engineFilter.frequency.setTargetAtTime(680 + rpm * 2900, now, 0.05);
        engineSampleGain.gain.setTargetAtTime(0.28 + rpm * 0.18, now, 0.05);
        synthGain.gain.setTargetAtTime(0.03 + rpm * 0.025, now, 0.05);
      } else {
        synthGain.gain.setTargetAtTime(0.065 + rpm * 0.05, now, 0.05);
      }

      // Boost turbine sample + high-RPM spool whistle
      const boostActive = car.boost ? 1 : 0;
      if (boostSampleGain) {
        boostSampleGain.gain.setTargetAtTime(boostActive * 0.34, now, 0.06);
      }
      turboOsc.frequency.setTargetAtTime(1100 + rpm * 1850 + boostActive * 950, now, 0.05);
      turboGain.gain.setTargetAtTime(boostActive * 0.035 + Math.max(0, rpm - 0.65) * 0.015, now, 0.06);

      // FIA Rumble strip curb thrum
      const curbLevel = car.onCurb && car.v > 10 ? Math.min(1, car.v / 55) * 0.095 : 0;
      curbOsc.frequency.setTargetAtTime(48 + speedFrac * 55, now, 0.04);
      curbGain.gain.setTargetAtTime(curbLevel, now, 0.04);

      // Wind rush scales with speed^2 (+ extra rush in slipstream draft)
      const windLevel = speedFrac * speedFrac * (car.drafting ? 0.22 : 0.16);
      windFilter.frequency.setTargetAtTime(240 + speedFrac * 960, now, 0.08);
      windGain.gain.setTargetAtTime(windLevel, now, 0.08);

      // Asphalt tyre screech vs snow/ice hiss vs gravel crunch
      const slipLevel =
        car.v > 8
          ? Math.min(
              1,
              Math.max(0, (car.slip || 0) - 0.32) * 1.25 +
                (car.offTrack ? 0.38 : 0) +
                (car.braking && car.v > 32 ? 0.26 : 0),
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
