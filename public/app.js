import {
  AI_PERSONALITIES,
  BOOSTERS,
  CALIPER_COLORS,
  CHECKPOINTS_PER_LAP,
  ENGINE_BUILD,
  FINISHES,
  GRID_SIZE,
  HANDLING_PROFILES,
  LIVERIES,
  LIVERY_PATTERNS,
  RIM_COLORS,
  STANCES,
  TRACKS,
  TUNES,
  TYRES,
  VEHICLES,
  WEATHERS,
  WHEEL_STYLES,
  WINGS,
  computeCarStats,
  driftZoneAt,
  encodeCarConfig,
  getAiPersonality,
  getBooster,
  getHandlingProfile,
  getLevel,
  getLivery,
  getTrack,
  getTyre,
  getVehicle,
  getWheelStyle,
  getWristband,
  grid,
  normalizeCarConfig,
  normalizeWeather,
  order,
  placeCarOnTrack,
  sanitizeDriverName,
  sanitizeDriverNumber,
  spawnTrafficCars,
  step,
  stepFixed,
  wrapAngle,
} from "./race.js";
import { RADIO_STATIONS, createAudioEngine } from "./audio.js";

const $ = (id) => document.getElementById(id);

let capturePhotoPng,
  clearSkidMarks,
  draw,
  getPhotoState,
  getTrackMapPoints,
  resizeViewport,
  setBrakingLineVisible,
  setCollisionDebug,
  setDriverPlate,
  setGarageFocus,
  setGraphicsQuality,
  setPhotoMode,
  setShowroomOrbit,
  setStudioStageMode,
  setWeather,
  triggerBoosterPreview;

try {
  ({
    capturePhotoPng,
    clearSkidMarks,
    draw,
    getPhotoState,
    getTrackMapPoints,
    resizeViewport,
    setBrakingLineVisible,
    setCollisionDebug,
    setDriverPlate,
    setGarageFocus,
    setGraphicsQuality,
    setPhotoMode,
    setShowroomOrbit,
    setStudioStageMode,
    setWeather,
    triggerBoosterPreview,
  } = await import("./world.js"));
} catch (err) {
  $("status").textContent = "Could not start 3D graphics. Enable WebGL 2 and reload.";
  throw err;
}

const audio = createAudioEngine();
window.__TOPRACING_AUDIO__ = audio;

// =========================================================================
// SAFE PERSISTENCE & SCHEMA VALIDATION (Resilient against corrupted saves)
// =========================================================================

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return structuredClone(fallback);
    return { ...structuredClone(fallback), ...parsed };
  } catch {
    return structuredClone(fallback);
  }
}

function writeJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

function clampNum(v, lo, hi, def) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def;
}

// =========================================================================
// CAREER TOUR LADDER (12 EVENTS) & 16 ACHIEVEMENTS (Fair, Zero Pay-To-Win)
// =========================================================================

export const CAREER_EVENTS = [
  { id: "c01", tier: "Tourist", name: "Apex Shakedown", mode: "circuit", track: "nurburgring", weather: "clear", laps: 2, rivals: 3, level: 1, rewardCr: 1500, rewardXp: 250, req: null },
  { id: "c02", tier: "Tourist", name: "Sakura Touge Sprint", mode: "sprint", track: "hakone", weather: "golden", laps: 1, rivals: 3, level: 1, rewardCr: 1800, rewardXp: 300, req: "c01" },
  { id: "c03", tier: "Rookie", name: "Pacific Drift Run", mode: "drift", track: "bayside", weather: "sunset", laps: 1, rivals: 0, level: 1, rewardCr: 2200, rewardXp: 340, targetPts: 4500, req: "c02" },
  { id: "c04", tier: "Rookie", name: "Emerald Gate Attack", mode: "checkpoint", track: "derwent", weather: "overcast", laps: 2, rivals: 0, level: 2, rewardCr: 2500, rewardXp: 380, req: "c02" },
  { id: "c05", tier: "Clubman", name: "Neon Tunnel Cup", mode: "circuit", track: "tokyo", weather: "night", laps: 3, rivals: 4, level: 2, rewardCr: 3000, rewardXp: 450, req: "c03" },
  { id: "c06", tier: "Clubman", name: "Desert Mirage Rally", mode: "rally", track: "desert", weather: "golden", laps: 2, rivals: 3, level: 2, rewardCr: 3400, rewardXp: 500, req: "c04" },
  { id: "c07", tier: "Pro", name: "Alpine Snow Trial", mode: "timetrial", track: "frozen", weather: "snow", laps: 2, rivals: 0, level: 2, rewardCr: 3800, rewardXp: 560, req: "c05" },
  { id: "c08", tier: "Pro", name: "Rain Masters GP", mode: "circuit", track: "nurburgring", weather: "rain", laps: 3, rivals: 5, level: 3, rewardCr: 4400, rewardXp: 640, req: "c06" },
  { id: "c09", tier: "Apex", name: "Ghost of Sakura", mode: "ghost", track: "hakone", weather: "sunrise", laps: 2, rivals: 0, level: 4, rewardCr: 4800, rewardXp: 700, req: "c07" },
  { id: "c10", tier: "Apex", name: "Canyon Drift Masters", mode: "drift", track: "desert", weather: "sunset", laps: 2, rivals: 0, level: 4, rewardCr: 5200, rewardXp: 760, targetPts: 11000, req: "c08" },
  { id: "c11", tier: "Legend", name: "Fog Summit Sprint", mode: "sprint", track: "derwent", weather: "fog", laps: 1, rivals: 5, level: 5, rewardCr: 6500, rewardXp: 900, req: "c09" },
  { id: "c12", tier: "Legend", name: "Horizon Finale GP", mode: "circuit", track: "nurburgring", weather: "golden", laps: 3, rivals: 5, level: 5, rewardCr: 9000, rewardXp: 1200, req: "c10" },
];

export const ACHIEVEMENTS = [
  { id: "first_drive", name: "Engine Ignited", desc: "Complete your first session" },
  { id: "first_win", name: "First Checkered Flag", desc: "Win a race against rivals" },
  { id: "clean_racer", name: "Clean Sheet", desc: "Finish a race with zero hard impacts" },
  { id: "drift_5k", name: "Sideways Artist", desc: "Score 5,000+ drift points in one run" },
  { id: "drift_12k", name: "Drift King", desc: "Score 12,000+ drift points in one run" },
  { id: "explorer_offroad", name: "Beyond the Kerbs", desc: "Drive off-road across terrain" },
  { id: "all_maps", name: "World Traveler", desc: "Drive on all 7 original maps" },
  { id: "vista_finder", name: "Scenic Scout", desc: "Discover 3 scenic viewpoints" },
  { id: "ghost_chaser", name: "Shadow Beater", desc: "Complete a Ghost Race" },
  { id: "photo_snap", name: "Automotive Lens", desc: "Capture a Photo Mode PNG" },
  { id: "tuner_pro", name: "Pit Crew Chief", desc: "Save a custom Garage build preset" },
  { id: "collector_5", name: "Collector", desc: "Own 5+ vehicles in your garage" },
  { id: "manual_shift", name: "Perfect Shift", desc: "Hit a Perfect Gear Shift in Manual mode" },
  { id: "speed_380", name: "Mach Threshold", desc: "Exceed 380 km/h on track" },
  { id: "career_half", name: "Pro License", desc: "Complete 6 Career Tour events" },
  { id: "career_all", name: "Horizon Champion", desc: "Complete all 12 Career Tour events" },
];

const DEFAULT_KEYBINDS = {
  throttle: "KeyW",
  brake: "KeyS",
  left: "KeyA",
  right: "KeyD",
  handbrake: "Space",
  boost: "KeyX",
  camera: "KeyC",
  reset: "KeyR",
  reflex: "KeyF",
  photo: "KeyP",
  shiftUp: "KeyE",
  shiftDown: "KeyQ",
};

const ACTION_LABELS = {
  throttle: "Gas",
  brake: "Brake/Rev",
  left: "Steer L",
  right: "Steer R",
  handbrake: "Handbrake",
  boost: "Boost",
  camera: "Camera",
  reset: "Reset",
  reflex: "Slow-Mo",
  photo: "Photo",
  shiftUp: "Shift +",
  shiftDown: "Shift -",
};

const WEATHER_LABELS = {
  clear: "Clear Day",
  golden: "Golden Hour",
  sunrise: "Sunrise Dawn",
  sunset: "Amber Sunset",
  overcast: "Overcast",
  rain: "Rain & Puddles",
  fog: "Mountain Fog",
  night: "Night Lights",
  snow: "Alpine Snow",
};

const MODE_LABELS = {
  freeroam: "Free Roam",
  circuit: "Circuit Race",
  timetrial: "Time Trial",
  ghost: "Ghost Race",
  sprint: "Sprint Race",
  drift: "Drift Challenge",
  checkpoint: "Checkpoint",
  rally: "Rally Stage",
  multiplayer: "Multiplayer",
  custom: "Custom Race",
};

// Load & sanitize saved state
let savedGarageCfg = normalizeCarConfig(
  readJson("topracing_garage_v2", {
    model: 0,
    paint: 0,
    finish: 0,
    rim: 0,
    caliper: 0,
    wing: 0,
    tune: 0,
    stance: 1,
    wheel: 0,
    booster: 0,
    tyre: 0,
    pattern: 0,
    engineStage: 0,
    turboStage: 0,
    weightStage: 0,
    aeroKit: 0,
  }),
);
let previewCfg = normalizeCarConfig(savedGarageCfg);

const buildPresets = (() => {
  const raw = readJson("topracing_presets_v1", { slots: [null, null, null] });
  const arr = Array.isArray(raw.slots) ? raw.slots.slice(0, 3) : [null, null, null];
  while (arr.length < 3) arr.push(null);
  return arr.map((s) => (s && typeof s === "object" ? normalizeCarConfig(s) : null));
})();

const profile = readJson("topracing_profile_v1", { name: "Driver", num: "04" });
profile.name = sanitizeDriverName(profile.name);
profile.num = sanitizeDriverNumber(profile.num);

const gameOpts = readJson("topracing_opts_v4", readJson("topracing_opts_v3", {
  mode: "circuit",
  track: "nurburgring",
  weather: "clear",
  rivals: "3",
  level: 2,
  laps: 3,
  traffic: false,
  boostAllowed: true,
  autoNitro: false,
  cineSlowMo: true,
  graphics: "ultra",
  handlingProfile: "simcade",
  devTelemetry: false,
  collisionDebug: false,
  landscapeLock: true,
  hudMode: "auto",
  hudScale: 100,
  touchMode: "buttons",
  touchSize: 100,
  touchOpacity: 78,
  steerSensitivity: 100,
  handedness: "right",
  touchOffset: 10,
  tcs: "on",
  abs: "on",
  driftAssist: "on",
  steerAssist: "normal",
  trans: "auto",
  units: "kmh",
  brakingLine: false,
  textSize: 100,
  cameraShake: 75,
  deadzone: 7,
  reducedMotion: false,
  speedStreaks: true,
  colorIndependent: false,
  rumble: true,
  hudMinimap: true,
}));
gameOpts.weather = normalizeWeather(gameOpts.weather);
if (gameOpts.graphics === "battery") gameOpts.graphics = "performance";
if (!["performance", "low", "medium", "high", "ultra", "cinematic", "auto"].includes(gameOpts.graphics)) {
  gameOpts.graphics = "ultra";
}
gameOpts.textSize = [92, 100, 114].includes(Number(gameOpts.textSize)) ? Number(gameOpts.textSize) : 100;
gameOpts.cameraShake = clampNum(gameOpts.cameraShake, 0, 100, 75);
gameOpts.deadzone = clampNum(gameOpts.deadzone, 2, 25, 7);
gameOpts.touchOffset = clampNum(gameOpts.touchOffset, 0, 40, 10);
gameOpts.hudScale = clampNum(gameOpts.hudScale, 80, 120, 100);
gameOpts.touchSize = clampNum(gameOpts.touchSize, 80, 130, 100);
gameOpts.touchOpacity = clampNum(gameOpts.touchOpacity, 35, 100, 78);
gameOpts.steerSensitivity = clampNum(gameOpts.steerSensitivity, 60, 150, 100);
if (!["auto", "minimal", "compact", "standard"].includes(gameOpts.hudMode)) gameOpts.hudMode = "auto";
if (!["buttons", "pad", "wheel", "tilt"].includes(gameOpts.touchMode)) gameOpts.touchMode = "buttons";
if (!["right", "left"].includes(gameOpts.handedness)) gameOpts.handedness = "right";

const keybinds = { ...DEFAULT_KEYBINDS, ...readJson("topracing_binds_v1", DEFAULT_KEYBINDS) };

const legacyCareer = readJson("topracing_career_v1", { xp: 0, wins: 0, races: 0, bestLaps: {} });
const career = readJson("topracing_career_v2", {
  xp: clampNum(legacyCareer.xp, 0, 1e8, 0),
  credits: 4500,
  wins: clampNum(legacyCareer.wins, 0, 1e6, 0),
  races: clampNum(legacyCareer.races, 0, 1e6, 0),
  bestLaps: legacyCareer.bestLaps && typeof legacyCareer.bestLaps === "object" ? legacyCareer.bestLaps : {},
  bestDrift: {},
  unlockedCars: [0, 1, 2, 3],
  vehicleMastery: {},
  discoveredMaps: ["nurburgring"],
  discoveredVistas: [],
  achievements: [],
  careerDone: [],
});
if (!Array.isArray(career.unlockedCars)) career.unlockedCars = [0, 1, 2, 3];
if (!Array.isArray(career.discoveredMaps)) career.discoveredMaps = ["nurburgring"];
if (!Array.isArray(career.discoveredVistas)) career.discoveredVistas = [];
if (!Array.isArray(career.achievements)) career.achievements = [];
if (!Array.isArray(career.careerDone)) career.careerDone = [];

const savedGhosts = readJson("topracing_ghosts_v1", {});

// =========================================================================
// RUNTIME STATE
// =========================================================================

const rpmLedEls = [];
const rpmWrap = $("rpm-leds");
for (let i = 0; i < 16; i++) {
  const el = document.createElement("div");
  el.className = "rpm-led";
  rpmWrap.append(el);
  rpmLedEls.push(el);
}

const signaturePaintByModel = [0, 1, 2, 3, 10, 5, 8, 9, 4, 7];

let mode = "menu";
let activeTab = "race";
let activeGarageSub = "cars";
let activeGameMode = MODE_LABELS[gameOpts.mode] ? gameOpts.mode : "circuit";
let activeCareerEvent = null;

let selectedTrack = TRACKS[gameOpts.track] ? gameOpts.track : "nurburgring";
let selectedWeather = normalizeWeather(gameOpts.weather);
let selectedRivals = String(gameOpts.rivals ?? "3");
let selectedLevel = clampNum(gameOpts.level, 1, 5, 3);
let selectedLaps = clampNum(gameOpts.laps, 1, 10, 3);
let trafficEnabled = !!gameOpts.traffic;
let boostRuleEnabled = gameOpts.boostAllowed !== false;

let roomTrack = selectedTrack;
let roomMode = "race";
let roomWeather = selectedWeather;
let roomLevel = selectedLevel;
let roomMaxPlayers = 4;
let remoteJitterMs = 68;
let ewmaOneWayMs = 35;
let lastTickWallAt = 0;
let lastAckSentAt = 0;
let lastSentCtrl = { throttle: 0, brake: 0, steer: 0, boost: false, handbrake: false };
let roomReady = {};
let seatLiveries = {};
let seatConfigs = {};
let playerNames = {};
let playerNums = {};
let spectateId = null;

let cars = [];
let remoteBuffers = new Map(); // Jitter snapshot ring buffer per remote car!
let inputHistory = []; // Sequence-numbered input history for reconciliation!
let inputSeq = 0;
let me = 0;
let clock = 0;
let physicsState = { clock: 0, accum: 0 };
let ws = null;
let reconnectToken = "";
let reconnectRoomCode = "";
let reconnectAttempts = 0;
let keys = 0;
let touchBits = 0;
let touchAnalogSteer = 0;
let tiltSteerVal = 0;
const heldCodes = new Set();
let listeningBindAction = null;
let lastInputSentAt = 0;
let lastSentKey = "";
let roomCode = "";
let ids = [];
let prevFrame = 0;
let online = false;
let optionsOpen = false;
let pauseOpen = false;
let photoModeOpen = false;
let photoHideUi = false;
let photoPrevWeather = "clear";
let cameraMode = "chase";
let prevGamepadCamBtn = false;
let prevGamepadLb = false;
let prevGamepadRb = false;
let prevGamepadNavAt = 0;
let padConnectedPreviously = false;
let pendingShiftUp = false;
let pendingShiftDown = false;

// Mode-specific, Ghost & Replay buffers
let checkpointTimer = 28;
let lastCpAwarded = 0;
let sessionCollisionCount = 0;
let sessionPeakSpeedKmh = 0;
let sessionOffroadMeters = 0;
let driftMilestoneStage = 0;
let prevActiveDz = null;
let prevDzScore = 0;
let prevDzNewPb = false;
let ghostRecSamples = [];
let ghostLastRecT = -1;
let activeGhostSamples = null;
let replayFrames = [];
let replayActive = false;
let replayIdx = 0;
let replayLastRecAt = 0;

let lastCountdownNum = 4;
let skipIntro = false;
let announcedGo = false;
let announcedFinalLap = false;
let announcedOvertake = false;
let announcedRecord = false;
let prevPlayerPos = 6;
let raceAwarded = false;
let lastRumbleAt = 0;

// Solo Slow-Mo, Reflex Focus & Event Toast
let timeScale = 1.0;
let reflexEnergy = 100;
let reflexKeyHeld = false;
let touchSloMoHeld = false;
let takedownCineTimer = 0;
let takedownCooldown = 0;
let takedownDirActive = 1;
let toastTimer = 0;

// Dirty-checked DOM cache & 30 Hz minimap throttle
const domTextCache = new Map();
function setText(id, val) {
  const s = String(val);
  if (domTextCache.get(id) === s) return;
  domTextCache.set(id, s);
  const el = $(id);
  if (el) el.textContent = s;
}
let lastMinimapDrawAt = 0;
let lastDevTelDrawAt = 0;
let lastPhysMs = 0;
let lastFrameMs = 16.6;
const menuHeroCar = { ...grid(0, false, previewCfg), d: 3, x: 0.2, v: 0 };

let skillPoints = 0;
let skillMult = 1;
let skillLabel = "";
let skillIdleTimer = 0;
let sessionSkillXp = 0;

const CLOUDFLARE_WS_ORIGIN = "wss://kumori-racing.kumori-racing.workers.dev";
const CLOUDFLARE_HTTP_ORIGIN = "https://kumori-racing.kumori-racing.workers.dev";

