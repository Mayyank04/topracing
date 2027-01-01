import {
  GRID_SIZE,
  LIVERIES,
  getLivery,
  getTrack,
  grid,
  order,
  step,
} from "./race.js";
import { createAudioEngine } from "./audio.js";

const $ = (id) => document.getElementById(id);

let draw, clearSkidMarks;
try {
  ({ draw, clearSkidMarks } = await import("./world.js"));
} catch (err) {
  $("status").textContent = "Could not start 3D graphics. Enable WebGL 2 and reload.";
  throw err;
}

const audio = createAudioEngine();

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
let selectedTrack = "bayside";
let selectedLivery = 0;
let roomTrack = "bayside";
let fillBots = true;
let seatLiveries = {};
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
let cameraMode = "chase";
let prevGamepadCamBtn = false;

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

function renderLiveryButtons(container, activeIdx, onSelect) {
  container.replaceChildren();
  LIVERIES.forEach((liv, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "livery-btn";
    btn.setAttribute("aria-label", liv.name);
    btn.setAttribute("aria-pressed", String(index === activeIdx));
    btn.title = liv.name;
    const dot = document.createElement("span");
    dot.className = "livery-dot";
    dot.style.background = liv.hex;
    btn.append(dot);
    btn.onclick = () => onSelect(index);
    container.append(btn);
  });
}

function updateMenuSpecs() {
  const track = getTrack(selectedTrack);
  const liv = getLivery(selectedLivery);
  $("track-meta").textContent = `${((track.length * track.laps) / 1000).toFixed(1)} km · ${track.laps} Laps`;
  $("livery-name").textContent = liv.name;

  document.querySelectorAll("[data-track]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.track === selectedTrack));
  });
  renderLiveryButtons($("livery-picker"), selectedLivery, (idx) => {
    selectedLivery = idx;
    updateMenuSpecs();
  });
}

document.querySelectorAll("[data-track]").forEach((btn) => {
  btn.onclick = () => {
    selectedTrack = btn.dataset.track;
    updateMenuSpecs();
  };
});
updateMenuSpecs();

const inviteCode = new URLSearchParams(location.search).get("room");
if (inviteCode && /^[A-Za-z0-9]{5}$/.test(inviteCode)) {
  $("code").value = inviteCode.toUpperCase();
  $("status").textContent = "Invite code loaded. Select Join Room to enter.";
} else {
  $("status").textContent = "";
}

function showView(nextMode) {
  mode = nextMode;
  $("menu").hidden = nextMode !== "menu";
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
  showView("menu");
  $("status").textContent = note;
}

function renderPanel(isResults) {
  showView(isResults ? "results" : "lobby");
  const activeTrackId = online ? roomTrack : selectedTrack;
  const track = getTrack(activeTrackId);
  const isHost = !online || ids[0] === me;

  $("panel-title").textContent = isResults ? "RACE RESULTS" : roomCode;
  $("panel-sub").textContent = isResults
    ? `${track.name} · 3-Lap Classification`
    : `${track.name} · ${ids.length} of ${GRID_SIZE} drivers connected`;
  $("copy").hidden = !online;
  $("copy").textContent = "Copy Invite Link";

  $("lobby-config").hidden = !online || isResults;
  if (online && !isResults) {
    $("lobby-track-role").textContent = isHost ? "Host controls" : "Set by host";
    document.querySelectorAll("[data-lobby-track]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.lobbyTrack === roomTrack));
      btn.disabled = !isHost;
    });
    const myLiv = seatLiveries[me] ?? selectedLivery;
    $("lobby-livery-name").textContent = getLivery(myLiv).name;
    renderLiveryButtons($("lobby-livery-picker"), myLiv, (idx) => {
      selectedLivery = idx;
      if (ws?.readyState === 1) ws.send(`livery:${idx}`);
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
          : "Start 3-Lap Race";

  $("list").replaceChildren();
  const rows = isResults
    ? order(cars)
    : ids.map((id, idx) => ({
        id,
        bot: false,
        livery: seatLiveries[id] ?? id % LIVERIES.length,
        isHost: idx === 0,
      }));
  const winnerTime = isResults && rows[0]?.time ? rows[0].time : 0;

  rows.forEach((entry, idx) => {
    const row = document.createElement("div");
    row.className = "driver-row";
    row.setAttribute("role", "listitem");

    const liv = getLivery(entry.livery);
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
          ? `AI Opponent ${entry.id}`
          : `Driver ${entry.id + 1}`;
    name.textContent = isResults ? `P${idx + 1}  ${label}` : label;

    const sub = document.createElement("span");
    sub.className = "driver-sub";
    sub.textContent =
      isResults && entry.bestLap
        ? `${liv.name} · Best ${fmtTime(entry.bestLap)}`
        : liv.name;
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
        badge.textContent = online || clock >= 240 ? "DNF" : `LAP ${entry.lap}/3`;
      }
    } else {
      badge.textContent = entry.isHost ? "HOST" : "READY";
    }

    row.append(swatch, main, badge);
    $("list").append(row);
  });
}

