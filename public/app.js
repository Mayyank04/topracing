import {
  CARS,
  COLORS,
  TRACKS,
  getCar,
  getTrack,
  grid,
  order,
  step,
} from "./race.js";

const $ = (id) => document.getElementById(id);

let draw;
try {
  ({ draw } = await import("./world.js"));
} catch (err) {
  $("status").textContent = "Could not start 3D graphics. Enable WebGL 2 and reload.";
  throw err;
}

let mode = "menu";
let selectedTrack = "tokyo";
let selectedCar = 0;
let roomTrack = "tokyo";
let fillBots = true;
let seatCars = {};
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

// WebAudio synth nodes
let audioCtx = null;
let oscA = null;
let oscB = null;
let filterNode = null;
let gainNode = null;
let activeAudioProfile = "";

const fmtTime = (t) => {
  const s = Math.max(0, t);
  const mins = Math.floor(s / 60);
  const secs = (s % 60).toFixed(2).padStart(5, "0");
  return `${String(mins).padStart(2, "0")}:${secs}`;
};

function renderCarButtons(container, activeIdx, onSelect) {
  container.replaceChildren();
  CARS.forEach((car, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "car-choice";
    btn.setAttribute("aria-pressed", String(index === activeIdx));
    btn.textContent = car.name;
    const tag = document.createElement("span");
    tag.className = "car-tag";
    tag.textContent = `${Math.round(car.topSpeed * 3.6)} km/h · ${car.gears === 1 ? "EV" : `${car.gears}MT`}`;
    btn.append(tag);
    btn.onclick = () => onSelect(index);
    container.append(btn);
  });
}

function updateMenuSpecs() {
  const track = getTrack(selectedTrack);
  const car = getCar(selectedCar);
  $("track-meta").textContent = `${((track.length * track.laps) / 1000).toFixed(1)} km · ${track.laps} Laps`;
  $("car-class").textContent = car.classLabel;
  $("stat-speed").style.width = `${car.stats.speed}%`;
  $("stat-speed-val").textContent = `${Math.round(car.topSpeed * 3.6)} km/h`;
  $("stat-accel").style.width = `${car.stats.accel}%`;
  $("stat-accel-val").textContent = String(car.stats.accel);
  $("stat-grip").style.width = `${car.stats.grip}%`;
  $("stat-grip-val").textContent = String(car.stats.grip);
  $("car-summary").textContent = car.summary;

  document.querySelectorAll("[data-track]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.track === selectedTrack));
  });
  renderCarButtons($("car-picker"), selectedCar, (idx) => {
    selectedCar = idx;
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
  seatCars = {};
  showView("menu");
  $("status").textContent = note;
}

function renderPanel(isResults) {
  showView(isResults ? "results" : "lobby");
  const activeTrackId = online ? roomTrack : selectedTrack;
  const track = getTrack(activeTrackId);
  const isHost = !online || ids[0] === me;

  $("panel-title").textContent = isResults ? "FINISH" : roomCode;
  $("panel-sub").textContent = isResults
    ? `${track.name} · Race Classification`
    : `${track.name} · ${ids.length} of 4 drivers connected`;
  $("copy").hidden = !online;
  $("copy").textContent = "Copy Invite Link";

  $("lobby-config").hidden = !online || isResults;
  if (online && !isResults) {
    $("lobby-track-role").textContent = isHost ? "Host controls" : "Set by host";
    document.querySelectorAll("[data-lobby-track]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.lobbyTrack === roomTrack));
      btn.disabled = !isHost;
    });
    const myCarIndex = seatCars[me] ?? selectedCar;
    $("lobby-car-name").textContent = getCar(myCarIndex).name;
    renderCarButtons($("lobby-car-picker"), myCarIndex, (idx) => {
      selectedCar = idx;
      if (ws?.readyState === 1) ws.send(`car:${idx}`);
    });
    $("bots-toggle").checked = fillBots;
    $("bots-toggle").disabled = !isHost;
  }

  const canStart = !online || (isHost && (fillBots || ids.length >= 2));
  $("start").disabled = !canStart;
  $("start").textContent = !online
    ? "Race Again"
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
        car: seatCars[id] ?? id % CARS.length,
        isHost: idx === 0,
      }));

  rows.forEach((entry, idx) => {
    const row = document.createElement("div");
    row.className = "driver-row";
    row.setAttribute("role", "listitem");

    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = COLORS[entry.id % COLORS.length];

    const main = document.createElement("div");
    main.className = "driver-main";

    const name = document.createElement("span");
    name.className = "driver-name";
    const driverLabel =
      entry.id === me
        ? "You"
        : entry.bot
          ? `AI Rival ${entry.id + 1}`
          : `Driver ${entry.id + 1}`;
    name.textContent = isResults ? `${idx + 1}. ${driverLabel}` : driverLabel;

    const carText = document.createElement("span");
    carText.className = "driver-car";
    carText.textContent = getCar(entry.car).name;
    main.append(name, carText);

    const badge = document.createElement("span");
    badge.className = "driver-badge";
    badge.textContent = isResults
      ? entry.time
        ? fmtTime(entry.time)
        : online || clock >= 180
          ? "DNF"
          : "RACING"
      : entry.isHost
        ? "HOST"
        : "READY";

    row.append(swatch, main, badge);
    $("list").append(row);
  });
}