function getWsOrigin() {
  if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
    return `ws://${location.host}`;
  }
  if (location.hostname.endsWith(".workers.dev")) {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${location.host}`;
  }
  return CLOUDFLARE_WS_ORIGIN;
}

function getHttpApiOrigin() {
  if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
    return location.origin;
  }
  if (location.hostname.endsWith(".workers.dev")) {
    return location.origin;
  }
  return CLOUDFLARE_HTTP_ORIGIN;
}

const fmtTime = (t) => {
  const s = Math.max(0, t);
  const mins = Math.floor(s / 60);
  const secs = (s % 60).toFixed(2).padStart(5, "0");
  return `${String(mins).padStart(2, "0")}:${secs}`;
};

function showEventToast(title, sub = "", duration = 2.0) {
  setText("takedown-title", title);
  setText("takedown-sub", sub);
  $("event-toast").hidden = false;
  toastTimer = Math.max(toastTimer, duration);
}

function unlockAchievement(id) {
  if (career.achievements.includes(id)) return;
  const ach = ACHIEVEMENTS.find((a) => a.id === id);
  if (!ach) return;
  career.achievements.push(id);
  career.credits += 400;
  writeJson("topracing_career_v2", career);
  updateCareerPill();
  if (mode === "race") {
    showEventToast("ACHIEVEMENT", `${ach.name} · +400 CR`, 2.4);
  }
}

// =========================================================================
// COMPACT INTERPOLATED GHOST ENGINE (10 Hz Recording -> 60-120 FPS Playback)
// =========================================================================

function buildReferenceGhost(trackId) {
  const t = getTrack(trackId);
  const refCar = grid(99, true, { model: 0, paint: 2 });
  refCar.d = 0;
  refCar.x = 0;
  const samples = [];
  for (let i = 0; i <= 60 * 35; i++) {
    const tSec = i / 60;
    if (i % 6 === 0) {
      samples.push([
        Number(tSec.toFixed(2)),
        Number(refCar.d.toFixed(2)),
        Number(refCar.x.toFixed(2)),
        Number((refCar.yawOffset || 0).toFixed(3)),
      ]);
    }
    step([refCar], {}, 1 / 60, tSec, trackId, { level: 2, laps: 1 });
    if (refCar.d >= t.length) break;
  }
  return samples;
}

function sampleGhostAt(samples, lapClock) {
  if (!samples || samples.length < 2) return null;
  const maxT = samples[samples.length - 1][0];
  const t = Math.max(0, Math.min(maxT, lapClock));
  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid][0] <= t) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = Math.max(0.001, b[0] - a[0]);
  const f = Math.max(0, Math.min(1, (t - a[0]) / span));
  return {
    d: a[1] + (b[1] - a[1]) * f,
    x: a[2] + (b[2] - a[2]) * f,
    yawOffset: a[3] + (b[3] - a[3]) * f,
  };
}

// =========================================================================
// 2D CIRCUIT SILHOUETTE & ROTATING PLAYER-UP MINIMAP
// =========================================================================

function drawStaticCircuitCanvas(canvas, trackId) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const map = getTrackMapPoints(trackId);
  const pad = Math.min(w, h) * 0.14;
  const side = Math.min(w - pad * 2, h - pad * 2);
  const ox = (w - side) * 0.5;
  const oy = (h - side) * 0.5;
  const toX = (nx) => ox + nx * side;
  const toY = (ny) => oy + ny * side;

  // Draw connected Open Asphalt Drift Plazas on circuit preview
  for (const pl of map.plazas || []) {
    ctx.save();
    ctx.translate(toX(pl.nx), toY(pl.ny));
    ctx.rotate(pl.yaw);
    ctx.fillStyle = "rgba(85, 223, 255, 0.35)";
    ctx.fillRect(-pl.rx * side, -pl.rz * side, pl.rx * 2 * side, pl.rz * 2 * side);
    ctx.restore();
  }

  ctx.beginPath();
  map.poly.forEach(([nx, ny], i) => {
    if (i === 0) ctx.moveTo(toX(nx), toY(ny));
    else ctx.lineTo(toX(nx), toY(ny));
  });
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = w > 100 ? 6.5 : 4.5;
  ctx.strokeStyle = "#222630";
  ctx.stroke();

  ctx.lineWidth = w > 100 ? 3.2 : 2.2;
  ctx.strokeStyle = "#a7abb3";
  ctx.stroke();

  // Highlight playable On-Map Drift Zones in vermilion-amber along the circuit preview!
  for (const dz of map.driftZones || []) {
    if (!dz.pts || dz.pts.length < 2) continue;
    ctx.beginPath();
    dz.pts.forEach(([nx, ny], i) => {
      if (i === 0) ctx.moveTo(toX(nx), toY(ny));
      else ctx.lineTo(toX(nx), toY(ny));
    });
    ctx.lineWidth = w > 100 ? 4.4 : 3.0;
    ctx.strokeStyle = "#ff5a3c";
    ctx.stroke();
  }

  const start = map.project(0, 0);
  ctx.save();
  ctx.translate(toX(start.nx), toY(start.ny));
  ctx.rotate(start.heading);
  ctx.fillStyle = "#f4f4f2";
  ctx.fillRect(-4, -1.5, 8, 3);
  ctx.restore();
}

function drawRotatingMinimap(canvas, trackId, activeCars, myId, ghostPt = null) {
  if (!canvas || !activeCars.length) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const map = getTrackMapPoints(trackId);
  const player = activeCars.find((c) => !c.traffic && c.id === myId) || activeCars[0];
  if (!player) return;

  const pProj =
    player._worldInit && Number.isFinite(player.wx)
      ? map.projectWorld(player.wx, player.wz, player.psi || 0)
      : map.project(player.d, player.x);
  const scale = w * 1.42;
  const anchorX = w * 0.5;
  const anchorY = h * 0.62;

  ctx.save();
  ctx.beginPath();
  ctx.rect(2, 2, w - 4, h - 4);
  ctx.clip();

  ctx.translate(anchorX, anchorY);
  ctx.rotate(-pProj.heading);
  ctx.translate(-pProj.nx * scale, -pProj.ny * scale);

  // Connected Open Asphalt Drift Plazas on rotating radar!
  for (const pl of map.plazas || []) {
    ctx.save();
    ctx.translate(pl.nx * scale, pl.ny * scale);
    ctx.rotate(pl.yaw);
    ctx.fillStyle = "#313a4a";
    ctx.fillRect(-pl.rx * scale, -pl.rz * scale, pl.rx * 2 * scale, pl.rz * 2 * scale);
    ctx.strokeStyle = "#55dfff";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-pl.rx * scale, -pl.rz * scale, pl.rx * 2 * scale, pl.rz * 2 * scale);
    ctx.restore();
  }

  ctx.beginPath();
  map.poly.forEach(([nx, ny], i) => {
    if (i === 0) ctx.moveTo(nx * scale, ny * scale);
    else ctx.lineTo(nx * scale, ny * scale);
  });
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = 11;
  ctx.strokeStyle = "#1c202a";
  ctx.stroke();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = "#a7abb3";
  ctx.stroke();

  // Highlight playable On-Map Drift Zones directly on the rotating player-up radar!
  for (const dz of map.driftZones || []) {
    if (!dz.pts || dz.pts.length < 2) continue;
    ctx.beginPath();
    dz.pts.forEach(([nx, ny], i) => {
      if (i === 0) ctx.moveTo(nx * scale, ny * scale);
      else ctx.lineTo(nx * scale, ny * scale);
    });
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = "#ff5a3c";
    ctx.stroke();
    const [ex, ey] = dz.pts[0];
    const [fx, fy] = dz.pts[dz.pts.length - 1];
    ctx.fillStyle = "#ff4938";
    ctx.beginPath();
    ctx.arc(ex * scale, ey * scale, 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(fx * scale, fy * scale, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sector checkpoint dots
  const tLen = getTrack(trackId).length;
  for (let cp = 1; cp < CHECKPOINTS_PER_LAP; cp++) {
    const cProj = map.project((cp / CHECKPOINTS_PER_LAP) * tLen, 0);
    ctx.beginPath();
    ctx.arc(cProj.nx * scale, cProj.ny * scale, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = "#55dfff";
    ctx.fill();
  }

  const st = map.project(0, 0);
  ctx.save();
  ctx.translate(st.nx * scale, st.ny * scale);
  ctx.rotate(st.heading);
  ctx.fillStyle = "#f4f4f2";
  ctx.fillRect(-6, -2.2, 12, 4.4);
  ctx.restore();

  if (ghostPt) {
    const gp = map.project(ghostPt.d, ghostPt.x);
    ctx.beginPath();
    ctx.arc(gp.nx * scale, gp.ny * scale, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = "#55dfff";
    ctx.fill();
  }

  for (const c of activeCars) {
    if (c.id === myId) continue;
    const cp =
      c._worldInit && Number.isFinite(c.wx)
        ? map.projectWorld(c.wx, c.wz, c.psi || 0)
        : map.project(c.d, c.x);
    ctx.beginPath();
    ctx.arc(cp.nx * scale, cp.ny * scale, c.traffic ? 2.8 : 4.4, 0, Math.PI * 2);
    ctx.fillStyle = c.traffic ? "#767d89" : getLivery(c.cfg?.paint ?? c.livery ?? c.id).hex;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#101114";
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.beginPath();
  ctx.moveTo(0, -8.5);
  ctx.lineTo(6.2, 6.5);
  ctx.lineTo(0, 3.2);
  ctx.lineTo(-6.2, 6.5);
  ctx.closePath();
  ctx.fillStyle = "#ff4938";
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#f4f4f2";
  ctx.stroke();
  ctx.restore();
}

// =========================================================================
// DRIVER PROFILE, CAREER LADDER, GARAGE PREVIEW / APPLY / PRESETS
// =========================================================================

$("driver-name").value = profile.name === "Driver" ? "" : profile.name;
$("driver-num").value = profile.num;
setDriverPlate(profile.num, profile.name);

function syncDriverProfile() {
  profile.name = sanitizeDriverName($("driver-name").value || "Driver");
  profile.num = sanitizeDriverNumber($("driver-num").value || "04");
  writeJson("topracing_profile_v1", profile);
  setDriverPlate(profile.num, profile.name);
  if (ws?.readyState === 1) {
    ws.send(`name:${profile.num}:${profile.name}`);
  }
}

$("driver-name").addEventListener("input", syncDriverProfile);
$("driver-num").addEventListener("change", () => {
  $("driver-num").value = sanitizeDriverNumber($("driver-num").value);
  syncDriverProfile();
});

function updateCareerPill() {
  const driverLvl = Math.floor(career.xp / 400) + 1;
  const wb = getWristband(career.xp);
  $("wristband-dot").style.background = wb.hex;
  $("career-text").textContent = `${wb.name.toUpperCase()} · LVL ${driverLvl} · ${career.credits.toLocaleString()} CR`;
}

function renderSwatchButtons(container, items, activeIdx, dotClass, onSelect) {
  container.replaceChildren();
  items.forEach((item, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = dotClass === "livery-dot" ? "livery-btn" : "";
    btn.setAttribute("aria-label", item.name);
    btn.setAttribute("aria-pressed", String(index === activeIdx));
    btn.title = item.name;
    const dot = document.createElement("span");
    dot.className = dotClass;
    dot.style.background = item.hex;
    btn.append(dot);
    btn.onclick = () => onSelect(index);
    container.append(btn);
  });
}

function renderVehiclePicker() {
  const wrap = $("model-picker");
  wrap.replaceChildren();
  VEHICLES.forEach((v, idx) => {
    const owned = career.unlockedCars.includes(idx) || v.unlockCost === 0;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `car-btn${owned ? "" : " locked"}`;
    btn.dataset.model = String(idx);
    btn.setAttribute("aria-pressed", String(previewCfg.model === idx));

    const nameEl = document.createElement("span");
    nameEl.className = "car-btn-name";
    nameEl.textContent = v.name;

    const specEl = document.createElement("span");
    specEl.className = "car-btn-spec";
    const mLvl = Math.floor((career.vehicleMastery[v.id] || 0) / 300) + 1;
    specEl.textContent = owned
      ? `${v.drivetrainType} · Mastery ${mLvl}`
      : `Unlock ${v.unlockCost.toLocaleString()} CR`;
    btn.append(nameEl, specEl);

    btn.onclick = () => {
      if (!owned && career.credits >= v.unlockCost) {
        career.credits -= v.unlockCost;
        career.unlockedCars.push(idx);
        writeJson("topracing_career_v2", career);
        if (career.unlockedCars.length >= 5) unlockAchievement("collector_5");
        updateCareerPill();
        $("status").textContent = `Unlocked ${v.name}!`;
      } else if (!owned) {
        $("status").textContent = `Previewing ${v.name} (Earn ${v.unlockCost.toLocaleString()} CR to own)`;
      }
      previewCfg = normalizeCarConfig({
        ...previewCfg,
        model: idx,
        paint: signaturePaintByModel[idx] ?? previewCfg.paint,
      });
      if (owned || career.unlockedCars.includes(idx)) {
        savedGarageCfg = normalizeCarConfig(previewCfg);
        writeJson("topracing_garage_v2", savedGarageCfg);
      }
      audio.playGarageCustomize();
      updateMenuSpecs();
    };
    wrap.append(btn);
  });
}

function renderCareerLadder() {
  const strip = $("career-event-strip");
  strip.replaceChildren();
  setText("career-progress-meta", `${career.careerDone.length} / ${CAREER_EVENTS.length} Events Completed`);
  for (const ev of CAREER_EVENTS) {
    const done = career.careerDone.includes(ev.id);
    const unlocked = !ev.req || career.careerDone.includes(ev.req);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `career-card${done ? " done" : ""}`;
    btn.disabled = !unlocked;
    const t = document.createElement("span");
    t.className = "career-card-title";
    t.textContent = `${done ? "✓ " : unlocked ? "" : "Locked · "}${ev.name}`;
    const m = document.createElement("span");
    m.className = "career-card-meta";
    m.textContent = `${ev.tier} · ${MODE_LABELS[ev.mode]} · +${ev.rewardCr.toLocaleString()} CR`;
    btn.append(t, m);
    btn.onclick = () => {
      activeCareerEvent = ev;
      activeGameMode = ev.mode;
      selectedTrack = ev.track;
      selectedWeather = ev.weather;
      selectedLaps = ev.laps;
      selectedRivals = String(ev.rivals);
      selectedLevel = ev.level;
      audio.playUiClick();
      goHome();
      startSolo();
    };
    strip.append(btn);
  }
}

function renderProfileTab() {
  const driverLvl = Math.floor(career.xp / 400) + 1;
  const wb = getWristband(career.xp);
  setText("profile-rank-meta", `${wb.name} · Lvl ${driverLvl}`);
  setText(
    "profile-discovery-meta",
    `${career.discoveredMaps.length} / ${Object.keys(TRACKS).length} Maps · ${career.discoveredVistas.length} Vistas`,
  );
  setText("profile-ach-meta", `${career.achievements.length} / ${ACHIEVEMENTS.length}`);

  const sum = $("profile-stats-summary");
  sum.replaceChildren();
  const pairs = [
    ["Credits", `${career.credits.toLocaleString()} CR`],
    ["Driver XP", career.xp.toLocaleString()],
    ["Races / Wins", `${career.races} / ${career.wins}`],
    ["Garage Owned", `${career.unlockedCars.length} / ${VEHICLES.length}`],
  ];
  for (const [k, v] of pairs) {
    const box = document.createElement("div");
    box.className = "profile-kv";
    const s = document.createElement("span");
    s.textContent = k;
    const b = document.createElement("strong");
    b.textContent = v;
    box.append(s, b);
    sum.append(box);
  }

  const recs = $("profile-records-list");
  recs.replaceChildren();
  for (const t of Object.values(TRACKS)) {
    const row = document.createElement("div");
    row.className = "rec-row";
    const n = document.createElement("span");
    n.textContent = t.name;
    const b = document.createElement("span");
    b.textContent = career.bestLaps[t.id] ? fmtTime(career.bestLaps[t.id]) : "--:--.--";
    row.append(n, b);
    recs.append(row);
  }

  const aGrid = $("achievements-grid");
  aGrid.replaceChildren();
  for (const ach of ACHIEVEMENTS) {
    const unlocked = career.achievements.includes(ach.id);
    const pill = document.createElement("div");
    pill.className = `ach-pill${unlocked ? " unlocked" : ""}`;
    pill.title = ach.desc;
    pill.textContent = `${unlocked ? "✓ " : ""}${ach.name}`;
    aGrid.append(pill);
  }
}

function renderKeybindList() {
  const wrap = $("keybind-list");
  wrap.replaceChildren();
  for (const [action, label] of Object.entries(ACTION_LABELS)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `keybind-btn${listeningBindAction === action ? " listening" : ""}`;
    const l = document.createElement("span");
    l.textContent = label;
    const k = document.createElement("strong");
    k.textContent =
      listeningBindAction === action
        ? "Press key..."
        : String(keybinds[action] || "").replace(/^Key/, "").replace(/^Arrow/, "");
    btn.append(l, k);
    btn.onclick = () => {
      listeningBindAction = action;
      renderKeybindList();
    };
    wrap.append(btn);
  }
}

function updateStatDelta(elId, diff) {
  const el = $(elId);
  if (!el) return;
  if (diff > 0) {
    el.textContent = `+${diff}`;
    el.className = "stat-delta up";
  } else if (diff < 0) {
    el.textContent = String(diff);
    el.className = "stat-delta down";
  } else {
    el.textContent = "";
    el.className = "stat-delta";
  }
}

function renderPresetMeta() {
  buildPresets.forEach((p, idx) => {
    setText(
      `preset-meta-${idx}`,
      p ? `${getVehicle(p.model).name} · ${computeCarStats(p).piClass} ${computeCarStats(p).pi}` : "Empty",
    );
  });
}

function syncAudioUi() {
  const p = audio.getPrefs();
  const sfxText = p.sfxEnabled ? "Sound On" : "Sound Off";
  $("sound").setAttribute("aria-pressed", String(p.sfxEnabled));
  $("sound").textContent = sfxText;
  $("hud-sound").textContent = p.sfxEnabled ? "Sound" : "Muted";

  const stObj = RADIO_STATIONS.find((s) => s.id === p.musicStation) || RADIO_STATIONS[0];
  const radioActive = p.musicEnabled && stObj.id !== "off";
  $("music").setAttribute("aria-pressed", String(radioActive));
  $("music").textContent = radioActive ? stObj.name : "Radio Off";
  $("hud-music").textContent = radioActive ? stObj.name : "Radio Off";

  const sliders = [
    ["opt-master", "opt-master-val", p.masterVol],
    ["opt-engine", "opt-engine-val", p.engineVol],
    ["opt-music", "opt-music-val", p.musicVol],
    ["opt-env", "opt-env-val", p.envVol],
    ["opt-effects", "opt-effects-val", p.effectsVol],
    ["opt-ui", "opt-ui-val", p.uiVol],
    ["opt-voice-vol", "opt-voice-vol-val", p.voiceVol],
  ];
  for (const [id, valId, v] of sliders) {
    const pct = Math.round((v ?? 0.8) * 100);
    $(id).value = String(pct);
    $(valId).textContent = `${pct}%`;
  }
  $("opt-voice").checked = p.voiceEnabled;
  document.querySelectorAll("[data-station]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.station === p.musicStation));
  });
}

function resolveEffectiveHudMode() {
  const pref = gameOpts.hudMode || "auto";
  if (pref === "minimal" || pref === "compact" || pref === "standard") return pref;
  return window.innerWidth <= 960 || window.innerHeight <= 520 ? "compact" : "standard";
}

function applyHudAndTouchCustomization() {
  const effHud = resolveEffectiveHudMode();
  const hudEl = $("hud");
  if (hudEl) hudEl.dataset.hudMode = effHud;
  const isTouchUi =
    window.innerWidth <= 960 ||
    window.innerHeight <= 520 ||
    (navigator.maxTouchPoints > 0 && window.matchMedia?.("(pointer: coarse)").matches);
  document.body.classList.toggle("touch-device", Boolean(isTouchUi));

  const hudScale = clampNum(gameOpts.hudScale, 80, 120, 100);
  const touchSize = clampNum(gameOpts.touchSize, 80, 130, 100);
  const touchOp = clampNum(gameOpts.touchOpacity, 35, 100, 78);
  const steerSens = clampNum(gameOpts.steerSensitivity, 60, 150, 100);
  const touchOff = clampNum(gameOpts.touchOffset, 0, 40, 10);
  const hand = gameOpts.handedness === "left" ? "left" : "right";
  const tm = gameOpts.touchMode || "buttons";

  document.documentElement.style.setProperty("--hud-scale", String(hudScale / 100));
  document.documentElement.style.setProperty("--touch-scale", String(touchSize / 100));
  document.documentElement.style.setProperty("--touch-opacity", String(touchOp / 100));
  document.documentElement.style.setProperty("--touch-offset", `${touchOff}px`);
  document.body.classList.toggle("left-handed-touch", hand === "left");

  if ($("touch-steer-pad")) $("touch-steer-pad").hidden = tm !== "pad";
  if ($("touch-steer-btns")) $("touch-steer-btns").hidden = tm !== "buttons";
  if ($("touch-steer-wheel")) $("touch-steer-wheel").hidden = tm !== "wheel";
  if ($("touch-tilt-badge")) $("touch-tilt-badge").hidden = tm !== "tilt";

  if ($("hud-mode-active-meta")) {
    $("hud-mode-active-meta").textContent =
      (gameOpts.hudMode || "auto") === "auto"
        ? `Auto (${effHud.charAt(0).toUpperCase() + effHud.slice(1)})`
        : effHud.charAt(0).toUpperCase() + effHud.slice(1);
  }
  document.querySelectorAll("#opt-hud-mode [data-hudmode]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.hudmode === (gameOpts.hudMode || "auto"))),
  );
  document.querySelectorAll("#pause-hud-mode [data-hudmode]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.hudmode === effHud)),
  );
  document.querySelectorAll("#opt-handedness [data-hand]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.hand === hand)),
  );
  if ($("opt-hud-scale")) $("opt-hud-scale").value = String(hudScale);
  if ($("opt-hud-scale-val")) $("opt-hud-scale-val").textContent = `${hudScale}%`;
  if ($("opt-touch-size")) $("opt-touch-size").value = String(touchSize);
  if ($("opt-touch-size-val")) $("opt-touch-size-val").textContent = `${touchSize}%`;
  if ($("opt-touch-opacity")) $("opt-touch-opacity").value = String(touchOp);
  if ($("opt-touch-opacity-val")) $("opt-touch-opacity-val").textContent = `${touchOp}%`;
  if ($("opt-steer-sens")) $("opt-steer-sens").value = String(steerSens);
  if ($("opt-steer-sens-val")) $("opt-steer-sens-val").textContent = `${steerSens}%`;

  // Update interactive Control-Layout Preview widget in Settings!
  const previewRow = $("tp-bottom-row");
  if (previewRow) {
    previewRow.classList.toggle("left-handed", hand === "left");
    previewRow.style.opacity = String(touchOp / 100);
    const tpSteer = $("tp-steer");
    if (tpSteer) {
      tpSteer.style.transform = `scale(${(0.75 + (touchSize - 80) * 0.005).toFixed(2)})`;
      tpSteer.innerHTML =
        tm === "pad"
          ? "<span>◀ ● ▶</span>"
          : tm === "wheel"
            ? "<span>◎ WHEEL</span>"
            : tm === "tilt"
              ? "<span>TILT</span>"
              : "<span>◀</span><span>▶</span>";
    }
    const tpPedals = previewRow.querySelector(".tp-pedals");
    if (tpPedals) tpPedals.style.transform = `scale(${(0.75 + (touchSize - 80) * 0.005).toFixed(2)})`;
  }
  if ($("touch-preview-meta")) {
    const modeName = { buttons: "Buttons", pad: "Slide Pad", wheel: "Wheel", tilt: "Tilt" }[tm] || "Buttons";
    $("touch-preview-meta").textContent = `${modeName} · ${hand === "left" ? "Left" : "Right"} · ${touchSize}%`;
  }
}

function applyTouchControlMode() {
  applyHudAndTouchCustomization();
}

function syncOptionsUi() {
  setGraphicsQuality(gameOpts.graphics);
  setBrakingLineVisible(gameOpts.brakingLine);
  setCollisionDebug(!!gameOpts.collisionDebug);
  document.documentElement.style.setProperty("--ui-scale", String((gameOpts.textSize || 100) / 100));
  document.body.classList.toggle("reduced-motion", !!gameOpts.reducedMotion);
  document.body.classList.toggle("color-independent", !!gameOpts.colorIndependent);
  $("hud-minimap-wrap").hidden = !gameOpts.hudMinimap;
  applyTouchControlMode();

  $("opt-braking-line").checked = !!gameOpts.brakingLine;
  $("opt-auto-nitro").checked = !!gameOpts.autoNitro;
  $("opt-slowmo").checked = gameOpts.cineSlowMo !== false;
  if ($("opt-telemetry")) $("opt-telemetry").checked = !!gameOpts.devTelemetry;
  if ($("opt-collision-debug")) $("opt-collision-debug").checked = !!gameOpts.collisionDebug;
  if ($("dev-telemetry")) $("dev-telemetry").hidden = !(gameOpts.devTelemetry || gameOpts.collisionDebug);
  $("opt-reduced-motion").checked = !!gameOpts.reducedMotion;
  $("opt-streaks").checked = gameOpts.speedStreaks !== false;
  $("opt-colorblind").checked = !!gameOpts.colorIndependent;
  $("opt-rumble").checked = gameOpts.rumble !== false;
  $("opt-hud-minimap").checked = gameOpts.hudMinimap !== false;

  if ($("opt-landscape-lock")) $("opt-landscape-lock").checked = gameOpts.landscapeLock !== false;
  syncFullscreenUi();

  $("opt-shake").value = String(gameOpts.cameraShake);
  $("opt-shake-val").textContent = `${gameOpts.cameraShake}%`;
  $("opt-deadzone").value = String(gameOpts.deadzone);
  $("opt-deadzone-val").textContent = (gameOpts.deadzone / 100).toFixed(2);
  $("opt-touch-offset").value = String(gameOpts.touchOffset);
  $("opt-touch-offset-val").textContent = `${gameOpts.touchOffset}px`;

  const hProf = getHandlingProfile(gameOpts.handlingProfile || "simcade");
  gameOpts.handlingProfile = hProf.id;
  document.querySelectorAll("[data-handling]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.handling === hProf.id)),
  );
  if ($("handling-rule-toggle")) {
    $("handling-rule-toggle").textContent = hProf.name;
    $("handling-rule-toggle").setAttribute("aria-pressed", String(hProf.id !== "assisted"));
  }
  document.querySelectorAll("[data-gfx]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.gfx === gameOpts.graphics)));
  document.querySelectorAll("[data-tcs]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tcs === gameOpts.tcs)));
  document.querySelectorAll("[data-abs]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.abs === gameOpts.abs)));
  document.querySelectorAll("[data-da]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.da === gameOpts.driftAssist)));
  document.querySelectorAll("[data-sa]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sa === gameOpts.steerAssist)));
  document.querySelectorAll("[data-trans]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.trans === gameOpts.trans)));
  document.querySelectorAll("[data-units]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.units === gameOpts.units)));
  document.querySelectorAll("[data-textsize]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.textsize) === gameOpts.textSize)));
  document.querySelectorAll("[data-touchmode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.touchmode === gameOpts.touchMode)));

  $("speed-unit").textContent = gameOpts.units === "mph" ? "MPH" : "KM/H";
  renderKeybindList();
}

function updateMenuSpecs() {
  const track = getTrack(selectedTrack);
  const lvl = getLevel(selectedLevel);
  const savedStats = computeCarStats(savedGarageCfg);
  const prevStats = computeCarStats(previewCfg);
  const dirtyGarage = encodeCarConfig(previewCfg) !== encodeCarConfig(savedGarageCfg);
  const previewOwned = career.unlockedCars.includes(previewCfg.model) || prevStats.veh.unlockCost === 0;

  setWeather(selectedWeather);
  $("weather-select").value = selectedWeather;
  const wLabel = WEATHER_LABELS[selectedWeather] || "Clear Day";
  const totalKm = ((track.length * selectedLaps) / 1000).toFixed(1);

  if (activeTab === "maps") {
    $("hero-car-title").textContent = track.name;
    $("hero-car-meta").textContent = `${track.seasonLabel} · ${(track.length / 1000).toFixed(2)} km · ${wLabel}`;
  } else {
    $("hero-car-title").textContent = prevStats.veh.name;
    $("hero-car-meta").textContent = `${track.name} · ${prevStats.veh.shortSpec} · ${prevStats.piClass} ${prevStats.pi} · ${prevStats.tyre.name}`;
  }

  $("dock-summary").textContent = `${MODE_LABELS[activeGameMode]} · ${wLabel} · ${selectedLaps} Laps`;
  $("rivals-meta").textContent =
    activeGameMode === "freeroam"
      ? "Open Exploration"
      : activeGameMode === "timetrial" || activeGameMode === "ghost"
        ? "Solo Hotlap"
        : selectedRivals === "0"
          ? "Solo Drive"
          : `${selectedRivals} AI Rivals`;
  $("weather-meta").textContent = wLabel;
  $("level-xp-meta").textContent = `${lvl.name} · ${lvl.xpMult.toFixed(2)}x`;
  $("laps-meta").textContent = activeGameMode === "sprint" ? `${(track.length * 0.94 / 1000).toFixed(1)} km` : `${totalKm} km`;

  $("solo").firstElementChild.textContent =
    activeGameMode === "multiplayer"
      ? "Open Multiplayer"
      : activeGameMode === "freeroam"
        ? "Drive Free Roam"
        : `Start ${MODE_LABELS[activeGameMode]}`;

  $("traffic-toggle").setAttribute("aria-pressed", String(trafficEnabled));
  $("traffic-toggle").textContent = trafficEnabled ? "Traffic: On" : "Traffic: Off";
  $("boost-rule-toggle").setAttribute("aria-pressed", String(boostRuleEnabled));
  $("boost-rule-toggle").textContent = boostRuleEnabled ? "Boost: On" : "Boost: Sim Off";

  $("map-season-label").textContent = track.seasonLabel;
  const savedBest = career.bestLaps[track.id];
  $("map-best-lap").textContent = savedBest ? `Best: ${fmtTime(savedBest)}` : "Best: --:--.--";

  // Garage live preview vs saved stat comparison
  setText("stat-pi-val", `${prevStats.piClass} ${prevStats.pi}`);
  setText("stat-speed-val", prevStats.speedScore);
  setText("stat-accel-val", prevStats.accelScore);
  setText("stat-grip-val", prevStats.gripScore);
  setText("stat-off-val", prevStats.offroadScore);
  updateStatDelta("delta-speed", prevStats.speedScore - savedStats.speedScore);
  updateStatDelta("delta-accel", prevStats.accelScore - savedStats.accelScore);
  updateStatDelta("delta-grip", prevStats.gripScore - savedStats.gripScore);
  updateStatDelta("delta-off", prevStats.offroadScore - savedStats.offroadScore);

  $("garage-apply").disabled = !dirtyGarage || !previewOwned;
  $("garage-revert").disabled = !dirtyGarage;

  setText("livery-name", getLivery(previewCfg.paint).name);
  setText("finish-meta", FINISHES[previewCfg.finish].name);
  setText("pattern-meta", LIVERY_PATTERNS[previewCfg.pattern].name);
  setText("wheel-style-meta", getWheelStyle(previewCfg.wheel).name);
  setText("tyre-meta", getTyre(previewCfg.tyre).name);
  setText("rim-meta", RIM_COLORS[previewCfg.rim].name);
  setText("caliper-meta", CALIPER_COLORS[previewCfg.caliper].name);
  setText("mass-meta", `${prevStats.massKg.toLocaleString()} kg`);
  setText("wing-meta", WINGS[previewCfg.wing].name);
  setText("stance-meta", STANCES[previewCfg.stance].name);
  setText("booster-meta", prevStats.booster.name);
  setText("booster-desc", prevStats.booster.desc);
  $("aero-kit-toggle").setAttribute("aria-pressed", String(!!previewCfg.aeroKit));
  $("aero-kit-toggle").textContent = previewCfg.aeroKit
    ? "Carbon Splitter & Skirts: On"
    : "Carbon Splitter & Skirts: Off";

  document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === activeGameMode)));
  document.querySelectorAll("[data-track]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.track === selectedTrack)));
  document.querySelectorAll("[data-rivals]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rivals === selectedRivals)));
  document.querySelectorAll("[data-level]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.level) === selectedLevel)));
  document.querySelectorAll("[data-laps]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.laps) === selectedLaps)));
  document.querySelectorAll("[data-wheel]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.wheel) === previewCfg.wheel)));
  document.querySelectorAll("[data-tyre]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.tyre) === previewCfg.tyre)));
  document.querySelectorAll("[data-booster]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.booster) === previewCfg.booster)));
  document.querySelectorAll("[data-finish]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.finish) === previewCfg.finish)));
  document.querySelectorAll("[data-pattern]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.pattern) === previewCfg.pattern)));
  document.querySelectorAll("[data-wing]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.wing) === previewCfg.wing)));
  document.querySelectorAll("[data-tune]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.tune) === previewCfg.tune)));
  document.querySelectorAll("[data-stance]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.stance) === previewCfg.stance)));
  document.querySelectorAll("[data-eng]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.eng) === previewCfg.engineStage)));
  document.querySelectorAll("[data-turbo]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.turbo) === previewCfg.turboStage)));
  document.querySelectorAll("[data-weight]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.weight) === previewCfg.weightStage)));

  renderVehiclePicker();
  renderSwatchButtons($("livery-picker"), LIVERIES, previewCfg.paint, "livery-dot", (idx) => {
    previewCfg = normalizeCarConfig({ ...previewCfg, paint: idx });
    audio.playGarageCustomize();
    updateMenuSpecs();
  });
  renderSwatchButtons($("rim-picker"), RIM_COLORS, previewCfg.rim, "mini-dot", (idx) => {
    previewCfg = normalizeCarConfig({ ...previewCfg, rim: idx });
    audio.playGarageCustomize();
    updateMenuSpecs();
  });
  renderSwatchButtons($("caliper-picker"), CALIPER_COLORS, previewCfg.caliper, "mini-dot", (idx) => {
    previewCfg = normalizeCarConfig({ ...previewCfg, caliper: idx });
    audio.playGarageCustomize();
    updateMenuSpecs();
  });
  renderPresetMeta();
  drawStaticCircuitCanvas($("race-mini-map"), selectedTrack);
  drawStaticCircuitCanvas($("map-preview"), selectedTrack);
}

function updateGarageCamera() {
  if (activeTab === "maps") {
    setGarageFocus("circuit");
  } else if (activeTab === "garage") {
    if (activeGarageSub === "wheels") setGarageFocus("wheels");
    else if (activeGarageSub === "upgrades") setGarageFocus("booster");
    else setGarageFocus("overview");
  } else {
    setGarageFocus("overview");
  }
}

function setHubTab(tabId) {
  activeTab = tabId;
  if ($("menu")) $("menu").dataset.activeTab = tabId;
  document.body.classList.remove("dock-collapsed");
  syncDockCollapseBtn();
  document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tabId)));
  ["race", "career", "garage", "maps", "multi", "profile"].forEach((id) => {
    const el = $(`view-${id}`);
    if (el) el.hidden = id !== tabId;
  });
  if (tabId === "career") renderCareerLadder();
  if (tabId === "profile") renderProfileTab();
  if (tabId === "maps") drawStaticCircuitCanvas($("map-preview"), selectedTrack);
  setStudioStageMode(mode === "menu" && tabId === "garage");
  updateMenuSpecs();
  updateGarageCamera();
}

function syncDockCollapseBtn() {
  const btn = $("dock-collapse-btn");
  if (!btn) return;
  const collapsed = document.body.classList.contains("dock-collapsed");
  btn.setAttribute("aria-expanded", String(!collapsed));
  const lbl = btn.querySelector(".dock-toggle-lbl");
  if (lbl) lbl.textContent = collapsed ? "Expand" : "View Car";
}

if ($("dock-collapse-btn")) {
  $("dock-collapse-btn").onclick = () => {
    document.body.classList.toggle("dock-collapsed");
    syncDockCollapseBtn();
    audio.playUiClick();
  };
}

function setGarageSubTab(subId) {
  activeGarageSub = subId;
  document.querySelectorAll("[data-gsub]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.gsub === subId)));
  ["cars", "paint", "wheels", "upgrades", "presets"].forEach((id) => {
    const el = $(`gsub-${id}`);
    if (el) el.hidden = id !== subId;
  });
  updateGarageCamera();
}

// =========================================================================
// UI EVENT LISTENERS (ZERO UNWIRED BUTTONS)
// =========================================================================

document.querySelectorAll("[data-tab]").forEach((b) => {
  b.onclick = () => {
    audio.playUiTab();
    setHubTab(b.dataset.tab);
  };
});

document.querySelectorAll("[data-gsub]").forEach((b) => {
  b.onclick = () => {
    audio.playUiClick();
    setGarageSubTab(b.dataset.gsub);
  };
});

document.querySelectorAll("[data-mode]").forEach((b) => {
  b.onclick = () => {
    const m = b.dataset.mode;
    if (m === "multiplayer") {
      audio.playUiTab();
      setHubTab("multi");
      return;
    }
    activeGameMode = m;
    activeCareerEvent = null;
    gameOpts.mode = m;
    if (m === "timetrial") boostRuleEnabled = false;
    else if (m === "freeroam" || m === "drift" || m === "checkpoint") boostRuleEnabled = true;
    gameOpts.boostAllowed = boostRuleEnabled;
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
    b.scrollIntoView({ behavior: gameOpts.reducedMotion ? "auto" : "smooth", block: "nearest", inline: "nearest" });
  };
});

// Horizontal wheel scrolling for the photographic mode showcase strip
const modeStripEl = $("mode-picker");
if (modeStripEl) {
  modeStripEl.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        modeStripEl.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    },
    { passive: false },
  );
}

$("quick-freeroam").onclick = () => {
  activeGameMode = "freeroam";
  activeCareerEvent = null;
  audio.playUiClick();
  goHome();
  startSolo();
};

document.querySelectorAll("[data-rivals]").forEach((b) => {
  b.onclick = () => {
    selectedRivals = b.dataset.rivals;
    gameOpts.rivals = selectedRivals;
    if (selectedRivals === "tt") activeGameMode = "timetrial";
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

$("weather-select").onchange = (e) => {
  selectedWeather = normalizeWeather(e.target.value);
  gameOpts.weather = selectedWeather;
  writeJson("topracing_opts_v4", gameOpts);
  audio.playUiClick();
  updateMenuSpecs();
};

$("traffic-toggle").onclick = () => {
  trafficEnabled = !trafficEnabled;
  gameOpts.traffic = trafficEnabled;
  writeJson("topracing_opts_v4", gameOpts);
  audio.playUiClick();
  updateMenuSpecs();
};

$("boost-rule-toggle").onclick = () => {
  boostRuleEnabled = !boostRuleEnabled;
  gameOpts.boostAllowed = boostRuleEnabled;
  writeJson("topracing_opts_v4", gameOpts);
  audio.playUiClick();
  updateMenuSpecs();
};

function applyHandlingProfile(profId) {
  const p = getHandlingProfile(profId);
  gameOpts.handlingProfile = p.id;
  gameOpts.tcs = p.tcsDefault;
  gameOpts.driftAssist = p.id === "advanced" ? "off" : "on";
  writeJson("topracing_opts_v4", gameOpts);
  syncOptionsUi();
}

if ($("handling-rule-toggle")) {
  $("handling-rule-toggle").onclick = () => {
    const idx = HANDLING_PROFILES.findIndex((p) => p.id === (gameOpts.handlingProfile || "simcade"));
    const next = HANDLING_PROFILES[(idx + 1) % HANDLING_PROFILES.length];
    applyHandlingProfile(next.id);
    audio.playUiClick();
    $("status").textContent = `Handling: ${next.name} — ${next.desc}`;
  };
}

document.querySelectorAll("[data-handling]").forEach((b) => {
  b.onclick = () => {
    applyHandlingProfile(b.dataset.handling);
    audio.playUiClick();
  };
});

document.querySelectorAll("[data-track]").forEach((b) => {
  b.onclick = () => {
    selectedTrack = b.dataset.track;
    gameOpts.track = selectedTrack;
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-level]").forEach((b) => {
  b.onclick = () => {
    selectedLevel = Number(b.dataset.level);
    gameOpts.level = selectedLevel;
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-laps]").forEach((b) => {
  b.onclick = () => {
    selectedLaps = Number(b.dataset.laps);
    gameOpts.laps = selectedLaps;
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

// Garage controls update previewCfg immediately on 3D car; Apply commits to savedGarageCfg!
const bindPreviewAttr = (selector, prop, isBoost = false) => {
  document.querySelectorAll(selector).forEach((b) => {
    b.onclick = () => {
      const val = Number(Object.values(b.dataset)[0]);
      previewCfg = normalizeCarConfig({ ...previewCfg, [prop]: val });
      if (isBoost) {
        audio.playNitroBlast(val);
        triggerBoosterPreview();
      } else {
        audio.playGarageCustomize();
      }
      updateMenuSpecs();
    };
  });
};

bindPreviewAttr("[data-wheel]", "wheel");
bindPreviewAttr("[data-tyre]", "tyre");
bindPreviewAttr("[data-booster]", "booster", true);
bindPreviewAttr("[data-finish]", "finish");
bindPreviewAttr("[data-pattern]", "pattern");
bindPreviewAttr("[data-wing]", "wing");
bindPreviewAttr("[data-tune]", "tune");
bindPreviewAttr("[data-stance]", "stance");
bindPreviewAttr("[data-eng]", "engineStage");
bindPreviewAttr("[data-turbo]", "turboStage");
bindPreviewAttr("[data-weight]", "weightStage");

$("aero-kit-toggle").onclick = () => {
  previewCfg = normalizeCarConfig({ ...previewCfg, aeroKit: previewCfg.aeroKit ? 0 : 1 });
  audio.playGarageCustomize();
  updateMenuSpecs();
};

$("garage-apply").onclick = () => {
  const owned = career.unlockedCars.includes(previewCfg.model) || getVehicle(previewCfg.model).unlockCost === 0;
  if (!owned) return;
  savedGarageCfg = normalizeCarConfig(previewCfg);
  writeJson("topracing_garage_v2", savedGarageCfg);
  audio.playGarageCustomize();
  $("status").textContent = "Garage setup applied & saved.";
  updateMenuSpecs();
};

$("garage-revert").onclick = () => {
  previewCfg = normalizeCarConfig(savedGarageCfg);
  audio.playUiClick();
  $("status").textContent = "Reverted unsaved preview changes.";
  updateMenuSpecs();
};

document.querySelectorAll("[data-save-preset]").forEach((b) => {
  b.onclick = () => {
    const idx = Number(b.dataset.savePreset);
    buildPresets[idx] = normalizeCarConfig(previewCfg);
    writeJson("topracing_presets_v1", { slots: buildPresets });
    unlockAchievement("tuner_pro");
    audio.playGarageCustomize();
    $("status").textContent = `Saved Build Slot ${String.fromCharCode(65 + idx)}.`;
    renderPresetMeta();
  };
});

document.querySelectorAll("[data-load-preset]").forEach((b) => {
  b.onclick = () => {
    const idx = Number(b.dataset.loadPreset);
    if (!buildPresets[idx]) {
      $("status").textContent = `Slot ${String.fromCharCode(65 + idx)} is empty.`;
      return;
    }
    previewCfg = normalizeCarConfig(buildPresets[idx]);
    if (career.unlockedCars.includes(previewCfg.model) || getVehicle(previewCfg.model).unlockCost === 0) {
      savedGarageCfg = normalizeCarConfig(previewCfg);
      writeJson("topracing_garage_v2", savedGarageCfg);
    }
    audio.playGarageCustomize();
    $("status").textContent = `Restored Build Slot ${String.fromCharCode(65 + idx)}.`;
    updateMenuSpecs();
  };
});

// =========================================================================
// SOLO PHOTO MODE (DISABLED IN ACTIVE MULTIPLAYER!)
// =========================================================================

function togglePhotoMode(forceState) {
  if (online && mode === "race") {
    showEventToast("PHOTO LOCKED", "Photo Mode is disabled in online multiplayer", 1.8);
    return;
  }
  const next = typeof forceState === "boolean" ? forceState : !photoModeOpen;
  photoModeOpen = next;
  photoHideUi = false;
  if (photoModeOpen) {
    photoPrevWeather = mode === "race" ? roomWeather : selectedWeather;
    $("photo-weather").value = photoPrevWeather;
    const ps = getPhotoState();
    $("photo-fov").value = String(Math.round(ps.fov));
    $("photo-exp").value = String(Math.round(ps.exposure * 100));
    $("photo-roll").value = String(Math.round(ps.roll));
    setPhotoMode(true, { yaw: 0.72, pitch: 0.16, dist: 5.4, panX: 0, panY: 0.65 });
    $("photo-bar").hidden = false;
    $("menu").hidden = true;
    $("topbar").hidden = true;
    $("stage-hero").hidden = true;
    $("orbit-hint").hidden = true;
    $("hud").hidden = true;
  } else {
    setPhotoMode(false);
    setWeather(photoPrevWeather);
    $("photo-bar").hidden = true;
    showView(mode);
  }
}

$("open-photo").onclick = $("hud-photo").onclick = () => {
  audio.playUiClick();
  togglePhotoMode(true);
};
$("photo-exit").onclick = () => {
  audio.playUiClick();
  togglePhotoMode(false);
};
$("photo-fov").oninput = (e) => setPhotoMode(true, { fov: Number(e.target.value) });
$("photo-exp").oninput = (e) => setPhotoMode(true, { exposure: Number(e.target.value) / 100 });
$("photo-roll").oninput = (e) => setPhotoMode(true, { roll: Number(e.target.value) });
$("photo-weather").onchange = (e) => setWeather(normalizeWeather(e.target.value));
$("photo-hide-ui").onclick = () => {
  photoHideUi = !photoHideUi;
  $("photo-bar").style.opacity = photoHideUi ? "0.18" : "1";
  $("photo-hide-ui").textContent = photoHideUi ? "Show UI" : "Hide UI";
};
$("photo-save").onclick = async () => {
  const prevBar = $("photo-bar").hidden;
  $("photo-bar").hidden = true;
  const ok = await capturePhotoPng(`top-racing-${selectedTrack}-${Date.now()}.png`);
  $("photo-bar").hidden = prevBar;
  if (ok) {
    unlockAchievement("photo_snap");
    audio.playSkillChime();
  }
};

// Interactive 360-deg Showroom & Photo Mode Orbit Drag + Scroll Zoom
let draggingOrbit = false;
let dragStartX = 0;
let dragStartY = 0;
let orbitYaw = 0;
let orbitPitch = 0;

window.addEventListener("pointerdown", (e) => {
  if ((mode !== "menu" && !photoModeOpen) || optionsOpen) return;
  if (e.target.closest("#menu, #topbar, #panel, #options-modal, #photo-bar")) return;
  draggingOrbit = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
});

window.addEventListener("pointermove", (e) => {
  if (!draggingOrbit) return;
  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  if (photoModeOpen) {
    const ps = getPhotoState();
    setPhotoMode(true, {
      yaw: ps.yaw - dx * 0.008,
      pitch: Math.max(-0.15, Math.min(0.85, ps.pitch + dy * 0.005)),
    });
  } else {
    orbitYaw -= dx * 0.008;
    orbitPitch = Math.max(-0.2, Math.min(0.4, orbitPitch + dy * 0.004));
    setShowroomOrbit(orbitYaw, orbitPitch);
  }
});

window.addEventListener("pointerup", () => {
  draggingOrbit = false;
});

window.addEventListener(
  "wheel",
  (e) => {
    if (!photoModeOpen) return;
    const ps = getPhotoState();
    setPhotoMode(true, { dist: Math.max(2.6, Math.min(18, ps.dist + e.deltaY * 0.005)) });
  },
  { passive: true },
);

// =========================================================================
// SETTINGS & ACCESSIBILITY HANDLERS
// =========================================================================

function updateBuildDiagnostics(serverHealth = null) {
  const el = $("build-diag-meta");
  if (!el) return;
  const hostTag = location.protocol === "file:" ? "Offline Standalone" : location.hostname;
  const srvTag = serverHealth
    ? serverHealth.netProtocol === ENGINE_BUILD.netProtocol
      ? `Server: v${serverHealth.version || "?"} (Compat OK · ${serverHealth.tracks?.length || 8} worlds)`
      : `Server: ${serverHealth.version || "legacy v2.0"} (Protocol mismatch — preview isolated)`
    : location.protocol === "file:"
      ? "Server: Offline Local"
      : "Server: Checking...";
  el.textContent = `Build ${ENGINE_BUILD.release} · Physics ${ENGINE_BUILD.physicsVersion} · Assets ${ENGINE_BUILD.assetManifest} · Host ${hostTag} · ${srvTag}`;
}

let activeOptCategory = "graphics";
function setOptionsCategory(cat) {
  activeOptCategory = cat || "graphics";
  document.querySelectorAll("#options-cat-tabs [data-optcat]").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.optcat === activeOptCategory));
  });
  document.querySelectorAll("#options-modal [data-optpanel]").forEach((panel) => {
    panel.hidden = panel.dataset.optpanel !== activeOptCategory;
  });
}

document.querySelectorAll("#options-cat-tabs [data-optcat]").forEach((btn) => {
  btn.onclick = () => {
    audio.playUiClick();
    setOptionsCategory(btn.dataset.optcat);
  };
});

function setOptionsOpen(open) {
  optionsOpen = !!open;
  listeningBindAction = null;
  $("options-backdrop").hidden = !optionsOpen;
  if (optionsOpen) {
    setOptionsCategory(activeOptCategory);
    syncAudioUi();
    syncOptionsUi();
    updateBuildDiagnostics(null);
    if (location.protocol !== "file:") {
      const healthUrl =
        location.hostname === "127.0.0.1" || location.hostname === "localhost"
          ? "/health"
          : `${API_BASE}/health`;
      fetch(healthUrl)
        .then((r) => (r.ok ? r.json() : null))
        .then((h) => { if (h) updateBuildDiagnostics(h); })
        .catch(() => updateBuildDiagnostics({ version: "unreachable", netProtocol: 0 }));
    }
  }
}

// =========================================================================
// PHASE 03: ANDROID / BROWSER FULLSCREEN, LANDSCAPE LOCK, 100dvh & PAUSE MENU
// =========================================================================

function syncDynamicViewport() {
  const vv = window.visualViewport;
  const h = Math.max(240, Math.round(vv ? vv.height : window.innerHeight));
  const w = Math.max(240, Math.round(vv ? vv.width : window.innerWidth));
  document.documentElement.style.setProperty("--vvh", `${h}px`);
  document.documentElement.style.setProperty("--vvw", `${w}px`);
  if (typeof applyHudAndTouchCustomization === "function") applyHudAndTouchCustomization();
  resizeViewport?.();
}

window.addEventListener("resize", syncDynamicViewport, { passive: true });
window.addEventListener("orientationchange", () => {
  syncDynamicViewport();
  setTimeout(syncDynamicViewport, 180);
}, { passive: true });
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", syncDynamicViewport, { passive: true });
}
syncDynamicViewport();

function isFullscreenSupported() {
  const el = document.documentElement;
  return Boolean(
    (document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
      (el.requestFullscreen || el.webkitRequestFullscreen),
  );
}

function isFullscreenActive() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function isPwaStandalone() {
  return Boolean(
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
      window.matchMedia?.("(display-mode: standalone)").matches ||
      navigator.standalone === true,
  );
}

function syncFullscreenUi() {
  const active = isFullscreenActive();
  const supported = isFullscreenSupported();
  const pwa = isPwaStandalone();

  const updateBtn = (id, onLabel, offLabel) => {
    const btn = $(id);
    if (!btn) return;
    btn.setAttribute("aria-pressed", String(active));
    const lbl = btn.querySelector(".fs-label");
    if (lbl) lbl.textContent = active ? onLabel : offLabel;
    else btn.textContent = active ? onLabel : offLabel;
  };
  updateBtn("btn-fullscreen", "Exit Full", "Fullscreen");
  updateBtn("hud-fullscreen", "Exit", "Full");
  updateBtn("pause-fullscreen", "Exit Fullscreen", "Enter Fullscreen");
  updateBtn("opt-fullscreen-btn", "Exit Fullscreen", supported ? "Enter Fullscreen" : "Fullscreen Unavailable");

  const meta = $("fullscreen-status-meta");
  if (meta) {
    meta.textContent = active
      ? "Browser Fullscreen Active"
      : pwa
        ? "Installed PWA Standalone"
        : supported
          ? "Windowed · Supported"
          : "Unavailable (Use Add to Home Screen)";
  }
}

async function toggleFullscreen() {
  audio.playUiClick();
  if (!isFullscreenSupported()) {
    const msg = isPwaStandalone()
      ? "Running in Installed PWA mode"
      : "Fullscreen API unavailable in this browser — rotate to landscape or Add to Home Screen.";
    $("status").textContent = msg;
    if (mode === "race") showEventToast("FULLSCREEN FALLBACK", "Rotate device or Add to Home Screen", 2.8);
    syncFullscreenUi();
    return false;
  }
  try {
    if (isFullscreenActive()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFn) await exitFn.call(document);
      try { screen.orientation?.unlock?.(); } catch {}
    } else {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: "hide" }).catch(() => el.requestFullscreen());
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
      if (gameOpts.landscapeLock !== false && screen.orientation?.lock) {
        try { await screen.orientation.lock("landscape"); } catch {}
      }
    }
  } catch (err) {
    const note = "Fullscreen request blocked by browser — tap again or rotate to landscape.";
    $("status").textContent = note;
    if (mode === "race") showEventToast("FULLSCREEN", "Blocked by browser policy", 2.2);
  }
  syncFullscreenUi();
  syncDynamicViewport();
  return isFullscreenActive();
}

const onFullscreenChanged = () => {
  if (!isFullscreenActive()) {
    try { screen.orientation?.unlock?.(); } catch {}
  }
  clearAllInputs();
  syncFullscreenUi();
  syncDynamicViewport();
};
document.addEventListener("fullscreenchange", onFullscreenChanged);
document.addEventListener("webkitfullscreenchange", onFullscreenChanged);
document.addEventListener("fullscreenerror", () => {
  $("status").textContent = "Browser declined fullscreen request.";
  syncFullscreenUi();
});

function setPauseOpen(open) {
  if (open && mode !== "race") return;
  pauseOpen = !!open;
  if ($("pause-backdrop")) $("pause-backdrop").hidden = !pauseOpen;
  if (pauseOpen) {
    clearAllInputs();
    if ($("pause-restart")) $("pause-restart").hidden = online;
    if ($("pause-photo")) $("pause-photo").hidden = online;
    if ($("pause-sub")) {
      $("pause-sub").textContent = online
        ? "Online race remains live while menu is open"
        : "Race paused cleanly — adjust display, HUD or settings";
    }
    syncFullscreenUi();
  }
}

if ($("btn-fullscreen")) $("btn-fullscreen").onclick = () => toggleFullscreen();
if ($("hud-fullscreen")) $("hud-fullscreen").onclick = () => toggleFullscreen();
if ($("pause-fullscreen")) $("pause-fullscreen").onclick = () => toggleFullscreen();
if ($("opt-fullscreen-btn")) $("opt-fullscreen-btn").onclick = () => toggleFullscreen();

if ($("hud-pause")) $("hud-pause").onclick = () => { audio.playUiClick(); setPauseOpen(true); };
if ($("pause-resume")) $("pause-resume").onclick = () => { audio.playUiClick(); setPauseOpen(false); };
if ($("pause-backdrop")) $("pause-backdrop").onclick = (e) => { if (e.target === $("pause-backdrop")) setPauseOpen(false); };
if ($("pause-camera")) $("pause-camera").onclick = () => { cycleCamera(); };
if ($("pause-options")) $("pause-options").onclick = () => { audio.playUiClick(); setPauseOpen(false); setOptionsOpen(true); };
if ($("pause-photo")) $("pause-photo").onclick = () => { setPauseOpen(false); togglePhotoMode(true); };
if ($("pause-restart")) $("pause-restart").onclick = () => { audio.playUiClick(); setPauseOpen(false); startSolo(); };
if ($("pause-quit")) $("pause-quit").onclick = () => { audio.playUiClick(); setPauseOpen(false); goHome(); };

// Register safe network-first versioned Service Worker (never traps stale builds!)
if (
  "serviceWorker" in navigator &&
  (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

$("open-options").onclick = $("hud-options").onclick = () => {
  audio.playUiClick();
  setOptionsOpen(true);
};
$("close-options").onclick = () => {
  audio.playUiClick();
  setOptionsOpen(false);
};
$("options-backdrop").onclick = (e) => {
  if (e.target === $("options-backdrop")) setOptionsOpen(false);
};

const bindAudioSlider = (id, key) => {
  $(id).oninput = (e) => {
    audio.setPrefs({ [key]: Number(e.target.value) / 100 });
    syncAudioUi();
  };
};
bindAudioSlider("opt-master", "masterVol");
bindAudioSlider("opt-engine", "engineVol");
bindAudioSlider("opt-music", "musicVol");
bindAudioSlider("opt-env", "envVol");
bindAudioSlider("opt-effects", "effectsVol");
bindAudioSlider("opt-ui", "uiVol");
bindAudioSlider("opt-voice-vol", "voiceVol");

document.querySelectorAll("[data-station]").forEach((b) => {
  b.onclick = () => {
    audio.setPrefs({ musicStation: b.dataset.station });
    audio.playUiClick();
    syncAudioUi();
    const info = audio.getCurrentTrackInfo();
    if (info) {
      $("status").textContent = info.playing ? `Radio: ${info.stationName} · ${info.trackTitle}` : "Radio Off";
    }
  };
});
$("opt-voice").onchange = (e) => {
  audio.setPrefs({ voiceEnabled: e.target.checked });
  audio.playUiClick();
  syncAudioUi();
};

const bindOptGroup = (sel, key, asNum = false) => {
  document.querySelectorAll(sel).forEach((b) => {
    b.onclick = async () => {
      const raw = Object.values(b.dataset)[0];
      gameOpts[key] = asNum ? Number(raw) : raw;
      writeJson("topracing_opts_v4", gameOpts);
      audio.playUiClick();
      syncOptionsUi();
      if (key === "touchMode" && raw === "tilt") {
        let sensorNotice = "";
        if (typeof window.DeviceOrientationEvent === "undefined") {
          sensorNotice = "Tilt steering requires a device motion sensor — Buttons or Slide Pad work on all devices.";
        } else if (typeof DeviceOrientationEvent.requestPermission === "function") {
          try {
            const perm = await DeviceOrientationEvent.requestPermission();
            if (perm !== "granted") {
              sensorNotice = "Motion sensor permission denied — switch to Buttons or Slide Pad if steering does not respond.";
            }
          } catch {
            sensorNotice = "Tilt sensor unavailable in this browser context — Buttons or Slide Pad remain available.";
          }
        } else if (!("ontouchstart" in window || navigator.maxTouchPoints > 0)) {
          sensorNotice = "Tilt steering enabled (requires mobile gyroscope; Buttons/Pad recommended on desktop).";
        }
        if (sensorNotice) {
          $("status").textContent = sensorNotice;
          if (mode === "race") showEventToast("TILT STEERING", "Requires mobile motion sensor", 2.4);
        }
      }
    };
  });
};
bindOptGroup("[data-gfx]", "graphics");
bindOptGroup("[data-tcs]", "tcs");
bindOptGroup("[data-abs]", "abs");
bindOptGroup("[data-da]", "driftAssist");
bindOptGroup("[data-sa]", "steerAssist");
bindOptGroup("[data-trans]", "trans");
bindOptGroup("[data-units]", "units");
bindOptGroup("[data-textsize]", "textSize", true);
bindOptGroup("[data-touchmode]", "touchMode");

const bindOptCheck = (id, key) => {
  $(id).onchange = (e) => {
    gameOpts[key] = e.target.checked;
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
};
bindOptCheck("opt-braking-line", "brakingLine");
bindOptCheck("opt-auto-nitro", "autoNitro");
bindOptCheck("opt-slowmo", "cineSlowMo");
if ($("opt-telemetry")) bindOptCheck("opt-telemetry", "devTelemetry");
if ($("opt-collision-debug")) bindOptCheck("opt-collision-debug", "collisionDebug");
if ($("opt-landscape-lock")) bindOptCheck("opt-landscape-lock", "landscapeLock");
bindOptCheck("opt-reduced-motion", "reducedMotion");
bindOptCheck("opt-streaks", "speedStreaks");
bindOptCheck("opt-colorblind", "colorIndependent");
bindOptCheck("opt-rumble", "rumble");
bindOptCheck("opt-hud-minimap", "hudMinimap");

$("opt-shake").oninput = (e) => {
  gameOpts.cameraShake = Number(e.target.value);
  writeJson("topracing_opts_v4", gameOpts);
  syncOptionsUi();
};
$("opt-deadzone").oninput = (e) => {
  gameOpts.deadzone = Number(e.target.value);
  writeJson("topracing_opts_v4", gameOpts);
  syncOptionsUi();
};
$("opt-touch-offset").oninput = (e) => {
  gameOpts.touchOffset = Number(e.target.value);
  writeJson("topracing_opts_v4", gameOpts);
  syncOptionsUi();
};

if ($("opt-hud-scale")) {
  $("opt-hud-scale").oninput = (e) => {
    gameOpts.hudScale = Number(e.target.value);
    writeJson("topracing_opts_v4", gameOpts);
    syncOptionsUi();
  };
}
if ($("opt-touch-size")) {
  $("opt-touch-size").oninput = (e) => {
    gameOpts.touchSize = Number(e.target.value);
    writeJson("topracing_opts_v4", gameOpts);
    syncOptionsUi();
  };
}
if ($("opt-touch-opacity")) {
  $("opt-touch-opacity").oninput = (e) => {
    gameOpts.touchOpacity = Number(e.target.value);
    writeJson("topracing_opts_v4", gameOpts);
    syncOptionsUi();
  };
}
if ($("opt-steer-sens")) {
  $("opt-steer-sens").oninput = (e) => {
    gameOpts.steerSensitivity = Number(e.target.value);
    writeJson("topracing_opts_v4", gameOpts);
    syncOptionsUi();
  };
}

document.querySelectorAll("[data-hudmode]").forEach((b) => {
  b.onclick = () => {
    gameOpts.hudMode = b.dataset.hudmode;
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});

document.querySelectorAll("#opt-handedness [data-hand]").forEach((b) => {
  b.onclick = () => {
    gameOpts.handedness = b.dataset.hand === "left" ? "left" : "right";
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});

if ($("reset-touch-controls")) {
  $("reset-touch-controls").onclick = () => {
    gameOpts.hudMode = "auto";
    gameOpts.hudScale = 100;
    gameOpts.touchMode = "buttons";
    gameOpts.touchSize = 100;
    gameOpts.touchOpacity = 78;
    gameOpts.steerSensitivity = 100;
    gameOpts.handedness = "right";
    gameOpts.touchOffset = 10;
    writeJson("topracing_opts_v4", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
}
$("reset-binds").onclick = () => {
  Object.assign(keybinds, DEFAULT_KEYBINDS);
  writeJson("topracing_binds_v1", keybinds);
  listeningBindAction = null;
  audio.playUiClick();
  renderKeybindList();
};

window.addEventListener("deviceorientation", (ev) => {
  if (gameOpts.touchMode !== "tilt") {
    tiltSteerVal = 0;
    return;
  }
  const tilt = Math.abs(window.orientation || 0) === 90 ? ev.beta || 0 : ev.gamma || 0;
  const norm = Math.max(-1, Math.min(1, tilt / 28));
  tiltSteerVal = Math.abs(norm) < 0.08 ? 0 : norm;
});

// =========================================================================
// VIEW ROUTING, 10 GAME MODES, REPLAY & AUTHORITATIVE MULTIPLAYER
// =========================================================================

function showView(nextMode) {
  mode = nextMode;
  $("menu").hidden = nextMode !== "menu";
  $("stage-hero").hidden = nextMode !== "menu";
  $("orbit-hint").hidden = nextMode !== "menu";
  $("hud").hidden = nextMode !== "race";
  $("panel").hidden = nextMode !== "lobby" && nextMode !== "results";
  $("shade").hidden = nextMode === "race";
  $("topbar").hidden = nextMode === "race";
  setStudioStageMode(nextMode === "menu" && activeTab === "garage");
}

function goHome(note = "") {
  if (photoModeOpen) togglePhotoMode(false);
  replayActive = false;
  if (ws) {
    ws.onclose = null;
    ws.onmessage = null;
    ws.close();
    ws = null;
  }
  online = false;
  me = 0;
  spectateId = null;
  heldCodes.clear();
  touchBits = 0;
  touchAnalogSteer = 0;
  keys = 0;
  ids = [];
  remoteBuffers.clear();
  inputHistory = [];
  roomReady = {};
  seatLiveries = {};
  seatConfigs = {};
  playerNames = {};
  playerNums = {};
  setPauseOpen(false);
  setOptionsOpen(false);
  showView("menu");
  updateCareerPill();
  updateMenuSpecs();
  updateGarageCamera();
  $("status").textContent = note;
}

function bankSkillChain(playAudio = true) {
  if (skillPoints >= 100) {
    sessionSkillXp += Math.round(skillPoints * skillMult * 0.06);
    if (playAudio) audio.playSkillChime();
  }
  skillPoints = 0;
  skillMult = 1;
  skillLabel = "";
  skillIdleTimer = 0;
  $("skill-feed").hidden = true;
}

function awardRaceResults(activeTrackId, activeLevel) {
  if (raceAwarded) return "";
  raceAwarded = true;
  bankSkillChain(false);

  const standings = order(cars);
  const playerCar = cars.find((v) => !v.traffic && v.id === me) || standings[0];
  if (!playerCar) return "";
  const pos = Math.max(1, standings.indexOf(playerCar) + 1);
  const lvl = getLevel(activeLevel);

  // Save valid ghost lap if faster than previous PB
  if (
    !online &&
    (activeGameMode === "timetrial" || activeGameMode === "ghost") &&
    playerCar.bestLap > 0 &&
    ghostRecSamples.length > 15
  ) {
    const prevBest = career.bestLaps[activeTrackId];
    if (!prevBest || playerCar.bestLap <= prevBest) {
      savedGhosts[activeTrackId] = ghostRecSamples.slice(0, 1200);
      writeJson("topracing_ghosts_v1", savedGhosts);
    }
  }

  let baseXp =
    standings.length <= 1 ? 180 : pos === 1 ? 300 : pos === 2 ? 210 : pos === 3 ? 150 : 90;
  let earnedCr =
    standings.length <= 1 ? 650 : pos === 1 ? 1200 : pos === 2 ? 850 : pos === 3 ? 600 : 350;
  const cleanBonus = sessionCollisionCount === 0 && clock > 8 ? 250 : 0;
  const driftPts = Math.round(playerCar.driftScore || 0);

  let careerNote = "";
  if (activeCareerEvent) {
    const passed =
      activeCareerEvent.mode === "drift"
        ? driftPts >= (activeCareerEvent.targetPts || 4000)
        : standings.length <= 1 || pos <= 3;
    if (passed) {
      if (!career.careerDone.includes(activeCareerEvent.id)) {
        career.careerDone.push(activeCareerEvent.id);
      }
      baseXp += activeCareerEvent.rewardXp;
      earnedCr += activeCareerEvent.rewardCr;
      careerNote = ` · Event Cleared!`;
    }
  }

  const earnedXp = Math.round(baseXp * lvl.xpMult) + sessionSkillXp + (cleanBonus ? 120 : 0);
  career.xp += earnedXp;
  career.credits += earnedCr + cleanBonus;
  career.races += 1;
  if (pos === 1 && standings.length > 1) career.wins += 1;

  const vehId = getVehicle(playerCar.cfg?.model || 0).id;
  career.vehicleMastery[vehId] = (career.vehicleMastery[vehId] || 0) + earnedXp;

  if (playerCar.bestLap > 0) {
    const prev = career.bestLaps[activeTrackId];
    if (!prev || playerCar.bestLap < prev) career.bestLaps[activeTrackId] = playerCar.bestLap;
  }
  if (driftPts > (career.bestDrift[activeTrackId] || 0)) {
    career.bestDrift[activeTrackId] = driftPts;
  }

  // Unlock fair achievements
  unlockAchievement("first_drive");
  if (pos === 1 && standings.length > 1) unlockAchievement("first_win");
  if (cleanBonus > 0) unlockAchievement("clean_racer");
  if (driftPts >= 5000) unlockAchievement("drift_5k");
  if (driftPts >= 12000) unlockAchievement("drift_12k");
  if (sessionOffroadMeters > 60) unlockAchievement("explorer_offroad");
  if (career.discoveredMaps.length >= Object.keys(TRACKS).length) unlockAchievement("all_maps");
  if (career.discoveredVistas.length >= 3) unlockAchievement("vista_finder");
  if (activeGameMode === "ghost") unlockAchievement("ghost_chaser");
  if (sessionPeakSpeedKmh >= 380) unlockAchievement("speed_380");
  if (career.careerDone.length >= 6) unlockAchievement("career_half");
  if (career.careerDone.length >= CAREER_EVENTS.length) unlockAchievement("career_all");

  writeJson("topracing_career_v2", career);
  updateCareerPill();

  audio.playFinishFanfare(pos === 1);
  if (pos === 1) audio.playVoice("win");

  const wb = getWristband(career.xp);
  return `P${pos} Finish · +${earnedXp} XP · +${(earnedCr + cleanBonus).toLocaleString()} CR${cleanBonus ? " (Clean)" : ""}${careerNote} · ${wb.name}`;
}

function renderPanel(isResults) {
  showView(isResults ? "results" : "lobby");
  const activeTrackId = online ? roomTrack : selectedTrack;
  const activeWeather = online ? roomWeather : selectedWeather;
  const activeLevel = online ? roomLevel : selectedLevel;
  const track = getTrack(activeTrackId);
  const isHost = !online || ids[0] === me;

  $("panel-title").textContent = isResults ? "CLASSIFICATION" : `ROOM ${roomCode}`;
  $("panel-sub").textContent = isResults
    ? `${track.name} · ${WEATHER_LABELS[activeWeather] || "Clear"} · ${MODE_LABELS[activeGameMode]}`
    : `${track.name} · ${roomMode === "freeroam" ? "Convoy Free Roam" : "Circuit Race"} · ${ids.length} of ${roomMaxPlayers} human drivers · Zero AI bots`;

  $("copy").hidden = !online;
  $("copy").textContent = "Copy Invite Link";
  $("ready-btn").hidden = !online || isResults;
  if (online && !isResults) {
    const amReady = !!roomReady[me];
    $("ready-btn").textContent = amReady ? "Ready ✓" : "Set Ready";
    $("ready-btn").setAttribute("aria-pressed", String(amReady));
  }

  $("watch-replay").hidden = online || !isResults || replayFrames.length < 15;

  const xpBanner = $("xp-banner");
  if (isResults) {
    const msg = awardRaceResults(activeTrackId, activeLevel);
    if (msg) {
      xpBanner.textContent = msg;
      xpBanner.hidden = false;
    }
  } else {
    xpBanner.hidden = true;
  }

  $("lobby-config").hidden = !online || isResults;
  if (online && !isResults) {
    $("lobby-track-role").textContent = isHost ? "Host controls" : "Set by host";
    document.querySelectorAll("[data-lobby-track]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.lobbyTrack === roomTrack));
      btn.disabled = !isHost;
    });
    $("lobby-weather-name").textContent = `${WEATHER_LABELS[roomWeather] || "Clear"} · ${roomMaxPlayers}P Max`;
    document.querySelectorAll("[data-lobby-weather]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.lobbyWeather === roomWeather));
      btn.disabled = !isHost;
    });
    document.querySelectorAll("[data-lobby-seats]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.lobbySeats) === roomMaxPlayers));
      btn.disabled = !isHost;
    });
    document.querySelectorAll("[data-lobby-mode]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.lobbyMode === roomMode));
      btn.disabled = !isHost;
    });
  }

  const canStart = !online || (isHost && ids.length >= 1);
  $("start").disabled = !canStart;
  $("start").textContent = !online
    ? "Drive Again"
    : !isHost
      ? "Waiting for Host"
      : isResults
        ? "Rematch"
        : roomMode === "freeroam"
          ? "Launch Convoy"
          : "Launch Race";

  $("list").replaceChildren();
  const rows = isResults
    ? order(cars)
    : ids.map((id, idx) => ({
        id,
        bot: false,
        cfg: seatConfigs[id] || normalizeCarConfig(seatLiveries[id] ?? id),
        livery: seatConfigs[id]?.paint ?? seatLiveries[id] ?? id % LIVERIES.length,
        isHost: idx === 0,
        ready: !!roomReady[id],
      }));
  const winnerTime = isResults && rows[0]?.time ? rows[0].time : 0;

  rows.forEach((entry, idx) => {
    const row = document.createElement("div");
    row.className = "driver-row";
    row.setAttribute("role", "listitem");

    const cfg = normalizeCarConfig(entry.cfg ?? entry.livery ?? entry.id);
    const liv = getLivery(cfg.paint);
    const veh = getVehicle(cfg.model);
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = liv.hex;

    const main = document.createElement("div");
    main.className = "driver-main";

    const name = document.createElement("span");
    name.className = "driver-name";
    const numStr =
      entry.id === me
        ? `#${profile.num}`
        : playerNums[entry.id]
          ? `#${playerNums[entry.id]}`
          : `#0${entry.id + 1}`;
    const label =
      entry.id === me
        ? `${numStr} ${profile.name} (You)`
        : entry.bot
          ? `${numStr} ${getAiPersonality(entry.id).name} · ${getAiPersonality(entry.id).style}`
          : `${numStr} ${playerNames[entry.id] || `Driver ${entry.id + 1}`}`;
    name.textContent = isResults ? `P${idx + 1}  ${label}` : label;

    const sub = document.createElement("span");
    sub.className = "driver-sub";
    sub.textContent =
      isResults && activeGameMode === "drift"
        ? `${veh.name} · Drift Score ${Math.round(entry.driftScore || 0).toLocaleString()}`
        : isResults && entry.bestLap
          ? `${veh.name} · Best ${fmtTime(entry.bestLap)}`
          : `${veh.name} · ${getTyre(cfg.tyre).name} · ${getBooster(cfg.booster).name}`;
    main.append(name, sub);

    const badge = document.createElement("span");
    badge.className = "driver-badge";
    if (isResults) {
      if (activeGameMode === "drift") {
        badge.textContent = `${Math.round(entry.driftScore || 0).toLocaleString()} PTS`;
      } else if (entry.time) {
        badge.textContent =
          idx === 0 || !winnerTime
            ? fmtTime(entry.time)
            : `+${(entry.time - winnerTime).toFixed(2)}s`;
      } else {
        badge.textContent = `LAP ${entry.lap}`;
      }
    } else {
      badge.textContent = entry.isHost ? (entry.ready ? "HOST · READY" : "HOST") : entry.ready ? "READY ✓" : "WAITING";
    }

    row.append(swatch, main, badge);
    $("list").append(row);
  });
}