function startSolo() {
  me = 0;
  online = false;
  roomTrack = selectedTrack;
  clearSkidMarks();
  // 6-car grid: Player + 5 AI opponents in distinct liveries
  const otherLiveries = LIVERIES.map((_, i) => i).filter(
    (i) => i !== selectedLivery,
  );
  cars = Array.from({ length: GRID_SIZE }, (_, id) =>
    grid(id, id !== 0, id === 0 ? selectedLivery : otherLiveries[id - 1]),
  );
  clock = -3;
  showView("race");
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
    ws.send(`livery:${selectedLivery}`);
    if (isCreate) ws.send(`track:${selectedTrack}`);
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
    roomTrack = data.trackId || "bayside";
    fillBots = data.fillBots !== false;
    clock = data.time;
    cars = data.cars || [];
    lastPacketAt = performance.now();

    if (data.phase === "race") {
      if (mode !== "race") {
        clearSkidMarks();
        showView("race");
        sendInput();
      }
    } else {
      renderPanel(data.phase === "results");
    }
  };
}

function toggleCamera() {
  cameraMode = cameraMode === "chase" ? "hood" : "chase";
  $("cam-btn").textContent = cameraMode === "chase" ? "Cam: Chase" : "Cam: Hood";
}

function handleSfxToggle() {
  const on = audio.toggleSfx();
  const text = on ? "Sound On" : "Sound Off";
  $("sound").setAttribute("aria-pressed", String(on));
  $("sound").textContent = text;
  $("hud-sound").textContent = text;
}

function handleMusicToggle() {
  const on = audio.toggleMusic();
  $("music").setAttribute("aria-pressed", String(on));
  $("music").textContent = on ? "Music On" : "Music Off";
}

document.querySelectorAll("[data-lobby-track]").forEach((btn) => {
  btn.onclick = () => {
    if (ws?.readyState === 1) ws.send(`track:${btn.dataset.lobbyTrack}`);
  };
});

$("bots-toggle").onchange = (e) => {
  if (ws?.readyState === 1) ws.send(e.target.checked ? "bots:1" : "bots:0");
};

$("solo").onclick = () => {
  goHome();
  startSolo();
};

$("create").onclick = () => connectRoom(true);

$("join-form").onsubmit = (e) => {
  e.preventDefault();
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
};

$("start").onclick = () => {
  if (online) {
    if (ws?.readyState === 1) ws.send("start");
  } else {
    startSolo();
  }
};

