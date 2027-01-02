export const GRID_SIZE = 6;

export const VEHICLES = [
  {
    id: "gt3",
    name: "Eifel GT3 RS",
    drivetrain: "4.0L Flat-6 NA · RWD · 1,280 kg",
    shortSpec: "Flat-6 RWD · 353 km/h",
    massKg: 1280,
    topSpeed: 98.0, // 353 km/h on single-key W
    boostTopSpeed: 112.5, // 405 km/h on [X] Nitro
    accel: 40.5,
    brakeForce: 51.0,
    turnGain: 1.16,
    gearSpeeds: [0, 19, 35, 51, 67, 82, 95, 118],
  },
  {
    id: "765lt",
    name: "765LT Longtail",
    drivetrain: "4.0L Twin-Turbo V8 · RWD · 1,339 kg",
    shortSpec: "V8 RWD · 349 km/h",
    massKg: 1339,
    topSpeed: 97.0,
    boostTopSpeed: 110.5,
    accel: 39.2,
    brakeForce: 49.0,
    turnGain: 1.09,
    gearSpeeds: [0, 19, 34, 50, 66, 80, 93, 115],
  },
  {
    id: "gtr",
    name: "Horizon GT-R",
    drivetrain: "3.8L Twin-Turbo V6 · AWD · 1,540 kg",
    shortSpec: "V6 AWD · 346 km/h",
    massKg: 1540,
    topSpeed: 96.0,
    boostTopSpeed: 109.5,
    accel: 40.8,
    brakeForce: 47.5,
    turnGain: 1.06,
    gearSpeeds: [0, 18, 33, 49, 65, 79, 92, 114],
  },
  {
    id: "jdm",
    name: "Spirit RX-7",
    drivetrain: "1.3L Twin-Turbo Rotary · RWD · 1,240 kg",
    shortSpec: "Rotary RWD · 344 km/h",
    massKg: 1240,
    topSpeed: 95.5,
    boostTopSpeed: 109.0,
    accel: 39.6,
    brakeForce: 49.5,
    turnGain: 1.14,
    gearSpeeds: [0, 18, 33, 48, 64, 78, 91, 113],
  },
  {
    id: "hypercar",
    name: "Valkyrie AMR",
    drivetrain: "6.5L V12 Track · RWD · 1,030 kg",
    shortSpec: "V12 Track · 362 km/h",
    massKg: 1030,
    topSpeed: 100.5, // 362 km/h on single-key W
    boostTopSpeed: 116.0, // 418 km/h on [X] Nitro
    accel: 41.5,
    brakeForce: 53.0,
    turnGain: 1.18,
    gearSpeeds: [0, 20, 37, 54, 71, 86, 99, 122],
  },
];

export const SUPERCAR = VEHICLES[0];

export const LIVERIES = [
  { id: "silica", name: "Weissach Silver", hex: "#e6ebf0", caliper: "#15803d", accent: "#cbd5e1" },
  { id: "papaya", name: "Papaya Spark", hex: "#ff7a00", caliper: "#d92323", accent: "#ff9e2c" },
  { id: "ice", name: "Horizon Ice", hex: "#38bdf8", caliper: "#ff7a00", accent: "#7dd3fc" },
  { id: "sunburst", name: "Touge Yellow", hex: "#facc15", caliper: "#d92323", accent: "#fde047" },
  { id: "brg", name: "Eifel Green", hex: "#15803d", caliper: "#eab308", accent: "#22c55e" },
  { id: "volcano", name: "Rosso Corsa", hex: "#d92323", caliper: "#eab308", accent: "#ff4742" },
  { id: "slate", name: "Sarthe Slate", hex: "#64748b", caliper: "#ff7a00", accent: "#94a3b8" },
  { id: "napier", name: "AMR Teal", hex: "#14d8b4", caliper: "#ff7a00", accent: "#2ce6c8" },
];

export const COLORS = LIVERIES.map((l) => l.hex);

export const FINISHES = [
  { id: "metallic", name: "Metallic", metalness: 0.52, roughness: 0.22, clearcoat: 0.92, clearcoatRoughness: 0.14, env: 1.0 },
  { id: "satin", name: "Satin Pearl", metalness: 0.36, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.26, env: 0.82 },
  { id: "matte", name: "Matte Stealth", metalness: 0.14, roughness: 0.72, clearcoat: 0.05, clearcoatRoughness: 0.5, env: 0.45 },
  { id: "chrome", name: "Brushed Chrome", metalness: 0.9, roughness: 0.15, clearcoat: 0.95, clearcoatRoughness: 0.1, env: 1.35 },
];

