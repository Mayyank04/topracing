export const GRID_SIZE = 6;

export const VEHICLES = [
  {
    id: "765lt",
    name: "765LT Longtail",
    drivetrain: "4.0L Twin-Turbo V8 · RWD · 1,339 kg",
    shortSpec: "V8 RWD · 347 km/h",
    massKg: 1339,
    topSpeed: 96.5, // 347 km/h on single-key W
    boostTopSpeed: 109.5, // 394 km/h on [X] Nitro Overdrive
    accel: 38.5,
    brakeForce: 48.0,
    turnGain: 1.08,
    offTrackGrip: 0.56,
    gearSpeeds: [0, 19, 34, 50, 66, 80, 92, 112],
  },
  {
    id: "gtr",
    name: "Horizon GT-R",
    drivetrain: "3.8L Twin-Turbo V6 · AWD · 1,540 kg",
    shortSpec: "V6 AWD · 344 km/h",
    massKg: 1540,
    topSpeed: 95.5,
    boostTopSpeed: 108.5,
    accel: 40.2,
    brakeForce: 46.5,
    turnGain: 1.04,
    offTrackGrip: 0.72,
    gearSpeeds: [0, 18, 33, 49, 65, 79, 91, 111],
  },
  {
    id: "jdm",
    name: "Spirit RX-7",
    drivetrain: "1.3L Twin-Turbo Rotary · RWD · 1,240 kg",
    shortSpec: "Rotary RWD · 342 km/h",
    massKg: 1240,
    topSpeed: 95.0,
    boostTopSpeed: 108.0,
    accel: 39.2,
    brakeForce: 49.0,
    turnGain: 1.13,
    offTrackGrip: 0.58,
    gearSpeeds: [0, 18, 33, 48, 64, 78, 90, 110],
  },
];

export const SUPERCAR = VEHICLES[0];

export const LIVERIES = [
  { id: "papaya", name: "Papaya Spark", hex: "#ff7a00", caliper: "#d92323", accent: "#ff9e2c" },
  { id: "ice", name: "Horizon Ice", hex: "#38bdf8", caliper: "#ff7a00", accent: "#7dd3fc" },
  { id: "sunburst", name: "Touge Yellow", hex: "#facc15", caliper: "#d92323", accent: "#fde047" },
  { id: "brg", name: "British Green", hex: "#15803d", caliper: "#eab308", accent: "#22c55e" },
  { id: "silica", name: "Silica White", hex: "#eef2f6", caliper: "#d92323", accent: "#cbd5e1" },
  { id: "volcano", name: "Volcano Red", hex: "#d92323", caliper: "#eab308", accent: "#ff4742" },
  { id: "slate", name: "Sarthe Slate", hex: "#64748b", caliper: "#ff7a00", accent: "#94a3b8" },
  { id: "napier", name: "Napier Teal", hex: "#14d8b4", caliper: "#ff7a00", accent: "#2ce6c8" },
];

export const COLORS = LIVERIES.map((l) => l.hex);

export const FINISHES = [
  { id: "metallic", name: "Metallic", metalness: 0.52, roughness: 0.22, clearcoat: 0.92, clearcoatRoughness: 0.08, env: 1.05 },
  { id: "satin", name: "Satin Pearl", metalness: 0.36, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.24, env: 0.85 },
  { id: "matte", name: "Matte Stealth", metalness: 0.14, roughness: 0.72, clearcoat: 0.05, clearcoatRoughness: 0.5, env: 0.45 },
  { id: "chrome", name: "Brushed Chrome", metalness: 0.92, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.04, env: 1.45 },
];

export const RIM_COLORS = [
  { id: "silver", name: "Forged Silver", hex: "#c4cdd6" },
  { id: "carbon", name: "Satin Carbon", hex: "#222730" },
  { id: "bronze", name: "Bronze", hex: "#9a6b3b" },
  { id: "gold", name: "Champagne Gold", hex: "#d6b25e" },
  { id: "white", name: "Rally White", hex: "#f1f5f9" },
];