$("back").onclick = $("quit").onclick = () => goHome();
$("cam-btn").onclick = toggleCamera;
$("sound").onclick = $("hud-sound").onclick = handleSfxToggle;
$("music").onclick = handleMusicToggle;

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
  if (e.code === "Escape" && mode !== "menu") {
    goHome();
    return;
  }
  if (e.code === "KeyC" && mode === "race" && !e.repeat) {
    toggleCamera();
    return;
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

// Full HTML5 Gamepad API support (Xbox / PlayStation / Standard controllers)
let lastSentPadBits = -1;
function pollControls() {
  const kThrottle = keys & 1 ? 1 : 0;
  const kBrake = keys & 2 ? 1 : 0;
  const kSteer = Number(!!(keys & 8)) - Number(!!(keys & 4));
  const kBoost = !!(keys & 16);
  const kHandbrake = !!(keys & 32);
  const kReset = !!(keys & 64);

  let throttle = kThrottle;
  let brake = kBrake;
  let steer = kSteer;
  let boost = kBoost;
  let handbrake = kHandbrake;
  let reset = kReset;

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
    if (camPressed && !prevGamepadCamBtn && mode === "race") toggleCamera();
    prevGamepadCamBtn = camPressed;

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

  return { throttle, brake, steer, boost, handbrake, reset };
}

// Localhost-only visual QA staging helper (never active on production domains)
if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
  const qa = new URLSearchParams(location.search).get("qa");
  const qaTrack = new URLSearchParams(location.search).get("track");
  if (qaTrack === "tokyo" || qaTrack === "bayside") {
    selectedTrack = qaTrack;
    updateMenuSpecs();
  }
  if (qa === "chase" || qa === "hood" || qa === "braking" || qa === "results") {
    startSolo();
    clock = 0;
    if (qa === "hood") {
      cameraMode = "hood";
      $("cam-btn").textContent = "Cam: Hood";
    }
    const steps = qa === "results" ? 60 * 112 : qa === "braking" ? 60 * 9 : 60 * 7;
    for (let i = 1; i <= steps; i++) {
      clock = i / 60;
      // Drive player cleanly near the AI pack for authentic mid-race visual QA
      const meCar = cars[0];
      const track = getTrack(selectedTrack);
      const curve = track.bend(meCar.d);
      const isBrakeShot = qa === "braking" && i > steps - 45;
      const steer = Math.max(
        -1,
        Math.min(1, (-meCar.x * 0.45) + curve * 0.52 + (isBrakeShot ? 0.85 : 0)),
      );
      step(
        cars,
        {
          0: {
            throttle: isBrakeShot ? 0 : 1,
            brake: isBrakeShot ? 0.95 : 0,
            steer,
            handbrake: isBrakeShot,
            boost: !isBrakeShot && i > 180 && i < 240,
          },
        },
        1 / 60,
        clock,
        selectedTrack,
      );
    }
    if (qa === "braking") {
      // Keep live braking + corner drift active briefly during screenshot settle so skid marks & smoke appear live
      keys = 2 | 8 | 32;
    }
    if (qa === "results") {
      renderPanel(true);
    }
  }
}

function tickFrame(now) {
  let dt = Math.min(0.08, (now - prevFrame) / 1000);
  prevFrame = now;
  const activeTrackId = online ? roomTrack : selectedTrack;
  const track = getTrack(activeTrackId);

  const playerCtrl = pollControls();

  if (mode === "race" && !online) {
    while (dt > 0) {
      const h = Math.min(1 / 90, dt);
      dt -= h;
      clock += h;
      if (clock > 0) step(cars, { 0: playerCtrl }, h, clock, activeTrackId);
    }
    if (cars[0]?.time || clock >= 240) renderPanel(true);
  }

  const inRace = mode === "race";
  const heroCar = {
    ...grid(0, false, selectedLivery),
    d: 3,
    x: 0.4,
    v: 0,
  };
  const playerCar = inRace
    ? cars.find((v) => v.id === me) || cars[0]
    : heroCar;

  if (inRace && playerCar) {
    const standings = order(cars);
    $("position").textContent = `P${standings.indexOf(playerCar) + 1}`;
    $("grid-total").textContent = `/ ${cars.length}`;
    $("lap").textContent = `LAP ${Math.min(track.laps, playerCar.lap || 1)} / ${track.laps}`;
    $("hud-track").textContent = track.name;
    $("timer").textContent = fmtTime(playerCar.time || clock);
    $("lap-timer").textContent = fmtTime(
      Math.max(0, (playerCar.time || clock) - (playerCar.lapStart || 0)),
    );
    $("best-lap").textContent = playerCar.bestLap
      ? fmtTime(playerCar.bestLap)
      : "--:--.--";
    $("speed").textContent = String(Math.round(playerCar.v * 3.6));
    $("gear").textContent = playerCar.v < 0.5 && clock <= 0 ? "N" : String(playerCar.gear || 1);
    $("boost").firstElementChild.style.width = `${Math.round(playerCar.fuel)}%`;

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
      text = "OFF TRACK";
      isWarn = true;
    }
    banner.textContent = text;
    banner.className = isWarn ? "hud-banner warn" : "hud-banner";
  }

  audio.update(playerCar, inRace && clock > 0);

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
