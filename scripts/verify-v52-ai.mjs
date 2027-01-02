#!/usr/bin/env node
/**
 * Top Racing 5.2 — Phase 02 Intelligent Racing AI Verification Harness
 * Benchmarks all 5 difficulty levels, 6 driver personalities, weather adaptation,
 * non-ramming overtaking, physical reverse-and-steer recovery (zero teleports),
 * and multi-bot CPU cost.
 */
import fs from "node:fs";
import path from "node:path";
import {
  AI_PERSONALITIES,
  LEVELS,
  TRACKS,
  computeCarStats,
  finishDistance,
  getAiPersonality,
  grid,
  placeCarOnTrack,
  stepFixed,
} from "../race.js";

const OUT_DIR =
  "/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v52/ai";
fs.mkdirSync(OUT_DIR, { recursive: true });

function simulateDifficulty(levelId, trackId = "nurburgring", weather = "clear", botCount = 5) {
  const finish = finishDistance(trackId, 2);
  const cars = [];
  for (let i = 1; i <= botCount; i++) {
    const pers = getAiPersonality(i);
    cars.push(grid(i, true, { model: pers.preferredModels[0], paint: i }, trackId));
  }
  const st = { clock: 0, accum: 0 };
  const maxSpeeds = cars.map(() => 0);
  const legalCaps = cars.map((c) => computeCarStats(c.cfg).boostTopSpeed + 0.6);
  let maxSingleJump = 0;
  let stepTimes = [];

  for (let f = 0; f < 60 * 175; f++) {
    const prevPos = cars.map((c) => [c.wx, c.wz]);
    const t0 = performance.now();
    stepFixed(cars, {}, 1 / 60, st, trackId, { level: levelId, laps: 2, weather });
    stepTimes.push(performance.now() - t0);
    for (let k = 0; k < cars.length; k++) {
      const c = cars[k];
      const spd = Math.hypot(c.vx || 0, c.vz || 0);
      if (spd > maxSpeeds[k]) maxSpeeds[k] = spd;
      const jump = Math.hypot(c.wx - prevPos[k][0], c.wz - prevPos[k][1]);
      if (jump > maxSingleJump) maxSingleJump = jump;
    }
    if (cars.every((c) => c.time > 0)) break;
  }

  stepTimes.sort((a, b) => a - b);
  const avgStepMs = stepTimes.reduce((a, b) => a + b, 0) / Math.max(1, stepTimes.length);
  const p95StepMs = stepTimes[Math.floor(stepTimes.length * 0.95)] || 0;
  const finishTimes = cars.map((c) => +(c.time || 999).toFixed(2));
  const avgFinish = finishTimes.reduce((a, b) => a + b, 0) / finishTimes.length;
  const allFinished = cars.every((c) => c.time > 0 && c.d >= finish && c.bestLap > 0);
  const withinPhysicsCap = maxSpeeds.every((v, idx) => v <= legalCaps[idx]);

  return {
    levelId,
    levelName: LEVELS[levelId - 1].name,
    weather,
    botCount,
    allFinished,
    avgFinishSec: +avgFinish.toFixed(2),
    bestFinishSec: Math.min(...finishTimes),
    finishTimes,
    personalities: cars.map((c) => ({
      id: c.id,
      name: c._ai?.driverName,
      style: c._ai?.style,
      time: +(c.time || 999).toFixed(2),
      overtakes: c._ai?.overtakeCount || 0,
      recoveries: c._ai?.recoveryCount || 0,
      peakSpeedKmh: +(maxSpeeds[cars.indexOf(c)] * 3.6).toFixed(1),
    })),
    withinPhysicsCap,
    maxSingleFrameMoveM: +maxSingleJump.toFixed(2),
    avgFramePhysMs: +avgStepMs.toFixed(4),
    p95FramePhysMs: +p95StepMs.toFixed(4),
  };
}

function testOvertakeNonRamming() {
  const slowHuman = grid(0, false, { model: 0 }, "nurburgring");
  const aiRival = grid(1, true, { model: 0 }, "nurburgring");
  slowHuman.v = 18;
  aiRival.v = 56;
  placeCarOnTrack(slowHuman, "nurburgring", 135, 0, 0);
  placeCarOnTrack(aiRival, "nurburgring", 92, 0, 0);
  const st = { clock: 3.0, accum: 0 };
  let heavyHit = false;
  let passedCleanly = false;
  let maxLatOffset = 0;
  for (let f = 0; f < 60 * 5; f++) {
    stepFixed([slowHuman, aiRival], { 0: { throttle: 0.15, brake: 0, steer: 0 } }, 1 / 60, st, "nurburgring", { level: 3, freeRoam: true });
    if (aiRival.collided > 0.65) heavyHit = true;
    maxLatOffset = Math.max(maxLatOffset, Math.abs(aiRival.x));
    if (aiRival.d > slowHuman.d + 8) {
      passedCleanly = true;
      break;
    }
  }
  return {
    passedCleanly,
    heavyHit,
    maxLatOffsetM: +maxLatOffset.toFixed(2),
    overtakeCount: aiRival._ai?.overtakeCount || 0,
    pass: passedCleanly && !heavyHit,
  };
}

