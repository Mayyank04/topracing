import {
  CALIPER_COLORS,
  FINISHES,
  GRID_SIZE,
  LEVELS,
  LIVERIES,
  RIM_COLORS,
  STANCES,
  TUNES,
  VEHICLES,
  WINGS,
  computeCarStats,
  encodeCarConfig,
  getLevel,
  getLivery,
  getTrack,
  getVehicle,
  grid,
  normalizeCarConfig,
  order,
  step,
} from "./race.js";
import { createAudioEngine } from "./audio.js";

const $ = (id) => document.getElementById(id);

let draw, clearSkidMarks, getTrackMapPoints, setBrakingLineVisible, setGraphicsQuality, setShowroomOrbit;
try {
  ({
    draw,
    clearSkidMarks,
    getTrackMapPoints,
    setBrakingLineVisible,
    setGraphicsQuality,
    setShowroomOrbit,
  } = await import("./world.js"));
} catch (err) {
  $("status").textContent = "Could not start 3D graphics. Enable WebGL 2 and reload.";
  throw err;
}

const audio = createAudioEngine();

// Persistent Garage, Options & Career storage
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

let garageCfg = normalizeCarConfig(readJson("topracing_garage_v1", {
  model: 0,
  paint: 0,
  finish: 0,
  rim: 0,
  caliper: 0,
  wing: 0,
  tune: 0,
  stance: 1,
}));