function resetRaceTriggers() {
  lastCountdownNum = 4;
  skipIntro = false;
  announcedGo = false;
  announcedFinalLap = false;
  announcedOvertake = false;
  announcedRecord = false;
  prevPlayerPos = 6;
  raceAwarded = false;
  pendingShiftUp = false;
  pendingShiftDown = false;
  skillPoints = 0;
  skillMult = 1;
  skillLabel = "";
  skillIdleTimer = 0;
  sessionSkillXp = 0;
  sessionCollisionCount = 0;
  sessionPeakSpeedKmh = 0;
  sessionOffroadMeters = 0;
  driftMilestoneStage = 0;
  prevActiveDz = null;
  prevDzScore = 0;
  prevDzNewPb = false;
  checkpointTimer = 28;
  lastCpAwarded = 0;
  ghostRecSamples = [];
  ghostLastRecT = -1;
  replayFrames = [];
  replayActive = false;
  replayIdx = 0;
  timeScale = 1.0;
  reflexEnergy = 100;
  reflexKeyHeld = false;
  touchSloMoHeld = false;
  takedownCineTimer = 0;
  takedownCooldown = 0;
  toastTimer = 0;
  $("skill-feed").hidden = true;
  $("event-toast").hidden = true;
  $("mode-objective").hidden = true;
  if ($("skip-intro")) $("skip-intro").hidden = true;
  $("cine-bars").classList.remove("active");
}

