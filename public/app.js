import {
  BOOSTERS,
  CALIPER_COLORS,
  FINISHES,
  GRID_SIZE,
  LIVERIES,
  RIM_COLORS,
  STANCES,
  TUNES,
  WHEEL_STYLES,
  WINGS,
  computeCarStats,
  encodeCarConfig,
  getBooster,
  getLevel,
  getLivery,
  getTrack,
  getVehicle,
  getWheelStyle,
  getWristband,
  grid,
  normalizeCarConfig,
  order,
  sanitizeDriverName,
  sanitizeDriverNumber,
  spawnTrafficCars,
  step,
  stepFixed,
} from "./race.js";
import { createAudioEngine } from "./audio.js";

const $ = (id) => document.getElementById(id);

let draw,
  clearSkidMarks,
  getTrackMapPoints,
  setBrakingLineVisible,
  setDriverPlate,
  setGarageFocus,
  setGraphicsQuality,
  setShowroomOrbit,
  setWeather,
  triggerBoosterPreview;

try {
  ({
    draw,
    clearSkidMarks,
    getTrackMapPoints,
    setBrakingLineVisible,
    setDriverPlate,
    setGarageFocus,
    setGraphicsQuality,
    setShowroomOrbit,
    setWeather,
    triggerBoosterPreview,
  } = await import("./world.js"));
} catch (err) {
  $("status").textContent = "Could not start 3D graphics. Enable WebGL 2 and reload.";
  throw err;
}

const audio = createAudioEngine();

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}

function writeJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

let garageCfg = normalizeCarConfig(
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
  }),
);

const profile = readJson("topracing_profile_v1", {
  name: "Driver",
  num: "04",
});
profile.name = sanitizeDriverName(profile.name);
profile.num = sanitizeDriverNumber(profile.num);

const gameOpts = readJson("topracing_opts_v3", {
  track: "nurburgring",
  weather: "clear",
  rivals: "0", // "0" | "3" | "5" | "tt"
  level: 2,
  laps: 3,
  traffic: false,
  autoNitro: false,
  cineSlowMo: true,
  tiltSteer: false,
  graphics: "ultra",
  tcs: "on",
  trans: "auto",
  units: "kmh",
  brakingLine: true,
});

const career = readJson("topracing_career_v1", {
  xp: 0,
  wins: 0,
  races: 0,
  bestLaps: {},
});

const rpmLedEls = [];
const rpmWrap = $("rpm-leds");
for (let i = 0; i < 16; i++) {
  const el = document.createElement("div");
  el.className = "rpm-led";
  rpmWrap.append(el);
  rpmLedEls.push(el);
}

let mode = "menu";
let activeTab = "race";
let activeGarageSub = "cars";
let selectedTrack = gameOpts.track || "nurburgring";
let selectedWeather = gameOpts.weather || "clear";
let selectedRivals = String(gameOpts.rivals ?? "0");
let selectedLevel = Number(gameOpts.level) || 2;
let selectedLaps = Number(gameOpts.laps) || 3;
let trafficEnabled = !!gameOpts.traffic;
let roomTrack = selectedTrack;
let roomWeather = selectedWeather;
let roomLevel = selectedLevel;
let fillBots = false;
let seatLiveries = {};
let seatConfigs = {};
let playerNames = {};
let playerNums = {};
let cars = [];
let remoteTargets = new Map(); // Smooth interpolation states for lag-free multiplayer!
let me = 0;
let clock = 0;
let physicsState = { clock: 0, accum: 0 };
let ws = null;
let keys = 0;
let touchBits = 0;
let touchAnalogSteer = 0;
let tiltSteerVal = 0;
const heldCodes = new Set();
let lastInputSentAt = 0;
let lastSentKey = "";
let roomCode = "";
let ids = [];
let prevFrame = 0;
let online = false;
let optionsOpen = false;
let cameraMode = "chase";
let prevGamepadCamBtn = false;
let prevGamepadLb = false;
let prevGamepadRb = false;
let pendingShiftUp = false;
let pendingShiftDown = false;
let lastCountdownNum = 4;
let announcedGo = false;
let announcedFinalLap = false;
let announcedOvertake = false;
let announcedRecord = false;
let prevPlayerPos = 6;
let raceAwarded = false;
let lastRumbleAt = 0;

// Cinematic Slow-Mo, Reflex Focus & Takedown state (Solo / Open Drive only)
let timeScale = 1.0;
let reflexEnergy = 100;
let reflexKeyHeld = false;
let touchSloMoHeld = false;
let takedownCineTimer = 0;
let takedownCooldown = 0;
let takedownDirActive = 1;
let takedownToastTimer = 0;

// Dirty-checked DOM text cache & 30 Hz minimap throttle to eliminate HUD GC / layout lag
const domTextCache = new Map();
function setText(id, val) {
  const s = String(val);
  if (domTextCache.get(id) === s) return;
  domTextCache.set(id, s);
  const el = $(id);
  if (el) el.textContent = s;
}
let lastMinimapDrawAt = 0;
const menuHeroCar = { ...grid(0, false, garageCfg), d: 3, x: 0.2, v: 0 };

// Skill Streak state
let skillPoints = 0;
let skillMult = 1;
let skillLabel = "";
let skillIdleTimer = 0;
let sessionSkillXp = 0;

const CLOUDFLARE_WS_ORIGIN = "wss://kumori-racing.kumori-racing.workers.dev";