const gameOpts = readJson("topracing_opts_v1", {
  track: "derwent",
  level: 2,
  laps: 3,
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

// Build 16-LED RPM rev strip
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
let selectedTrack = gameOpts.track || "derwent";
let selectedLevel = Number(gameOpts.level) || 2;
let selectedLaps = Number(gameOpts.laps) || 3;
let roomTrack = selectedTrack;
let roomLevel = selectedLevel;
let fillBots = true;
let seatLiveries = {};
let seatConfigs = {};
let cars = [];
let me = 0;
let clock = 0;
let ws = null;
let keys = 0;
let lastPacketAt = 0;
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
let raceAwarded = false;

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
// 2D CIRCUIT DIAGRAM & LIVE 60 FPS GPS MINIMAP RENDERER
// =========================================================================

function drawCircuitCanvas(canvas, trackId, activeCars = [], myId = 0) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const map = getTrackMapPoints(trackId);
  const pad = Math.min(w, h) * 0.12;
  const side = Math.min(w - pad * 2, h - pad * 2);
  const ox = (w - side) * 0.5;
  const oy = (h - side) * 0.5;
  const toX = (nx) => ox + nx * side;
  const toY = (ny) => oy + ny * side;

  // Outer road border
  ctx.beginPath();
  map.poly.forEach(([nx, ny], i) => {
    if (i === 0) ctx.moveTo(toX(nx), toY(ny));
    else ctx.lineTo(toX(nx), toY(ny));
  });
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = w > 120 ? 9 : 6;
  ctx.strokeStyle = "#1c2635";
  ctx.stroke();

  // Crisp inner circuit track stroke
  ctx.lineWidth = w > 120 ? 4.5 : 2.8;
  ctx.strokeStyle = activeCars.length ? "#8ca0b8" : "#ff8c1a";
  ctx.stroke();

  // Start / finish marker
  const start = map.project(0, 0);
  const sx = toX(start.nx);
  const sy = toY(start.ny);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(start.heading);
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(-5, -2, 10, 4);
  ctx.restore();

  if (!activeCars.length) return;

  // Draw all 5 AI / rival dots first
  for (const c of activeCars) {
    if (c.id === myId) continue;
    const p = map.project(c.d, c.x);
    const liv = getLivery(c.cfg?.paint ?? c.livery ?? c.id);
    ctx.beginPath();
    ctx.arc(toX(p.nx), toY(p.ny), 4.2, 0, Math.PI * 2);
    ctx.fillStyle = liv.hex;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "#0b0e13";
    ctx.stroke();
  }

  // Draw player directional arrow on top
  const player = activeCars.find((c) => c.id === myId) || activeCars[0];
  if (player) {
    const p = map.project(player.d, player.x);
    ctx.save();
    ctx.translate(toX(p.nx), toY(p.ny));
    ctx.rotate(p.heading);
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(5.6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.6, 6);
    ctx.closePath();
    ctx.fillStyle = "#ff8c1a";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#f4f1ea";
    ctx.stroke();
    ctx.restore();
  }
}

// =========================================================================
// FRONT PAGE HUB, GARAGE, MAPS, LEVELS & OPTIONS SYNC
// =========================================================================

function updateCareerPill() {
  const driverLvl = Math.floor(career.xp / 400) + 1;
  $("career-pill").textContent = `LVL ${driverLvl} · ${career.xp} XP · ${career.wins}W`;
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

  const radioLabel =
    !p.musicEnabled || p.musicStation === "off"
      ? "Radio: Off"
      : p.musicStation === "festival"
        ? "Radio: Bass Arena"
        : "Radio: Pulse";
  $("music").setAttribute("aria-pressed", String(p.musicEnabled && p.musicStation !== "off"));
  $("music").textContent = radioLabel;
  $("hud-music").textContent =
    !p.musicEnabled || p.musicStation === "off" ? "Radio Off" : "Radio On";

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
  const totalKm = ((track.length * selectedLaps) / 1000).toFixed(1);

  $("race-summary-track").textContent = track.name;
  $("race-summary-sub").textContent = `${track.seasonLabel.split(" · ")[0]} · ${totalKm} km · ${stats.veh.name}`;
  $("level-xp-meta").textContent = `${lvl.name} · ${lvl.xpMult.toFixed(2)}x XP`;
  $("level-desc").textContent = lvl.desc;
  $("laps-meta").textContent = `${totalKm} km total`;

  $("map-season-label").textContent = track.seasonLabel;
  const savedBest = career.bestLaps[track.id];
  $("map-best-lap").textContent = savedBest ? `Best: ${fmtTime(savedBest)}` : "Best: --:--.--";

  $("garage-vehicle-spec").textContent = stats.veh.shortSpec;
  $("livery-name").textContent = `${liv.name} · ${fin.name}`;
  $("tune-meta").textContent = `${WINGS[garageCfg.wing].name} · ${TUNES[garageCfg.tune].name}`;

  $("stat-speed").style.width = `${stats.speedScore}%`;
  $("stat-speed-val").textContent = String(stats.speedScore);
  $("stat-grip").style.width = `${stats.gripScore}%`;
  $("stat-grip-val").textContent = String(stats.gripScore);
  $("stat-accel").style.width = `${stats.accelScore}%`;
  $("stat-accel-val").textContent = String(stats.accelScore);

  document.querySelectorAll("[data-track]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.track === selectedTrack));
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
    writeJson("topracing_garage_v1", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  });
  renderSwatchButtons($("rim-picker"), RIM_COLORS, garageCfg.rim, "mini-dot", (idx) => {
    garageCfg = normalizeCarConfig({ ...garageCfg, rim: idx });
    writeJson("topracing_garage_v1", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  });
  renderSwatchButtons($("caliper-picker"), CALIPER_COLORS, garageCfg.caliper, "mini-dot", (idx) => {
    garageCfg = normalizeCarConfig({ ...garageCfg, caliper: idx });
    writeJson("topracing_garage_v1", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  });

  drawCircuitCanvas($("race-mini-map"), selectedTrack);
  drawCircuitCanvas($("map-preview"), selectedTrack);
}

function setHubTab(tabId) {
  activeTab = tabId;
  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.tab === tabId));
  });
  ["race", "maps", "garage", "multi"].forEach((id) => {
    $(`view-${id}`).hidden = id !== tabId;
  });
  if (tabId === "maps") drawCircuitCanvas($("map-preview"), selectedTrack);
}

document.querySelectorAll("[data-tab]").forEach((btn) => {
  btn.onclick = () => {
    audio.playUiTab();
    setHubTab(btn.dataset.tab);
  };
});