export const WHEEL_STYLES = [
  { id: "centerlock", name: "Center-Lock GT3", gripMult: 1.03, topDelta: 0.0, accelMult: 1.0, desc: "10-spoke Y-split endurance wheel" },
  { id: "volk6", name: "Volk 6-Spoke", gripMult: 1.01, topDelta: 0.0, accelMult: 1.02, desc: "Lightweight concave JDM forged 6-ray" },
  { id: "turbofan", name: "Aero Turbofan", gripMult: 1.0, topDelta: 1.1, accelMult: 1.0, desc: "Vented disc cover for high-speed aero" },
  { id: "twin5", name: "Twin-5 Forged", gripMult: 1.01, topDelta: 0.4, accelMult: 1.01, desc: "Split 5-blade supercar billet alloy" },
  { id: "rally16", name: "Rally 16-Fin", gripMult: 1.02, topDelta: -0.2, accelMult: 1.01, desc: "16-fin reinforced tarmac motorsport rim" },
];

export const RIM_COLORS = [
  { id: "silver", name: "Forged Silver", hex: "#c4cdd6" },
  { id: "carbon", name: "Satin Carbon", hex: "#222730" },
  { id: "bronze", name: "Rays Bronze", hex: "#9a6b3b" },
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

export const BOOSTERS = [
  { id: "n2o", name: "Twin-N2O", thrust: 30.0, topBonus: 0.0, drain: 19, regen: 13.5, brakeRegen: 14, hex: "#38bdf8", desc: "Instant cyan nitrous launch burst" },
  { id: "ersk", name: "Hybrid ERS-K", thrust: 24.5, topBonus: 3.5, drain: 13.5, regen: 11.5, brakeRegen: 34, hex: "#14d8b4", desc: "Sustained electric top-end + 3x brake recharge" },
  { id: "antilag", name: "Anti-Lag Turbo", thrust: 27.5, topBonus: 1.2, drain: 17, regen: 15.5, brakeRegen: 18, hex: "#ff8c1a", desc: "Punchy spool with fierce gold exhaust fire" },
  { id: "mach", name: "Mach Overdrive", thrust: 36.0, topBonus: 4.8, drain: 19.5, regen: 11.0, brakeRegen: 14, hex: "#e2e8f0", desc: "Peak straight-line blast past 415 km/h" },
];

export const WINGS = [
  { id: "factory", name: "Factory Aero", gripMult: 1.0, topDelta: 0.0 },
  { id: "gt", name: "GT3 Swan-Neck", gripMult: 1.05, topDelta: -0.6 },
  { id: "ducktail", name: "Carbon Ducktail", gripMult: 1.02, topDelta: 0.5 },
];

export const TUNES = [
  { id: "balanced", name: "Balanced", gripMult: 1.0, brakeMult: 1.0, topDelta: 0.0, accelMult: 1.0 },
  { id: "grip", name: "Nordschleife Grip", gripMult: 1.06, brakeMult: 1.06, topDelta: -0.9, accelMult: 1.02 },
  { id: "speed", name: "Wangan Top Speed", gripMult: 0.97, brakeMult: 0.98, topDelta: 2.3, accelMult: 1.0 },
];

export const STANCES = [
  { id: "low", name: "Track Low", yOffset: -0.024 },
  { id: "std", name: "Standard", yOffset: 0.0 },
  { id: "rally", name: "Rally Lift", yOffset: 0.034 },
];

export const LEVELS = [
  { id: 1, name: "Clubman", aiPace: 0.84, cornerAggro: 0.92, boostChance: 0.15, xpMult: 1.0, desc: "Relaxed AI pace with forgiving corner entries" },
  { id: 2, name: "Pro", aiPace: 0.93, cornerAggro: 0.97, boostChance: 0.45, xpMult: 1.25, desc: "Clean apex lines and disciplined overtaking" },
  { id: 3, name: "Expert", aiPace: 1.0, cornerAggro: 1.02, boostChance: 0.75, xpMult: 1.6, desc: "Late braking, slipstream drafts and Nitro attacks" },
  { id: 4, name: "Unbeatable", aiPace: 1.07, cornerAggro: 1.06, boostChance: 1.0, xpMult: 2.0, desc: "Horizon Legend pace across every sector" },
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
  nurburgring: {
    id: "nurburgring",
    name: "Nürburgring Brünnchen",
    season: "eifel-forest",
    seasonLabel: "Eifel Forest · Banked Elevation",
    lighting: "eifel",
    subtitle: "7.1 km · Banked Brünnchen bends, climbs & dense Eifel forest",
    elevLabel: "+38m climb · 9° bank",
    length: 2350,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 13.6,
    grip: 1.12,
    bend(d) {
      const a = (2 * Math.PI * d) / 2350;
      return 1 + 0.78 * Math.cos(2 * a) + 0.52 * Math.sin(4 * a) - 0.28 * Math.cos(6 * a);
    },
    elev(d) {
      const a = (2 * Math.PI * d) / 2350;
      return 14.0 * Math.sin(a) + 6.5 * Math.sin(2 * a + 0.4) + 3.2 * Math.cos(3 * a) - 3.2;
    },
    bank(d) {
      return clamp(this.bend(d) * 0.044, -0.15, 0.15);
    },
  },
  hakone: {
    id: "hakone",
    name: "Hakone Sakura Pass",
    season: "sakura-day",
    seasonLabel: "Japan Spring · Sakura Touge",
    lighting: "sakura",
    subtitle: "6.5 km · Mt. Fuji vista, cherry blossoms & Torii mountain pass",
    elevLabel: "+32m climb · 7° bank",
    length: 2150,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 13.6,
    grip: 1.1,
    bend(d) {
      const a = (2 * Math.PI * d) / 2150;
      return 1 + 0.86 * Math.sin(3 * a) - 0.44 * Math.cos(6 * a);
    },
    elev(d) {
      const a = (2 * Math.PI * d) / 2150;
      return 12.0 * Math.sin(a) + 5.0 * Math.sin(3 * a);
    },
    bank(d) {
      return clamp(this.bend(d) * 0.036, -0.12, 0.12);
    },
  },
  tokyo: {
    id: "tokyo",
    name: "Tokyo C1 Loop",
    season: "shuto-night",
    seasonLabel: "Tokyo Night · Shuto Expressway",
    lighting: "night",
    subtitle: "5.6 km · Tokyo Tower skyline, Shibuya neon & wet highway loop",
    elevLabel: "+14m deck · 6° bank",
    length: 1850,
    laps: 3,
    roadHalf: 6.8,
    wallHalf: 13.0,
    grip: 1.06,
    bend(d) {
      const a = (2 * Math.PI * d) / 1850;
      return 1 + 0.78 * Math.cos(2 * a) - 0.36 * Math.cos(4 * a);
    },
    elev(d) {
      const a = (2 * Math.PI * d) / 1850;
      return 5.5 * Math.sin(2 * a);
    },
    bank(d) {
      return clamp(this.bend(d) * 0.032, -0.1, 0.1);
    },
  },
  frozen: {
    id: "frozen",
    name: "Frozen Horizon",
    season: "winter-snow",
    seasonLabel: "Alpine Winter · Snow & Ice Pass",
    lighting: "winter",
    subtitle: "6.2 km · Falling snow, alpine chalets & mountain tarmac",
    elevLabel: "+28m pass · 6° bank",
    length: 2050,
    laps: 3,
    roadHalf: 7.2,
    wallHalf: 13.4,
    grip: 1.02,
    bend(d) {
      const a = (2 * Math.PI * d) / 2050;
      return 1 + 0.88 * Math.cos(3 * a) + 0.42 * Math.sin(6 * a);
    },
    elev(d) {
      const a = (2 * Math.PI * d) / 2050;
      return 11.0 * Math.sin(a) - 4.0 * Math.sin(2 * a);
    },
    bank(d) {
      return clamp(this.bend(d) * 0.032, -0.11, 0.11);
    },
  },
  derwent: {
    id: "derwent",
    name: "Derwent Highlands",
    season: "horizon-day",
    seasonLabel: "Britain Autumn · Highland Valley",
    lighting: "day",
    subtitle: "6.6 km · Flowing British fells, slate cliffs & stone cottages",
    elevLabel: "+24m crest · 6° bank",
    length: 2200,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 13.6,
    grip: 1.09,
    bend(d) {
      const a = (2 * Math.PI * d) / 2200;
      return 1 + 0.82 * Math.sin(2 * a) + 0.48 * Math.cos(4 * a);
    },
    elev(d) {
      const a = (2 * Math.PI * d) / 2200;
      return 9.5 * Math.sin(a) + 4.2 * Math.sin(2 * a);
    },
    bank(d) {
      return clamp(this.bend(d) * 0.034, -0.11, 0.11);
    },
  },
  bayside: {
    id: "bayside",
    name: "Okinawa Bayside",
    season: "golden-sunset",
    seasonLabel: "Golden Sunset · Coastal Bay",
    lighting: "golden-dusk",
    subtitle: "6.3 km · Tropical golden harbor sweepers & dockside skyline",
    elevLabel: "+12m coast · 5° bank",
    length: 2100,
    laps: 3,
    roadHalf: 7.0,
    wallHalf: 13.2,
    grip: 1.07,
    bend(d) {
      const a = (2 * Math.PI * d) / 2100;
      return 1 + 0.96 * Math.sin(3 * a) + 0.58 * Math.cos(6 * a);
    },
    elev(d) {
      const a = (2 * Math.PI * d) / 2100;
      return 5.0 * Math.sin(a) + 2.5 * Math.sin(3 * a);
    },
    bank(d) {
      return clamp(this.bend(d) * 0.028, -0.09, 0.09);
    },
  },
};

export const TRACK_LIST = Object.values(TRACKS);

function mod(n, len) {
  return ((Number(n) || 0) % len + len) % len;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function getTrack(trackId) {
  return TRACKS[trackId] || TRACKS.nurburgring;
}

export function getVehicle(modelIndex) {
  return VEHICLES[mod(modelIndex, VEHICLES.length)];
}

export function getLivery(index) {
  return LIVERIES[mod(index, LIVERIES.length)];
}

export function getWheelStyle(index) {
  return WHEEL_STYLES[mod(index, WHEEL_STYLES.length)];
}

export function getBooster(index) {
  return BOOSTERS[mod(index, BOOSTERS.length)];
}

export function getLevel(levelId) {
  const n = Math.max(1, Math.min(LEVELS.length, Math.round(Number(levelId) || 2)));
  return LEVELS[n - 1];
}

export function sanitizeDriverName(raw) {
  const clean = String(raw || "")
    .replace(/[^A-Za-z0-9 _.-]/g, "")
    .trim()
    .slice(0, 16);
  return clean || "Driver";
}

export function sanitizeDriverNumber(raw) {
  const n = Math.max(1, Math.min(99, Math.round(Number(raw) || 4)));
  return String(n).padStart(2, "0");
}

export function normalizeCarConfig(raw) {
  if (typeof raw === "number") {
    return {
      model: 0,
      paint: mod(raw, LIVERIES.length),
      finish: 0,
      rim: 0,
      caliper: 0,
      wing: 0,
      tune: 0,
      stance: 1,
      wheel: 0,
      booster: 0,
    };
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
    wheel: mod(src.wheel ?? 0, WHEEL_STYLES.length),
    booster: mod(src.booster ?? 0, BOOSTERS.length),
  };
}

export function encodeCarConfig(cfg) {
  const c = normalizeCarConfig(cfg);
  return [
    c.model,
    c.paint,
    c.finish,
    c.rim,
    c.caliper,
    c.wing,
    c.tune,
    c.stance,
    c.wheel,
    c.booster,
  ].join(",");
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
    wheel: parts[8] ?? 0,
    booster: parts[9] ?? 0,
  });
}