function skipRaceIntro() {
  skipIntro = true;
  if ($("skip-intro")) $("skip-intro").hidden = true;
  if (!online && clock < -0.35) {
    clock = -0.35;
    physicsState.clock = -0.35;
  }
}

function startSolo() {
  if (activeGameMode === "multiplayer") {
    setHubTab("multi");
    return;
  }
  me = 0;
  online = false;
  spectateId = null;
  roomTrack = selectedTrack;
  roomWeather = selectedWeather;
  roomLevel = selectedLevel;

  if (!career.discoveredMaps.includes(selectedTrack)) {
    career.discoveredMaps.push(selectedTrack);
    writeJson("topracing_career_v2", career);
  }

  clearSkidMarks();
  resetRaceTriggers();
  setWeather(selectedWeather);

  // Configure AI grid cleanly per game mode
  let aiCount = 0;
  if (activeGameMode === "circuit" || activeGameMode === "sprint" || activeGameMode === "rally" || activeGameMode === "custom") {
    aiCount = selectedRivals === "0" || selectedRivals === "tt" ? 0 : clampNum(selectedRivals, 0, 5, 3);
    if (activeGameMode === "circuit" && aiCount === 0 && !activeCareerEvent) aiCount = 3;
  }

  activeGhostSamples =
    activeGameMode === "ghost" || activeGameMode === "timetrial"
      ? savedGhosts[selectedTrack] || buildReferenceGhost(selectedTrack)
      : null;

  const otherPaints = LIVERIES.map((_, i) => i).filter((i) => i !== savedGarageCfg.paint);
  cars = [grid(0, false, savedGarageCfg)];
  for (let id = 1; id <= aiCount; id++) {
    const pers = getAiPersonality(id);
    const modelPick = pers.preferredModels[(id + selectedLevel) % pers.preferredModels.length] % VEHICLES.length;
    cars.push(
      grid(id, true, {
        model: modelPick,
        paint: otherPaints[(id - 1) % otherPaints.length],
        finish: id % 3 === 0 ? 1 : 0,
        rim: id % RIM_COLORS.length,
        caliper: id % CALIPER_COLORS.length,
        wing: id % WINGS.length,
        tune: pers.id === "technical" || pers.id === "precision" ? 1 : pers.id === "aggressive" ? 2 : 0,
        stance: activeGameMode === "rally" ? 2 : 1,
        wheel: id % WHEEL_STYLES.length,
        booster: id % BOOSTERS.length,
        tyre: activeGameMode === "rally" ? 3 : selectedWeather === "rain" ? 2 : 0,
      }),
    );
  }
  if (trafficEnabled && (activeGameMode === "freeroam" || activeGameMode === "custom")) {
    cars.push(...spawnTrafficCars(selectedTrack, 6));
  }

  clock = activeGameMode === "freeroam" ? 0.1 : -3;
  physicsState = { clock, accum: 0 };
  const practiceOn = !online && (activeGameMode === "freeroam" || activeGameMode === "drift");
  if ($("hud-practice-restart")) $("hud-practice-restart").hidden = !practiceOn;
  if ($("hud-car-swap")) $("hud-car-swap").hidden = !practiceOn;
  showView("race");
  if (activeGameMode !== "freeroam") audio.playVoice("grid");
}