document.querySelectorAll("[data-track]").forEach((btn) => {
  btn.onclick = () => {
    selectedTrack = btn.dataset.track;
    gameOpts.track = selectedTrack;
    writeJson("topracing_opts_v1", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-level]").forEach((btn) => {
  btn.onclick = () => {
    selectedLevel = Number(btn.dataset.level);
    gameOpts.level = selectedLevel;
    writeJson("topracing_opts_v1", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-laps]").forEach((btn) => {
  btn.onclick = () => {
    selectedLaps = Number(btn.dataset.laps);
    gameOpts.laps = selectedLaps;
    writeJson("topracing_opts_v1", gameOpts);
    audio.playUiClick();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-model]").forEach((btn) => {
  btn.onclick = () => {
    const model = Number(btn.dataset.model);
    // Keep current paint, or pick signature Ice Blue when first toggling GT-R if untouched
    garageCfg = normalizeCarConfig({ ...garageCfg, model });
    writeJson("topracing_garage_v1", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-finish]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, finish: Number(btn.dataset.finish) });
    writeJson("topracing_garage_v1", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-wing]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, wing: Number(btn.dataset.wing) });
    writeJson("topracing_garage_v1", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-tune]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, tune: Number(btn.dataset.tune) });
    writeJson("topracing_garage_v1", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

document.querySelectorAll("[data-stance]").forEach((btn) => {
  btn.onclick = () => {
    garageCfg = normalizeCarConfig({ ...garageCfg, stance: Number(btn.dataset.stance) });
    writeJson("topracing_garage_v1", garageCfg);
    audio.playGarageCustomize();
    updateMenuSpecs();
  };
});

// Interactive 360-degree Showroom Orbit Drag on 3D Canvas
let draggingOrbit = false;
let dragStartX = 0;
let dragStartY = 0;
let orbitYaw = 0;
let orbitPitch = 0;

window.addEventListener("pointerdown", (e) => {
  if (mode !== "menu" || optionsOpen) return;
  if (e.target.closest("#menu, #topbar, #panel, #options-modal, #controls-bar")) return;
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

// Invite link auto-fill
const inviteCode = new URLSearchParams(location.search).get("room");
if (inviteCode && /^[A-Za-z0-9]{5}$/.test(inviteCode)) {
  $("code").value = inviteCode.toUpperCase();
  setHubTab("multi");
  $("status").textContent = "Invite code loaded. Select Join Room to enter.";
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
    writeJson("topracing_opts_v1", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});
document.querySelectorAll("[data-tcs]").forEach((btn) => {
  btn.onclick = () => {
    gameOpts.tcs = btn.dataset.tcs;
    writeJson("topracing_opts_v1", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});
document.querySelectorAll("[data-trans]").forEach((btn) => {
  btn.onclick = () => {
    gameOpts.trans = btn.dataset.trans;
    writeJson("topracing_opts_v1", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});
document.querySelectorAll("[data-units]").forEach((btn) => {
  btn.onclick = () => {
    gameOpts.units = btn.dataset.units;
    writeJson("topracing_opts_v1", gameOpts);
    audio.playUiClick();
    syncOptionsUi();
  };
});
$("opt-braking-line").onchange = (e) => {
  gameOpts.brakingLine = e.target.checked;
  writeJson("topracing_opts_v1", gameOpts);
  audio.playUiClick();
  syncOptionsUi();
};

// =========================================================================
// VIEW ROUTING, SOLO RACE & CLOUDFLARE MULTIPLAYER
// =========================================================================

function showView(nextMode) {
  mode = nextMode;
  $("menu").hidden = nextMode !== "menu";
  $("orbit-hint").hidden = nextMode !== "menu";
  $("hud").hidden = nextMode !== "race";
  $("panel").hidden = nextMode !== "lobby" && nextMode !== "results";
  $("shade").hidden = nextMode === "race";
  $("topbar").hidden = nextMode === "race";
  $("controls-bar").hidden = nextMode === "race";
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
  keys = 0;
  ids = [];
  seatLiveries = {};
  seatConfigs = {};
  setOptionsOpen(false);
  showView("menu");
  updateCareerPill();
  updateMenuSpecs();
  $("status").textContent = note;
}

function awardRaceResults(activeTrackId, activeLevel) {
  if (raceAwarded) return "";
  raceAwarded = true;
  const standings = order(cars);
  const playerCar = cars.find((v) => v.id === me) || cars[0];
  if (!playerCar) return "";
  const pos = standings.indexOf(playerCar) + 1;
  const lvl = getLevel(activeLevel);
  const baseXp = pos === 1 ? 300 : pos === 2 ? 210 : pos === 3 ? 150 : 90;
  const earnedXp = Math.round(baseXp * lvl.xpMult);
  career.xp += earnedXp;
  career.races += 1;
  if (pos === 1) career.wins += 1;
  if (playerCar.bestLap > 0) {
    const prev = career.bestLaps[activeTrackId];
    if (!prev || playerCar.bestLap < prev) career.bestLaps[activeTrackId] = playerCar.bestLap;
  }
  writeJson("topracing_career_v1", career);
  updateCareerPill();

  audio.playFinishFanfare(pos === 1);
  if (pos === 1) audio.playVoice("win");

  const driverLvl = Math.floor(career.xp / 400) + 1;
  return `P${pos} Finish · +${earnedXp} XP (${lvl.name} ${lvl.xpMult.toFixed(2)}x) · Driver LVL ${driverLvl}`;
}

function renderPanel(isResults) {
  showView(isResults ? "results" : "lobby");
  const activeTrackId = online ? roomTrack : selectedTrack;
  const activeLevel = online ? roomLevel : selectedLevel;
  const track = getTrack(activeTrackId);
  const lvl = getLevel(activeLevel);
  const isHost = !online || ids[0] === me;

  $("panel-title").textContent = isResults ? "RACE RESULTS" : roomCode;
  $("panel-sub").textContent = isResults
    ? `${track.name} · ${lvl.name} · Classification`
    : `${track.name} · ${ids.length} of ${GRID_SIZE} drivers connected`;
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
    $("lobby-level-name").textContent = lvl.name;
    document.querySelectorAll("[data-lobby-level]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.lobbyLevel) === roomLevel));
      btn.disabled = !isHost;
    });
    const myLiv = seatConfigs[me]?.paint ?? seatLiveries[me] ?? garageCfg.paint;
    $("lobby-livery-name").textContent = getLivery(myLiv).name;
    renderSwatchButtons($("lobby-livery-picker"), LIVERIES, myLiv, "livery-dot", (idx) => {
      garageCfg = normalizeCarConfig({ ...garageCfg, paint: idx });
      writeJson("topracing_garage_v1", garageCfg);
      if (ws?.readyState === 1) ws.send(`cfg:${encodeCarConfig(garageCfg)}`);
    });
    $("bots-toggle").checked = fillBots;
    $("bots-toggle").disabled = !isHost;
  }

  const canStart = !online || (isHost && (fillBots || ids.length >= 2));
  $("start").disabled = !canStart;
  $("start").textContent = !online
    ? "Restart Race"
    : !isHost
      ? "Waiting for Host"
      : !canStart
        ? "Waiting for Second Driver"
        : isResults
          ? "Rematch"
          : "Start Race";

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
    const label =
      entry.id === me
        ? "You"
        : entry.bot
          ? `AI Rival ${entry.id}`
          : `Driver ${entry.id + 1}`;
    name.textContent = isResults ? `P${idx + 1}  ${label}` : label;

    const sub = document.createElement("span");
    sub.className = "driver-sub";
    sub.textContent =
      isResults && entry.bestLap
        ? `${veh.name} · Best ${fmtTime(entry.bestLap)}`
        : `${veh.name} · ${liv.name}`;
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
  raceAwarded = false;
  pendingShiftUp = false;
  pendingShiftDown = false;
}

function startSolo() {
  me = 0;
  online = false;
  roomTrack = selectedTrack;
  roomLevel = selectedLevel;
  clearSkidMarks();
  resetRaceTriggers();

  const otherPaints = LIVERIES.map((_, i) => i).filter((i) => i !== garageCfg.paint);
  cars = Array.from({ length: GRID_SIZE }, (_, id) =>
    id === 0
      ? grid(0, false, garageCfg)
      : grid(id, true, {
          model: id % 2,
          paint: otherPaints[(id - 1) % otherPaints.length],
          finish: id % 3 === 0 ? 1 : 0,
          rim: id % RIM_COLORS.length,
          caliper: id % CALIPER_COLORS.length,
          wing: id % 2,
          tune: 0,
          stance: 1,
        }),
  );
  clock = -3;
  showView("race");
  audio.playVoice("grid");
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
    ? `Creating room ${roomCode}…`
    : `Connecting to room ${roomCode}…`;

  ws = new WebSocket(
    `${getWsOrigin()}/room/${roomCode}${isCreate ? "?create" : ""}`,
  );

  ws.onopen = () => {
    ws.send(`cfg:${encodeCarConfig(garageCfg)}`);
    if (isCreate) {
      ws.send(`track:${selectedTrack}`);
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
    ids = data.ids || [];
    seatLiveries = data.seatLiveries || {};
    seatConfigs = data.seatConfigs || {};
    roomTrack = data.trackId || "derwent";
    roomLevel = Number(data.level) || 2;
    fillBots = data.fillBots !== false;
    clock = data.time;
    cars = data.cars || [];
    lastPacketAt = performance.now();

    if (data.phase === "race") {
      if (mode !== "race") {
        clearSkidMarks();
        resetRaceTriggers();
        showView("race");
        audio.playVoice("grid");
        sendInput();
      }
    } else {
      renderPanel(data.phase === "results");
    }
  };
}

function cycleCamera() {
  const orderCams = ["chase", "far", "hood"];
  cameraMode = orderCams[(orderCams.indexOf(cameraMode) + 1) % orderCams.length];
  const labels = { chase: "Cam: Chase", far: "Cam: Far", hood: "Cam: Hood" };
  $("cam-btn").textContent = labels[cameraMode];
  audio.playUiClick();
}

function handleSfxToggle() {
  audio.toggleSfx();
  syncAudioUi();
}

function handleMusicToggle() {
  audio.cycleMusic();
  syncAudioUi();
}

document.querySelectorAll("[data-lobby-track]").forEach((btn) => {
  btn.onclick = () => {
    if (ws?.readyState === 1) ws.send(`track:${btn.dataset.lobbyTrack}`);
  };
});

document.querySelectorAll("[data-lobby-level]").forEach((btn) => {
  btn.onclick = () => {
    if (ws?.readyState === 1) ws.send(`level:${btn.dataset.lobbyLevel}`);
  };
});

$("bots-toggle").onchange = (e) => {
  if (ws?.readyState === 1) ws.send(e.target.checked ? "bots:1" : "bots:0");
};

$("solo").onclick = $("maps-go-race").onclick = () => {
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
$("sound").onclick = $("hud-sound").onclick = handleSfxToggle;
$("music").onclick = $("hud-music").onclick = handleMusicToggle;

// =========================================================================
// KEYBOARD, TOUCH & GAMEPAD CONTROLS (WITH MANUAL Q/E SHIFTING)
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
  ShiftLeft: 16,
  ShiftRight: 16,
  Space: 32,
  KeyR: 64,
};

function sendInput(bits = keys) {
  if (online && ws?.readyState === 1 && mode === "race") {
    ws.send(String(bits));
  }
}

function setKeyBit(bit, down) {
  const prev = keys;
  keys = down ? keys | bit : keys & ~bit;
  if (prev !== keys) sendInput(keys);
}

onkeydown = (e) => {
  if (e.code === "Escape") {
    if (optionsOpen) {
      setOptionsOpen(false);
    } else if (mode !== "menu") {
      goHome();
    }
    return;
  }
  if (optionsOpen) return;
  if (e.code === "KeyC" && mode === "race" && !e.repeat) {
    cycleCamera();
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
    setKeyBit(keyMap[e.code], true);
  }
};

onkeyup = (e) => {
  if (keyMap[e.code]) setKeyBit(keyMap[e.code], false);
};

onblur = () => {
  keys = 0;
  sendInput(0);
};

document.querySelectorAll("[data-k]").forEach((btn) => {
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId);
    setKeyBit(Number(btn.dataset.k), true);
  };
  btn.onlostpointercapture = () => setKeyBit(Number(btn.dataset.k), false);
});

let lastSentPadBits = -1;
function pollControls() {
  let throttle = keys & 1 ? 1 : 0;
  let brake = keys & 2 ? 1 : 0;
  let steer = Number(!!(keys & 8)) - Number(!!(keys & 4));
  let boost = !!(keys & 16);
  let handbrake = !!(keys & 32);
  let reset = !!(keys & 64);
  let shiftUp = pendingShiftUp;
  let shiftDown = pendingShiftDown;
  pendingShiftUp = false;
  pendingShiftDown = false;

  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = pads && Array.from(pads).find((p) => p && p.connected);
  if (pad) {
    const axisX = Math.abs(pad.axes[0] || 0) > 0.08 ? pad.axes[0] : 0;
    const rt = pad.buttons[7]?.value || 0;
    const lt = pad.buttons[6]?.value || 0;
    if (rt > throttle) throttle = rt;
    if (lt > brake) brake = lt;
    if (Math.abs(axisX) > Math.abs(steer)) steer = axisX;
    if (pad.buttons[0]?.pressed) boost = true;
    if (pad.buttons[1]?.pressed) handbrake = true;
    if (pad.buttons[8]?.pressed) reset = true;
    const camPressed = !!pad.buttons[3]?.pressed;
    if (camPressed && !prevGamepadCamBtn && mode === "race") cycleCamera();
    prevGamepadCamBtn = camPressed;

    const lb = !!pad.buttons[4]?.pressed;
    const rb = !!pad.buttons[5]?.pressed;
    if (rb && !prevGamepadRb && gameOpts.trans === "manual") shiftUp = true;
    if (lb && !prevGamepadLb && gameOpts.trans === "manual") shiftDown = true;
    prevGamepadLb = lb;
    prevGamepadRb = rb;

    if (online && mode === "race") {
      const padBits =
        (throttle > 0.25 ? 1 : 0) |
        (brake > 0.25 ? 2 : 0) |
        (steer < -0.25 ? 4 : 0) |
        (steer > 0.25 ? 8 : 0) |
        (boost ? 16 : 0) |
        (handbrake ? 32 : 0) |
        (reset ? 64 : 0);
      if (padBits !== lastSentPadBits) {
        lastSentPadBits = padBits;
        sendInput(padBits);
      }
    }
  }

  return { throttle, brake, steer, boost, handbrake, reset, shiftUp, shiftDown };
}

let qaAutoDrive = false;
// =========================================================================
// LOCALHOST-ONLY VISUAL QA STAGING HELPER (never runs on production)
// =========================================================================
if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
  const params = new URLSearchParams(location.search);
  const qa = params.get("qa");
  const qaTrack = params.get("track");
  const qaModel = params.get("model");
  if (qaTrack && ["derwent", "frozen", "bayside", "tokyo"].includes(qaTrack)) {
    selectedTrack = qaTrack;
  }
  if (qaModel === "0" || qaModel === "1") {
    garageCfg = normalizeCarConfig({
      ...garageCfg,
      model: Number(qaModel),
      paint: qaModel === "1" ? 1 : 0,
      rim: qaModel === "1" ? 3 : 0,
    });
  }
  updateMenuSpecs();

  if (qa === "maps") setHubTab("maps");
  else if (qa === "garage") setHubTab("garage");
  else if (qa === "multi") setHubTab("multi");
  else if (qa === "options") setOptionsOpen(true);
  else if (qa === "chase" || qa === "far" || qa === "hood" || qa === "results") {
    startSolo();
    clock = 0;
    qaAutoDrive = qa !== "results";
    if (qa === "hood" || qa === "far") {
      cameraMode = qa;
      $("cam-btn").textContent = qa === "hood" ? "Cam: Hood" : "Cam: Far";
    }
    const steps = qa === "results" ? 60 * 115 : 60 * 9;
    for (let i = 1; i <= steps; i++) {
      clock = i / 60;
      const meCar = cars[0];
      const track = getTrack(selectedTrack);
      const curve = track.bend(meCar.d);
      const force = curve * (meCar.v / 56) ** 2 * 4.8;
      const latGain = Math.max(8, Math.min(14.5, meCar.v * 0.85));
      const steer = Math.max(-1, Math.min(1, (-meCar.x + 1.2) * 0.65 + force / latGain));
      step(
        cars,
        { 0: { throttle: meCar.v < 66 ? 1 : 0, brake: meCar.v > 72 ? 0.45 : 0, steer } },
        1 / 60,
        clock,
        selectedTrack,
        { level: selectedLevel, laps: selectedLaps, tcs: gameOpts.tcs },
      );
    }
    if (qa === "results") renderPanel(true);
  }
}

// =========================================================================
// MAIN 60 FPS GAME & HUD LOOP
// =========================================================================

let lastPlayerLap = 1;

function tickFrame(now) {
  let dt = Math.min(0.08, (now - prevFrame) / 1000);
  prevFrame = now;
  const activeTrackId = online ? roomTrack : selectedTrack;
  const activeLevel = online ? roomLevel : selectedLevel;
  const track = getTrack(activeTrackId);
  const totalLaps = online ? track.laps : selectedLaps;

  const playerCtrl = pollControls();
  if (qaAutoDrive && mode === "race" && !online && cars[0]) {
    const c0 = cars[0];
    const curve = track.bend(c0.d);
    const force = curve * (c0.v / 56) ** 2 * 4.8;
    const latGain = Math.max(8, Math.min(14.5, c0.v * 0.85));
    playerCtrl.throttle = c0.v < 66 ? 1 : 0;
    playerCtrl.brake = c0.v > 72 ? 0.4 : 0;
    playerCtrl.steer = Math.max(-1, Math.min(1, (-c0.x + 1.0) * 0.65 + force / latGain));
  }

  if (mode === "race" && !online && !optionsOpen) {
    while (dt > 0) {
      const h = Math.min(1 / 90, dt);
      dt -= h;
      clock += h;
      if (clock > 0) {
        step(cars, { 0: playerCtrl }, h, clock, activeTrackId, {
          level: activeLevel,
          laps: totalLaps,
          tcs: gameOpts.tcs,
          manualGear: gameOpts.trans === "manual",
        });
      }
    }
    if (cars[0]?.time || clock >= 260) renderPanel(true);
  }

  const inRace = mode === "race";
  const heroCar = {
    ...grid(0, false, garageCfg),
    d: 3,
    x: 0.4,
    v: 0,
  };
  const playerCar = inRace
    ? cars.find((v) => v.id === me) || cars[0]
    : heroCar;

  if (inRace && playerCar) {
    // Countdown & lap audio triggers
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
      if (isFinal && !announcedFinalLap) {
        announcedFinalLap = true;
        audio.playVoice("finallap");
      }
    }

    const standings = order(cars);
    const lvl = getLevel(activeLevel);
    $("position").textContent = `P${standings.indexOf(playerCar) + 1}`;
    $("grid-total").textContent = `/ ${cars.length}`;
    $("lap").textContent = `LAP ${Math.min(totalLaps, playerCar.lap || 1)} / ${totalLaps}`;
    $("hud-track").textContent = `${track.name} · ${lvl.name.toUpperCase()}`;
    $("minimap-label").textContent = track.name.split(" ")[0].toUpperCase();
    $("timer").textContent = fmtTime(playerCar.time || clock);
    $("lap-timer").textContent = fmtTime(
      Math.max(0, (playerCar.time || clock) - (playerCar.lapStart || 0)),
    );
    $("best-lap").textContent = playerCar.bestLap
      ? fmtTime(playerCar.bestLap)
      : "--:--.--";

    const speedVal =
      gameOpts.units === "mph"
        ? Math.round(playerCar.v * 2.23694)
        : Math.round(playerCar.v * 3.6);
    $("speed").textContent = String(speedVal);
    $("gear").textContent =
      playerCar.v < 0.5 && clock <= 0 ? "N" : String(playerCar.gear || 1);
    $("boost").firstElementChild.style.width = `${Math.round(playerCar.fuel)}%`;

    $("draft-tag").hidden = !playerCar.drafting;
    $("surface-tag").hidden = !playerCar.offTrack;
    $("surface-tag").textContent =
      playerCar.surface === "snow" ? "DEEP SNOW" : "OFF TRACK";

    const litCount = Math.round((playerCar.rpm || 0.16) * 16);
    for (let i = 0; i < 16; i++) {
      if (i < litCount) {
        rpmLedEls[i].className =
          i >= 13 ? "rpm-led on-red" : i >= 9 ? "rpm-led on-amber" : "rpm-led on-green";
      } else {
        rpmLedEls[i].className = "rpm-led";
      }
    }

    const banner = $("count");
    let text = "";
    let isWarn = false;
    if (clock < 0) text = String(Math.ceil(-clock));
    else if (clock < 0.85) text = "GO";
    else if (playerCar.time) text = "FINISH";
    else if (playerCar.offTrack) {
      text = playerCar.surface === "snow" ? "ICE / SNOW" : "OFF TRACK";
      isWarn = true;
    }
    banner.textContent = text;
    banner.className = isWarn ? "hud-banner warn" : "hud-banner";

    drawCircuitCanvas($("minimap"), activeTrackId, cars, me);
  }

  audio.update(playerCar, inRace && clock > 0 && !optionsOpen, cars);

  let viewCars = inRace ? cars : [heroCar];
  if (inRace && online) {
    const extrapolate = Math.min(0.085, (now - lastPacketAt) / 1000);
    viewCars = cars.map((v) =>
      v.time ? v : { ...v, d: v.d + v.v * extrapolate, x: v.x + v.dx * extrapolate },
    );
  }

  draw(viewCars, inRace ? me : 0, !inRace, now / 1000, activeTrackId, cameraMode);
  requestAnimationFrame(tickFrame);
}

requestAnimationFrame(tickFrame);