export const CALIPER_COLORS = [
  { id: "red", name: "Brembo Red", hex: "#d92323" },
  { id: "papaya", name: "Papaya", hex: "#ff7a00" },
  { id: "lime", name: "Acid Lime", hex: "#a3e635" },
  { id: "gold", name: "Solar Gold", hex: "#eab308" },
  { id: "cyan", name: "Ice Cyan", hex: "#06b6d4" },
];

export const WINGS = [
  { id: "factory", name: "Factory Aero", gripMult: 1.0, topDelta: 0.0 },
  { id: "gt", name: "GT Track Wing", gripMult: 1.05, topDelta: -0.7 },
  { id: "ducktail", name: "Carbon Ducktail", gripMult: 1.02, topDelta: 0.4 },
];

export const TUNES = [
  { id: "balanced", name: "Balanced", gripMult: 1.0, brakeMult: 1.0, topDelta: 0.0, accelMult: 1.0 },
  { id: "grip", name: "Track Grip", gripMult: 1.06, brakeMult: 1.06, topDelta: -1.0, accelMult: 1.02 },
  { id: "speed", name: "Top Speed", gripMult: 0.96, brakeMult: 0.97, topDelta: 2.2, accelMult: 0.99 },
];

export const STANCES = [
  { id: "low", name: "Track Low", yOffset: -0.024, offDragMult: 1.05 },
  { id: "std", name: "Standard", yOffset: 0.0, offDragMult: 1.0 },
  { id: "rally", name: "Rally Lift", yOffset: 0.036, offDragMult: 0.74 },
];

export const LEVELS = [
  { id: 1, name: "Clubman", aiPace: 0.84, cornerAggro: 0.92, boostChance: 0.15, xpMult: 1.0, desc: "Relaxed AI pace with forgiving corner entries" },
  { id: 2, name: "Pro", aiPace: 0.93, cornerAggro: 0.97, boostChance: 0.45, xpMult: 1.25, desc: "Clean apex lines and disciplined overtaking" },
  { id: 3, name: "Expert", aiPace: 1.0, cornerAggro: 1.02, boostChance: 0.75, xpMult: 1.6, desc: "Late braking, slipstream drafts and Nitro attacks" },
  { id: 4, name: "Unbeatable", aiPace: 1.07, cornerAggro: 1.06, boostChance: 1.0, xpMult: 2.0, desc: "Horizon Legend pace that punishes wide exits" },
];

export const WRISTBANDS = [
  { name: "Rookie", minXp: 0, hex: "#38bdf8" },
  { name: "Clubman", minXp: 600, hex: "#14d8b4" },
  { name: "Pro", minXp: 1500, hex: "#b8f230" },
  { name: "Expert", minXp: 3000, hex: "#ff8c1a" },
  { name: "Horizon Legend", minXp: 5000, hex: "#facc15" },
];

export function getWristband(xp = 0) {
  let cur = WRISTBANDS[0];
  for (const w of WRISTBANDS) {
    if (xp >= w.minXp) cur = w;
  }
  return cur;
}