function swapPracticeVehicleLive() {
  if (online || mode !== "race" || (activeGameMode !== "freeroam" && activeGameMode !== "drift")) return;
  const meCar = cars.find((v) => !v.traffic && v.id === me);
  if (!meCar) return;
  const nextModel = ((meCar.cfg?.model || 0) + 1) % VEHICLES.length;
  const nextCfg = normalizeCarConfig({
    ...savedGarageCfg,
    model: nextModel,
    paint: signaturePaintByModel[nextModel] ?? savedGarageCfg.paint,
  });
  meCar.cfg = nextCfg;
  meCar.livery = nextCfg.paint;
  savedGarageCfg = normalizeCarConfig(nextCfg);
  previewCfg = normalizeCarConfig(nextCfg);
  const veh = getVehicle(nextModel);
  audio.playGarageCustomize();
  showEventToast("VEHICLE SWAPPED", `${veh.name} · ${veh.shortSpec}`, 1.8);
}

if ($("hud-practice-restart")) {
  $("hud-practice-restart").onclick = () => {
    if (online || mode !== "race") return;
    audio.playUiClick();
    startSolo();
  };
}
if ($("hud-car-swap")) {
  $("hud-car-swap").onclick = () => swapPracticeVehicleLive();
}

// =========================================================================
// PHASE 06: AUTHORITATIVE MULTIPLAYER (MATCHMAKING, RECONCILIATION, RECONNECT)
// =========================================================================

function applyCompactTick(data) {
  const srvTime = data.t;
  const nowMs = performance.now();
  // Adaptive EWMA jitter tracker (clamped 55..110 ms) for smooth Hermite remote playback
  if (lastTickWallAt > 0) {
    const gap = Math.abs((nowMs - lastTickWallAt) - 50);
    remoteJitterMs = Math.max(55, Math.min(110, remoteJitterMs * 0.85 + (55 + gap * 1.45) * 0.15));
  }
  lastTickWallAt = nowMs;

  if (srvTime <= 0 || Math.abs(srvTime - clock) > 0.55) {
    clock = srvTime;
  }
  const acks = data.ack || {};

  for (const row of data.c || []) {
    const [
      id,
      d,
      x,
      v,
      dx,
      steerAngle,
      gear,
      rpm,
      fuel,
      flags,
      lap,
      bestLap,
      finTime,
      driftAngle = 0,
      nextCp = 0,
      wx,
      wz,
      psi = 0,
      vx = 0,
      vz = 0,
      yawRate = 0,
    ] = row;
    const hasWorld = Number.isFinite(wx) && Number.isFinite(wz);
    const boost = !!(flags & 1);
    const braking = !!(flags & 2);
    const drafting = !!(flags & 4);
    const onCurb = !!(flags & 8);
    const collided = flags & 16 ? 0.5 : 0;
    const drifting = !!(flags & 32);
    const wipeout = flags & 64 ? 0.9 : 0;
    const sparkPower = flags & 128 ? 0.8 : 0;

    let car = cars.find((c) => c.id === id);
    if (!car) {
      car = grid(id, false, seatConfigs[id] || id);
      cars.push(car);
    }

    if (id === me && clock > 0) {
      // Phase 10 World-Space Sub-Meter Server Reconciliation:
      // Replay unacked inputs from authoritative server world-space state (wx, wz, psi, vx, vz, yawRate)
      // using exact 120 Hz stepFixed substeps, snap physics cleanly, and decay visual delta smoothly!
      const ackSeq = Number(acks[id] || 0);
      if (ackSeq > 0) {
        const acked = inputHistory.find((item) => item.seq === ackSeq);
        if (acked) lastAckSentAt = acked.ts;
        inputHistory = inputHistory.filter((item) => item.seq > ackSeq);
      }
      const oldVisualD = car.d + (car._netOffD || 0);
      const oldVisualX = car.x + (car._netOffX || 0);
      const oldVisualWx = (Number.isFinite(car.wx) ? car.wx : wx || 0) + (car._netOffWx || 0);
      const oldVisualWz = (Number.isFinite(car.wz) ? car.wz : wz || 0) + (car._netOffWz || 0);
      const oldVisualPsi = (Number.isFinite(car.psi) ? car.psi : psi || 0) + (car._netOffPsi || 0);

      let targetD = d;
      let targetX = x;
      let targetV = v;
      let targetDx = dx;
      let targetWx = wx;
      let targetWz = wz;
      let targetPsi = psi;
      let targetVx = vx;
      let targetVz = vz;
      let targetYawRate = yawRate;
      let targetGear = gear;
      let targetRpm = rpm;
      let targetSlipBeta = driftAngle;

      if (!finTime) {
        const predSnap = {
          ...car,
          d,
          x,
          v,
          dx,
          gear,
          rpm,
          fuel,
          yawOffset: driftAngle,
          driftAngle,
          slipBeta: driftAngle,
          nextCp,
          wheelLoad: car.wheelLoad ? [...car.wheelLoad] : [3200, 3200, 3200, 3200],
          wheelSlip: car.wheelSlip ? [...car.wheelSlip] : [0, 0, 0, 0],
          wheelSpin: car.wheelSpin ? [...car.wheelSpin] : [0, 0, 0, 0],
          susp: car.susp ? [...car.susp] : [0, 0, 0, 0],
          suspVel: car.suspVel ? [...car.suspVel] : [0, 0, 0, 0],
          ...(hasWorld
            ? {
                _worldInit: true,
                _worldTrackId: roomTrack,
                wx,
                wz,
                psi,
                vx,
                vz,
                yawRate,
              }
            : {}),
        };
        const predState = { clock: srvTime, accum: 0 };
        const stepOpts = {
          level: roomLevel,
          laps: getTrack(roomTrack).laps,
          handlingProfile: gameOpts.handlingProfile || "simcade",
          tcs: gameOpts.tcs,
          abs: gameOpts.abs,
          driftAssist: gameOpts.driftAssist,
          steerAssist: gameOpts.steerAssist,
          manualGear: gameOpts.trans === "manual",
          boostAllowed: true,
          freeRoam: roomMode === "freeroam",
          weather: roomWeather,
        };
        if (lastAckSentAt > 0) {
          const sampleOneWay = Math.max(8, Math.min(200, (nowMs - lastAckSentAt) * 0.5));
          ewmaOneWayMs = ewmaOneWayMs * 0.85 + sampleOneWay * 0.15;
        }
        const replaySec = Math.max(0, Math.min(0.22, ewmaOneWayMs / 1000));
        if (replaySec > 0.002) {
          const unacked = inputHistory.length > 0 ? inputHistory : [{ ts: nowMs, ctrl: lastSentCtrl }];
          const windowStart = nowMs - replaySec * 1000;
          let accSec = 0;
          for (let k = 0; k < unacked.length && accSec < replaySec; k++) {
            const cur = unacked[k];
            const t0 = Math.max(windowStart, cur.ts);
            const t1 = k + 1 < unacked.length ? Math.min(nowMs, unacked[k + 1].ts) : nowMs;
            const dtSlice = Math.max(0, Math.min(replaySec - accSec, (t1 - t0) / 1000));
            if (dtSlice > 0.0005) {
              stepFixed([predSnap], { [me]: cur.ctrl }, dtSlice, predState, roomTrack, stepOpts);
              accSec += dtSlice;
            }
          }
          if (replaySec - accSec > 0.001) {
            stepFixed([predSnap], { [me]: unacked[0].ctrl }, replaySec - accSec, predState, roomTrack, stepOpts);
          }
        }
        targetD = predSnap.d;
        targetX = predSnap.x;
        targetV = predSnap.v;
        targetDx = predSnap.dx;
        if (hasWorld && predSnap._worldInit) {
          targetWx = predSnap.wx;
          targetWz = predSnap.wz;
          targetPsi = predSnap.psi;
          targetVx = predSnap.vx;
          targetVz = predSnap.vz;
          targetYawRate = predSnap.yawRate;
        }
        targetGear = predSnap.gear;
        targetRpm = predSnap.rpm;
        targetSlipBeta = predSnap.slipBeta ?? predSnap.driftAngle ?? driftAngle;
        clock = predState.clock;
        physicsState.clock = predState.clock;
        physicsState.accum = predState.accum;
      }

      const deltaD = oldVisualD - targetD;
      const deltaX = oldVisualX - targetX;
      car.d = targetD;
      car.x = targetX;
      car.v = targetV;
      car.dx = targetDx;
      car.gear = targetGear;
      car.rpm = targetRpm;
      car.slipBeta = targetSlipBeta;
      car.fuel = fuel;
      car.lap = lap;
      car.nextCp = nextCp;
      car.bestLap = bestLap;
      car.time = finTime;

      if (hasWorld && Number.isFinite(targetWx) && Number.isFinite(targetWz)) {
        const deltaWx = oldVisualWx - targetWx;
        const deltaWz = oldVisualWz - targetWz;
        const deltaPsi = wrapAngle(oldVisualPsi - targetPsi);
        car.wx = targetWx;
        car.wz = targetWz;
        car.psi = targetPsi;
        car.vx = targetVx;
        car.vz = targetVz;
        car.yawRate = targetYawRate;
        car._worldInit = true;
        car._worldTrackId = roomTrack;
        if (Math.hypot(deltaWx, deltaWz) > 12) {
          car._netOffWx = 0;
          car._netOffWz = 0;
          car._netOffPsi = 0;
        } else {
          car._netOffWx = Math.max(-5.5, Math.min(5.5, deltaWx));
          car._netOffWz = Math.max(-5.5, Math.min(5.5, deltaWz));
          car._netOffPsi = Math.max(-0.35, Math.min(0.35, deltaPsi));
        }
      }

      // Absorb minor reconciliation differences into exponential visual smoothing (zero physics rubber-banding!)
      if (Math.abs(deltaD) > 12 || Math.abs(deltaX) > 4.5) {
        car._netOffD = 0;
        car._netOffX = 0;
      } else {
        car._netOffD = Math.max(-5.5, Math.min(5.5, deltaD));
        car._netOffX = Math.max(-2.2, Math.min(2.2, deltaX));
      }

      if (finTime > 0 && spectateId === null) {
        const stillRacing = cars.find((o) => o.id !== me && !o.time);
        if (stillRacing) spectateId = stillRacing.id;
      }
      if (collided > car.collided) car.collided = collided;
      if (sparkPower > car.sparkPower) car.sparkPower = sparkPower;
    } else {
      let buf = remoteBuffers.get(id);
      if (!buf) {
        buf = [];
        remoteBuffers.set(id, buf);
      }
      buf.push({
        at: nowMs,
        srvT: srvTime,
        d,
        x,
        v,
        dx,
        hasWorld,
        wx,
        wz,
        psi,
        vx,
        vz,
        yawRate,
        steerAngle,
        driftAngle,
        drifting,
        wipeout,
        sparkPower,
        gear,
        rpm,
        fuel,
        boost,
        braking,
        drafting,
        onCurb,
        collided,
        lap,
        nextCp,
        bestLap,
        time: finTime,
      });
      if (buf.length > 10) buf.shift();
    }
  }
}