function getWsOrigin() {
  if (
    (location.hostname === "127.0.0.1" || location.hostname === "localhost") &&
    location.port === "8787"
  ) {
    return `ws://${location.host}`;
  }
  if (location.hostname.endsWith(".workers.dev")) {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${location.host}`;
  }
  return CLOUDFLARE_WS_ORIGIN;
}

const fmtTime = (t) => {
  const s = Math.max(0, t);
  const mins = Math.floor(s / 60);
  const secs = (s % 60).toFixed(2).padStart(5, "0");
  return `${String(mins).padStart(2, "0")}:${secs}`;
};

// =========================================================================
// 2D CIRCUIT SILHOUETTE & ROTATING PLAYER-UP GPS MINIMAP (Prompt #35!)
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

  ctx.beginPath();
  map.poly.forEach(([nx, ny], i) => {
    if (i === 0) ctx.moveTo(toX(nx), toY(ny));
    else ctx.lineTo(toX(nx), toY(ny));
  });
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = w > 100 ? 6.5 : 4.5;
  ctx.strokeStyle = "#1c2635";
  ctx.stroke();

  ctx.lineWidth = w > 100 ? 3.2 : 2.2;
  ctx.strokeStyle = "#ff8c1a";
  ctx.stroke();

  const start = map.project(0, 0);
  ctx.save();
  ctx.translate(toX(start.nx), toY(start.ny));
  ctx.rotate(start.heading);
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(-4, -1.5, 8, 3);
  ctx.restore();
}

function drawRotatingMinimap(canvas, trackId, activeCars, myId) {
  if (!canvas || !activeCars.length) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const map = getTrackMapPoints(trackId);
  const player = activeCars.find((c) => !c.traffic && c.id === myId) || activeCars[0];
  if (!player) return;

  const pProj = map.project(player.d, player.x);
  const scale = w * 1.42;
  const anchorX = w * 0.5;
  const anchorY = h * 0.62;

  ctx.save();
  // Clip softly inside minimap frame
  ctx.beginPath();
  ctx.rect(2, 2, w - 4, h - 4);
  ctx.clip();

  // Translate to player anchor and rotate world UNDERNEATH so player arrow always points UP!
  ctx.translate(anchorX, anchorY);
  ctx.rotate(-pProj.heading);
  ctx.translate(-pProj.nx * scale, -pProj.ny * scale);

  // Track road casing + inner ribbon
  ctx.beginPath();
  map.poly.forEach(([nx, ny], i) => {
    if (i === 0) ctx.moveTo(nx * scale, ny * scale);
    else ctx.lineTo(nx * scale, ny * scale);
  });
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = 11;
  ctx.strokeStyle = "#192331";
  ctx.stroke();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = "#8ea3bc";
  ctx.stroke();

  // Start / finish checker bar
  const st = map.project(0, 0);
  ctx.save();
  ctx.translate(st.nx * scale, st.ny * scale);
  ctx.rotate(st.heading);
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(-6, -2.2, 12, 4.4);
  ctx.restore();

  // Street traffic markers
  for (const c of activeCars) {
    if (!c.traffic) continue;
    const cp = map.project(c.d, c.x);
    ctx.beginPath();
    ctx.arc(cp.nx * scale, cp.ny * scale, 3.0, 0, Math.PI * 2);
    ctx.fillStyle = "#94a3b8";
    ctx.fill();
  }

  // Rivals & multiplayer drivers
  for (const c of activeCars) {
    if (c.traffic || c.id === myId) continue;
    const cp = map.project(c.d, c.x);
    const liv = getLivery(c.cfg?.paint ?? c.livery ?? c.id);
    ctx.beginPath();
    ctx.arc(cp.nx * scale, cp.ny * scale, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = liv.hex;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#0b0e13";
    ctx.stroke();
  }
  ctx.restore();

  // Fixed UP-pointing player directional arrow at anchor
  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.beginPath();
  ctx.moveTo(0, -8.5);
  ctx.lineTo(6.2, 6.5);
  ctx.lineTo(0, 3.2);
  ctx.lineTo(-6.2, 6.5);
  ctx.closePath();
  ctx.fillStyle = "#ff8c1a";
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "#f4f1ea";
  ctx.stroke();
  ctx.restore();
}

// =========================================================================
// DRIVER LICENSE, PADDOCK DOCK, GARAGE & OPTIONS SYNC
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
  $("career-text").textContent = `${wb.name.toUpperCase()} · LVL ${driverLvl}`;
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

function syncAudioUi() {
  const p = audio.getPrefs();
  const sfxText = p.sfxEnabled ? "Sound On" : "Sound Off";
  $("sound").setAttribute("aria-pressed", String(p.sfxEnabled));
  $("sound").textContent = sfxText;
  $("hud-sound").textContent = sfxText;

  const radioMap = {
    electronic: "Electronic",
    synthwave: "Synthwave",
    racing: "Racing FM",
    cinematic: "Cinematic",
    chill: "Chill FM",
    off: "Radio Off",
  };
  const activeStation = p.musicEnabled ? p.musicStation : "off";
  $("music").setAttribute("aria-pressed", String(activeStation !== "off"));
  $("music").textContent = radioMap[activeStation] || "Radio Off";
  $("hud-music").textContent = activeStation === "off" ? "Radio Off" : "Radio On";

  $("opt-master").value = String(Math.round(p.masterVol * 100));
  $("opt-master-val").textContent = `${Math.round(p.masterVol * 100)}%`;
  $("opt-sfx").value = String(Math.round(p.sfxVol * 100));
  $("opt-sfx-val").textContent = `${Math.round(p.sfxVol * 100)}%`;
  $("opt-music").value = String(Math.round(p.musicVol * 100));
  $("opt-music-val").textContent = `${Math.round(p.musicVol * 100)}%`;
  $("opt-voice").checked = p.voiceEnabled;
  document.querySelectorAll("[data-station]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.station === p.musicStation));
  });
}

function syncOptionsUi() {
  setGraphicsQuality(gameOpts.graphics);
  setBrakingLineVisible(gameOpts.brakingLine);
  $("opt-braking-line").checked = !!gameOpts.brakingLine;
  $("opt-auto-nitro").checked = !!gameOpts.autoNitro;
  $("opt-slowmo").checked = gameOpts.cineSlowMo !== false;
  $("opt-tilt").checked = !!gameOpts.tiltSteer;
  document.querySelectorAll("[data-gfx]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.gfx === gameOpts.graphics));
  });
  document.querySelectorAll("[data-tcs]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.tcs === gameOpts.tcs));
  });
  document.querySelectorAll("[data-trans]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.trans === gameOpts.trans));
  });
  document.querySelectorAll("[data-units]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.units === gameOpts.units));
  });
  $("speed-unit").textContent = gameOpts.units === "mph" ? "MPH" : "KM/H";
}

function updateMenuSpecs() {
  const track = getTrack(selectedTrack);
  const lvl = getLevel(selectedLevel);
  const stats = computeCarStats(garageCfg);
  const liv = getLivery(garageCfg.paint);
  const fin = FINISHES[garageCfg.finish];
  const wheel = getWheelStyle(garageCfg.wheel);
  const booster = getBooster(garageCfg.booster);
  const totalKm = ((track.length * selectedLaps) / 1000).toFixed(1);

  setWeather(selectedWeather);

  const wLabel = selectedWeather === "wet" ? "After Rain" : selectedWeather === "overcast" ? "Overcast" : "Dry Sun";
  if (activeTab === "maps") {
    $("hero-car-title").textContent = track.name;
    $("hero-car-meta").textContent = `${track.seasonLabel} · ${(track.length / 1000).toFixed(2)} km · ${wLabel}`;
  } else {
    $("hero-car-title").textContent = stats.veh.name;
    $("hero-car-meta").textContent = `${track.name} · ${stats.veh.shortSpec} · ${wheel.name} · ${booster.name}`;
  }

  const rLabel =
    selectedRivals === "0"
      ? "Open Drive"
      : selectedRivals === "tt"
        ? "Time Trial"
        : `${selectedRivals} AI Rivals`;
  $("dock-summary").textContent = `${rLabel} · ${wLabel} · ${selectedLaps} Laps`;
  $("rivals-meta").textContent = rLabel;
  $("weather-meta").textContent = selectedWeather === "wet" ? "Wet Spray" : wLabel;
  $("level-xp-meta").textContent = `${lvl.name} · ${lvl.xpMult.toFixed(2)}x`;
  $("laps-meta").textContent = `${totalKm} km`;

  $("solo").firstElementChild.textContent =
    selectedRivals === "tt" ? "Start Time Trial" : selectedRivals === "0" ? "Open Drive" : "Drive Race";

  $("traffic-toggle").setAttribute("aria-pressed", String(trafficEnabled));
  $("traffic-toggle").textContent = trafficEnabled ? "Traffic: On" : "Traffic: Off";

  $("map-season-label").textContent = track.seasonLabel;
  const savedBest = career.bestLaps[track.id];
  $("map-best-lap").textContent = savedBest ? `Best: ${fmtTime(savedBest)}` : "Best: --:--.--";

  $("stat-speed-val").textContent = String(stats.speedScore);
  $("stat-grip-val").textContent = String(stats.gripScore);
  $("stat-accel-val").textContent = String(stats.accelScore);

  $("wheel-style-meta").textContent = wheel.name;
  $("rim-meta").textContent = RIM_COLORS[garageCfg.rim].name;
  $("caliper-meta").textContent = CALIPER_COLORS[garageCfg.caliper].name;
  $("booster-meta").textContent = booster.name;
  $("booster-desc").textContent = booster.desc;
  $("wing-meta").textContent = WINGS[garageCfg.wing].name;
  $("tune-meta").textContent = TUNES[garageCfg.tune].name;
  $("livery-name").textContent = liv.name;
  $("finish-meta").textContent = fin.name;
  $("stance-meta").textContent = STANCES[garageCfg.stance].name;

  document.querySelectorAll("[data-track]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.track === selectedTrack));
  });
  document.querySelectorAll("[data-rivals]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.rivals === selectedRivals));
  });
  document.querySelectorAll("[data-weather]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.weather === selectedWeather));
  });
  document.querySelectorAll("[data-level]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.level) === selectedLevel));
  });
  document.querySelectorAll("[data-laps]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.laps) === selectedLaps));
  });
  document.querySelectorAll("[data-model]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.model) === garageCfg.model));
  });
  document.querySelectorAll("[data-wheel]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.wheel) === garageCfg.wheel));
  });
  document.querySelectorAll("[data-booster]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.booster) === garageCfg.booster));
  });
  document.querySelectorAll("[data-finish]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.finish) === garageCfg.finish));
  });
  document.querySelectorAll("[data-wing]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.wing) === garageCfg.wing));
  });
  document.querySelectorAll("[data-tune]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.tune) === garageCfg.tune));
  });
  document.querySelectorAll("[data-stance]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.stance) === garageCfg.stance));
  });

  renderSwatchButtons($("livery-picker"), LIVERIES, garageCfg.paint, "livery-dot", (idx) => {
    garageCfg = normalizeCarConfig({ ...garageCfg, paint: idx });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  });
  renderSwatchButtons($("rim-picker"), RIM_COLORS, garageCfg.rim, "mini-dot", (idx) => {
    garageCfg = normalizeCarConfig({ ...garageCfg, rim: idx });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  });
  renderSwatchButtons($("caliper-picker"), CALIPER_COLORS, garageCfg.caliper, "mini-dot", (idx) => {
    garageCfg = normalizeCarConfig({ ...garageCfg, caliper: idx });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  });

  drawStaticCircuitCanvas($("race-mini-map"), selectedTrack);
  drawStaticCircuitCanvas($("map-preview"), selectedTrack);
}

function updateGarageCamera() {
  if (activeTab === "maps") {
    setGarageFocus("circuit");
  } else if (activeTab === "garage") {
    if (activeGarageSub === "wheels") setGarageFocus("wheels");
    else if (activeGarageSub === "boosters") setGarageFocus("booster");
    else setGarageFocus("overview");
  } else {
    setGarageFocus("overview");
  }
}

function setHubTab(tabId) {
  activeTab = tabId;
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.tab === tabId));
  });
  ["race", "maps", "garage", "multi"].forEach((id) => {
    $(`view-${id}`).hidden = id !== tabId;
  });
  if (tabId === "maps") drawStaticCircuitCanvas($("map-preview"), selectedTrack);
  updateMenuSpecs();
  updateGarageCamera();
}

function setGarageSubTab(subId) {
  activeGarageSub = subId;
  document.querySelectorAll("[data-gsub]").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.gsub === subId));
  });
  ["cars", "wheels", "boosters", "paint"].forEach((id) => {
    $(`gsub-${id}`).hidden = id !== subId;
  });
  updateGarageCamera();
}

document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.onclick = () => {
    audio.playUiTab();
    setHubTab(btn.dataset.tab);
  };
});

document.querySelectorAll("[data-gsub]").forEach((btn) => {
  btn.onclick = () => {
    audio.playUiClick();
    setGarageSubTab(btn.dataset.gsub);
  };
});

document.querySelectorAll("[data-rivals]").forEach((btn) => {
  btn.onclick = () => {
    selectedRivals = btn.dataset.rivals;
    gameOpts.rivals = selectedRivals;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-weather]").forEach((btn) => {
  btn.onclick = () => {
    selectedWeather = btn.dataset.weather;
    gameOpts.weather = selectedWeather;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

$("traffic-toggle").onclick = () => {
  trafficEnabled = !trafficEnabled;
  gameOpts.traffic = trafficEnabled;
  writeJson("topracing_opts_v3", gameOpts);
  audio.playUiClick();
  updateMenuSpecs();
};

document.querySelectorAll("[data-track]").forEach((btn) => {
  btn.onclick = () => {
    selectedTrack = btn.dataset.track;
    gameOpts.track = selectedTrack;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-level]").forEach((btn) => {
  btn.onclick = () => {
    selectedLevel = Number(btn.dataset.level);
    gameOpts.level = selectedLevel;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-laps]").forEach((btn) => {
  btn.onclick = () => {
    selectedLaps = Number(btn.dataset.laps);
    gameOpts.laps = selectedLaps;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

// Default signature paint per vehicle model when switching cars in garage
const signaturePaintByModel = [0, 1, 2, 3, 10, 5, 8, 9, 4, 7];
document.querySelectorAll("[data-model]").forEach((btn) => {
  btn.onclick = () => {
    const model = Number(btn.dataset.model);
    garageCfg = normalizeCarConfig({
      ...garageCfg,
      model,
      paint: signaturePaintByModel[model] ?? garageCfg.paint,
    });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-wheel]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, wheel: Number(btn.dataset.wheel) });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-booster]").forEach((btn) => {
  btn.onclick = () => {
    const b = Number(btn.dataset.booster);
    garageCfg = normalizeCarConfig({ ...garageCfg, booster: b });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playNitroBlast(b);
    triggerBoosterPreview();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-finish]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, finish: Number(btn.dataset.finish) });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-wing]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, wing: Number(btn.dataset.wing) });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-tune]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, tune: Number(btn.dataset.tune) });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-stance]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, stance: Number(btn.dataset.stance) });
    writeJson("topracing_garage_v2", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

// Interactive 360-degree Showroom Orbit Drag
let draggingOrbit = false;
let dragStartX = 0;
let dragStartY = 0;
let orbitYaw = 0;
let orbitPitch = 0;

window.addEventListener("pointerdown", (e) => {
  if (mode !== "menu" || optionsOpen) return;
  if (e.target.closest("#menu, #topbar, #panel, #options-modal")) return;
  draggingOrbit = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
});

window.addEventListener("pointermove", (e) => {
  if (!draggingOrbit) return;
  orbitYaw -= (e.clientX - dragStartX) * 0.008;
  orbitPitch = Math.max(-0.2, Math.min(0.4, orbitPitch + (e.clientY - dragStartY) * 0.004));
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  setShowroomOrbit(orbitYaw, orbitPitch);
});

window.addEventListener("pointerup", () => {
  draggingOrbit = false;
});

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
// OPTIONS MODAL HANDLERS
// =========================================================================

function setOptionsOpen(open) {
  optionsOpen = !!open;
  $("options-backdrop").hidden = !optionsOpen;
  if (optionsOpen) {
    syncAudioUi();
    syncOptionsUi();
  }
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

$("opt-master").oninput = (e) => {
  audio.setPrefs({ masterVol: Number(e.target.value) / 100 });
  syncAudioUi();
};
$("opt-sfx").oninput = (e) => {
  audio.setPrefs({ sfxVol: Number(e.target.value) / 100 });
  syncAudioUi();
};
$("opt-music").oninput = (e) => {
  audio.setPrefs({ musicVol: Number(e.target.value) / 100 });
  syncAudioUi();
};
document.querySelectorAll("[data-station]").forEach((btn) => {
  btn.onclick = () => {
    audio.setPrefs({ musicStation: btn.dataset.station });
    audio.playUiClick();
    syncAudioUi();
  };
});
$("opt-voice").onchange = (e) => {
  audio.setPrefs({ voiceEnabled: e.target.checked });
  audio.playUiClick();
  syncAudioUi();
};

document.querySelectorAll("[data-gfx]").forEach((btn) => {
  btn.onclick = () => {
    gameOpts.graphics = btn.dataset.gfx;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});
document.querySelectorAll("[data-tcs]").forEach((btn) => {
  btn.onclick = () => {
    gameOpts.tcs = btn.dataset.tcs;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});
document.querySelectorAll("[data-trans]").forEach((btn) => {
  btn.onclick = () => {
    gameOpts.trans = btn.dataset.trans;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});
document.querySelectorAll("[data-units]").forEach((btn) => {
  btn.onclick = () => {
    gameOpts.units = btn.dataset.units;
    writeJson("topracing_opts_v3", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});
$("opt-braking-line").onchange = (e) => {
  gameOpts.brakingLine = e.target.checked;
  writeJson("topracing_opts_v3", gameOpts);
  audio.playUiClick();
  syncOptionsUi();
};
$("opt-auto-nitro").onchange = (e) => {
  gameOpts.autoNitro = e.target.checked;
  writeJson("topracing_opts_v3", gameOpts);
  audio.playUiClick();
  syncOptionsUi();
};
$("opt-slowmo").onchange = (e) => {
  gameOpts.cineSlowMo = e.target.checked;
  writeJson("topracing_opts_v3", gameOpts);
  audio.playUiClick();
};
$("opt-tilt").onchange = async (e) => {
  gameOpts.tiltSteer = e.target.checked;
  writeJson("topracing_opts_v3", gameOpts);
  if (gameOpts.tiltSteer && typeof DeviceOrientationEvent?.requestPermission === "function") {
    try {
      await DeviceOrientationEvent.requestPermission();
    } catch {}
  }
  audio.playUiClick();
};

window.addEventListener("deviceorientation", (ev) => {
  if (!gameOpts.tiltSteer) {
    tiltSteerVal = 0;
    return;
  }
  const tilt = Math.abs(window.orientation || 0) === 90 ? ev.beta || 0 : ev.gamma || 0;
  const norm = Math.max(-1, Math.min(1, tilt / 28));
  tiltSteerVal = Math.abs(norm) < 0.08 ? 0 : norm;
});

// =========================================================================
// VIEW ROUTING, SOLO DRIVE & LAG-FREE CLIENT-PREDICTED MULTIPLAYER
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
}

function goHome(note = "") {
  if (ws) {
    ws.onclose = null;
    ws.onmessage = null;
    ws.close();
    ws = null;
  }
  online = false;
  me = 0;
  heldCodes.clear();
  touchBits = 0;
  touchAnalogSteer = 0;
  keys = 0;
  ids = [];
  remoteTargets.clear();
  seatLiveries = {};
  seatConfigs = {};
  playerNames = {};
  playerNums = {};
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
  const pos = standings.indexOf(playerCar) + 1;
  const lvl = getLevel(activeLevel);
  const baseXp =
    standings.length <= 1
      ? 180
      : pos === 1
        ? 300
        : pos === 2
          ? 210
          : pos === 3
            ? 150
            : 90;
  const earnedXp = Math.round(baseXp * lvl.xpMult) + sessionSkillXp;
  career.xp += earnedXp;
  career.races += 1;
  if (pos === 1 && standings.length > 1) career.wins += 1;
  if (playerCar.bestLap > 0) {
    const prev = career.bestLaps[activeTrackId];
    if (!prev || playerCar.bestLap < prev) career.bestLaps[activeTrackId] = playerCar.bestLap;
  }
  writeJson("topracing_career_v1", career);
  updateCareerPill();

  audio.playFinishFanfare(pos === 1);
  if (pos === 1) audio.playVoice("win");

  const wb = getWristband(career.xp);
  const skillNote = sessionSkillXp > 0 ? ` (+${sessionSkillXp} Skill)` : "";
  return `P${pos} Finish · +${earnedXp} XP${skillNote} · ${wb.name} Wristband`;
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
    ? `${track.name} · ${activeWeather === "wet" ? "After Rain" : "Dry"} · Finish Order`
    : `${track.name} · ${ids.length} of ${GRID_SIZE} human drivers connected`;
  $("copy").hidden = !online;
  $("copy").textContent = "Copy Invite Link";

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
    $("lobby-weather-name").textContent =
      roomWeather === "wet" ? "After Rain" : roomWeather === "overcast" ? "Overcast" : "Dry Sun";
    document.querySelectorAll("[data-lobby-weather]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.lobbyWeather === roomWeather));
      btn.disabled = !isHost;
    });
    $("bots-toggle").checked = fillBots;
    $("bots-toggle").disabled = !isHost;
  }

  const canStart = !online || (isHost && ids.length >= 1);
  $("start").disabled = !canStart;
  $("start").textContent = !online
    ? "Drive Again"
    : !isHost
      ? "Waiting for Host"
      : isResults
        ? "Rematch"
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
          ? `${numStr} Rival ${entry.id}`
          : `${numStr} ${playerNames[entry.id] || `Driver ${entry.id + 1}`}`;
    name.textContent = isResults ? `P${idx + 1}  ${label}` : label;

    const sub = document.createElement("span");
    sub.className = "driver-sub";
    sub.textContent =
      isResults && entry.bestLap
        ? `${veh.name} · Best ${fmtTime(entry.bestLap)}`
        : `${veh.name} · ${getWheelStyle(cfg.wheel).name} · ${getBooster(cfg.booster).name}`;
    main.append(name, sub);

    const badge = document.createElement("span");
    badge.className = "driver-badge";
    if (isResults) {
      if (entry.time) {
        badge.textContent =
          idx === 0 || !winnerTime
            ? fmtTime(entry.time)
            : `+${(entry.time - winnerTime).toFixed(2)}s`;
      } else {
        const totLaps = online ? track.laps : selectedLaps;
        badge.textContent = online || clock >= 260 ? "DNF" : `LAP ${entry.lap}/${totLaps}`;
      }
    } else {
      badge.textContent = entry.isHost ? "HOST" : "READY";
    }

    row.append(swatch, main, badge);
    $("list").append(row);
  });
}

function resetRaceTriggers() {
  lastCountdownNum = 4;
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
  timeScale = 1.0;
  reflexEnergy = 100;
  reflexKeyHeld = false;
  touchSloMoHeld = false;
  takedownCineTimer = 0;
  takedownCooldown = 0;
  takedownToastTimer = 0;
  $("skill-feed").hidden = true;
  $("takedown-toast").hidden = true;
  $("cine-bars").classList.remove("active");
}

function startSolo() {
  me = 0;
  online = false;
  roomTrack = selectedTrack;
  roomWeather = selectedWeather;
  roomLevel = selectedLevel;
  clearSkidMarks();
  resetRaceTriggers();
  setWeather(selectedWeather);

  const aiCount =
    selectedRivals === "0" || selectedRivals === "tt"
      ? 0
      : Math.max(0, Math.min(5, Number(selectedRivals) || 0));
  const otherPaints = LIVERIES.map((_, i) => i).filter((i) => i !== garageCfg.paint);

  cars = [grid(0, false, garageCfg)];
  for (let id = 1; id <= aiCount; id++) {
    cars.push(
      grid(id, true, {
        model: id % 5,
        paint: otherPaints[(id - 1) % otherPaints.length],
        finish: id % 3 === 0 ? 1 : 0,
        rim: id % RIM_COLORS.length,
        caliper: id % CALIPER_COLORS.length,
        wing: id % 3,
        tune: 0,
        stance: 1,
        wheel: id % WHEEL_STYLES.length,
        booster: id % BOOSTERS.length,
      }),
    );
  }
  if (trafficEnabled) {
    cars.push(...spawnTrafficCars(selectedTrack, 6));
  }

  clock = -3;
  physicsState = { clock: -3, accum: 0 };
  showView("race");
  audio.playVoice("grid");
}

function applyCompactTick(data) {
  const srvTime = data.t;
  // Gently align race clock without harsh jumps
  if (Math.abs(srvTime - clock) > 0.35 || srvTime <= 0) {
    clock = srvTime;
  } else {
    clock += (srvTime - clock) * 0.25;
  }

  const nowMs = performance.now();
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
    ] = row;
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
      car = grid(id, !ids.includes(id), seatConfigs[id] || id);
      cars.push(car);
    }

    if (id === me && clock > 0) {
      // Smooth velocity-compensated prediction target (zero harsh snapping!)
      remoteTargets.set(id, {
        d,
        x,
        v,
        dx,
        fuel,
        lap,
        bestLap,
        time: finTime,
        collided,
        sparkPower,
        at: nowMs,
      });
    } else {
      // Store smooth velocity-assisted target for remote human/AI cars
      remoteTargets.set(id, {
        d,
        x,
        v,
        dx,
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
        bestLap,
        time: finTime,
        at: nowMs,
      });
    }
  }
}

function connectRoom(isCreate) {
  if (ws) return;
  const entered = $("code").value.trim().toUpperCase();
  if (!isCreate && !/^[A-Z0-9]{5}$/.test(entered)) {
    $("status").textContent = "Enter a 5-character room code to join.";
    $("code").focus();
    return;
  }

  roomCode = isCreate
    ? Array.from(
        crypto.getRandomValues(new Uint8Array(5)),
        (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
      ).join("")
    : entered;

  $("status").textContent = isCreate
    ? `Hosting room ${roomCode}…`
    : `Connecting to room ${roomCode}…`;

  ws = new WebSocket(`${getWsOrigin()}/room/${roomCode}${isCreate ? "?create" : ""}`);

  ws.onopen = () => {
    ws.send(`name:${profile.num}:${profile.name}`);
    ws.send(`cfg:${encodeCarConfig(garageCfg)}`);
    if (isCreate) {
      ws.send(`track:${selectedTrack}`);
      ws.send(`weather:${selectedWeather}`);
      ws.send(`level:${selectedLevel}`);
    }
  };

  ws.onclose = (ev) => {
    goHome(ev.reason || "Disconnected from room. Try again.");
  };

  ws.onmessage = (ev) => {
    const data = JSON.parse(ev.data);
    if ("id" in data) {
      me = data.id;
      online = true;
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
    roomTrack = data.trackId || "nurburgring";
    roomWeather = data.weather || "clear";
    roomLevel = Number(data.level) || 2;
    fillBots = !!data.fillBots;
    clock = data.time;
    cars = data.cars || [];
    remoteTargets.clear();
    setWeather(roomWeather);

    if (data.phase === "race") {
      if (mode !== "race") {
        clearSkidMarks();
        resetRaceTriggers();
        showView("race");
        audio.playVoice("grid");
      }
    } else {
      renderPanel(data.phase === "results");
    }
  };
}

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

document.querySelectorAll("[data-lobby-track]").forEach((btn) => {
  btn.onclick = () => {
    if (ws?.readyState === 1) ws.send(`track:${btn.dataset.lobbyTrack}`);
  };
});

document.querySelectorAll("[data-lobby-weather]").forEach((btn) => {
  btn.onclick = () => {
    if (ws?.readyState === 1) ws.send(`weather:${btn.dataset.lobbyWeather}`);
  };
});

$("bots-toggle").onchange = (e) => {
  if (ws?.readyState === 1) ws.send(e.target.checked ? "bots:1" : "bots:0");
};

$("solo").onclick = () => {
  audio.playUiClick();
  goHome();
  startSolo();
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

$("back").onclick = $("quit").onclick = () => {
  audio.playUiClick();
  goHome();
};
$("cam-btn").onclick = cycleCamera;
$("sound").onclick = $("hud-sound").onclick = () => {
  audio.toggleSfx();
  syncAudioUi();
};
$("music").onclick = $("hud-music").onclick = () => {
  audio.cycleMusic();
  syncAudioUi();
};

// =========================================================================
// UNIVERSAL CONTROLS: KEYBOARD + XBOX / PLAYSTATION DUALSENSE + TOUCH PAD
// =========================================================================

const keyMap = {
  ArrowUp: 1,
  KeyW: 1,
  ArrowDown: 2,
  KeyS: 2,
  ArrowLeft: 4,
  KeyA: 4,
  ArrowRight: 8,
  KeyD: 8,
  KeyX: 16,
  KeyN: 16,
  ShiftLeft: 16,
  ShiftRight: 16,
  Space: 32,
  KeyZ: 32,
  KeyR: 64,
};

function rebuildKeys() {
  let next = touchBits;
  for (const code of heldCodes) {
    if (keyMap[code]) next |= keyMap[code];
  }
  keys = next;
}

onkeydown = (e) => {
  // Never hijack typing inside driver name, race number, or room code inputs!
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
    if (e.code === "Escape") e.target.blur();
    return;
  }
  if (e.code === "Escape") {
    if (optionsOpen) setOptionsOpen(false);
    else if (mode !== "menu") goHome();
    return;
  }
  if (optionsOpen) return;
  if ((e.code === "KeyC" || e.code === "KeyV") && mode === "race" && !e.repeat) {
    cycleCamera();
    return;
  }
  if (e.code === "KeyF" && mode === "race") {
    e.preventDefault();
    reflexKeyHeld = true;
    return;
  }
  if (mode === "race" && !e.repeat && gameOpts.trans === "manual") {
    if (e.code === "KeyE") {
      pendingShiftUp = true;
      return;
    }
    if (e.code === "KeyQ") {
      pendingShiftDown = true;
      return;
    }
  }
  if (mode === "race" && keyMap[e.code]) {
    e.preventDefault();
    heldCodes.add(e.code);
    rebuildKeys();
  }
};

onkeyup = (e) => {
  if (e.code === "KeyF") reflexKeyHeld = false;
  if (heldCodes.delete(e.code)) rebuildKeys();
};

onblur = () => {
  heldCodes.clear();
  reflexKeyHeld = false;
  touchSloMoHeld = false;
  touchBits = 0;
  touchAnalogSteer = 0;
  rebuildKeys();
};

// Mobile / Tablet Analog Touch Steer Pad
const steerPad = $("touch-steer-pad");
const steerKnob = $("touch-steer-knob");
let steerPointerId = null;

function updateTouchSteer(clientX) {
  const rect = steerPad.getBoundingClientRect();
  const norm = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
  touchAnalogSteer = Math.abs(norm) < 0.06 ? 0 : norm;
  steerKnob.style.left = `${50 + touchAnalogSteer * 34}%`;
}

steerPad.addEventListener("pointerdown", (e) => {
  steerPointerId = e.pointerId;
  steerPad.setPointerCapture(e.pointerId);
  updateTouchSteer(e.clientX);
});
steerPad.addEventListener("pointermove", (e) => {
  if (e.pointerId === steerPointerId) updateTouchSteer(e.clientX);
});
const resetTouchSteer = () => {
  steerPointerId = null;
  touchAnalogSteer = 0;
  steerKnob.style.left = "50%";
};
steerPad.addEventListener("pointerup", resetTouchSteer);
steerPad.addEventListener("lostpointercapture", resetTouchSteer);

document.querySelectorAll("[data-k]").forEach((btn) => {
  const bit = Number(btn.dataset.k);
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId);
    touchBits |= bit;
    rebuildKeys();
  };
  btn.onlostpointercapture = () => {
    touchBits &= ~bit;
    rebuildKeys();
  };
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

// Live Xbox / PlayStation DualSense Controller Detection & Haptic Rumble
function updatePadIndicator(pad) {
  const pill = $("pad-pill");
  if (!pad) {
    pill.hidden = true;
    return;
  }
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

function sendNetworkInput(ctrl) {
  if (!online || ws?.readyState !== 1 || mode !== "race") return;
  const now = performance.now();
  const flags =
    (ctrl.boost ? 16 : 0) |
    (ctrl.handbrake ? 32 : 0) |
    (ctrl.reset ? 64 : 0) |
    (ctrl.shiftUp ? 128 : 0) |
    (ctrl.shiftDown ? 256 : 0);
  const packet = `i:${ctrl.throttle.toFixed(2)},${ctrl.brake.toFixed(2)},${ctrl.steer.toFixed(2)},${flags}`;
  if (packet === lastSentKey && now - lastInputSentAt < 180) return;
  if (now - lastInputSentAt < 33 && flags === 0) return; // Cap analog stream cleanly at 30 Hz
  lastSentKey = packet;
  lastInputSentAt = now;
  ws.send(packet);
}

function pollControls(playerCar) {
  let throttle = keys & 1 ? 1 : 0;
  let brake = keys & 2 ? 1 : 0;
  let steer = Number(!!(keys & 8)) - Number(!!(keys & 4));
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
    const rawX = pad.axes[0] || 0;
    const dead = 0.07;
    const mag = Math.abs(rawX) > dead ? (Math.abs(rawX) - dead) / (1 - dead) : 0;
    const curvedSteer = Math.sign(rawX) * Math.pow(Math.min(1, mag), 1.4);
    const rt = pad.buttons[7]?.value || 0;
    const lt = pad.buttons[6]?.value || 0;

    if (rt > throttle) throttle = rt;
    if (lt > brake) brake = lt;
    if (Math.abs(curvedSteer) > Math.abs(steer)) steer = curvedSteer;
    // A/Cross (0) or X/Square (2) -> Booster, B/Circle (1) -> Drift, Y/Triangle (3) -> Camera, L3 (10) -> Reflex Slo-Mo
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
      else if (playerCar.onCurb && playerCar.v > 18) triggerHaptics(pad, 0.28, 0.16, 60);
    }
  }

  return { throttle, brake, steer, boost, handbrake, reset, shiftUp, shiftDown, slowMoHold };
}

// =========================================================================
// LOCALHOST-ONLY VISUAL QA STAGING HELPER (never runs on production)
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
  const qaWheel = params.get("wheel");
  const qaBooster = params.get("booster");
  const qaName = params.get("name");
  if (qaName) {
    profile.name = sanitizeDriverName(qaName);
    $("driver-name").value = profile.name;
    setDriverPlate(profile.num, profile.name);
  }
  if (qaTrack && ["nurburgring", "hakone", "tokyo", "frozen", "derwent", "bayside", "desert"].includes(qaTrack)) {
    selectedTrack = qaTrack;
  }
  if (qaWeather && ["clear", "golden", "overcast", "rain", "wet", "fog", "night", "sunrise", "sunset", "snow"].includes(qaWeather)) {
    selectedWeather = qaWeather === "wet" ? "rain" : qaWeather;
  }
  if (qaModel && /^[0-9]$/.test(qaModel)) {
    const m = Number(qaModel);
    garageCfg = normalizeCarConfig({
      ...garageCfg,
      model: m,
      paint: signaturePaintByModel[m] ?? 0,
    });
  }
  if (qaWheel && ["0", "1", "2", "3", "4"].includes(qaWheel)) {
    garageCfg = normalizeCarConfig({ ...garageCfg, wheel: Number(qaWheel) });
  }
  if (qaBooster && ["0", "1", "2", "3"].includes(qaBooster)) {
    garageCfg = normalizeCarConfig({ ...garageCfg, booster: Number(qaBooster) });
  }
  updateMenuSpecs();

  if (qa === "maps") setHubTab("maps");
  else if (qa === "garage") setHubTab("garage");
  else if (qa === "wheels") {
    setHubTab("garage");
    setGarageSubTab("wheels");
  } else if (qa === "boosters") {
    setHubTab("garage");
    setGarageSubTab("boosters");
    triggerBoosterPreview();
  } else if (qa === "multi") setHubTab("multi");
  else if (qa === "options") setOptionsOpen(true);
  else if (qa === "drift") {
    selectedRivals = "0";
    startSolo();
    clock = 1.2;
    qaAutoDrive = true;
    const c0 = cars[0];
    c0.d = 120;
    c0.x = -2.2;
    c0.v = 68;
  } else if (qa === "takedown") {
    selectedRivals = "3";
    startSolo();
    clock = 4.2;
    qaAutoDrive = true;
    const c0 = cars[0];
    const c1 = cars[1];
    c0.d = 185;
    c0.x = -0.5;
    c0.v = 84;
    c1.d = 189.5;
    c1.x = 1.8;
    c1.v = 68;
    c1.wipeout = 1.35;
    c1.wipeoutDir = 1;
    c1.sparkPower = 1.0;
    c0.sparkPower = 0.85;
    c0.sparkSide = 1;
    takedownCineTimer = 0.72;
    takedownToastTimer = 4.0;
    takedownDirActive = 1;
    timeScale = 0.28;
    $("takedown-title").textContent = "TAKEDOWN";
    $("takedown-sub").textContent = "SIDE SLAM · +500 XP · +25% BOOST";
    $("takedown-toast").hidden = false;
    $("cine-bars").classList.add("active");
  } else if (["chase", "close", "far", "hood", "bumper", "cockpit", "cinematic", "nitro", "wide", "results"].includes(qa)) {
    selectedRivals = qa === "wide" ? "0" : "3";
    startSolo();
    clock = 0;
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
    const steps = qa === "results" ? 60 * 110 : 60 * 6;
    for (let i = 1; i <= steps; i++) {
      clock = i / 60;
      const meCar = cars[0];
      const track = getTrack(selectedTrack);
      const curve = track.bend(meCar.d);
      const force = curve * (meCar.v / 62) ** 2 * 4.55;
      const latGain = Math.max(9.5, Math.min(17.5, meCar.v * 0.94));
      const targetX = qa === "wide" ? track.roadHalf + 2.4 : 0.2;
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
        { level: selectedLevel, laps: selectedLaps, tcs: gameOpts.tcs, weather: selectedWeather },
      );
    }
    if (qa === "results") renderPanel(true);
  }
}

// =========================================================================
// MAIN 60-120 FPS LOOP (ZERO-LAG CLIENT-PREDICTED PHYSICS + SMOOTH REMOTES)
// =========================================================================

let lastPlayerLap = 1;

function updateSkillChain(playerCar, dt) {
  if (!playerCar || playerCar.time || clock <= 0.5) return;
  // Never wipe the player's streak on an offensive Takedown!
  if (playerCar.collided > 0.52 && !(playerCar.justTakedown > 0) && takedownCineTimer <= 0) {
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
  } else if (playerCar.sparkPower > 0.35 && playerCar.v > 32) {
    gain = 240 * dt;
    nextLabel = "SIDE GRIND";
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

function tickFrame(now) {
  const frameDt = Math.min(0.055, Math.max(0.001, (now - prevFrame) / 1000));
  prevFrame = now;
  const activeTrackId = online ? roomTrack : selectedTrack;
  const activeWeather = online ? roomWeather : selectedWeather;
  const activeLevel = online ? roomLevel : selectedLevel;
  const track = getTrack(activeTrackId);
  const totalLaps = online ? track.laps : selectedLaps;

  const myCarNow = cars.find((v) => !v.traffic && v.id === me) || cars[0];
  const playerCtrl = pollControls(myCarNow);

  if (qaAutoDrive && mode === "race" && !online && cars[0]) {
    const c0 = cars[0];
    if (qaModeTag === "drift") {
      // Continuously hold a clean high-speed sideways drift around the bend for visual QA!
      playerCtrl.throttle = 1;
      playerCtrl.brake = 0;
      playerCtrl.steer = 0.88;
      playerCtrl.handbrake = true;
      playerCtrl.boost = false;
      if (c0.x > 4.2) c0.x = -2.2;
    } else if (qaModeTag === "takedown") {
      // Keep the takedown Slow-Mo action frame live so visual QA inspects the spinning rival + titanium sparks!
      playerCtrl.throttle = 1;
      playerCtrl.steer = 0.08;
      playerCtrl.boost = true;
      takedownCineTimer = 0.58;
      takedownToastTimer = 2.0;
      const c1 = cars[1];
      if (c1) {
        c1.d = c0.d + 5.8;
        c1.x = c0.x + 2.55;
        c1.wipeout = 1.02;
        c1.wipeoutDir = 1;
        c1.sparkPower = 1.0;
      }
      c0.sparkPower = 0.92;
      c0.sparkSide = 1;
    } else {
      const curve = track.bend(c0.d);
      const force = curve * (c0.v / 62) ** 2 * 4.55;
      const latGain = Math.max(9.5, Math.min(17.5, c0.v * 0.94));
      const targetX = qaModeTag === "wide" ? track.roadHalf + 2.4 : 0.2;
      playerCtrl.throttle = c0.v < (qaAutoBoost ? 106 : 86) ? 1 : 0;
      playerCtrl.brake = c0.v > (qaAutoBoost ? 110 : 90) ? 0.35 : 0;
      playerCtrl.steer = Math.max(-1, Math.min(1, (targetX - c0.x) * 0.72 + force / latGain));
      playerCtrl.boost = qaAutoBoost;
    }
  }

  // Cinematic Slow-Mo & Reflex Focus Controller (Solo / Open Drive only so MP clock stays exact!)
  let reflexActive = false;
  if (mode === "race" && !optionsOpen && !online && clock > 0 && myCarNow && !myCarNow.time) {
    takedownCooldown = Math.max(0, takedownCooldown - frameDt);
    takedownToastTimer = Math.max(0, takedownToastTimer - frameDt);

    if (myCarNow.justTakedown > 0.3 && takedownToastTimer <= 0.2) {
      skillPoints += 500;
      skillMult = Math.min(5, 1 + Math.floor(skillPoints / 600));
      setText("skill-label", "TAKEDOWN");
      setText("skill-score", `+${Math.round(skillPoints)} ×${skillMult}`);
      $("skill-feed").hidden = false;
      setText("takedown-title", "TAKEDOWN");
      setText("takedown-sub", "SIDE SLAM · +500 XP · +25% BOOST");
      $("takedown-toast").hidden = false;
      takedownToastTimer = 1.85;
      takedownDirActive = myCarNow.takedownDir || 1;
      audio.playTakedownImpact();
      if (gameOpts.cineSlowMo !== false && takedownCooldown <= 0) {
        takedownCineTimer = 0.85;
        takedownCooldown = 5.5;
      }
    }

    if (takedownCineTimer > 0) {
      takedownCineTimer = Math.max(0, takedownCineTimer - frameDt);
    }
    if (takedownToastTimer <= 0) {
      $("takedown-toast").hidden = true;
    }

    reflexActive = !!(playerCtrl.slowMoHold && reflexEnergy > 4 && takedownCineTimer <= 0);
    if (reflexActive) {
      reflexEnergy = Math.max(0, reflexEnergy - frameDt * 30);
      // Sharper steering precision during Reflex Focus Slow-Mo
      playerCtrl.steer = Math.max(-1, Math.min(1, playerCtrl.steer * 1.24));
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
  }

  if (mode === "race" && !optionsOpen) {
    if (!online) {
      const scaledDt = frameDt * (clock < 0 ? 1.0 : timeScale);
      physicsState.clock = clock;
      stepFixed(cars, { 0: playerCtrl }, scaledDt, physicsState, activeTrackId, {
        level: activeLevel,
        laps: totalLaps,
        tcs: gameOpts.tcs,
        abs: gameOpts.abs || "on",
        driftAssist: gameOpts.driftAssist || "on",
        steerAssist: gameOpts.steerAssist || "normal",
        manualGear: gameOpts.trans === "manual",
        autoNitro: !!gameOpts.autoNitro,
        boostAllowed: selectedRivals !== "tt",
        freeRoam: selectedRivals === "0",
        weather: activeWeather,
      });
      clock = physicsState.clock;
      if (cars[0]?.time || (selectedRivals !== "0" && clock >= 260)) renderPanel(true);
    } else {
      // LAG-FREE ONLINE MODE: Stream analog controls + smooth exponential reconciliation!
      sendNetworkInput(playerCtrl);
      clock += frameDt;
      if (clock > 0 && myCarNow && !myCarNow.time) {
        let rem = frameDt;
        while (rem > 0) {
          const h = Math.min(1 / 90, rem);
          rem -= h;
          step([myCarNow], { [me]: playerCtrl }, h, clock, activeTrackId, {
            level: activeLevel,
            laps: totalLaps,
            tcs: gameOpts.tcs,
            manualGear: gameOpts.trans === "manual",
            autoNitro: !!gameOpts.autoNitro,
            weather: activeWeather,
          });
        }
        const localTgt = remoteTargets.get(me);
        if (localTgt) {
          const age = Math.min(0.09, (now - localTgt.at) / 1000);
          const predD = localTgt.time ? localTgt.d : localTgt.d + localTgt.v * age;
          const predX = localTgt.time ? localTgt.x : localTgt.x + localTgt.dx * age;
          const errD = predD - myCarNow.d;
          const errX = predX - myCarNow.x;
          if (Math.abs(errD) > 15 || Math.abs(errX) > 4.8) {
            myCarNow.d = predD;
            myCarNow.x = predX;
            myCarNow.v = localTgt.v;
          } else {
            const kPos = 1 - Math.exp(-frameDt * 8.5);
            myCarNow.d += errD * kPos;
            myCarNow.x += errX * kPos;
            myCarNow.v += (localTgt.v - myCarNow.v) * kPos;
          }
          myCarNow.fuel = localTgt.fuel;
          myCarNow.lap = localTgt.lap;
          myCarNow.bestLap = localTgt.bestLap;
          myCarNow.time = localTgt.time;
          if (localTgt.collided > myCarNow.collided) myCarNow.collided = localTgt.collided;
          if (localTgt.sparkPower > myCarNow.sparkPower) myCarNow.sparkPower = localTgt.sparkPower;
        }
      }
      // Smooth velocity-extrapolated interpolation for all remote drivers
      const blend = 1 - Math.exp(-frameDt * 14);
      for (const c of cars) {
        if (c.id === me) continue;
        const tgt = remoteTargets.get(c.id);
        if (!tgt) continue;
        const age = Math.min(0.11, (now - tgt.at) / 1000);
        const predD = tgt.time ? tgt.d : tgt.d + tgt.v * age;
        const predX = tgt.time ? tgt.x : tgt.x + tgt.dx * age;
        c.d += (predD - c.d) * blend;
        c.x += (predX - c.x) * blend;
        c.v += (tgt.v - c.v) * blend;
        c.dx = tgt.dx;
        c.steerAngle += (tgt.steerAngle - (c.steerAngle || 0)) * blend;
        c.driftAngle = (c.driftAngle || 0) + ((tgt.driftAngle || 0) - (c.driftAngle || 0)) * blend;
        c.drifting = !!tgt.drifting;
        c.wipeout = tgt.wipeout ? Math.max(c.wipeout || 0, tgt.wipeout) : Math.max(0, (c.wipeout || 0) - frameDt);
        c.sparkPower = tgt.sparkPower || 0;
        c.gear = tgt.gear;
        c.rpm = tgt.rpm;
        c.fuel = tgt.fuel;
        c.boost = tgt.boost;
        c.braking = tgt.braking;
        c.drafting = tgt.drafting;
        c.onCurb = tgt.onCurb;
        c.lap = tgt.lap;
        c.bestLap = tgt.bestLap;
        c.time = tgt.time;
      }
    }
  }

  const inRace = mode === "race";
  menuHeroCar.cfg = garageCfg;
  menuHeroCar.livery = garageCfg.paint;
  const playerCar = inRace ? myCarNow || cars[0] : menuHeroCar;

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
      audio.playCountdownBeep(true);
    }

    if ((playerCar.lap || 1) > lastPlayerLap) {
      lastPlayerLap = playerCar.lap;
      const isFinal = lastPlayerLap === totalLaps;
      audio.playLapSplit(isFinal);
      const savedBest = career.bestLaps[activeTrackId];
      if (!announcedRecord && playerCar.lastLap > 0 && (!savedBest || playerCar.lastLap < savedBest)) {
        announcedRecord = true;
        audio.playVoice("record");
      } else if (isFinal && !announcedFinalLap) {
        announcedFinalLap = true;
        audio.playVoice("finallap");
      }
    }

    const standings = order(cars);
    const curPos = Math.max(1, standings.indexOf(playerCar) + 1);
    if (clock > 4 && standings.length > 1 && curPos === 1 && prevPlayerPos > 1 && !announcedOvertake) {
      announcedOvertake = true;
      audio.playVoice("overtake");
    }
    prevPlayerPos = curPos;

    if (!optionsOpen) updateSkillChain(playerCar, frameDt);

    // Smooth cinema letterbox bars during countdown, takedown slow-mo, or reflex focus!
    const letterboxOn = clock < -0.1 || takedownCineTimer > 0.05 || reflexActive || playerCar.time > 0;
    $("cine-bars").classList.toggle("active", letterboxOn);

    setText("hud-driver-tag", `#${profile.num} ${profile.name.toUpperCase()}`);
    setText("position", standings.length <= 1 ? "SOLO" : `P${curPos}`);
    setText("grid-total", standings.length <= 1 ? "" : `/ ${standings.length}`);
    setText("lap", `LAP ${Math.min(totalLaps, playerCar.lap || 1)} / ${totalLaps}`);
    setText("hud-track", `${track.name}${activeWeather === "wet" ? " · WET" : ""}`);
    setText("minimap-label", track.name.split(" ")[0].toUpperCase());
    setText("timer", fmtTime(playerCar.time || clock));
    setText("lap-timer", fmtTime(Math.max(0, (playerCar.time || clock) - (playerCar.lapStart || 0))));
    setText("best-lap", playerCar.bestLap ? fmtTime(playerCar.bestLap) : "--:--.--");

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

    const bInfo = getBooster(playerCar.cfg?.booster || 0);
    setText("boost-lbl", `[X] ${bInfo.name.toUpperCase()}`);
    $("boost").firstElementChild.style.width = `${Math.round(playerCar.fuel)}%`;
    $("boost").firstElementChild.style.background = playerCar.boost ? bInfo.hex : "#14d8b4";
    $("boost-lbl").classList.toggle("nitro-on", !!playerCar.boost);

    // Reflex Slow-Mo bar (Solo only) + Live Drift Angle Tag
    $("reflex-row").hidden = online;
    if (!online) {
      $("reflex").firstElementChild.style.width = `${Math.round(reflexEnergy)}%`;
      $("reflex-lbl").classList.toggle("reflex-lbl-on", reflexActive || takedownCineTimer > 0);
    }
    const showDrift = !!playerCar.drifting;
    $("drift-tag").hidden = !showDrift;
    if (showDrift) {
      setText("drift-tag", `DRIFT ${Math.round(Math.abs(playerCar.driftAngle || 0) * 57.3)}°`);
    }
    $("draft-tag").hidden = !playerCar.drafting;

    const litCount = Math.round((playerCar.rpm || 0.16) * 16);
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

    // ZERO off-track banner! Only 3, 2, 1, GO, FINISH.
    let text = "";
    if (clock < 0) text = String(Math.ceil(-clock));
    else if (clock < 0.85) text = "GO";
    else if (playerCar.time) text = "FINISH";
    setText("count", text);

    // Throttle 2D GPS minimap canvas redraws cleanly to 30 Hz
    if (now - lastMinimapDrawAt >= 32) {
      lastMinimapDrawAt = now;
      drawRotatingMinimap($("minimap"), activeTrackId, cars, me);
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
    revving: playerCtrl.throttle > 0.2,
  };

  audio.update(playerCar, inRace && clock > 0 && !optionsOpen, cars, track.length, activeWeather, timeScale);
  draw(inRace ? cars : [menuHeroCar], inRace ? me : 0, !inRace, now / 1000, activeTrackId, cameraMode, cineState);
  requestAnimationFrame(tickFrame);
}

requestAnimationFrame(tickFrame);