export const TRACKS = {
  hakone: {
    id: "hakone",
    name: "Hakone Sakura Pass",
    season: "sakura-day",
    seasonLabel: "Japan Spring · Sakura Touge",
    lighting: "sakura",
    subtitle: "6.5 km · Mt. Fuji vista, cherry blossoms & Torii mountain pass",
    length: 2150,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 9.8,
    grip: 1.1,
    offGrip: 0.58,
    offSurface: "gravel",
    bend(d) {
      const a = (2 * Math.PI * d) / 2150;
      return 1 + 0.86 * Math.sin(3 * a) - 0.44 * Math.cos(6 * a);
    },
  },
  frozen: {
    id: "frozen",
    name: "Frozen Horizon",
    season: "winter-snow",
    seasonLabel: "Alpine Winter · Snow & Ice Pass",
    lighting: "winter",
    subtitle: "6.2 km · Falling snow, alpine chalets & frosted mountain tarmac",
    length: 2050,
    laps: 3,
    roadHalf: 7.2,
    wallHalf: 9.6,
    grip: 0.96,
    offGrip: 0.42,
    offSurface: "snow",
    bend(d) {
      const a = (2 * Math.PI * d) / 2050;
      return 1 + 0.88 * Math.cos(3 * a) + 0.42 * Math.sin(6 * a);
    },
  },
  derwent: {
    id: "derwent",
    name: "Derwent Highlands",
    season: "horizon-day",
    seasonLabel: "Britain Autumn · Highland Valley",
    lighting: "day",
    subtitle: "6.6 km · Flowing British fells, slate cliffs & stone cottages",
    length: 2200,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 9.8,
    grip: 1.08,
    offGrip: 0.56,
    offSurface: "gravel",
    bend(d) {
      const a = (2 * Math.PI * d) / 2200;
      return 1 + 0.82 * Math.sin(2 * a) + 0.48 * Math.cos(4 * a);
    },
  },
  bayside: {
    id: "bayside",
    name: "Okinawa Bayside",
    season: "golden-sunset",
    seasonLabel: "Golden Sunset · Coastal Bay",
    lighting: "golden-dusk",
    subtitle: "6.3 km · Tropical golden harbor sweepers & dockside skyline",
    length: 2100,
    laps: 3,
    roadHalf: 7.0,
    wallHalf: 9.2,
    grip: 1.06,
    offGrip: 0.54,
    offSurface: "gravel",
    bend(d) {
      const a = (2 * Math.PI * d) / 2100;
      return 1 + 0.96 * Math.sin(3 * a) + 0.58 * Math.cos(6 * a);
    },
  },
  tokyo: {
    id: "tokyo",
    name: "Tokyo C1 Loop",
    season: "shuto-night",
    seasonLabel: "Tokyo Night · Shuto Expressway",
    lighting: "night",
    subtitle: "5.6 km · Tokyo Tower skyline, Shibuya neon & wet highway loop",
    length: 1850,
    laps: 3,
    roadHalf: 6.8,
    wallHalf: 8.6,
    grip: 1.04,
    offGrip: 0.52,
    offSurface: "gravel",
    bend(d) {
      const a = (2 * Math.PI * d) / 1850;
      return 1 + 0.78 * Math.cos(2 * a) - 0.36 * Math.cos(4 * a);
    },
  },
};

export const TRACK_LIST = Object.values(TRACKS);

function mod(n, len) {
  return ((Number(n) || 0) % len + len) % len;
}

export function getTrack(trackId) {
  return TRACKS[trackId] || TRACKS.hakone;
}

export function getVehicle(modelIndex) {
  return VEHICLES[mod(modelIndex, VEHICLES.length)];
}

export function getLivery(index) {
  return LIVERIES[mod(index, LIVERIES.length)];
}

export function getLevel(levelId) {
  const n = Math.max(1, Math.min(LEVELS.length, Math.round(Number(levelId) || 2)));
  return LEVELS[n - 1];
}

export function normalizeCarConfig(raw) {
  if (typeof raw === "number") {
    return { model: 0, paint: mod(raw, LIVERIES.length), finish: 0, rim: 0, caliper: 0, wing: 0, tune: 0, stance: 1 };
  }
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    model: mod(src.model ?? 0, VEHICLES.length),
    paint: mod(src.paint ?? src.livery ?? 0, LIVERIES.length),
    finish: mod(src.finish ?? 0, FINISHES.length),
    rim: mod(src.rim ?? 0, RIM_COLORS.length),
    caliper: mod(src.caliper ?? 0, CALIPER_COLORS.length),
    wing: mod(src.wing ?? 0, WINGS.length),
    tune: mod(src.tune ?? 0, TUNES.length),
    stance: mod(src.stance ?? 1, STANCES.length),
  };
}

export function encodeCarConfig(cfg) {
  const c = normalizeCarConfig(cfg);
  return [c.model, c.paint, c.finish, c.rim, c.caliper, c.wing, c.tune, c.stance].join(",");
}