function startSolo() {
  me = 0;
  online = false;
  roomTrack = selectedTrack;
  cars = [0, 1, 2, 3].map((id) =>
    grid(id, id !== 0, id === 0 ? selectedCar : (selectedCar + id) % CARS.length),
  );
  clock = -3;
  showView("race");
}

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
    ws.send(`car:${selectedCar}`);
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
    seatCars = data.seatCars || {};
    roomTrack = data.trackId || "tokyo";
    fillBots = data.fillBots !== false;
    clock = data.time;
    cars = data.cars || [];
    lastPacketAt = performance.now();

    if (data.phase === "race") {
      if (mode !== "race") {
        showView("race");
        sendInput();
      }
    } else {
      renderPanel(data.phase === "results");
    }
  };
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

function configureAudioProfile(profile) {
  if (!audioCtx || activeAudioProfile === profile) return;
  activeAudioProfile = profile;
  if (profile === "ev") {
    oscA.type = "sine";
    oscB.type = "triangle";
    filterNode.frequency.setValueAtTime(1900, audioCtx.currentTime);
  } else if (profile === "v10") {
    oscA.type = "sawtooth";
    oscB.type = "sawtooth";
    filterNode.frequency.setValueAtTime(1250, audioCtx.currentTime);
  } else if (profile === "rally") {
    oscA.type = "square";
    oscB.type = "triangle";
    filterNode.frequency.setValueAtTime(780, audioCtx.currentTime);
  } else {
    oscA.type = "sawtooth";
    oscB.type = "triangle";
    filterNode.frequency.setValueAtTime(920, audioCtx.currentTime);
  }
}

$("sound").onclick = () => {
  if (!audioCtx) {
    audioCtx = new AudioContext();
    oscA = audioCtx.createOscillator();
    oscB = audioCtx.createOscillator();
    filterNode = audioCtx.createBiquadFilter();
    filterNode.type = "lowpass";
    gainNode = audioCtx.createGain();
    gainNode.gain.value = 0;
    oscA.connect(filterNode);
    oscB.connect(filterNode);
    filterNode.connect(gainNode).connect(audioCtx.destination);
    oscA.start();
    oscB.start();
  }
  const turningOn = $("sound").getAttribute("aria-pressed") !== "true";
  if (turningOn) audioCtx.resume();
  else audioCtx.suspend();
  $("sound").setAttribute("aria-pressed", String(turningOn));
  $("sound").textContent = turningOn ? "Sound On" : "Sound Off";
};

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
  Space: 16,
};

function sendInput() {
  if (online && ws?.readyState === 1 && mode === "race") {
    ws.send(String(keys));
  }
}

function setKeyBit(bit, down) {
  const prev = keys;
  keys = down ? keys | bit : keys & ~bit;
  if (prev !== keys) sendInput();
}

onkeydown = (e) => {
  if (e.code === "Escape" && mode !== "menu") {
    goHome();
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
  sendInput();
};

document.querySelectorAll("[data-k]").forEach((btn) => {
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId);
    setKeyBit(Number(btn.dataset.k), true);
  };
  btn.onlostpointercapture = () => setKeyBit(Number(btn.dataset.k), false);
});

