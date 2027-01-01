// Hybrid Forge-sample + procedural WebAudio motorsport sound engine
export function createAudioEngine() {
  let ctx = null;
  let sfxEnabled = false;
  let musicEnabled = false;
  let loaded = false;

  // Decoded Forge audio buffers (when available online/local)
  const buffers = {
    engine: null,
    tyre: null,
    crash: null,
    music: null,
  };

  // Continuous loop nodes
  let engineSampleSrc = null;
  let engineSampleGain = null;
  let engineFilter = null;

  let tyreSampleSrc = null;
  let tyreSampleGain = null;

  let musicSrc = null;
  let musicGain = null;

  // Always-ready procedural WebAudio V8 + tyre + wind layer
  let synthOsc1 = null;
  let synthOsc2 = null;
  let synthSub = null;
  let synthFilter = null;
  let synthGain = null;

  let windFilter = null;
  let windGain = null;
  let tyreNoiseFilter = null;
  let tyreNoiseGain = null;

  let lastGear = 1;
  let lastCrashAt = 0;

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

  async function loadSamples() {
    if (loaded || !ctx || location.protocol === "file:") return;
    loaded = true;
    const [eng, tyre, crash, music] = await Promise.all([
      tryLoadBuffer("/assets/audio/engine.mp3"),
      tryLoadBuffer("/assets/audio/tyre.mp3"),
      tryLoadBuffer("/assets/audio/crash.mp3"),
      tryLoadBuffer("/assets/audio/music.mp3"),
    ]);
    buffers.engine = eng;
    buffers.tyre = tyre;
    buffers.crash = crash;
    buffers.music = music;

    if (eng && !engineSampleSrc) {
      engineSampleSrc = ctx.createBufferSource();
      engineSampleSrc.buffer = eng;
      engineSampleSrc.loop = true;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = "lowpass";
      engineFilter.frequency.value = 1400;
      engineSampleGain = ctx.createGain();
      engineSampleGain.gain.value = 0;
      engineSampleSrc.connect(engineFilter).connect(engineSampleGain).connect(ctx.destination);
      engineSampleSrc.start();
    }

    if (tyre && !tyreSampleSrc) {
      tyreSampleSrc = ctx.createBufferSource();
      tyreSampleSrc.buffer = tyre;
      tyreSampleSrc.loop = true;
      tyreSampleGain = ctx.createGain();
      tyreSampleGain.gain.value = 0;
      tyreSampleSrc.connect(tyreSampleGain).connect(ctx.destination);
      tyreSampleSrc.start();
    }

    if (music && !musicSrc) {
      musicSrc = ctx.createBufferSource();
      musicSrc.buffer = music;
      musicSrc.loop = true;
      musicGain = ctx.createGain();
      musicGain.gain.value = musicEnabled ? 0.22 : 0;
      musicSrc.connect(musicGain).connect(ctx.destination);
      musicSrc.start();
    }
  }

  function ensureContext() {
    if (ctx) return;
    ctx = new AudioContext();

    // Multi-harmonic twin-turbo V8 synth core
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
    synthFilter.connect(synthGain).connect(ctx.destination);
    synthOsc1.start();
    synthOsc2.start();
    synthSub.start();

    // Filtered noise for aerodynamic wind & backup tyre scrub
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
    windSrc.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSrc.start();

    const tyreSrc = ctx.createBufferSource();
    tyreSrc.buffer = noiseBuf;
    tyreSrc.loop = true;
    tyreNoiseFilter = ctx.createBiquadFilter();
    tyreNoiseFilter.type = "bandpass";
    tyreNoiseFilter.frequency.value = 1480;
    tyreNoiseFilter.Q.value = 4.5;
    tyreNoiseGain = ctx.createGain();
    tyreNoiseGain.gain.value = 0;
    tyreSrc.connect(tyreNoiseFilter).connect(tyreNoiseGain).connect(ctx.destination);
    tyreSrc.start();

    loadSamples();
  }

  function playCrash(intensity = 0.6) {
    if (!ctx || !sfxEnabled) return;
    const now = performance.now();
    if (now - lastCrashAt < 280) return;
    lastCrashAt = now;
    const vol = Math.max(0.18, Math.min(0.85, intensity * 0.7));

    if (buffers.crash) {
      const src = ctx.createBufferSource();
      src.buffer = buffers.crash;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(g).connect(ctx.destination);
      src.start();
      return;
    }

    // Procedural dull metallic impact fallback
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(34, ctx.currentTime + 0.18);
    g.gain.setValueAtTime(vol * 0.4, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  }

  function playShiftPop() {
    if (!ctx || !sfxEnabled) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(125, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(48, ctx.currentTime + 0.06);
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  }

  return {
    toggleSfx() {
      ensureContext();
      sfxEnabled = !sfxEnabled;
      if (sfxEnabled || musicEnabled) ctx.resume();
      else ctx.suspend();
      return sfxEnabled;
    },
    toggleMusic() {
      ensureContext();
      musicEnabled = !musicEnabled;
      if (musicGain) {
        musicGain.gain.setTargetAtTime(musicEnabled ? 0.22 : 0, ctx.currentTime, 0.2);
      }
      if (sfxEnabled || musicEnabled) ctx.resume();
      else ctx.suspend();
      return musicEnabled;
    },
    update(car, inRace) {
      if (!ctx || !car) return;
      const now = ctx.currentTime;

      if (musicGain) {
        musicGain.gain.setTargetAtTime(
          musicEnabled ? (inRace ? 0.16 : 0.24) : 0,
          now,
          0.25,
        );
      }

      if (!sfxEnabled || !inRace) {
        synthGain.gain.setTargetAtTime(0, now, 0.06);
        windGain.gain.setTargetAtTime(0, now, 0.06);
        tyreNoiseGain.gain.setTargetAtTime(0, now, 0.06);
        if (engineSampleGain) engineSampleGain.gain.setTargetAtTime(0, now, 0.06);
        if (tyreSampleGain) tyreSampleGain.gain.setTargetAtTime(0, now, 0.06);
        return;
      }

      const rpm = car.rpm || 0.18;
      const speedFrac = Math.min(1, car.v / 86);

      if (car.gear !== lastGear && car.v > 12) {
        playShiftPop();
        lastGear = car.gear;
      }
      if (car.collided > 0.25) {
        playCrash(car.collided);
      }

      // RPM-tracked twin-turbo V8 frequencies
      const baseHz = 44 + rpm * 165 + (car.boost ? 24 : 0);
      synthOsc1.frequency.setTargetAtTime(baseHz, now, 0.03);
      synthOsc2.frequency.setTargetAtTime(baseHz * 1.498, now, 0.03);
      synthSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.03);
      synthFilter.frequency.setTargetAtTime(
        360 + rpm * 1850 + (car.boost ? 700 : 0),
        now,
        0.04,
      );

      // Blend Forge realistic V8 sample with harmonic synth core
      if (engineSampleSrc && engineSampleGain) {
        const rate = 0.58 + rpm * 1.05 + (car.boost ? 0.12 : 0);
        engineSampleSrc.playbackRate.setTargetAtTime(rate, now, 0.035);
        engineFilter.frequency.setTargetAtTime(650 + rpm * 2800, now, 0.05);
        engineSampleGain.gain.setTargetAtTime(0.24 + rpm * 0.16, now, 0.05);
        synthGain.gain.setTargetAtTime(0.025 + rpm * 0.022, now, 0.05);
      } else {
        synthGain.gain.setTargetAtTime(0.055 + rpm * 0.045, now, 0.05);
      }

      // Aerodynamic wind rush scales with speed^2
      const windLevel = speedFrac * speedFrac * 0.16;
      windFilter.frequency.setTargetAtTime(240 + speedFrac * 920, now, 0.08);
      windGain.gain.setTargetAtTime(windLevel, now, 0.08);

      // Tyre squeal / off-track gravel scrub
      const slipLevel =
        car.v > 8
          ? Math.min(
              1,
              Math.max(0, (car.slip || 0) - 0.35) * 1.2 +
                (car.offTrack ? 0.35 : 0) +
                (car.braking && car.v > 35 ? 0.25 : 0),
            )
          : 0;
      if (tyreSampleGain) {
        tyreSampleGain.gain.setTargetAtTime(slipLevel * 0.28, now, 0.05);
        tyreNoiseGain.gain.setTargetAtTime(
          car.offTrack ? slipLevel * 0.09 : 0,
          now,
          0.05,
        );
      } else {
        tyreNoiseFilter.frequency.setTargetAtTime(
          car.offTrack ? 520 : 1480 + slipLevel * 320,
          now,
          0.05,
        );
        tyreNoiseGain.gain.setTargetAtTime(slipLevel * 0.085, now, 0.05);
      }
    },
  };
}