export function decodeCarConfig(str) {
  if (typeof str !== "string") return normalizeCarConfig(str);
  const parts = str.split(",").map((v) => Number(v));
  if (parts.length < 2 || parts.some((v) => !Number.isInteger(v) || v < 0)) {
    return normalizeCarConfig(0);
  }
  return normalizeCarConfig({
    model: parts[0],
    paint: parts[1],
    finish: parts[2] ?? 0,
    rim: parts[3] ?? 0,
    caliper: parts[4] ?? 0,
    wing: parts[5] ?? 0,
    tune: parts[6] ?? 0,
    stance: parts[7] ?? 1,
  });
}

export function computeCarStats(cfgRaw) {
  const cfg = normalizeCarConfig(cfgRaw);
  const veh = getVehicle(cfg.model);
  const wing = WINGS[cfg.wing];
  const tune = TUNES[cfg.tune];
  const stance = STANCES[cfg.stance];

  const topSpeed = veh.topSpeed + wing.topDelta + tune.topDelta;
  const boostTopSpeed = veh.boostTopSpeed + wing.topDelta + tune.topDelta;
  const accel = veh.accel * tune.accelMult;
  const brakeForce = veh.brakeForce * tune.brakeMult;
  const gripMult = veh.turnGain * wing.gripMult * tune.gripMult;

  return {
    cfg,
    veh,
    topSpeed,
    boostTopSpeed,
    accel,
    brakeForce,
    gripMult,
    offTrackGrip: veh.offTrackGrip,
    offDragMult: stance.offDragMult,
    gearSpeeds: veh.gearSpeeds,
    speedScore: Math.round(clamp((topSpeed - 78) * 4.4, 64, 99)),
    gripScore: Math.round(clamp(gripMult * 75, 58, 99)),
    accelScore: Math.round(clamp((accel - 26) * 5.8, 62, 99)),
  };
}

export function finishDistance(trackId = "hakone", lapsOverride = 0) {
  const t = getTrack(trackId);
  const laps = lapsOverride >= 1 && lapsOverride <= 10 ? lapsOverride : t.laps;
  return t.length * laps;
}

export function grid(id, bot = false, liveryOrCfg = id % LIVERIES.length) {
  const cfg = normalizeCarConfig(liveryOrCfg);
  return {
    id,
    bot,
    traffic: false,
    livery: cfg.paint,
    cfg,
    d: -(id >> 1) * 8.5 - (id % 2 ? 2.5 : 0),
    x: id % 2 ? 2.8 : -2.8,
    v: 0,
    dx: 0,
    steerSmooth: 0,
    steerAngle: 0,
    pitch: 0,
    roll: 0,
    slip: 0,
    brakeHeat: 0,
    overrun: 0,
    prevThrottle: 0,
    offTrack: false,
    onCurb: false,
    drafting: false,
    surface: "asphalt",
    collided: 0,
    fuel: 100,
    boost: false,
    braking: false,
    gear: 1,
    rpm: 0.16,
    shiftTimer: 0,
    lap: 1,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    stuckTimer: 0,
    time: 0,
  };
}

export function spawnTrafficCars(trackId = "hakone", count = 6) {
  const track = getTrack(trackId);
  const res = [];
  for (let i = 0; i < count; i++) {
    const lane = i % 2 === 0 ? track.roadHalf - 2.2 : -(track.roadHalf - 2.2);
    res.push({
      ...grid(100 + i, true, { model: 0, paint: (i + 4) % LIVERIES.length }),
      traffic: true,
      d: 140 + (i * track.length) / count,
      x: lane,
      laneX: lane,
      v: 26,
      gear: 3,
      rpm: 0.42,
    });
  }
  return res;
}