function interpolateRemotes(nowMs, frameDt) {
  // Exponentially decay local reconciliation visual offset (tau = 110 ms)
  const decay = Math.exp(-frameDt / 0.11);
  const myCar = cars.find((c) => c.id === me);
  if (myCar) {
    if (myCar._netOffD) myCar._netOffD = Math.abs(myCar._netOffD) < 0.002 ? 0 : myCar._netOffD * decay;
    if (myCar._netOffX) myCar._netOffX = Math.abs(myCar._netOffX) < 0.002 ? 0 : myCar._netOffX * decay;
    if (myCar._netOffWx) myCar._netOffWx = Math.abs(myCar._netOffWx) < 0.002 ? 0 : myCar._netOffWx * decay;
    if (myCar._netOffWz) myCar._netOffWz = Math.abs(myCar._netOffWz) < 0.002 ? 0 : myCar._netOffWz * decay;
    if (myCar._netOffPsi) myCar._netOffPsi = Math.abs(myCar._netOffPsi) < 0.0005 ? 0 : myCar._netOffPsi * decay;
  }

  // Adaptive EWMA jitter-buffered (55..110 ms) world-space cubic Hermite spline remote playback!
  const renderTime = nowMs - remoteJitterMs;
  for (const c of cars) {
    if (c.id === me) continue;
    const buf = remoteBuffers.get(c.id);
    if (!buf || !buf.length) continue;

    let a = buf[0];
    let b = buf[buf.length - 1];
    if (buf.length >= 2) {
      for (let i = 0; i < buf.length - 1; i++) {
        if (buf[i].at <= renderTime && buf[i + 1].at >= renderTime) {
          a = buf[i];
          b = buf[i + 1];
          break;
        }
      }
    }
    const spanMs = Math.max(10, b.at - a.at);
    const dtSec = Math.min(0.25, spanMs / 1000);
    let tgtD, tgtX, tgtWx, tgtWz, tgtPsi;
    const useWorld = !!(a.hasWorld && b.hasWorld);
    if (a === b || renderTime > b.at) {
      const extrapSec = renderTime > b.at ? Math.min(0.095, (renderTime - b.at) / 1000) : 0;
      tgtD = b.d + (b.time ? 0 : b.v * extrapSec);
      tgtX = b.x + (b.time ? 0 : b.dx * extrapSec);
      if (useWorld) {
        tgtWx = b.wx + (b.time ? 0 : b.vx * extrapSec);
        tgtWz = b.wz + (b.time ? 0 : b.vz * extrapSec);
        tgtPsi = wrapAngle(b.psi + (b.time ? 0 : b.yawRate * extrapSec));
      }
    } else {
      const u = Math.max(0, Math.min(1, (renderTime - a.at) / spanMs));
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;
      tgtD = h00 * a.d + h10 * dtSec * a.v + h01 * b.d + h11 * dtSec * b.v;
      tgtX = h00 * a.x + h10 * dtSec * a.dx + h01 * b.x + h11 * dtSec * b.dx;
      if (useWorld) {
        tgtWx = h00 * a.wx + h10 * dtSec * a.vx + h01 * b.wx + h11 * dtSec * b.vx;
        tgtWz = h00 * a.wz + h10 * dtSec * a.vz + h01 * b.wz + h11 * dtSec * b.vz;
        tgtPsi = wrapAngle(a.psi + wrapAngle(b.psi - a.psi) * u);
      }
    }
    const k = 1 - Math.exp(-frameDt * 22);

    c.prevD = c.d;
    c.prevX = c.x;
    c.prevYaw = c.yawOffset || 0;
    c.renderAlpha = 1;
    c.d += (tgtD - c.d) * k;
    c.x += (tgtX - c.x) * k;
    if (useWorld) {
      c.prevWx = Number.isFinite(c.wx) ? c.wx : tgtWx;
      c.prevWz = Number.isFinite(c.wz) ? c.wz : tgtWz;
      c.prevPsi = Number.isFinite(c.psi) ? c.psi : tgtPsi;
      if (!c._worldInit || Math.hypot(tgtWx - c.prevWx, tgtWz - c.prevWz) > 20) {
        c.wx = tgtWx;
        c.wz = tgtWz;
        c.psi = tgtPsi;
      } else {
        c.wx = c.prevWx + (tgtWx - c.prevWx) * k;
        c.wz = c.prevWz + (tgtWz - c.prevWz) * k;
        c.psi = wrapAngle(c.prevPsi + wrapAngle(tgtPsi - c.prevPsi) * k);
      }
      c.vx = b.vx;
      c.vz = b.vz;
      c.yawRate = b.yawRate;
      c._worldInit = true;
      c._worldTrackId = roomTrack;
    }
    c.v += (b.v - c.v) * k;
    c.dx = b.dx;
    c.steerAngle += (b.steerAngle - (c.steerAngle || 0)) * k;
    c.driftAngle = (c.driftAngle || 0) + ((b.driftAngle || 0) - (c.driftAngle || 0)) * k;
    c.yawOffset = c.driftAngle;
    c.drifting = !!b.drifting;
    c.wipeout = b.wipeout ? Math.max(c.wipeout || 0, b.wipeout) : Math.max(0, (c.wipeout || 0) - frameDt);
    c.sparkPower = b.sparkPower || 0;
    c.gear = b.gear;
    c.rpm = b.rpm;
    c.fuel = b.fuel;
    c.boost = b.boost;
    c.braking = b.braking;
    c.drafting = b.drafting;
    c.onCurb = b.onCurb;
    c.lap = b.lap;
    c.nextCp = b.nextCp;
    c.bestLap = b.bestLap;
    c.time = b.time;
  }
}

function connectRoom(isCreate, codeOverride = "", isPublic = false, tryReconnectToken = "") {
  if (ws) return;
  const entered = (codeOverride || $("code").value).trim().toUpperCase();
  if (!isCreate && !/^[A-Z0-9]{5}$/.test(entered)) {
    $("status").textContent = "Enter a 5-character room code to join.";
    $("code").focus();
    return;
  }

  roomCode = isCreate && !entered
    ? Array.from(
        crypto.getRandomValues(new Uint8Array(5)),
        (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
      ).join("")
    : entered;

  $("status").textContent = tryReconnectToken
    ? `Reconnecting to room ${roomCode}…`
    : isCreate
      ? `Hosting room ${roomCode}…`
      : `Connecting to room ${roomCode}…`;

  const qs = new URLSearchParams();
  if (isCreate) qs.set("create", "1");
  if (isPublic) qs.set("public", "1");
  if (tryReconnectToken) qs.set("reconnect", tryReconnectToken);
  const query = qs.toString() ? `?${qs.toString()}` : "";

  ws = new WebSocket(`${getWsOrigin()}/room/${roomCode}${query}`);

  ws.onopen = () => {
    reconnectAttempts = 0;
    ws.send(`name:${profile.num}:${profile.name}`);
    ws.send(`cfg:${encodeCarConfig(savedGarageCfg)}`);
    if (isCreate && !tryReconnectToken) {
      ws.send(`track:${selectedTrack}`);
      ws.send(`weather:${selectedWeather}`);
    }
  };

  ws.onclose = (ev) => {
    const unexpected = ev.code !== 1000 && ev.code !== 1008 && reconnectToken && reconnectRoomCode === roomCode && reconnectAttempts < 2;
    ws = null;
    if (unexpected) {
      reconnectAttempts++;
      showEventToast("RECONNECTING", `Attempt ${reconnectAttempts}…`, 2.0);
      setTimeout(() => connectRoom(false, reconnectRoomCode, false, reconnectToken), 1200);
      return;
    }
    reconnectToken = "";
    goHome(ev.reason || "Disconnected from room. Try again.");
  };

  ws.onmessage = (ev) => {
    const data = JSON.parse(ev.data);
    if ("id" in data) {
      me = data.id;
      online = true;
      if (data.reconnectToken) {
        reconnectToken = data.reconnectToken;
        reconnectRoomCode = roomCode;
        try {
          sessionStorage.setItem("topracing_mp_reconnect", JSON.stringify({ room: roomCode, token: reconnectToken }));
        } catch {}
      }
      return;
    }
    if (data.p === "t") {
      applyCompactTick(data);
      return;
    }

    ids = data.ids || [];
    seatLiveries = data.seatLiveries || {};
    seatConfigs = data.seatConfigs || {};
    playerNames = data.playerNames || {};
    playerNums = data.playerNums || {};
    roomReady = data.ready || {};
    roomTrack = data.trackId || "nurburgring";
    roomMode = data.roomMode === "freeroam" ? "freeroam" : "race";
    roomWeather = normalizeWeather(data.weather || "clear");
    roomLevel = Number(data.level) || 2;
    roomMaxPlayers = Number(data.maxPlayers) || 4;
    clock = data.time;
    physicsState = { clock: data.time, accum: 0 };
    cars = data.cars || [];
    remoteBuffers.clear();
    inputHistory = [];
    lastAckSentAt = 0;
    lastTickWallAt = 0;
    spectateId = null;
    setWeather(roomWeather);

    if (data.phase === "race") {
      activeGameMode = roomMode === "freeroam" ? "freeroam" : "circuit";
      if (mode !== "race") {
        clearSkidMarks();
        resetRaceTriggers();
        showView("race");
        if (roomMode !== "freeroam") audio.playVoice("grid");
      }
    } else {
      renderPanel(data.phase === "results");
    }
  };
}

$("matchmake").onclick = async () => {
  audio.playUiClick();
  $("status").textContent = "Searching for open public room…";
  try {
    const res = await fetch(`${getHttpApiOrigin()}/matchmake`, { method: "POST" });
    const data = await res.json();
    if (data.code) {
      connectRoom(!!data.create, data.code, true);
    } else {
      $("status").textContent = "Matchmaking unavailable. Creating room…";
      connectRoom(true, "", true);
    }
  } catch {
    connectRoom(true, "", true);
  }
};

$("create").onclick = () => {
  audio.playUiClick();
  connectRoom(true);
};

$("join-form").onsubmit = (e) => {
  e.preventDefault();
  audio.playUiClick();
  connectRoom(false);
};

$("ready-btn").onclick = () => {
  if (ws?.readyState !== 1) return;
  audio.playUiClick();
  ws.send(roomReady[me] ? "ready:0" : "ready:1");
};

document.querySelectorAll("[data-lobby-track]").forEach((b) => {
  b.onclick = () => {
    if (ws?.readyState === 1) ws.send(`track:${b.dataset.lobbyTrack}`);
  };
});

document.querySelectorAll("[data-lobby-weather]").forEach((b) => {
  b.onclick = () => {
    if (ws?.readyState === 1) ws.send(`weather:${b.dataset.lobbyWeather}`);
  };
});

document.querySelectorAll("[data-lobby-seats]").forEach((b) => {
  b.onclick = () => {
    if (ws?.readyState === 1) ws.send(`seats:${b.dataset.lobbySeats}`);
  };
});

document.querySelectorAll("[data-lobby-mode]").forEach((b) => {
  b.onclick = () => {
    if (ws?.readyState === 1) ws.send(`mode:${b.dataset.lobbyMode}`);
  };
});

$("solo").onclick = () => {
  audio.playUiClick();
  if (activeGameMode === "multiplayer") {
    setHubTab("multi");
    return;
  }
  activeCareerEvent = null;
  goHome();
  startSolo();
};

$("copy").onclick = async () => {
  const link = `${location.origin}/?room=${roomCode}`;
  try {
    await navigator.clipboard.writeText(link);
    $("copy").textContent = "Invite Copied";
  } catch {
    $("copy").textContent = `Code: ${roomCode}`;
  }
  audio.playUiClick();
};

$("start").onclick = () => {
  audio.playUiClick();
  if (online) {
    if (ws?.readyState === 1) ws.send("start");
  } else {
    startSolo();
  }
};

$("watch-replay").onclick = () => {
  if (!replayFrames.length) return;
  audio.playUiClick();
  replayActive = true;
  replayIdx = 0;
  cameraMode = "replay";
  showView("race");
  showEventToast("REPLAY MODE", "Press ESC or Paddock to exit", 2.2);
};

$("back").onclick = $("quit").onclick = () => {
  audio.playUiClick();
  goHome();
};

function cycleCamera() {
  const orderCams = ["chase", "close", "far", "hood", "bumper", "cockpit", "cinematic"];
  cameraMode = orderCams[(orderCams.indexOf(cameraMode) + 1) % orderCams.length];
  const labels = {
    chase: "Cam: Chase",
    close: "Cam: Close",
    far: "Cam: Far",
    hood: "Cam: Hood",
    bumper: "Cam: Bumper",
    cockpit: "Cam: Cockpit",
    cinematic: "Cam: Cine",
  };
  $("cam-btn").textContent = labels[cameraMode] || "Cam: Chase";
  audio.playUiClick();
}

$("cam-btn").onclick = cycleCamera;
if ($("touch-cam")) $("touch-cam").onclick = cycleCamera;
if ($("skip-intro")) {
  $("skip-intro").onclick = () => {
    audio.playUiClick();
    skipRaceIntro();
  };
}
if ($("touch-pause")) $("touch-pause").onclick = () => { audio.playUiClick(); setPauseOpen(!pauseOpen); };
$("sound").onclick = $("hud-sound").onclick = () => {
  audio.toggleSfx();
  syncAudioUi();
};
$("music").onclick = $("hud-music").onclick = () => {
  const res = audio.cycleMusic();
  syncAudioUi();
  if (res?.track) {
    if (mode === "race") {
      showEventToast(res.track.stationName.toUpperCase() + " FM", res.track.trackTitle, 2.0);
    } else {
      $("status").textContent = res.track.playing ? `Radio: ${res.track.stationName} · ${res.track.trackTitle}` : "Radio Off";
    }
  }
};

// =========================================================================
// CONTROLS: REMAPPABLE KEYBOARD + XBOX/PS GAMEPAD MENU NAV + TOUCH CONTROLS
// =========================================================================

function getBitForCode(code) {
  if (code === keybinds.throttle || code === "ArrowUp") return 1;
  if (code === keybinds.brake || code === "ArrowDown") return 2;
  if (code === keybinds.left || code === "ArrowLeft") return 4;
  if (code === keybinds.right || code === "ArrowRight") return 8;
  if (code === keybinds.boost || code === "ShiftLeft" || code === "ShiftRight") return 16;
  if (code === keybinds.handbrake) return 32;
  if (code === keybinds.reset) return 64;
  return 0;
}

function rebuildKeys() {
  let next = touchBits;
  for (const code of heldCodes) {
    const bit = getBitForCode(code);
    if (bit) next |= bit;
  }
  keys = next;
}

onkeydown = (e) => {
  if (listeningBindAction) {
    e.preventDefault();
    if (e.code !== "Escape") {
      keybinds[listeningBindAction] = e.code;
      writeJson("topracing_binds_v1", keybinds);
    }
    listeningBindAction = null;
    audio.playUiClick();
    renderKeybindList();
    return;
  }
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT")) {
    if (e.code === "Escape") e.target.blur();
    return;
  }
  if (e.code === "Escape") {
    if (photoModeOpen) togglePhotoMode(false);
    else if (optionsOpen) setOptionsOpen(false);
    else if (pauseOpen) setPauseOpen(false);
    else if (replayActive) {
      replayActive = false;
      cameraMode = "chase";
      renderPanel(true);
    } else if (mode === "race") setPauseOpen(true);
    else if (mode !== "menu") goHome();
    return;
  }
  if (optionsOpen || pauseOpen) return;
  if (e.code === keybinds.photo && !e.repeat && (mode === "race" || mode === "menu")) {
    e.preventDefault();
    togglePhotoMode();
    return;
  }
  if (photoModeOpen) return;

  if (mode === "race" && clock < 0 && !skipIntro && !e.repeat && (e.code === "Space" || e.code === "Enter")) {
    e.preventDefault();
    skipRaceIntro();
    return;
  }

  if ((e.code === keybinds.camera || e.code === "KeyV") && mode === "race" && !e.repeat) {
    cycleCamera();
    return;
  }
  if (((e.altKey && e.code === "KeyT") || e.code === "Backquote") && !e.repeat) {
    e.preventDefault();
    gameOpts.devTelemetry = !gameOpts.devTelemetry;
    writeJson("topracing_opts_v4", gameOpts);
    syncOptionsUi();
    return;
  }
  if (e.altKey && e.code === "KeyC" && !e.repeat) {
    e.preventDefault();
    gameOpts.collisionDebug = !gameOpts.collisionDebug;
    writeJson("topracing_opts_v4", gameOpts);
    syncOptionsUi();
    return;
  }
  if (mode === "race" && !online && !e.repeat && (activeGameMode === "freeroam" || activeGameMode === "drift")) {
    if (e.code === "KeyB") {
      swapPracticeVehicleLive();
      return;
    }
    if (e.shiftKey && e.code === "KeyR") {
      e.preventDefault();
      startSolo();
      return;
    }
  }
  if (e.code === keybinds.reflex && mode === "race") {
    e.preventDefault();
    reflexKeyHeld = true;
    return;
  }
  if (mode === "race" && !e.repeat && gameOpts.trans === "manual") {
    if (e.code === keybinds.shiftUp) {
      pendingShiftUp = true;
      return;
    }
    if (e.code === keybinds.shiftDown) {
      pendingShiftDown = true;
      return;
    }
  }
  if (mode === "race" && getBitForCode(e.code)) {
    e.preventDefault();
    heldCodes.add(e.code);
    rebuildKeys();
  }
};

onkeyup = (e) => {
  if (e.code === keybinds.reflex) reflexKeyHeld = false;
  if (heldCodes.delete(e.code)) rebuildKeys();
};

// Bulletproof Multi-Touch Pointer Tracking (Map<pointerId, { bit, el }>) + Long-Press Suppression
const activeTouchPointers = new Map();
const touchRootEl = $("touch-controls");
if (touchRootEl) {
  touchRootEl.addEventListener("contextmenu", (e) => e.preventDefault());
}

function recomputeTouchBits() {
  let mask = 0;
  for (const rec of activeTouchPointers.values()) mask |= rec.bit;
  touchBits = mask;
  rebuildKeys();
}

function clearAllInputs() {
  heldCodes.clear();
  reflexKeyHeld = false;
  touchSloMoHeld = false;
  for (const rec of activeTouchPointers.values()) {
    rec.el?.classList?.remove("pressed");
  }
  activeTouchPointers.clear();
  touchBits = 0;
  touchAnalogSteer = 0;
  steerPointerId = null;
  wheelPtrId = null;
  if (steerKnob) steerKnob.style.left = "50%";
  if (touchWheelRing) touchWheelRing.style.transform = "rotate(0deg)";
  rebuildKeys();
}
onblur = clearAllInputs;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearAllInputs();
});

// Mobile Analog Pad & Virtual Steering Wheel
const steerPad = $("touch-steer-pad");
const steerKnob = $("touch-steer-knob");
let steerPointerId = null;

function updateTouchSteer(clientX) {
  const rect = steerPad.getBoundingClientRect();
  const sens = clampNum(gameOpts.steerSensitivity, 60, 150, 100) / 100;
  const rawNorm = (((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1) / 0.82;
  const norm = Math.max(-1, Math.min(1, rawNorm * sens));
  touchAnalogSteer = Math.abs(norm) < 0.035 ? 0 : norm;
  steerKnob.style.left = `${50 + touchAnalogSteer * 34}%`;
}

steerPad.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  steerPointerId = e.pointerId;
  try { steerPad.setPointerCapture(e.pointerId); } catch {}
  updateTouchSteer(e.clientX);
});
steerPad.addEventListener("pointermove", (e) => {
  if (e.pointerId === steerPointerId) updateTouchSteer(e.clientX);
});
const resetTouchSteer = (e) => {
  if (e && steerPointerId !== null && e.pointerId !== steerPointerId) return;
  steerPointerId = null;
  touchAnalogSteer = 0;
  steerKnob.style.left = "50%";
};
steerPad.addEventListener("pointerup", resetTouchSteer);
steerPad.addEventListener("pointercancel", resetTouchSteer);
steerPad.addEventListener("lostpointercapture", resetTouchSteer);

// Virtual Steering Wheel touch rotation
const touchWheel = $("touch-steer-wheel");
const touchWheelRing = $("touch-wheel-ring");
let wheelPtrId = null;
const updateWheelTouch = (cx, cy) => {
  const r = touchWheel.getBoundingClientRect();
  const sens = clampNum(gameOpts.steerSensitivity, 60, 150, 100) / 100;
  const ang = Math.atan2(cx - (r.left + r.width * 0.5), -(cy - (r.top + r.height * 0.5)));
  const norm = Math.max(-1, Math.min(1, (ang / 1.22) * sens));
  touchAnalogSteer = Math.abs(norm) < 0.035 ? 0 : norm;
  touchWheelRing.style.transform = `rotate(${Math.round(touchAnalogSteer * 110)}deg)`;
};
touchWheel.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  wheelPtrId = e.pointerId;
  try { touchWheel.setPointerCapture(e.pointerId); } catch {}
  updateWheelTouch(e.clientX, e.clientY);
});
touchWheel.addEventListener("pointermove", (e) => {
  if (e.pointerId === wheelPtrId) updateWheelTouch(e.clientX, e.clientY);
});
const resetWheel = (e) => {
  if (e && wheelPtrId !== null && e.pointerId !== wheelPtrId) return;
  wheelPtrId = null;
  touchAnalogSteer = 0;
  touchWheelRing.style.transform = "rotate(0deg)";
};
touchWheel.addEventListener("pointerup", resetWheel);
touchWheel.addEventListener("pointercancel", resetWheel);
touchWheel.addEventListener("lostpointercapture", resetWheel);

document.querySelectorAll("[data-k]").forEach((btn) => {
  const bit = Number(btn.dataset.k);
  const releasePtr = (e) => {
    if (activeTouchPointers.delete(e.pointerId)) {
      btn.classList.remove("pressed");
      recomputeTouchBits();
    }
  };
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    try { btn.setPointerCapture(e.pointerId); } catch {}
    activeTouchPointers.set(e.pointerId, { bit, el: btn });
    btn.classList.add("pressed");
    recomputeTouchBits();
  });
  btn.addEventListener("pointerup", releasePtr);
  btn.addEventListener("pointercancel", releasePtr);
  btn.addEventListener("lostpointercapture", releasePtr);
});

const sloMoBtn = $("touch-slomo");
if (sloMoBtn) {
  sloMoBtn.onpointerdown = (e) => {
    sloMoBtn.setPointerCapture(e.pointerId);
    touchSloMoHeld = true;
  };
  sloMoBtn.onlostpointercapture = () => {
    touchSloMoHeld = false;
  };
}