export function computeCarStats(cfgRaw) {
  const cfg = normalizeCarConfig(cfgRaw);
  const veh = getVehicle(cfg.model);
  const wing = WINGS[cfg.wing];
  const tune = TUNES[cfg.tune];
  const wheel = WHEEL_STYLES[cfg.wheel];
  const booster = BOOSTERS[cfg.booster];

  const topSpeed = veh.topSpeed + wing.topDelta + tune.topDelta + wheel.topDelta;
  const boostTopSpeed = veh.boostTopSpeed + wing.topDelta + tune.topDelta + wheel.topDelta + booster.topBonus;
  const accel = veh.accel * tune.accelMult * wheel.accelMult;
  const brakeForce = veh.brakeForce * tune.brakeMult;
  const gripMult = veh.turnGain * wing.gripMult * tune.gripMult * wheel.gripMult;

  return {
    cfg,
    veh,
    wheel,
    booster,
    topSpeed,
    boostTopSpeed,
    accel,
    brakeForce,
    gripMult,
    gearSpeeds: veh.gearSpeeds,
    speedScore: Math.round(clamp((topSpeed - 80) * 4.4, 66, 99)),
    gripScore: Math.round(clamp(gripMult * 72, 60, 99)),
    accelScore: Math.round(clamp((accel - 28) * 5.6, 64, 99)),
  };
}