function decodeInput(raw) {
  if (raw && typeof raw === "object") {
    return {
      throttle: Math.max(0, Math.min(1, Number(raw.throttle) || 0)),
      brake: Math.max(0, Math.min(1, Number(raw.brake) || 0)),
      steer: Math.max(-1, Math.min(1, Number(raw.steer) || 0)),
      boost: !!raw.boost,
      handbrake: !!raw.handbrake,
      reset: !!raw.reset,
      shiftUp: !!raw.shiftUp,
      shiftDown: !!raw.shiftDown,
    };
  }
  const bits = Number(raw) || 0;
  return {
    throttle: bits & 1 ? 1 : 0,
    brake: bits & 2 ? 1 : 0,
    steer: Number(!!(bits & 8)) - Number(!!(bits & 4)),
    boost: !!(bits & 16),
    handbrake: !!(bits & 32),
    reset: !!(bits & 64),
    shiftUp: !!(bits & 128),
    shiftDown: !!(bits & 256),
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function step(cars, inputs, dt, time, trackId = "hakone", opts = {}) {
  const track = getTrack(trackId);
  const totalLaps = opts.laps >= 1 && opts.laps <= 10 ? opts.laps : track.laps;
  const finish = track.length * totalLaps;
  const levelCfg = getLevel(opts.level || 2);
  const tcsMode = opts.tcs || "on";
  const manualGear = !!opts.manualGear;
  const autoNitro = !!opts.autoNitro;
  const forceScale = track.id === "tokyo" ? 5.1 : track.id === "bayside" ? 4.85 : 4.65;

  for (const c of cars) {
    c.collided = Math.max(0, (c.collided || 0) - dt * 4);
    c.overrun = Math.max(0, (c.overrun || 0) - dt);

    // Street traffic cruisers glide smoothly in their lane around the circuit
    if (c.traffic) {
      c.v += (26 - c.v) * Math.min(1, dt * 3);
      c.d += c.v * dt;
      c.x += ((c.laneX ?? 4.5) - c.x) * Math.min(1, dt * 3);
      c.dx = 0;
      c.braking = false;
      c.boost = false;
      c.slip = 0;
      continue;
    }

    if (c.time) {
      c.v = Math.max(0, c.v - 18 * dt);
      c.d += c.v * dt;
      c.braking = false;
      c.boost = false;
      c.drafting = false;
      c.onCurb = false;
      c.slip = 0;
      c.brakeHeat = Math.max(0, (c.brakeHeat || 0) - dt * 0.5);
      continue;
    }

    const stats = computeCarStats(c.cfg ?? c.livery);
    let ctrl = decodeInput(inputs[c.id]);
    if (!c.bot && autoNitro && ctrl.throttle > 0.85 && !ctrl.brake && c.v > 24 && c.fuel > 12) {
      ctrl.boost = true;
    }

    const curve = track.bend(c.d);
    const force = curve * (c.v / 62) ** 2 * forceScale;

    let drafting = false;
    if (c.v > 40) {
      for (const other of cars) {
        if (other.id === c.id || other.time || other.traffic) continue;
        const ahead = other.d - c.d;
        if (ahead > 3.2 && ahead < 20 && Math.abs(other.x - c.x) < 2.2) {
          drafting = true;
          break;
        }
      }
    }
    c.drafting = drafting;

    if (c.bot) {
      const b1 = Math.abs(track.bend(c.d + 26));
      const b2 = Math.abs(track.bend(c.d + 54));
      const b3 = Math.abs(track.bend(c.d + 84));
      const upcoming = Math.max(Math.abs(curve), b1, b2, b3);

      const apexBias = -Math.sign(curve) * Math.min(3.5, Math.abs(curve) * 1.48);
      const laneOffset = ((c.id % 3) - 1) * 1.05;
      let targetX = clamp(apexBias + laneOffset, -(track.roadHalf - 1.45), track.roadHalf - 1.45);

      let blockingGap = Infinity;
      for (const other of cars) {
        if (other.id === c.id || other.time) continue;
        const ahead = other.d - c.d;
        if (ahead > 2.5 && ahead < 32 && Math.abs(other.x - c.x) < 2.6) {
          if (other.v < c.v + 6) {
            blockingGap = Math.min(blockingGap, ahead);
            const passRight = other.x + 3.2;
            const passLeft = other.x - 3.2;
            if (Math.abs(passRight) < track.roadHalf - 1.2) targetX = passRight;
            else if (Math.abs(passLeft) < track.roadHalf - 1.2) targetX = passLeft;
            else targetX = -Math.sign(other.x || 1) * (track.roadHalf - 1.8);
          }
        }
      }

      const physCornerV =
        62 *
        Math.sqrt(
          (14.6 * (track.grip || 1.04) * stats.gripMult) /
            Math.max(0.55, upcoming * forceScale),
        );
      const packSpread = 0.96 + ((c.id * 37) % 9) * 0.008;
      const straightCap = Math.min(stats.boostTopSpeed, 95 * levelCfg.aiPace * packSpread);
      const cornerCap = Math.min(
        straightCap,
        physCornerV * levelCfg.cornerAggro * levelCfg.aiPace * packSpread,
      );
      const desiredV = blockingGap < 10 ? Math.min(cornerCap, 48) : cornerCap;

      ctrl.throttle = c.v < desiredV - 0.6 ? 1 : 0;
      ctrl.brake = c.v > desiredV + 2.5 ? clamp((c.v - desiredV) / 14, 0.3, 1) : 0;
      ctrl.boost =
        upcoming < 1.15 &&
        c.v > 48 &&
        c.fuel > (levelCfg.id >= 3 ? 28 : 65) &&
        ((c.id + levelCfg.id) % 10) / 10 < levelCfg.boostChance;
      ctrl.handbrake = false;

      const lateralGain = Math.max(9, Math.min(16.8, c.v * 0.86));
      ctrl.steer = clamp((targetX - c.x) * 0.58 + force / lateralGain, -1, 1);
    }

    // Stuck recovery (automatic 2s for AI, manual R for player)
    if (time > 2.2 && c.v < 3.0) {
      c.stuckTimer = (c.stuckTimer || 0) + dt;
    } else {
      c.stuckTimer = 0;
    }
    if (ctrl.reset || (c.bot && c.stuckTimer >= 2.0)) {
      c.x *= 0.25;
      c.dx = 0;
      c.v = Math.max(c.v, 14);
      c.stuckTimer = 0;
    }

    const prevV = c.v;
    const absX = Math.abs(c.x);
    const offTrack = absX > track.roadHalf;
    const onCurb = !offTrack && Math.abs(curve) > 1.05 && absX >= track.roadHalf - 0.55;
    c.offTrack = offTrack;
    c.onCurb = onCurb;
    c.surface = offTrack ? track.offSurface : onCurb ? "curb" : "asphalt";

    // Exhaust overrun pop-and-bang when lifting throttle at high RPM
    if (!c.bot && c.prevThrottle > 0.6 && ctrl.throttle < 0.1 && c.rpm > 0.64 && c.v > 26) {
      c.overrun = 0.26;
    }
    c.prevThrottle = ctrl.throttle;

    c.braking = ctrl.brake > 0.08 && c.v > 2.5;
    c.brakeHeat = clamp(
      (c.brakeHeat || 0) + (c.braking && c.v > 32 ? dt * 1.45 * ctrl.brake : -dt * 0.42),
      0,
      1,
    );

    c.boost = ctrl.boost && c.fuel > 0 && c.v > 6 && !c.braking;
    c.fuel = clamp(c.fuel + dt * (c.boost ? -18 : ctrl.boost ? 0 : 12.5), 0, 100);

    c.shiftTimer = Math.max(0, (c.shiftTimer || 0) - dt);
    const shiftFactor = c.shiftTimer > 0 ? 0.78 : 1;

    // Punchy single-key W / ArrowUp supercar acceleration + [X] Nitro Overdrive surge
    const speedRatio = c.v / stats.topSpeed;
    const torqueCurve = 1.32 - 0.26 * speedRatio;
    const draftFactor = drafting ? 0.72 : 1.0;
    const aeroDrag = c.v * c.v * 0.0029 * draftFactor;
    const baseOffDrag = track.offSurface === "snow" ? 10.0 + c.v * 0.48 : 8.2 + c.v * 0.44;
    const rollingDrag = offTrack ? baseOffDrag * stats.offDragMult : 1.65;
    const slipScrub = Math.max(0, c.slip - 0.58) * 8.5;
    const handbrakeDrag = ctrl.handbrake && c.v > 3 ? 24 : 0;

    let gearEff = 1;
    if (!c.bot && manualGear) {
      const gs = stats.gearSpeeds;
      const g = clamp(c.gear || 1, 1, 7);
      if (c.v > gs[g] + 3.5) gearEff = 0.28;
      else if (g > 2 && c.v < gs[g - 1] * 0.52) gearEff = 0.65;
    }

    const dv =
      ctrl.throttle * stats.accel * torqueCurve * shiftFactor * gearEff +
      (c.boost ? 24.0 : 0) -
      ctrl.brake * stats.brakeForce -
      handbrakeDrag -
      aeroDrag -
      rollingDrag -
      slipScrub;

    const rawV = clamp(c.v + dv * dt, 0, stats.boostTopSpeed);
    if (!c.boost && rawV > stats.topSpeed) {
      c.v =
        c.v > stats.topSpeed
          ? Math.max(stats.topSpeed, c.v - (8.0 + (c.v - stats.topSpeed) * 1.5) * dt)
          : stats.topSpeed;
    } else {
      c.v = rawV;
    }
    const aLong = (c.v - prevV) / Math.max(0.001, dt);

    // Smooth Forza Horizon steering filter (fast self-centering, planted high-speed turn-in)
    const steerRate = Math.abs(ctrl.steer) > Math.abs(c.steerSmooth || 0) ? 10.5 : 18.0;
    c.steerSmooth = (c.steerSmooth || 0) + (ctrl.steer - (c.steerSmooth || 0)) * Math.min(1, dt * steerRate);
    const steerInput = c.bot ? ctrl.steer : c.steerSmooth;

    const baseTrackGrip = track.grip || 1.06;
    const offGrip = Math.min(track.offGrip || 0.54, stats.offTrackGrip);
    const surfaceGrip = (offTrack ? offGrip : baseTrackGrip) * stats.gripMult;
    const frontLoadBonus = c.braking ? clamp(1 + Math.max(0, -aLong) * 0.005, 1, 1.18) : 1;
    const targetSteerAngle = steerInput * (0.48 - Math.min(0.28, (c.v / 108) * 0.28));
    c.steerAngle += (targetSteerAngle - c.steerAngle) * Math.min(1, dt * 15);

    const tcsSlipBonus =
      !c.bot && ctrl.throttle > 0.7 && Math.abs(steerInput) > 0.42 && c.v > 20
        ? tcsMode === "off"
          ? 0.4
          : tcsMode === "sport"
            ? 0.2
            : 0
        : 0;
    const snowSlipBonus = track.offSurface === "snow" && Math.abs(steerInput) > 0.55 && c.v > 38 ? 0.14 : 0;

    const maxLatAuthority = Math.min(17.8, c.v * 0.94) * surfaceGrip * frontLoadBonus;
    const desiredDx = steerInput * maxLatAuthority - force;
    const lateralDemand =
      Math.abs(force) +
      Math.abs(steerInput) * (c.v * 0.125) +
      (ctrl.handbrake ? 6.8 : 0);
    const gripCapacity = Math.max(
      3.6,
      (offTrack ? 6.0 : 12.6 * baseTrackGrip) * (1 - ctrl.brake * 0.14),
    );
    const targetSlip =
      c.v > 12
        ? clamp(lateralDemand / gripCapacity - 0.6 + tcsSlipBonus + snowSlipBonus, 0, 1.45)
        : 0;
    c.slip += (targetSlip - c.slip) * Math.min(1, dt * 10);

    const lateralStiffness =
      (ctrl.handbrake ? 3.4 : offTrack ? 3.6 : 7.4) *
      (1 - Math.min(0.42, c.slip * 0.32));
    c.dx += (desiredDx - c.dx) * Math.min(1, dt * lateralStiffness);
    if (!c.bot && Math.abs(ctrl.steer) < 0.05 && !ctrl.handbrake) {
      c.dx *= Math.max(0, 1 - dt * 1.4);
    }
    c.x += c.dx * dt;

    // Weight transfer pitch & roll
    const targetPitch = clamp(-aLong * 0.00125, -0.05, 0.032);
    const targetRoll = clamp(
      -force * 0.004 + steerInput * (c.v / 95) * 0.038,
      -0.064,
      0.064,
    );
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 11);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 9);

    // Guardrail collision with clean glance-off
    const wallLimit = track.wallHalf - 1.05;
    if (Math.abs(c.x) > wallLimit) {
      const sign = Math.sign(c.x);
      const intoWall = sign * c.dx;
      c.x = sign * wallLimit;
      if (intoWall > 1.2) {
        const impact = Math.min(1, intoWall / 12);
        c.v *= Math.max(0.78, 1 - intoWall * 0.022);
        c.dx = -sign * Math.max(1.5, intoWall * 0.38);
        c.collided = Math.max(c.collided, impact);
      } else {
        c.dx = -sign * 0.7;
        c.v = Math.max(0, c.v - c.v * 0.48 * dt);
      }
    }

    c.d += c.v * dt;

    // 7-speed DCT (Auto or Manual Q/E)
    const gs = stats.gearSpeeds;
    let nextGear = clamp(c.gear || 1, 1, 7);
    if (!c.bot && manualGear) {
      if (ctrl.shiftUp && nextGear < 7) nextGear += 1;
      else if (ctrl.shiftDown && nextGear > 1) nextGear -= 1;
    } else {
      nextGear = 1;
      for (let g = 1; g <= 7; g++) {
        if (c.v >= gs[g - 1] - (g > 1 ? 2.4 : 0)) nextGear = g;
      }
    }
    if (nextGear > c.gear) c.shiftTimer = 0.065;
    c.gear = nextGear;
    const low = gs[nextGear - 1];
    const high = gs[nextGear];
    const gearFrac = clamp((c.v - low) / Math.max(1, high - low), 0, 1);
    c.rpm = c.v < 1 ? 0.16 : clamp(0.32 + gearFrac * 0.68, 0.16, 1);

    if (c.d >= c.lap * track.length && c.lap < totalLaps) {
      const lapDuration = time - (c.lapStart || 0);
      c.lastLap = lapDuration;
      c.bestLap = c.bestLap ? Math.min(c.bestLap, lapDuration) : lapDuration;
      c.lapStart = time;
      c.lap += 1;
    }

    if (c.d >= finish) {
      const finalLap = time - (c.lapStart || 0);
      c.lastLap = finalLap;
      c.bestLap = c.bestLap ? Math.min(c.bestLap, finalLap) : finalLap;
      c.d = finish;
      c.time = time;
    }
  }

  // Car-to-car & traffic collisions
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      if (
        a.time ||
        b.time ||
        Math.abs(a.d - b.d) > 4.65 ||
        Math.abs(a.x - b.x) > 2.05
      ) {
        continue;
      }
      const overlapX = 2.05 - Math.abs(a.x - b.x);
      const dir = a.x < b.x ? -1 : 1;
      if (!a.traffic) a.x += dir * overlapX * 0.55;
      if (!b.traffic) b.x -= dir * overlapX * 0.55;
      const [back, front] = a.d < b.d ? [a, b] : [b, a];
      const relV = Math.max(0, back.v - front.v);
      if (relV > 0.2) {
        const delta = relV * 0.5;
        if (!back.traffic) back.v -= delta;
        if (!front.traffic) front.v += delta * 0.8;
        const hit = clamp((relV + overlapX * 6) / 14, 0.25, 1);
        a.collided = Math.max(a.collided, hit);
        b.collided = Math.max(b.collided, hit);
      }
    }
  }
}

export const order = (cars) =>
  cars
    .filter((c) => !c.traffic)
    .sort((a, b) => {
      if (a.time && b.time) return a.time - b.time;
      if (a.time) return -1;
      if (b.time) return 1;
      return b.d - a.d;
    });