function updatePadIndicator(pad) {
  const pill = $("pad-pill");
  if (!pad) {
    if (padConnectedPreviously && mode === "race" && !online && !optionsOpen) {
      setOptionsOpen(true);
      $("status").textContent = "Gamepad disconnected — paused safely.";
    }
    padConnectedPreviously = false;
    pill.hidden = true;
    return;
  }
  padConnectedPreviously = true;
  const idLower = (pad.id || "").toLowerCase();
  pill.textContent =
    idLower.includes("dualsense") || idLower.includes("dualshock") || idLower.includes("playstation") || idLower.includes("sony")
      ? "DUALSENSE"
      : idLower.includes("xbox") || idLower.includes("microsoft")
        ? "XBOX PAD"
        : "GAMEPAD";
  pill.hidden = false;
}

window.addEventListener("gamepadconnected", (e) => updatePadIndicator(e.gamepad));
window.addEventListener("gamepaddisconnected", () => updatePadIndicator(null));

function triggerHaptics(pad, weak, strong, duration = 70) {
  if (gameOpts.rumble === false) return;
  const now = performance.now();
  if (!pad?.vibrationActuator || now - lastRumbleAt < 90) return;
  lastRumbleAt = now;
  try {
    pad.vibrationActuator.playEffect("dual-rumble", {
      startDelay: 0,
      duration,
      weakMagnitude: Math.min(1, weak),
      strongMagnitude: Math.min(1, strong),
    });
  } catch {}
}

function handleGamepadMenuNavigation(pad) {
  if (!pad || mode === "race" && !optionsOpen) return;
  const now = performance.now();
  if (now - prevGamepadNavAt < 210) return;
  const left = pad.buttons[14]?.pressed || (pad.axes[0] || 0) < -0.6;
  const right = pad.buttons[15]?.pressed || (pad.axes[0] || 0) > 0.6;
  const up = pad.buttons[12]?.pressed || (pad.axes[1] || 0) < -0.6;
  const down = pad.buttons[13]?.pressed || (pad.axes[1] || 0) > 0.6;
  const confirm = pad.buttons[0]?.pressed;
  const back = pad.buttons[1]?.pressed;
  if (!left && !right && !up && !down && !confirm && !back) return;
  prevGamepadNavAt = now;

  if (back) {
    if (optionsOpen) setOptionsOpen(false);
    else if (mode === "lobby" || mode === "results") goHome();
    return;
  }
  const scope = optionsOpen ? $("options-modal") : mode === "menu" ? $("menu") : $("panel");
  const focusables = [...scope.querySelectorAll("button:not(:disabled), input, select")].filter(
    (el) => el.offsetParent !== null,
  );
  if (!focusables.length) return;
  const curIdx = focusables.indexOf(document.activeElement);
  if (confirm) {
    (focusables[curIdx >= 0 ? curIdx : 0]).click();
    return;
  }
  const stepDir = right || down ? 1 : -1;
  const nextIdx = curIdx < 0 ? 0 : (curIdx + stepDir + focusables.length) % focusables.length;
  focusables[nextIdx].focus();
}

function sendNetworkInput(ctrl) {
  if (!online || ws?.readyState !== 1 || mode !== "race") return;
  const now = performance.now();
  const flags =
    (ctrl.boost ? 16 : 0) |
    (ctrl.handbrake ? 32 : 0) |
    (ctrl.reset ? 64 : 0) |
    (ctrl.shiftUp ? 128 : 0) |
    (ctrl.shiftDown ? 256 : 0);
  const stateSig = `${ctrl.throttle.toFixed(2)},${ctrl.brake.toFixed(2)},${ctrl.steer.toFixed(2)},${flags}`;
  if (stateSig === lastSentKey && now - lastInputSentAt < 180) return;
  if (now - lastInputSentAt < 33 && flags === 0) return;
  inputSeq += 1;
  lastSentKey = stateSig;
  lastInputSentAt = now;
  lastSentCtrl = { ...ctrl };
  const ts = Math.round(now);
  inputHistory.push({ seq: inputSeq, ts, clk: clock, ctrl: { ...ctrl } });
  if (inputHistory.length > 64) inputHistory.shift();
  ws.send(`i:${inputSeq},${ts},${stateSig}`);
}

function pollControls(playerCar) {
  let throttle = keys & 1 ? 1 : 0;
  let brake = keys & 2 ? 1 : 0;
  let steer = Number(!!(keys & 8)) - Number(!!(keys & 4));
  if (steer !== 0 && (touchBits & 12)) {
    const sens = clampNum(gameOpts.steerSensitivity, 60, 150, 100) / 100;
    steer = Math.max(-1, Math.min(1, steer * sens));
  }
  if (Math.abs(touchAnalogSteer) > Math.abs(steer)) steer = touchAnalogSteer;
  if (Math.abs(tiltSteerVal) > Math.abs(steer)) steer = tiltSteerVal;

  let boost = !!(keys & 16);
  let handbrake = !!(keys & 32);
  let reset = !!(keys & 64);
  let shiftUp = pendingShiftUp;
  let shiftDown = pendingShiftDown;
  let slowMoHold = reflexKeyHeld || touchSloMoHeld;
  pendingShiftUp = false;
  pendingShiftDown = false;

  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = pads && Array.from(pads).find((p) => p && p.connected);
  updatePadIndicator(pad);

  if (pad) {
    handleGamepadMenuNavigation(pad);
    const rawX = pad.axes[0] || 0;
    const dead = (gameOpts.deadzone || 7) / 100;
    const mag = Math.abs(rawX) > dead ? (Math.abs(rawX) - dead) / (1 - dead) : 0;
    const padSens = clampNum(gameOpts.steerSensitivity, 60, 150, 100) / 100;
    const curvedSteer = Math.max(-1, Math.min(1, Math.sign(rawX) * Math.pow(Math.min(1, mag), 1.18) * padSens));
    const rt = pad.buttons[7]?.value || 0;
    const lt = pad.buttons[6]?.value || 0;

    if (rt > throttle) throttle = rt;
    if (lt > brake) brake = lt;
    if (Math.abs(curvedSteer) > Math.abs(steer)) steer = curvedSteer;
    if (pad.buttons[0]?.pressed || pad.buttons[2]?.pressed) boost = true;
    if (pad.buttons[1]?.pressed) handbrake = true;
    if (pad.buttons[8]?.pressed) reset = true;
    if (pad.buttons[10]?.pressed) slowMoHold = true;
    const camPressed = !!pad.buttons[3]?.pressed;
    if (camPressed && !prevGamepadCamBtn && mode === "race") cycleCamera();
    prevGamepadCamBtn = camPressed;

    const lb = !!pad.buttons[4]?.pressed;
    const rb = !!pad.buttons[5]?.pressed;
    if (rb && !prevGamepadRb && gameOpts.trans === "manual") shiftUp = true;
    if (lb && !prevGamepadLb && gameOpts.trans === "manual") shiftDown = true;
    prevGamepadLb = lb;
    prevGamepadRb = rb;

    if (mode === "race" && playerCar && clock > 0) {
      if (playerCar.justTakedown > 0.25) triggerHaptics(pad, 1.0, 1.0, 220);
      else if (playerCar.collided > 0.25) triggerHaptics(pad, 0.8, 0.9, 140);
      else if (playerCar.drifting) triggerHaptics(pad, 0.34, 0.14, 65);
      else if (playerCar.boost) triggerHaptics(pad, 0.35, 0.22, 70);
      else if (playerCar.onCurb && Math.abs(playerCar.v) > 18) triggerHaptics(pad, 0.28, 0.16, 60);
    }
  }

  return { throttle, brake, steer, boost, handbrake, reset, shiftUp, shiftDown, slowMoHold };
}

// Check invite code on load
const inviteCode = new URLSearchParams(location.search).get("room");
if (inviteCode && /^[A-Za-z0-9]{5}$/.test(inviteCode)) {
  $("code").value = inviteCode.toUpperCase();
  setHubTab("multi");
  $("status").textContent = "Invite code loaded. Select Join to enter.";
}

updateCareerPill();
syncAudioUi();
syncOptionsUi();
updateMenuSpecs();

// =========================================================================
// LOCALHOST-ONLY VISUAL QA STAGING HELPER (Never active on production)
// =========================================================================
let qaAutoDrive = false;
let qaAutoBoost = false;
let qaModeTag = "";
if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
  const params = new URLSearchParams(location.search);
  const qa = params.get("qa");
  qaModeTag = qa || "";
  const qaTrack = params.get("track");
  const qaWeather = params.get("weather");
  const qaModel = params.get("model");
  const qaMode = params.get("mode");
  const qaName = params.get("name");
  if (qaName) {
    profile.name = sanitizeDriverName(qaName);
    $("driver-name").value = profile.name;
    setDriverPlate(profile.num, profile.name);
  }
  if (qaTrack && TRACKS[qaTrack]) selectedTrack = qaTrack;
  if (qaWeather && (WEATHERS.includes(qaWeather) || qaWeather === "wet")) {
    selectedWeather = normalizeWeather(qaWeather);
  }
  if (qaMode && MODE_LABELS[qaMode]) activeGameMode = qaMode;
  if (qaModel && /^[0-9]$/.test(qaModel)) {
    const m = Number(qaModel);
    previewCfg = normalizeCarConfig({ ...previewCfg, model: m, paint: signaturePaintByModel[m] ?? 0 });
    savedGarageCfg = normalizeCarConfig(previewCfg);
  }
  // Localhost-only QA hook for automated visual inspection & real input-driven test harness
  window.__TOPRACING_QA__ = {
    place(d, x = 0, headingOffset = 0, v = 0) {
      const c = cars.find((v2) => !v2.traffic && v2.id === me) || cars[0];
      if (!c) return false;
      c.v = v;
      placeCarOnTrack(c, online ? roomTrack : selectedTrack, d, x, headingOffset);
      c.prevWx = c.wx;
      c.prevWz = c.wz;
      c.prevPsi = c.psi;
      return { wx: c.wx, wz: c.wz, d: c.d, x: c.x, inPlaza: c.inPlaza };
    },
    placeInPlaza(idx = 0, v = 0) {
      const tr = getTrack(online ? roomTrack : selectedTrack);
      const pl = (tr.plazas || [])[idx];
      const c = cars.find((v2) => !v2.traffic && v2.id === me) || cars[0];
      if (!pl || !c) return false;
      c.wx = pl.cx;
      c.wz = pl.cz;
      c.wy = pl.elev;
      c.psi = pl.yaw;
      c.vx = Math.sin(pl.yaw) * v;
      c.vz = -Math.cos(pl.yaw) * v;
      c.v = v;
      c.vLong = v;
      c.vLat = 0;
      c.dx = 0;
      c.yawRate = 0;
      c.prevWx = c.wx;
      c.prevWz = c.wz;
      c.prevPsi = c.psi;
      c._worldInit = true;
      c._worldTrackId = tr.id;
      return { plaza: pl.id, cx: pl.cx, cz: pl.cz, rx: pl.rx, rz: pl.rz };
    },
    getState() {
      const c = cars.find((v2) => !v2.traffic && v2.id === me) || cars[0];
      return c
        ? {
            mode,
            track: selectedTrack,
            wx: c.wx,
            wz: c.wz,
            psi: c.psi,
            v: c.v,
            d: c.d,
            x: c.x,
            beta: c.driftAngle,
            drifting: c.drifting,
            driftScore: c.driftScore,
            surface: c.surface,
            inPlaza: c.inPlaza,
            activeDriftZone: c.activeDriftZone,
            model: c.cfg?.model,
            handling: gameOpts.handlingProfile,
          }
        : null;
    },
    swapCar(modelIdx) {
      const c = cars.find((v2) => !v2.traffic && v2.id === me) || cars[0];
      if (!c) return false;
      const m = Number(modelIdx) % VEHICLES.length;
      c.cfg = normalizeCarConfig({ ...savedGarageCfg, model: m, paint: signaturePaintByModel[m] ?? 0 });
      c.livery = c.cfg.paint;
      return true;
    },
    setTelemetry(on) {
      gameOpts.devTelemetry = !!on;
      syncOptionsUi();
    },
    setCollisionDebug(on) {
      gameOpts.collisionDebug = !!on;
      syncOptionsUi();
    },
    setHandling(prof) {
      applyHandlingProfile(prof);
    },
  };
  updateMenuSpecs();

  if (qa === "maps") setHubTab("maps");
  else if (qa === "career") setHubTab("career");
  else if (qa === "profile") setHubTab("profile");
  else if (qa === "garage") setHubTab("garage");
  else if (qa === "wheels") {
    setHubTab("garage");
    setGarageSubTab("wheels");
  } else if (qa === "upgrades") {
    setHubTab("garage");
    setGarageSubTab("upgrades");
    triggerBoosterPreview();
  } else if (qa === "multi") setHubTab("multi");
  else if (qa === "options") setOptionsOpen(true);
  else if (qa === "photo") {
    startSolo();
    clock = 4;
    cars[0].d = 140;
    cars[0].v = 60;
    togglePhotoMode(true);
  } else if (qa === "drift") {
    activeGameMode = "drift";
    startSolo();
    clock = 1.2;
    physicsState.clock = 1.2;
    qaAutoDrive = true;
    cars[0].d = 120;
    cars[0].x = -2.2;
    cars[0].v = 64;
  } else if (["chase", "close", "far", "hood", "bumper", "cockpit", "cinematic", "nitro", "wide", "results"].includes(qa)) {
    activeGameMode = qa === "wide" ? "freeroam" : "circuit";
    selectedRivals = qa === "wide" ? "0" : "3";
    startSolo();
    clock = 0;
    physicsState = { clock: 0, accum: 0 };
    qaAutoDrive = qa !== "results";
    qaAutoBoost = qa === "nitro";
    if (["close", "hood", "far", "bumper", "cockpit", "cinematic"].includes(qa)) {
      cameraMode = qa;
      $("cam-btn").textContent = {
        close: "Cam: Close",
        far: "Cam: Far",
        hood: "Cam: Hood",
        bumper: "Cam: Bumper",
        cockpit: "Cam: Cockpit",
        cinematic: "Cam: Cine",
      }[qa];
    }
    const steps = qa === "results" ? 60 * 115 : 60 * 6;
    for (let i = 1; i <= steps; i++) {
      clock = i / 60;
      physicsState.clock = clock;
      const meCar = cars[0];
      const track = getTrack(selectedTrack);
      const curve = track.bend(meCar.d);
      const force = curve * (meCar.v / 62) ** 2 * 4.55;
      const latGain = Math.max(9.5, Math.min(17.5, meCar.v * 0.94));
      const targetX = qa === "wide" ? track.roadHalf + 18 : 0.2;
      const steer = Math.max(-1, Math.min(1, (targetX - meCar.x) * 0.72 + force / latGain));
      const useNitro = qa === "nitro" && i > steps - 90;
      step(
        cars,
        {
          0: {
            throttle: meCar.v < (useNitro ? 106 : 86) ? 1 : 0,
            brake: meCar.v > (useNitro ? 110 : 90) ? 0.35 : 0,
            steer,
            boost: useNitro,
          },
        },
        1 / 60,
        clock,
        selectedTrack,
        {
          level: selectedLevel,
          laps: selectedLaps,
          tcs: gameOpts.tcs,
          weather: selectedWeather,
          freeRoam: qa === "wide",
        },
      );
    }
    if (qa === "results") renderPanel(true);
  }
}

// =========================================================================
// MAIN 60-120 FPS LOOP
// =========================================================================

let lastPlayerLap = 1;

function updateSkillChain(playerCar, dt) {
  if (!playerCar || playerCar.time || clock <= 0.5) return;
  if (playerCar.collided > 0.52 && !(playerCar.justTakedown > 0) && takedownCineTimer <= 0) {
    sessionCollisionCount++;
    skillPoints = 0;
    skillMult = 1;
    skillLabel = "";
    skillIdleTimer = 0;
    $("skill-feed").hidden = true;
    return;
  }

  let gain = 0;
  let nextLabel = "";
  if (playerCar.drifting) {
    const deg = Math.round(Math.abs(playerCar.driftAngle || 0) * 57.3);
    gain = (320 + deg * 6) * dt;
    nextLabel = `DRIFT ${deg}°`;
  } else if (playerCar.boost && playerCar.v > 68) {
    gain = 260 * dt;
    nextLabel = `${getBooster(playerCar.cfg?.booster || 0).name.toUpperCase()} SURGE`;
  } else if (playerCar.drafting) {
    gain = 240 * dt;
    nextLabel = "SLIPSTREAM";
  } else if (playerCar.v > 76) {
    gain = 140 * dt;
    nextLabel = "CLEAN SPEED";
  }

  if (gain > 0) {
    skillPoints += gain;
    skillLabel = nextLabel;
    skillIdleTimer = 0;
    skillMult = Math.min(5, 1 + Math.floor(skillPoints / 600));
    setText("skill-label", skillLabel);
    setText("skill-score", `+${Math.round(skillPoints)} ×${skillMult}`);
    $("skill-feed").hidden = false;
  } else if (skillPoints > 0) {
    skillIdleTimer += dt;
    if (skillIdleTimer > 2.4) bankSkillChain(true);
  }
}

function getRallyPaceNote(track, d) {
  const bAhead = track.bend(d + 58);
  const absB = Math.abs(bAhead);
  const dir = bAhead > 0 ? "RIGHT" : "LEFT";
  if (absB > 1.75) return `CAUTION · HAIRPIN ${dir} 1`;
  if (absB > 1.4) return `${dir} 2 · TIGHTENS`;
  if (absB > 1.05) return `${dir} 4 · FAST APEX`;
  return "FLAT OUT · CREST";
}