export function finishDistance(trackId = "nurburgring", lapsOverride = 0) {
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
    driftAngle: 0,
    drifting: false,
    driftDuration: 0,
    brakeTapTimer: 0,
    sparkSide: 0,
    sparkPower: 0,
    wipeout: 0,
    wipeoutDir: 1,
    justTakedown: 0,
    takedownDir: 1,
    pitch: 0,
    roll: 0,
    slip: 0,
    brakeHeat: 0,
    overrun: 0,
    prevThrottle: 0,
    offTrack: false,
    onVerge: false,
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

export function spawnTrafficCars(trackId = "nurburgring", count = 6) {
  const track = getTrack(trackId);
  const res = [];
  for (let i = 0; i < count; i++) {
    const lane = i % 2 === 0 ? track.roadHalf - 2.2 : -(track.roadHalf - 2.2);
    res.push({
      ...grid(100 + i, true, { model: 1, paint: (i + 4) % LIVERIES.length }),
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

export function step(cars, inputs, dt, time, trackId = "nurburgring", opts = {}) {
  const track = getTrack(trackId);
  const totalLaps = opts.laps >= 1 && opts.laps <= 10 ? opts.laps : track.laps;
  const finish = track.length * totalLaps;
  const levelCfg = getLevel(opts.level || 2);
  const tcsMode = opts.tcs || "on";
  const manualGear = !!opts.manualGear;
  const autoNitro = !!opts.autoNitro;
  const isWet = opts.weather === "wet";
  const forceScale = track.id === "tokyo" ? 5.0 : track.id === "bayside" ? 4.8 : 4.55;

  for (const c of cars) {
    c.collided = Math.max(0, (c.collided || 0) - dt * 4);
    c.overrun = Math.max(0, (c.overrun || 0) - dt);
    c.sparkPower = Math.max(0, (c.sparkPower || 0) - dt * 4.2);
    c.justTakedown = Math.max(0, (c.justTakedown || 0) - dt);

    if (c.time) {
      c.v = Math.max(0, c.v - 18 * dt);
      c.d += c.v * dt;
      c.braking = false;
      c.boost = false;
      c.drafting = false;
      c.drifting = false;
      c.driftAngle = (c.driftAngle || 0) * Math.max(0, 1 - dt * 6);
      c.onCurb = false;
      c.offTrack = false;
      c.slip = 0;
      c.brakeHeat = Math.max(0, (c.brakeHeat || 0) - dt * 0.5);
      continue;
    }

    // Taken-out / side-swiped wipeout spin-out animation state (recovers cleanly after 1.55s!)
    if (c.wipeout > 0) {
      c.wipeout = Math.max(0, c.wipeout - dt);
      c.v = Math.max(18, c.v - 28 * dt);
      const wDir = c.wipeoutDir || 1;
      c.dx = (c.dx || 0) + (wDir * 6.5 - (c.dx || 0)) * Math.min(1, dt * 5);
      const wLim = track.wallHalf - 1.05;
      c.x = clamp(c.x + c.dx * dt, -wLim, wLim);
      c.d += c.v * dt;
      c.drifting = false;
      c.driftAngle = 0;
      c.boost = false;
      c.braking = true;
      c.slip = 1.2;
      c.sparkPower = Math.max(c.sparkPower, c.wipeout > 0.55 ? 0.8 : 0.28);
      if (!c.traffic) {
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
      continue;
    }

    // Street traffic cruisers glide smoothly in their lane around the circuit
    if (c.traffic) {
      c.v += (26 - c.v) * Math.min(1, dt * 3);
      c.d += c.v * dt;
      c.x += ((c.laneX ?? 4.5) - c.x) * Math.min(1, dt * 3);
      c.dx = 0;
      c.braking = false;
      c.boost = false;
      c.drifting = false;
      c.driftAngle = 0;
      c.slip = 0;
      c.offTrack = false;
      continue;
    }

    const stats = computeCarStats(c.cfg ?? c.livery);
    const booster = stats.booster;
    let ctrl = decodeInput(inputs[c.id]);
    if (!c.bot && autoNitro && ctrl.throttle > 0.85 && !ctrl.brake && c.v > 24 && c.fuel > 12) {
      ctrl.boost = true;
    }

    const curve = track.bend(c.d);
    const bankRad = track.bank ? track.bank(c.d) : 0;
    // Superelevated banking naturally helps cancel centrifugal load through fast bends like Brünnchen II!
    const rawForce = curve * (c.v / 62) ** 2 * forceScale;
    const force = rawForce - bankRad * 16.0;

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
          (15.2 * (track.grip || 1.06) * stats.gripMult) /
            Math.max(0.55, upcoming * forceScale),
        );
      const packSpread = 0.96 + ((c.id * 37) % 9) * 0.008;
      const straightCap = Math.min(stats.boostTopSpeed, 96 * levelCfg.aiPace * packSpread);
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

      const lateralGain = Math.max(9.5, Math.min(17.2, c.v * 0.88));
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
    // ZERO off-track penalty or warning: player can run wide onto kerbs/grass/snow at full speed!
    const onVerge = absX > track.roadHalf;
    const onCurb = !onVerge && Math.abs(curve) > 1.05 && absX >= track.roadHalf - 0.55;
    c.offTrack = false;
    c.onVerge = onVerge;
    c.onCurb = onCurb;
    c.surface = isWet ? "wet" : onCurb ? "curb" : "asphalt";

    // Exhaust overrun pop-and-bang (extra aggressive with Anti-Lag Turbo booster!)
    const isAntiLag = booster.id === "antilag";
    if (!c.bot && c.prevThrottle > 0.55 && ctrl.throttle < 0.12 && c.rpm > 0.58 && c.v > 24) {
      c.overrun = isAntiLag ? 0.36 : 0.24;
    }
    c.prevThrottle = ctrl.throttle;

    // Smooth Forza steering filter with fast self-centering
    const steerRate = Math.abs(ctrl.steer) > Math.abs(c.steerSmooth || 0) ? 11.8 : 19.0;
    c.steerSmooth = (c.steerSmooth || 0) + (ctrl.steer - (c.steerSmooth || 0)) * Math.min(1, dt * steerRate);
    const steerInput = c.bot ? ctrl.steer : c.steerSmooth;

    // Authentic Forza Horizon Drift System: Space/B E-Brake OR Brake-Tap-to-Drift!
    let driftExitSurge = false;
    if (!c.bot) {
      c.brakeTapTimer = ctrl.brake > 0.25 && c.v > 26 ? 0.38 : Math.max(0, (c.brakeTapTimer || 0) - dt);
      const ebrakeInit = ctrl.handbrake && Math.abs(steerInput) > 0.14 && c.v > 15;
      const brakeToDriftInit =
        c.brakeTapTimer > 0 && ctrl.throttle > 0.55 && Math.abs(steerInput) > 0.58 && c.v > 28;
      const sustainingDrift =
        Math.abs(c.driftAngle || 0) > 0.12 &&
        c.v > 15 &&
        ctrl.throttle > 0.2 &&
        (Math.abs(steerInput) > 0.1 || ctrl.handbrake);

      let targetDrift = 0;
      if (ebrakeInit || brakeToDriftInit) {
        targetDrift = Math.sign(steerInput) * (0.42 + 0.26 * Math.abs(steerInput));
      } else if (sustainingDrift) {
        const dSign = Math.sign(c.driftAngle || steerInput || 1);
        if (Math.sign(steerInput) === -dSign && Math.abs(steerInput) > 0.15) {
          targetDrift = (c.driftAngle || 0) * 0.35;
        } else if (Math.abs(steerInput) > 0.1) {
          targetDrift = dSign * (0.34 + 0.3 * Math.abs(steerInput));
        } else {
          targetDrift = dSign * 0.32;
        }
      }
      c.driftAngle =
        (c.driftAngle || 0) +
        (targetDrift - (c.driftAngle || 0)) * Math.min(1, dt * (targetDrift === 0 ? 6.8 : 8.4));
      const wasDrifting = !!c.drifting;
      const prevDriftDur = c.driftDuration || 0;
      c.drifting = Math.abs(c.driftAngle) > 0.15 && c.v > 14;
      c.driftDuration = c.drifting ? prevDriftDur + dt : 0;
      if (wasDrifting && !c.drifting && prevDriftDur > 0.7 && ctrl.throttle > 0.5) {
        driftExitSurge = true;
        c.overrun = 0.34;
      }
    } else {
      c.driftAngle = (c.driftAngle || 0) * Math.max(0, 1 - dt * 8);
      c.drifting = false;
      c.driftDuration = 0;
    }

    c.braking = ctrl.brake > 0.08 && c.v > 2.5;
    c.brakeHeat = clamp(
      (c.brakeHeat || 0) + (c.braking && c.v > 32 ? dt * 1.45 * ctrl.brake : -dt * 0.42),
      0,
      1,
    );

    c.boost = ctrl.boost && c.fuel > 0 && c.v > 6 && !c.braking;
    const regenRate = (c.braking ? booster.brakeRegen : booster.regen) + (c.drifting ? 22 : 0);
    c.fuel = clamp(c.fuel + dt * (c.boost ? -booster.drain : ctrl.boost ? 0 : regenRate), 0, 100);

    c.shiftTimer = Math.max(0, (c.shiftTimer || 0) - dt);
    const shiftFactor = c.shiftTimer > 0 ? 0.8 : 1;

    // Gentle elevation gradient load on climbs/descents
    const slope = track.elev ? (track.elev(c.d + 2) - track.elev(c.d - 2)) * 0.25 : 0;
    const gradeForce = clamp(-slope * 6.5, -2.5, 2.5);

    // Punchy single-key W acceleration + Booster [X] thrust + Fast Drift Scrub (ZERO off-track drag!)
    const speedRatio = c.v / stats.topSpeed;
    const torqueCurve = 1.32 - 0.26 * speedRatio;
    const draftFactor = drafting ? 0.72 : 1.0;
    const aeroDrag = c.v * c.v * 0.00285 * draftFactor;
    const rollingDrag = 1.6;
    const slipScrub = c.drifting ? 0 : Math.max(0, c.slip - 0.62) * 7.2;
    const driftScrub = Math.abs(c.driftAngle || 0) * 2.4;
    const handbrakeDrag = ctrl.handbrake && c.v > 3 ? 3.5 : 0;

    let gearEff = 1;
    if (!c.bot && manualGear) {
      const gs = stats.gearSpeeds;
      const g = clamp(c.gear || 1, 1, 7);
      if (c.v > gs[g] + 3.5) gearEff = 0.28;
      else if (g > 2 && c.v < gs[g - 1] * 0.52) gearEff = 0.65;
    }

    const dv =
      ctrl.throttle * stats.accel * torqueCurve * shiftFactor * gearEff +
      (c.boost ? booster.thrust : 0) +
      gradeForce -
      ctrl.brake * stats.brakeForce -
      handbrakeDrag -
      driftScrub -
      aeroDrag -
      rollingDrag -
      slipScrub;

    const rawV = clamp(c.v + dv * dt + (driftExitSurge ? 3.6 : 0), 0, stats.boostTopSpeed);
    if (!c.boost && rawV > stats.topSpeed) {
      c.v =
        c.v > stats.topSpeed
          ? Math.max(stats.topSpeed, c.v - (8.0 + (c.v - stats.topSpeed) * 1.5) * dt)
          : stats.topSpeed;
    } else {
      c.v = rawV;
    }
    const aLong = (c.v - prevV) / Math.max(0.001, dt);

    const wetGrip = isWet ? 0.93 : 1.0;
    const baseTrackGrip = (track.grip || 1.08) * wetGrip;
    // Same high grip on asphalt and verge — zero off-track punishment!
    const surfaceGrip = baseTrackGrip * stats.gripMult;
    const frontLoadBonus = c.braking ? clamp(1 + Math.max(0, -aLong) * 0.005, 1, 1.18) : 1;
    const targetSteerAngle = steerInput * (0.48 - Math.min(0.28, (c.v / 112) * 0.28));
    c.steerAngle += (targetSteerAngle - c.steerAngle) * Math.min(1, dt * 15);

    const tcsSlipBonus =
      !c.bot && ctrl.throttle > 0.7 && Math.abs(steerInput) > 0.42 && c.v > 20
        ? tcsMode === "off"
          ? 0.4
          : tcsMode === "sport"
            ? 0.2
            : 0
        : 0;
    const wetSlipBonus = isWet && Math.abs(steerInput) > 0.5 && c.v > 38 ? 0.14 : 0;

    const driftLatBonus = 1 + Math.abs(c.driftAngle || 0) * 0.36;
    const maxLatAuthority = Math.min(19.2, c.v * 0.98) * surfaceGrip * frontLoadBonus * driftLatBonus;
    const desiredDx = steerInput * maxLatAuthority - force;
    const lateralDemand =
      Math.abs(force) +
      Math.abs(steerInput) * (c.v * 0.125) +
      (ctrl.handbrake ? 6.8 : 0);
    const gripCapacity = Math.max(
      4.5,
      13.2 * baseTrackGrip * (1 - ctrl.brake * 0.12),
    );
    const targetSlip =
      c.v > 12
        ? clamp(
            Math.max(
              lateralDemand / gripCapacity - 0.62 + tcsSlipBonus + wetSlipBonus,
              Math.abs(c.driftAngle || 0) * 1.45,
            ),
            0,
            1.45,
          )
        : 0;
    c.slip += (targetSlip - c.slip) * Math.min(1, dt * 10);

    const lateralStiffness =
      (c.drifting ? 5.4 : ctrl.handbrake ? 4.4 : 7.8) *
      (1 - Math.min(0.35, c.slip * 0.25));
    c.dx += (desiredDx - c.dx) * Math.min(1, dt * lateralStiffness);
    if (!c.bot && Math.abs(ctrl.steer) < 0.05 && !ctrl.handbrake && !c.drifting) {
      c.dx *= Math.max(0, 1 - dt * 1.5);
    }
    c.x += c.dx * dt;

    // Weight transfer pitch & roll (accentuated during sideways drift!)
    const targetPitch = clamp(-aLong * 0.00125, -0.05, 0.032);
    const targetRoll = clamp(
      -force * 0.0038 + steerInput * (c.v / 98) * 0.038 + (c.driftAngle || 0) * 0.085,
      -0.082,
      0.082,
    );
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 11);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 9);

    // Wide outer perimeter guardrail boundary + metallic grind sparks!
    const wallLimit = track.wallHalf - 1.05;
    if (Math.abs(c.x) > wallLimit) {
      const sign = Math.sign(c.x);
      const intoWall = sign * c.dx;
      c.x = sign * wallLimit;
      c.sparkSide = sign;
      if (c.v > 14) {
        c.sparkPower = Math.max(c.sparkPower || 0, clamp(0.4 + Math.abs(intoWall) * 0.08, 0.4, 1));
      }
      if (intoWall > 1.2) {
        const impact = Math.min(1, intoWall / 12);
        c.v *= Math.max(0.84, 1 - intoWall * 0.016);
        c.dx = -sign * Math.max(1.2, intoWall * 0.32);
        c.collided = Math.max(c.collided, impact);
      } else {
        c.dx = -sign * 0.5;
      }
    }

    c.d += c.v * dt;

    // 7-speed DCT (Auto or Manual Q/E / LB/RB)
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

  // Car-to-car, side-swipe sparks & Takedown wipeout physics
  const wLimCol = track.wallHalf - 1.05;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      if (
        a.time ||
        b.time ||
        a.wipeout > 0.25 ||
        b.wipeout > 0.25 ||
        Math.abs(a.d - b.d) > 4.65 ||
        Math.abs(a.x - b.x) > 2.1
      ) {
        continue;
      }
      const overlapX = 2.1 - Math.abs(a.x - b.x);
      const touchSideA = a.x <= b.x ? 1 : -1;
      a.sparkSide = touchSideA;
      b.sparkSide = -touchSideA;

      const latClosing = Math.abs((a.dx || 0) - (b.dx || 0));
      const relSpeed = Math.abs(a.v - b.v);
      const sparkAmt = clamp((relSpeed + latClosing + overlapX * 8) / 14, 0.38, 1);
      a.sparkPower = Math.max(a.sparkPower || 0, sparkAmt);
      b.sparkPower = Math.max(b.sparkPower || 0, sparkAmt);

      const canTakedown = (atk, vic) =>
        !atk.traffic &&
        !vic.wipeout &&
        (vic.bot || vic.traffic) &&
        atk.v > 24 &&
        ((atk.boost && overlapX > 0.22) ||
          (atk.drifting && overlapX > 0.24) ||
          latClosing > 4.6 ||
          atk.v - vic.v > 10.5 ||
          Math.abs(vic.x) > wLimCol - 0.9);

      let atk = null;
      let vic = null;
      if (!a.bot && canTakedown(a, b)) {
        atk = a;
        vic = b;
      } else if (!b.bot && canTakedown(b, a)) {
        atk = b;
        vic = a;
      }

      if (atk && vic) {
        const shuntDir = atk.x <= vic.x ? 1 : -1;
        vic.wipeout = 1.65;
        vic.wipeoutDir = shuntDir;
        vic.dx = shuntDir * 10.5;
        // Launch taken-out rival slightly ahead & outward so you watch them spin in front of you during Slow-Mo!
        vic.d = Math.max(vic.d, atk.d + 2.8);
        vic.v = Math.max(24, Math.max(atk.v * 0.74, vic.v * 0.85));
        vic.collided = 1.0;
        vic.sparkPower = 1.0;
        vic.x = clamp(vic.x + shuntDir * (overlapX + 0.65), -wLimCol, wLimCol);

        atk.v = Math.max(atk.v * 0.97, atk.v - 1.2);
        atk.fuel = clamp((atk.fuel || 0) + 25, 0, 100);
        atk.justTakedown = 0.45;
        atk.takedownDir = shuntDir;
        atk.collided = Math.max(atk.collided || 0, 0.35);
        continue;
      }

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