function testPhysicalReverseRecovery() {
  // Place bot nose-first against the right guardrail at v=0; verify real reverse gear (-1) & zero teleport!
  const bot = grid(2, true, { model: 1 }, "nurburgring");
  placeCarOnTrack(bot, "nurburgring", 35, TRACKS.nurburgring.wallHalf - 1.3, Math.PI * 0.48);
  bot.vx = 0;
  bot.vz = 0;
  bot.v = 0;
  const st = { clock: 3.0, accum: 0 };
  let engagedReverseGear = false;
  let minRevV = 0;
  let recoveredForward = false;
  let maxJump = 0;
  for (let f = 0; f < 60 * 8; f++) {
    const px = bot.wx, pz = bot.wz;
    stepFixed([bot], {}, 1 / 60, st, "nurburgring", { level: 3, freeRoam: true });
    maxJump = Math.max(maxJump, Math.hypot(bot.wx - px, bot.wz - pz));
    if (bot.gear === -1 || bot.reversing) engagedReverseGear = true;
    if (bot.vLong < minRevV) minRevV = bot.vLong;
    if (engagedReverseGear && bot.vLong > 18 && bot.d > 65) {
      recoveredForward = true;
      break;
    }
  }
  return {
    engagedReverseGear,
    minReverseSpeedMs: +minRevV.toFixed(2),
    recoveredForward,
    endD: +bot.d.toFixed(1),
    maxSingleFrameMoveM: +maxJump.toFixed(2),
    noTeleport: maxJump < 2.2,
    pass: engagedReverseGear && minRevV < -1.5 && recoveredForward && maxJump < 2.2,
  };
}

const diffResults = [];
for (let lvl = 1; lvl <= 5; lvl++) {
  diffResults.push(simulateDifficulty(lvl, "nurburgring", "clear", 5));
}

const weatherResults = [
  simulateDifficulty(3, "hakone", "clear", 3),
  simulateDifficulty(3, "hakone", "rain", 3),
  simulateDifficulty(3, "frozen", "snow", 3),
];

const overtakeTest = testOvertakeNonRamming();
const recoveryTest = testPhysicalReverseRecovery();
const cpuBench = [1, 3, 5].map((n) => {
  const r = simulateDifficulty(3, "nurburgring", "clear", n);
  return { botCount: n, avgFramePhysMs: r.avgFramePhysMs, p95FramePhysMs: r.p95FramePhysMs };
});

const monotonicDiff =
  diffResults[4].avgFinishSec < diffResults[3].avgFinishSec &&
  diffResults[3].avgFinishSec < diffResults[2].avgFinishSec &&
  diffResults[2].avgFinishSec < diffResults[1].avgFinishSec &&
  diffResults[1].avgFinishSec < diffResults[0].avgFinishSec;

const report = {
  levelCount: LEVELS.length,
  personalityCount: AI_PERSONALITIES.length,
  monotonicDifficultyScaling: monotonicDiff,
  difficulties: diffResults,
  weatherAdaptation: weatherResults.map((w) => ({
    track: w.weather === "snow" ? "frozen" : "hakone",
    weather: w.weather,
    allFinished: w.allFinished,
    avgFinishSec: w.avgFinishSec,
  })),
  overtakeTest,
  recoveryTest,
  cpuBench,
};

fs.writeFileSync(path.join(OUT_DIR, "ai-acceptance-report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  levelCount: report.levelCount,
  personalityCount: report.personalityCount,
  monotonicDifficultyScaling: report.monotonicDifficultyScaling,
  difficultyAvgFinishSec: diffResults.map((d) => `${d.levelName}: ${d.avgFinishSec}s (best ${d.bestFinishSec}s, capOk=${d.withinPhysicsCap})`),
  weatherAdaptation: report.weatherAdaptation,
  overtakeTest,
  recoveryTest,
  cpuBench,
}, null, 2));

const ok =
  LEVELS.length === 5 &&
  AI_PERSONALITIES.length === 6 &&
  monotonicDiff &&
  diffResults.every((d) => d.allFinished && d.withinPhysicsCap) &&
  weatherResults.every((w) => w.allFinished) &&
  overtakeTest.pass &&
  recoveryTest.pass;

if (!ok) process.exit(1);