function tickFrame(now) {
  let dt = Math.min(0.1, (now - prevFrame) / 1000);
  prevFrame = now;
  const activeTrackId = online ? roomTrack : selectedTrack;
  const track = getTrack(activeTrackId);

  if (mode === "race" && !online) {
    while (dt > 0) {
      const h = Math.min(1 / 90, dt);
      dt -= h;
      clock += h;
      if (clock > 0) step(cars, { 0: keys }, h, clock, activeTrackId);
    }
    if (cars[0].time || clock >= 180) renderPanel(true);
  }

  const inRace = mode === "race";
  const heroCar = {
    ...grid(0, false, selectedCar),
    d: 4,
    x: 0.4,
    v: 0,
  };
  const playerCar = inRace
    ? cars.find((v) => v.id === me) || cars[0]
    : heroCar;

  if (inRace && playerCar) {
    const standings = order(cars);
    $("position").textContent = `${standings.indexOf(playerCar) + 1} / ${cars.length}`;
    const currentLap = Math.min(
      track.laps,
      Math.floor(Math.max(0, playerCar.d) / track.length) + 1,
    );
    $("lap").textContent = `LAP ${currentLap} / ${track.laps}`;
    $("hud-track").textContent = track.name;
    $("timer").textContent = fmtTime(playerCar.time || clock);
    $("speed").innerHTML = `${Math.round(playerCar.v * 3.6)} <span>km/h</span>`;
    $("gear").textContent = playerCar.gear === 0 ? "EV" : `G${playerCar.gear}`;
    $("rpm").firstElementChild.style.width = `${Math.round((playerCar.rpm || 0.2) * 100)}%`;
    $("boost").firstElementChild.style.width = `${Math.round(playerCar.fuel)}%`;

    const banner = $("count");
    let text = "";
    let isWarn = false;
    if (clock < 0) text = String(Math.ceil(-clock));
    else if (clock < 0.85) text = "GO";
    else if (playerCar.time) text = "FINISH";
    else if (Math.abs(playerCar.x) > track.roadHalf) {
      text = "OFF TRACK";
      isWarn = true;
    }
    banner.textContent = text;
    banner.className = isWarn ? "hud-banner warn" : "hud-banner";
  }

  if (audioCtx && playerCar) {
    const spec = getCar(playerCar.car);
    configureAudioProfile(spec.audio);
    gainNode.gain.setTargetAtTime(inRace ? 0.055 : 0, audioCtx.currentTime, 0.05);
    const rpm = playerCar.rpm || 0.2;
    if (spec.audio === "ev") {
      const f = 140 + playerCar.v * 6.8 + (playerCar.boost ? 90 : 0);
      oscA.frequency.setTargetAtTime(f, audioCtx.currentTime, 0.04);
      oscB.frequency.setTargetAtTime(f * 1.5, audioCtx.currentTime, 0.04);
    } else if (spec.audio === "v10") {
      const f = 70 + rpm * 210 + (playerCar.boost ? 40 : 0);
      oscA.frequency.setTargetAtTime(f, audioCtx.currentTime, 0.035);
      oscB.frequency.setTargetAtTime(f * 1.25, audioCtx.currentTime, 0.035);
    } else {
      const f = 52 + rpm * 155 + (playerCar.boost ? 34 : 0);
      oscA.frequency.setTargetAtTime(f, audioCtx.currentTime, 0.04);
      oscB.frequency.setTargetAtTime(f * 0.5, audioCtx.currentTime, 0.04);
    }
  }

  let viewCars = inRace ? cars : [heroCar];
  if (inRace && online) {
    const extrapolate = Math.min(0.085, (now - lastPacketAt) / 1000);
    viewCars = cars.map((v) =>
      v.time ? v : { ...v, d: v.d + v.v * extrapolate, x: v.x + v.dx * extrapolate },
    );
  }

  draw(viewCars, inRace ? me : 0, !inRace, now / 1000, activeTrackId);
  requestAnimationFrame(tickFrame);
}

requestAnimationFrame(tickFrame);