function tickFrame(now) {
  const frameDt = Math.min(0.055, Math.max(0.001, (now - prevFrame) / 1000));
  prevFrame = now;
  const activeTrackId = online ? roomTrack : selectedTrack;
  const activeWeather = online ? roomWeather : selectedWeather;
  const activeLevel = online ? roomLevel : selectedLevel;
  const track = getTrack(activeTrackId);
  const totalLaps =
    online
      ? track.laps
      : activeGameMode === "sprint"
        ? 1
        : activeGameMode === "drift"
          ? Math.max(1, Math.min(2, selectedLaps))
          : selectedLaps;

  const myCarNow = cars.find((v) => !v.traffic && v.id === me) || cars[0];
  const playerCtrl = pollControls(myCarNow);

  if (qaAutoDrive && mode === "race" && !online && cars[0]) {
    const c0 = cars[0];
    if (qaModeTag === "drift") {
      playerCtrl.throttle = 1;
      playerCtrl.brake = 0;
      playerCtrl.steer = 0.88;
      playerCtrl.handbrake = true;
      if (c0.x > 4.2) c0.x = -2.2;
    } else {
      const curve = track.bend(c0.d);
      const force = curve * (c0.v / 62) ** 2 * 4.55;
      const latGain = Math.max(9.5, Math.min(17.5, c0.v * 0.94));
      const targetX = qaModeTag === "wide" ? track.roadHalf + 18 : 0.2;
      playerCtrl.throttle = c0.v < (qaAutoBoost ? 106 : 86) ? 1 : 0;
      playerCtrl.brake = c0.v > (qaAutoBoost ? 110 : 90) ? 0.35 : 0;
      playerCtrl.steer = Math.max(-1, Math.min(1, (targetX - c0.x) * 0.72 + force / latGain));
      playerCtrl.boost = qaAutoBoost;
    }
  }

  // Solo Replay Playback
  if (replayActive && mode === "race" && replayFrames.length) {
    const frame = replayFrames[Math.min(replayFrames.length - 1, Math.floor(replayIdx))];
    replayIdx += frameDt * 30 * (reflexKeyHeld ? 0.35 : 1.0);
    if (replayIdx >= replayFrames.length) replayIdx = 0;
    const renderCars = frame.map((s) => ({
      ...grid(s.id, false, s.cfg),
      d: s.d,
      x: s.x,
      v: s.v,
      yawOffset: s.yaw,
      driftAngle: s.yaw,
      steerAngle: s.st,
      boost: s.b,
      braking: s.br,
    }));
    draw(renderCars, me, false, now / 1000, activeTrackId, "replay", {
      clock: 5,
      cameraShake: gameOpts.cameraShake / 100,
      reducedMotion: !!gameOpts.reducedMotion,
      speedStreaks: !!gameOpts.speedStreaks,
      units: gameOpts.units,
    });
    requestAnimationFrame(tickFrame);
    return;
  }

  // Solo Cinematic Slow-Mo & Event Toasts (never slows authoritative MP!)
  let reflexActive = false;
  if (mode === "race" && !optionsOpen && !pauseOpen && !photoModeOpen && !online && clock > 0 && myCarNow && !myCarNow.time) {
    takedownCooldown = Math.max(0, takedownCooldown - frameDt);
    toastTimer = Math.max(0, toastTimer - frameDt);

    if (myCarNow.justTakedown > 0.3 && toastTimer <= 0.2) {
      skillPoints += 500;
      showEventToast("TAKEDOWN", "SIDE SLAM · +500 XP · +25% BOOST", 1.9);
      takedownDirActive = myCarNow.takedownDir || 1;
      audio.playTakedownImpact();
      if (gameOpts.cineSlowMo !== false && !gameOpts.reducedMotion && takedownCooldown <= 0) {
        takedownCineTimer = 0.85;
        takedownCooldown = 5.5;
      }
    }
    if (myCarNow.perfectShift > 0.55) {
      unlockAchievement("manual_shift");
      showEventToast("PERFECT SHIFT", "OPTIMAL POWERBAND SURGE", 1.25);
    }

    // Drift milestones (2,500 / 5,000 / 10,000)
    const dScore = myCarNow.driftScore || 0;
    const milestones = [2500, 5000, 10000];
    if (driftMilestoneStage < milestones.length && dScore >= milestones[driftMilestoneStage]) {
      showEventToast("DRIFT MILESTONE", `${milestones[driftMilestoneStage].toLocaleString()} PTS`, 1.7);
      audio.playSkillChime();
      driftMilestoneStage++;
    }

    // Scenic Viewpoint discovery
    const modD = ((myCarNow.d % track.length) + track.length) % track.length;
    for (const v of track.vistas || []) {
      const vKey = `${track.id}:${v.name}`;
      if (!career.discoveredVistas.includes(vKey) && Math.abs(modD - v.d) < 24 && Math.abs(myCarNow.x - v.x) < 26) {
        career.discoveredVistas.push(vKey);
        career.credits += 300;
        writeJson("topracing_career_v2", career);
        updateCareerPill();
        showEventToast("SCENIC VIEWPOINT", `${v.name} · +300 CR`, 2.3);
        audio.playSkillChime();
      }
    }

    if (takedownCineTimer > 0) takedownCineTimer = Math.max(0, takedownCineTimer - frameDt);
    if (toastTimer <= 0) $("event-toast").hidden = true;

    reflexActive = !!(playerCtrl.slowMoHold && reflexEnergy > 4 && takedownCineTimer <= 0 && !gameOpts.reducedMotion);
    if (reflexActive) {
      reflexEnergy = Math.max(0, reflexEnergy - frameDt * 30);
      playerCtrl.steer = Math.max(-1, Math.min(1, playerCtrl.steer * 1.22));
    } else {
      reflexEnergy = Math.min(100, reflexEnergy + frameDt * (myCarNow.drifting ? 26 : 13));
    }

    const targetScale =
      takedownCineTimer > 0.22
        ? 0.28
        : takedownCineTimer > 0
          ? 0.28 + (1 - takedownCineTimer / 0.22) * 0.72
          : reflexActive
            ? 0.38
            : 1.0;
    timeScale += (targetScale - timeScale) * Math.min(1, frameDt * 12);
  } else {
    takedownCineTimer = 0;
    timeScale = 1.0;
    if (toastTimer > 0) {
      toastTimer = Math.max(0, toastTimer - frameDt);
      if (toastTimer <= 0) $("event-toast").hidden = true;
    }
  }

  let ghostSampleNow = null;

  if (mode === "race" && !optionsOpen && !pauseOpen && !photoModeOpen) {
    if (!online) {
      const scaledDt = frameDt * (clock < 0 ? 1.0 : timeScale);
      physicsState.clock = clock;
      const physT0 = performance.now();
      stepFixed(cars, { 0: playerCtrl }, scaledDt, physicsState, activeTrackId, {
        level: activeLevel,
        laps: totalLaps,
        handlingProfile: gameOpts.handlingProfile || "simcade",
        tcs: gameOpts.tcs,
        abs: gameOpts.abs,
        driftAssist: gameOpts.driftAssist,
        steerAssist: gameOpts.steerAssist,
        manualGear: gameOpts.trans === "manual",
        autoNitro: !!gameOpts.autoNitro,
        boostAllowed: boostRuleEnabled && activeGameMode !== "timetrial",
        freeRoam: activeGameMode === "freeroam",
        sprint: activeGameMode === "sprint",
        weather: activeWeather,
      });
      lastPhysMs = performance.now() - physT0;
      clock = physicsState.clock;

      if (myCarNow && clock > 0) {
        sessionPeakSpeedKmh = Math.max(sessionPeakSpeedKmh, Math.abs(myCarNow.v) * 3.6);
        if (myCarNow.onVerge) sessionOffroadMeters += Math.abs(myCarNow.v) * scaledDt;

        // Checkpoint Challenge countdown timer
        if (activeGameMode === "checkpoint") {
          checkpointTimer = Math.max(0, checkpointTimer - scaledDt);
          if ((myCarNow.cpCount || 0) > lastCpAwarded) {
            lastCpAwarded = myCarNow.cpCount;
            checkpointTimer += 11.5;
            showEventToast("CHECKPOINT", "+11.5s TIME EXTENDED", 1.3);
            audio.playLapSplit(false);
          }
          if (checkpointTimer <= 0 && !myCarNow.time) {
            myCarNow.time = clock;
          }
        }

        // Record 10 Hz compact ghost during Time Trial / Ghost Race
        const lapT = clock - (myCarNow.lapStart || 0);
        if ((activeGameMode === "timetrial" || activeGameMode === "ghost") && lapT - ghostLastRecT >= 0.1) {
          ghostLastRecT = lapT;
          ghostRecSamples.push([
            Number(lapT.toFixed(2)),
            Number((((myCarNow.d % track.length) + track.length) % track.length).toFixed(2)),
            Number(myCarNow.x.toFixed(2)),
            Number((myCarNow.yawOffset || 0).toFixed(3)),
          ]);
        }
        if (activeGhostSamples) {
          ghostSampleNow = sampleGhostAt(activeGhostSamples, lapT);
        }

        // Record 30 Hz solo replay ring buffer (last 18 seconds)
        if (now - replayLastRecAt >= 33) {
          replayLastRecAt = now;
          replayFrames.push(
            cars
              .filter((c) => !c.traffic)
              .map((c) => ({
                id: c.id,
                cfg: c.cfg,
                d: c.d,
                x: c.x,
                v: c.v,
                yaw: c.yawOffset || 0,
                st: c.steerAngle || 0,
                b: c.boost,
                br: c.braking,
              })),
          );
          if (replayFrames.length > 540) replayFrames.shift();
        }
      }

      if (activeGameMode !== "freeroam" && (cars[0]?.time || clock >= 260)) {
        // Photo finish detection (< 0.25s margin to P2)
        const ord = order(cars);
        if (ord.length >= 2 && ord[0].time && ord[1].time && Math.abs(ord[1].time - ord[0].time) < 0.25) {
          showEventToast("PHOTO FINISH", `MARGIN ${(ord[1].time - ord[0].time).toFixed(3)}s`, 2.5);
        }
        renderPanel(true);
      }
    } else {
      sendNetworkInput(playerCtrl);
      clock += frameDt;
      if (clock > 0 && myCarNow && !myCarNow.time) {
        physicsState.clock = clock;
        stepFixed([myCarNow], { [me]: playerCtrl }, frameDt, physicsState, activeTrackId, {
          level: activeLevel,
          laps: totalLaps,
          handlingProfile: gameOpts.handlingProfile || "simcade",
          tcs: gameOpts.tcs,
          abs: gameOpts.abs,
          driftAssist: gameOpts.driftAssist,
          steerAssist: gameOpts.steerAssist,
          manualGear: gameOpts.trans === "manual",
          autoNitro: !!gameOpts.autoNitro,
          boostAllowed: true,
          freeRoam: roomMode === "freeroam",
          weather: activeWeather,
        });
        clock = physicsState.clock;
      }
      interpolateRemotes(now, frameDt);
    }
  }

  const inRace = mode === "race";
  menuHeroCar.cfg = previewCfg;
  menuHeroCar.livery = previewCfg.paint;
  const viewCarId = inRace && online && spectateId !== null ? spectateId : inRace ? me : 0;
  const playerCar = inRace
    ? cars.find((v) => !v.traffic && v.id === viewCarId) || myCarNow || cars[0]
    : menuHeroCar;

  if (inRace && playerCar) {
    if (clock < 0) {
      const n = Math.ceil(-clock);
      if (n < lastCountdownNum && n >= 1) {
        lastCountdownNum = n;
        audio.playCountdownBeep(false);
      }
      lastPlayerLap = 1;
    } else if (!announcedGo) {
      announcedGo = true;
      if (activeGameMode !== "freeroam") audio.playCountdownBeep(true);
    }

    if ((playerCar.lap || 1) > lastPlayerLap) {
      lastPlayerLap = playerCar.lap;
      ghostLastRecT = -1;
      const isFinal = lastPlayerLap === totalLaps;
      audio.playLapSplit(isFinal);
      const savedBest = career.bestLaps[activeTrackId];
      if (!announcedRecord && playerCar.lastLap > 0 && (!savedBest || playerCar.lastLap < savedBest)) {
        announcedRecord = true;
        audio.playVoice("record");
        showEventToast("PERSONAL BEST", fmtTime(playerCar.lastLap), 2.0);
      } else if (isFinal && !announcedFinalLap && activeGameMode !== "freeroam") {
        announcedFinalLap = true;
        audio.playVoice("finallap");
      }
    }

    const standings = order(cars);
    const curPos = Math.max(1, standings.indexOf(playerCar) + 1);
    if (clock > 4 && standings.length > 1 && curPos === 1 && prevPlayerPos > 1 && !announcedOvertake) {
      announcedOvertake = true;
      audio.playVoice("overtake");
      showEventToast("CLEAN OVERTAKE", "P1 RACE LEAD", 1.8);
    }
    prevPlayerPos = curPos;

    if (!optionsOpen && !pauseOpen && !photoModeOpen) updateSkillChain(playerCar, frameDt);

    const letterboxOn =
      !gameOpts.reducedMotion &&
      (clock < -0.1 || takedownCineTimer > 0.05 || reflexActive || playerCar.time > 0);
    $("cine-bars").classList.toggle("active", letterboxOn);

    setText(
      "hud-driver-tag",
      spectateId !== null
        ? `SPECTATING ${playerNames[spectateId] || `DRIVER ${spectateId + 1}`}`
        : `#${profile.num} ${profile.name.toUpperCase()}`,
    );
    setText(
      "position",
      activeGameMode === "freeroam"
        ? "ROAM"
        : activeGameMode === "drift"
          ? `${Math.round(playerCar.driftScore || 0)}`
          : standings.length <= 1
            ? "SOLO"
            : `P${curPos}`,
    );
    setText(
      "grid-total",
      activeGameMode === "drift"
        ? "PTS"
        : standings.length <= 1 || activeGameMode === "freeroam"
          ? ""
          : `/ ${standings.length}`,
    );
    setText(
      "lap",
      activeGameMode === "freeroam"
        ? "OPEN WORLD"
        : activeGameMode === "sprint"
          ? `STAGE ${Math.min(100, Math.round((playerCar.d / (track.length * 0.94)) * 100))}%`
          : `LAP ${Math.min(totalLaps, playerCar.lap || 1)} / ${totalLaps}`,
    );
    setText(
      "hud-cp",
      activeGameMode === "freeroam"
        ? (playerCar.inTunnel ? "TUNNEL" : (playerCar.surface || "ASPHALT").toUpperCase())
        : `CP ${playerCar.nextCp || 0} / ${CHECKPOINTS_PER_LAP}`,
    );
    setText("hud-track", `${track.name} · ${WEATHER_LABELS[activeWeather] || "Clear"}`);
    setText("minimap-label", track.name.split(" ")[0].toUpperCase());

    const curLapClock = Math.max(0, (playerCar.time || clock) - (playerCar.lapStart || 0));
    setText("timer", activeGameMode === "checkpoint" ? `${checkpointTimer.toFixed(2)}s` : fmtTime(playerCar.time || clock));
    setText("right-timing-lbl", activeGameMode === "checkpoint" ? "TIME LEFT" : "TOTAL");
    setText("lap-timer", fmtTime(curLapClock));
    setText("hud-compact-time", activeGameMode === "checkpoint" ? `${checkpointTimer.toFixed(1)}s` : fmtTime(curLapClock));
    setText("best-lap", playerCar.bestLap ? fmtTime(playerCar.bestLap) : "--:--.--");

    // Mode objective / On-Map Drift Zone / Rally pace note banner + completion awards!
    const objEl = $("mode-objective");
    const activeDz = clock > 0 ? driftZoneAt(activeTrackId, playerCar.d) : null;
    const dzEnabledMode = activeGameMode === "freeroam" || activeGameMode === "drift";
    if (prevActiveDz && (!activeDz || activeDz.id !== prevActiveDz.id)) {
      if (dzEnabledMode && prevDzScore >= 500) {
        const gPts = prevActiveDz.goldPts || 5000;
        const tier =
          prevDzScore >= gPts
            ? { label: "GOLD ★★★", cr: 500 }
            : prevDzScore >= gPts * 0.7
              ? { label: "SILVER ★★", cr: 300 }
              : prevDzScore >= gPts * 0.35
                ? { label: "BRONZE ★", cr: 150 }
                : { label: "COMPLETE", cr: 75 };
        career.credits += tier.cr;
        writeJson("topracing_career_v2", career);
        updateCareerPill();
        showEventToast(
          `DRIFT ZONE · ${tier.label}`,
          `${prevActiveDz.name} · ${prevDzScore.toLocaleString()} PTS${prevDzNewPb ? " · NEW PB!" : ""} · +${tier.cr} CR`,
          2.6,
        );
        audio.playSkillChime();
      }
      prevActiveDz = null;
      prevDzScore = 0;
      prevDzNewPb = false;
    }
    if (activeDz && dzEnabledMode) {
      const dzPts = Math.round(playerCar.driftZoneScore || 0);
      const pbKey = `dz_${activeDz.id}`;
      if (!prevActiveDz || prevActiveDz.id !== activeDz.id) {
        prevActiveDz = activeDz;
        prevDzNewPb = false;
      }
      prevDzScore = Math.max(prevDzScore, dzPts);
      if (dzPts > (career.bestDrift[pbKey] || 0)) {
        career.bestDrift[pbKey] = dzPts;
        prevDzNewPb = true;
      }
      objEl.hidden = false;
      setText(
        "mode-objective",
        `${activeDz.name.toUpperCase()} · ${dzPts.toLocaleString()} / ${activeDz.goldPts.toLocaleString()} PTS (PB ${(career.bestDrift[pbKey] || 0).toLocaleString()})`,
      );
    } else if (activeGameMode === "rally" && clock > 0) {
      objEl.hidden = false;
      setText("mode-objective", getRallyPaceNote(track, playerCar.d));
    } else if (activeGameMode === "drift" && clock > 0) {
      objEl.hidden = false;
      const target = activeCareerEvent?.targetPts || 8000;
      setText("mode-objective", `DRIFT TARGET ${Math.round(playerCar.driftScore || 0).toLocaleString()} / ${target.toLocaleString()} PTS`);
    } else if (activeGameMode === "checkpoint" && clock > 0) {
      objEl.hidden = false;
      setText("mode-objective", `GATES CLEARED: ${playerCar.cpCount || 0} · TIME: ${checkpointTimer.toFixed(1)}s`);
    } else {
      objEl.hidden = true;
    }

    // Optional Developer Physics Telemetry Overlay (hidden by default; Alt+T / ` / Settings)
    lastFrameMs = lastFrameMs * 0.9 + frameDt * 1000 * 0.1;
    if ((gameOpts.devTelemetry || gameOpts.collisionDebug) && now - lastDevTelDrawAt >= 66) {
      lastDevTelDrawAt = now;
      const telEl = $("dev-telemetry");
      if (telEl) {
        const deg = (r) => ((r || 0) * 57.2958).toFixed(1).padStart(6);
        const fz = playerCar.wheelLoad || [0, 0, 0, 0];
        const sp = playerCar.susp || [0, 0, 0, 0];
        const spdKmh = (Math.hypot(playerCar.vx || 0, playerCar.vz || 0) * 3.6).toFixed(1);
        const hName = getHandlingProfile(gameOpts.handlingProfile || "simcade").name.toUpperCase();
        const assists = [
          playerCar.absActive ? "ABS" : "abs",
          playerCar.tcsActive ? "TCS" : "tcs",
          playerCar.satActive ? "SAT" : "sat",
        ].join(" ");
        const lc = playerCar.lastContact;
        const contactLine = lc
          ? `HIT ${lc.kind.toUpperCase()} [CAT ${lc.cat}] N(${lc.nx.toFixed(2)},${lc.nz.toFixed(2)}) I=${(lc.impact || 0).toFixed(2)}`
          : `HIT NONE | BROAD ${playerCar._broadCandidates || 0} CANDS`;
        telEl.hidden = false;
        telEl.textContent =
          `PACEJKA V5.2 TELEMETRY  [${hName}]${gameOpts.collisionDebug ? " [COLL-DBG]" : ""}\n` +
          `SPD ${spdKmh.padStart(5)} km/h | G${playerCar.gear === -1 ? "R" : playerCar.gear} RPM ${Math.round((playerCar.rpm || 0) * 8500).toString().padStart(4)}\n` +
          `IN  T:${(playerCtrl.throttle * 100).toFixed(0).padStart(3)}% B:${(playerCtrl.brake * 100).toFixed(0).padStart(3)}% S:${(playerCtrl.steer * 100).toFixed(0).padStart(4)}% HB:${playerCtrl.handbrake ? 1 : 0}\n` +
          `POS (${(playerCar.wx || 0).toFixed(1)}, ${(playerCar.wz || 0).toFixed(1)}) PSI ${deg(playerCar.psi)}°\n` +
          `SLP β:${deg(playerCar.driftAngle)}°  αF:${deg(playerCar.alphaF)}° αR:${deg(playerCar.alphaR)}°\n` +
          `YAW ${deg(playerCar.yawRate)}°/s | SURF ${(playerCar.surface || "asphalt").toUpperCase()}${playerCar.inPlaza ? " [PAD]" : ""}\n` +
          `Fz  FL:${Math.round(fz[0])} FR:${Math.round(fz[1])} RL:${Math.round(fz[2])} RR:${Math.round(fz[3])}\n` +
          `SUS ${(sp[0] * 1000).toFixed(0)}/${(sp[1] * 1000).toFixed(0)}/${(sp[2] * 1000).toFixed(0)}/${(sp[3] * 1000).toFixed(0)} mm | ${assists}\n` +
          `${contactLine}\n` +
          `SIM ${lastPhysMs.toFixed(2)} ms (120Hz) | COL ${(playerCar._physStepMs || 0).toFixed(3)} ms | FRM ${lastFrameMs.toFixed(1)} ms`;
      }
    }

    const speedVal =
      gameOpts.units === "mph"
        ? Math.round(Math.abs(playerCar.v) * 2.23694)
        : Math.round(Math.abs(playerCar.v) * 3.6);
    setText("speed", speedVal);
    setText(
      "gear",
      playerCar.reversing || playerCar.gear === -1
        ? "R"
        : Math.abs(playerCar.v) < 0.5 && clock <= 0
          ? "N"
          : playerCar.gear || 1,
    );

    const bAllowedNow = online || (boostRuleEnabled && activeGameMode !== "timetrial");
    $("boost-row-wrap").hidden = !bAllowedNow;
    if (bAllowedNow) {
      const bInfo = getBooster(playerCar.cfg?.booster || 0);
      setText("boost-lbl", `[${String(keybinds.boost).replace(/^Key/, "")}] ${bInfo.name.toUpperCase()}`);
      $("boost").firstElementChild.style.width = `${Math.round(playerCar.fuel)}%`;
      $("boost").firstElementChild.style.background = playerCar.boost ? bInfo.hex : "#55dfff";
      $("boost-lbl").classList.toggle("nitro-on", !!playerCar.boost);
    }

    $("reflex-row").hidden = online || !!gameOpts.reducedMotion;
    if (!online && !gameOpts.reducedMotion) {
      $("reflex").firstElementChild.style.width = `${Math.round(reflexEnergy)}%`;
      $("reflex-lbl").classList.toggle("reflex-lbl-on", reflexActive || takedownCineTimer > 0);
    }

    const showSurf = playerCar.surface && playerCar.surface !== "asphalt" && playerCar.surface !== "curb";
    $("surface-tag").hidden = !showSurf;
    if (showSurf) setText("surface-tag", playerCar.surface.toUpperCase());

    const showDrift = !!playerCar.drifting;
    $("drift-tag").hidden = !showDrift;
    if (showDrift) {
      setText("drift-tag", `DRIFT ${Math.round(Math.abs(playerCar.driftAngle || 0) * 57.3)}° ×${playerCar.driftChain || 1}`);
    }
    $("draft-tag").hidden = !playerCar.drafting;

    $("ghost-delta-tag").hidden = !ghostSampleNow;
    if (ghostSampleNow) {
      const deltaM = ((playerCar.d % track.length) + track.length) % track.length - ghostSampleNow.d;
      const deltaSec = -deltaM / Math.max(25, Math.abs(playerCar.v) || 40);
      setText("ghost-delta-tag", `GHOST ${deltaSec <= 0 ? "" : "+"}${deltaSec.toFixed(2)}s`);
    }

    const rpmNorm = Math.max(0.08, Math.min(1, playerCar.rpm || 0.16));
    const rpmArcEl = $("rpm-arc-fill");
    if (rpmArcEl) {
      rpmArcEl.style.strokeDashoffset = String(Math.round(212 * (1 - rpmNorm)));
      const arcCls = rpmNorm >= 0.88 ? "chrono-arc-fill redline" : rpmNorm >= 0.68 ? "chrono-arc-fill amber" : "chrono-arc-fill";
      if (rpmArcEl.getAttribute("class") !== arcCls) rpmArcEl.setAttribute("class", arcCls);
    }
    const litCount = Math.round(rpmNorm * 16);
    for (let i = 0; i < 16; i++) {
      const cls =
        i < litCount
          ? i >= 13
            ? "rpm-led on-red"
            : i >= 9
              ? "rpm-led on-amber"
              : "rpm-led on-green"
          : "rpm-led";
      if (rpmLedEls[i].className !== cls) rpmLedEls[i].className = cls;
    }

    let text = "";
    if (clock < 0) text = String(Math.ceil(-clock));
    else if (clock < 0.85 && activeGameMode !== "freeroam") text = "GO";
    else if (playerCar.time) text = "FINISH";
    setText("count", text);
    if ($("skip-intro")) {
      $("skip-intro").hidden = !(clock < -0.25 && !skipIntro && activeGameMode !== "freeroam");
    }

    if (gameOpts.hudMinimap && now - lastMinimapDrawAt >= 32) {
      lastMinimapDrawAt = now;
      drawRotatingMinimap($("minimap"), activeTrackId, cars, viewCarId, ghostSampleNow);
    }
  }

  const tdCamStrength =
    takedownCineTimer > 0.2
      ? Math.min(1, (0.85 - takedownCineTimer) * 7 + 0.35)
      : takedownCineTimer > 0
        ? takedownCineTimer / 0.2
        : 0;
  const cineState = {
    timeScale,
    takedownCam: tdCamStrength,
    takedownDir: takedownDirActive,
    clock,
    skipIntro,
    revving: playerCtrl.throttle > 0.2,
    cameraShake: (gameOpts.cameraShake ?? 75) / 100,
    reducedMotion: !!gameOpts.reducedMotion,
    speedStreaks: gameOpts.speedStreaks !== false,
    units: gameOpts.units,
    ghostSample: ghostSampleNow,
  };

  audio.update(playerCar, inRace && clock > 0 && !optionsOpen && !pauseOpen && !photoModeOpen, cars, track.length, activeWeather, timeScale, activeTrackId);
  draw(inRace ? cars : [menuHeroCar], viewCarId, !inRace, now / 1000, activeTrackId, cameraMode, cineState);
  requestAnimationFrame(tickFrame);
}

requestAnimationFrame(tickFrame);
