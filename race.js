// Top Racing 5.0 (Project Apex Dynamics) — Deterministic World-Space 4-Wheel Pacejka Physics & 2D Road Network Engine
// Shared across browser client, Node dev server, and Cloudflare RaceRoom Durable Object.
// INVARIANT: Keep 0 backticks and 0 dollar-brace template tokens in this file for Worker deployment safety.

export const ENGINE_BUILD = {
  release: "5.3.0-precision-drive",
  physicsVersion: "v5.3-pacejka-agile-solid",
  netProtocol: 5,
  assetManifest: "v5-blender-pbr-10",
  storageSchema: "topracing_v5",
};

export const COLLIDER_CAT = {
  SOLID_STATIC: 1,
  DYNAMIC_VEHICLE: 2,
  LIGHTWEIGHT_PROP: 3,
  NON_SOLID_TRIGGER: 4,
};

export const GRID_SIZE = 6;
export const FIXED_DT = 1 / 120;
export const CHECKPOINTS_PER_LAP = 4;

export const HANDLING_PROFILES = [
  {
    id: "assisted",
    name: "Assisted",
    satAssist: 0.68,
    yawGuardRad: 0.74,
    yawGuardGain: 5.4,
    rearSlipFloor: 0.62,
    tcsDefault: "on",
    desc: "Active self-aligning counter-steer assist & forgiving slide recovery",
  },
  {
    id: "simcade",
    name: "Simcade",
    satAssist: 0.34,
    yawGuardRad: 0.98,
    yawGuardGain: 3.1,
    rearSlipFloor: 0.46,
    tcsDefault: "sport",
    desc: "Communicative pneumatic-trail counter-steer feel & throttle-steerable drifts",
  },
  {
    id: "advanced",
    name: "Advanced",
    satAssist: 0.0,
    yawGuardRad: 9.9,
    yawGuardGain: 0.0,
    rearSlipFloor: 0.36,
    tcsDefault: "off",
    desc: "Unassisted steering rack & raw rear traction breakaway (manual catch)",
  },
];

export function getHandlingProfile(id) {
  for (let i = 0; i < HANDLING_PROFILES.length; i++) {
    if (HANDLING_PROFILES[i].id === id) return HANDLING_PROFILES[i];
  }
  return HANDLING_PROFILES[1];
}

export const SURFACE_PHYSICS = {
  asphalt: { grip: 1.0, rollDrag: 1.0, bump: 0.004, label: "Asphalt" },
  wet: { grip: 0.81, rollDrag: 1.07, bump: 0.005, label: "Wet Asphalt" },
  curb: { grip: 0.94, rollDrag: 1.04, bump: 0.026, label: "Kerb" },
  grass: { grip: 0.68, rollDrag: 2.35, bump: 0.022, label: "Grass" },
  gravel: { grip: 0.74, rollDrag: 2.05, bump: 0.028, label: "Gravel" },
  dirt: { grip: 0.76, rollDrag: 1.95, bump: 0.025, label: "Dirt" },
  sand: { grip: 0.60, rollDrag: 3.15, bump: 0.020, label: "Sand" },
  snow: { grip: 0.62, rollDrag: 2.45, bump: 0.018, label: "Snow" },
};

export const VEHICLES = [
  {
    id: "gt3",
    name: "Apex GT3 RS",
    category: "GT3 Race Car",
    drivetrainType: "RWD",
    drivetrain: "4.0L Flat-6 NA · RWD · 1,280 kg",
    shortSpec: "Flat-6 RWD · 353 km/h",
    massKg: 1280,
    frontWeightBias: 0.41,
    yawInertiaScale: 1.02,
    cogH: 0.41,
    wheelbase: 2.48,
    trackW: 1.62,
    hullHalfW: 0.91,
    hullHalfL: 2.20,
    steerLockRad: 0.62,
    pacejkaB: 9.2,
    pacejkaC: 1.48,
    pacejkaE: -0.32,
    lsdLock: 0.68,
    topSpeed: 98.0,
    boostTopSpeed: 112.5,
    accel: 40.5,
    brakeForce: 51.5,
    turnGain: 1.16,
    cdAero: 0.00285,
    clDownforce: 0.00018,
    rollRes: 1.55,
    offroadCap: 0.72,
    unlockCost: 0,
    gearRatios: [-3.15, 3.65, 2.48, 1.82, 1.38, 1.08, 0.87, 0.72],
    gearSpeeds: [0, 19, 35, 51, 67, 82, 95, 118],
  },
  {
    id: "supercar",
    name: "Vendetta V8 GT",
    category: "European Supercar",
    drivetrainType: "RWD",
    drivetrain: "4.0L Twin-Turbo V8 · RWD · 1,340 kg",
    shortSpec: "V8 RWD · 349 km/h",
    massKg: 1340,
    frontWeightBias: 0.43,
    yawInertiaScale: 1.05,
    cogH: 0.42,
    wheelbase: 2.67,
    trackW: 1.65,
    hullHalfW: 0.98,
    hullHalfL: 2.19,
    steerLockRad: 0.60,
    pacejkaB: 8.8,
    pacejkaC: 1.46,
    pacejkaE: -0.30,
    lsdLock: 0.64,
    topSpeed: 97.0,
    boostTopSpeed: 111.0,
    accel: 39.4,
    brakeForce: 49.5,
    turnGain: 1.10,
    cdAero: 0.0028,
    clDownforce: 0.00015,
    rollRes: 1.58,
    offroadCap: 0.70,
    unlockCost: 0,
    gearRatios: [-3.1, 3.55, 2.42, 1.76, 1.33, 1.04, 0.84, 0.7],
    gearSpeeds: [0, 19, 34, 50, 66, 80, 93, 115],
  },
  {
    id: "tuner",
    name: "Raijin AWD-R",
    category: "Japanese Tuner",
    drivetrainType: "AWD",
    drivetrain: "3.8L Twin-Turbo I6 · AWD · 1,520 kg",
    shortSpec: "I6 AWD · 346 km/h",
    massKg: 1520,
    frontWeightBias: 0.54,
    yawInertiaScale: 1.12,
    cogH: 0.46,
    wheelbase: 2.74,
    trackW: 1.60,
    hullHalfW: 0.89,
    hullHalfL: 2.18,
    steerLockRad: 0.60,
    pacejkaB: 8.6,
    pacejkaC: 1.44,
    pacejkaE: -0.25,
    lsdLock: 0.72,
    topSpeed: 96.0,
    boostTopSpeed: 110.0,
    accel: 41.0,
    brakeForce: 48.0,
    turnGain: 1.08,
    cdAero: 0.0029,
    clDownforce: 0.00013,
    rollRes: 1.65,
    offroadCap: 0.86,
    unlockCost: 0,
    gearRatios: [-3.2, 3.7, 2.5, 1.8, 1.35, 1.05, 0.85, 0.71],
    gearSpeeds: [0, 18, 33, 49, 65, 79, 92, 114],
  },
  {
    id: "coupe",
    name: "Kitsune Coupe",
    category: "Lightweight Sports Coupe",
    drivetrainType: "RWD",
    drivetrain: "1.3L Twin-Rotor · RWD · 1,210 kg",
    shortSpec: "Rotary RWD · 344 km/h",
    massKg: 1210,
    frontWeightBias: 0.50,
    yawInertiaScale: 0.94,
    cogH: 0.43,
    wheelbase: 2.43,
    trackW: 1.54,
    hullHalfW: 0.94,
    hullHalfL: 2.14,
    steerLockRad: 0.68,
    pacejkaB: 8.9,
    pacejkaC: 1.45,
    pacejkaE: -0.38,
    lsdLock: 0.78,
    topSpeed: 95.5,
    boostTopSpeed: 109.5,
    accel: 39.8,
    brakeForce: 50.0,
    turnGain: 1.15,
    cdAero: 0.00288,
    clDownforce: 0.00012,
    rollRes: 1.50,
    offroadCap: 0.76,
    unlockCost: 0,
    gearRatios: [-3.25, 3.72, 2.52, 1.84, 1.39, 1.09, 0.88, 0.73],
    gearSpeeds: [0, 18, 33, 48, 64, 78, 91, 113],
  },
  {
    id: "hyperev",
    name: "Voltara Hyper-EV",
    category: "Electric Hypercar",
    drivetrainType: "AWD",
    drivetrain: "Quad-Motor 1,400 kW · AWD · 1,680 kg",
    shortSpec: "Quad EV AWD · 364 km/h",
    massKg: 1680,
    frontWeightBias: 0.46,
    yawInertiaScale: 1.08,
    cogH: 0.38,
    wheelbase: 2.75,
    trackW: 1.72,
    hullHalfW: 0.95,
    hullHalfL: 2.22,
    steerLockRad: 0.58,
    pacejkaB: 9.6,
    pacejkaC: 1.50,
    pacejkaE: -0.22,
    lsdLock: 0.85,
    topSpeed: 101.0,
    boostTopSpeed: 116.5,
    accel: 43.2,
    brakeForce: 53.5,
    turnGain: 1.18,
    cdAero: 0.00265,
    clDownforce: 0.00022,
    rollRes: 1.52,
    offroadCap: 0.82,
    unlockCost: 12000,
    isElectric: true,
    gearRatios: [-2.8, 3.1, 2.15, 1.58, 1.22, 0.98, 0.8, 0.66],
    gearSpeeds: [0, 22, 40, 58, 74, 89, 102, 124],
  },
  {
    id: "muscle",
    name: "Ironclad 427",
    category: "American Muscle",
    drivetrainType: "RWD",
    drivetrain: "7.0L Supercharged V8 · RWD · 1,620 kg",
    shortSpec: "SC V8 RWD · 342 km/h",
    massKg: 1620,
    frontWeightBias: 0.57,
    yawInertiaScale: 1.18,
    cogH: 0.49,
    wheelbase: 2.72,
    trackW: 1.66,
    hullHalfW: 0.96,
    hullHalfL: 2.31,
    steerLockRad: 0.65,
    pacejkaB: 7.9,
    pacejkaC: 1.42,
    pacejkaE: -0.44,
    lsdLock: 0.82,
    topSpeed: 95.0,
    boostTopSpeed: 110.5,
    accel: 40.4,
    brakeForce: 45.5,
    turnGain: 1.02,
    cdAero: 0.00305,
    clDownforce: 0.00008,
    rollRes: 1.72,
    offroadCap: 0.78,
    unlockCost: 4500,
    gearRatios: [-3.0, 3.4, 2.3, 1.68, 1.28, 1.0, 0.82, 0.68],
    gearSpeeds: [0, 20, 36, 52, 67, 81, 93, 114],
  },
  {
    id: "rally",
    name: "Mistral Rally RS",
    category: "Rally Hatchback",
    drivetrainType: "AWD",
    drivetrain: "2.0T Anti-Lag · AWD · 1,230 kg",
    shortSpec: "2.0T AWD · 328 km/h",
    massKg: 1230,
    frontWeightBias: 0.53,
    yawInertiaScale: 0.92,
    cogH: 0.50,
    wheelbase: 2.52,
    trackW: 1.61,
    hullHalfW: 0.94,
    hullHalfL: 2.05,
    steerLockRad: 0.66,
    pacejkaB: 8.4,
    pacejkaC: 1.44,
    pacejkaE: -0.36,
    lsdLock: 0.80,
    topSpeed: 91.5,
    boostTopSpeed: 105.5,
    accel: 41.2,
    brakeForce: 50.5,
    turnGain: 1.15,
    cdAero: 0.00315,
    clDownforce: 0.00014,
    rollRes: 1.62,
    offroadCap: 1.18,
    unlockCost: 6000,
    gearRatios: [-3.3, 3.9, 2.68, 1.96, 1.48, 1.16, 0.94, 0.78],
    gearSpeeds: [0, 17, 31, 45, 59, 73, 86, 108],
  },
  {
    id: "suv",
    name: "Nomad Trail X",
    category: "Off-Road Performance SUV",
    drivetrainType: "AWD",
    drivetrain: "3.5L Twin-Turbo V6 · AWD · 1,960 kg",
    shortSpec: "V6 Raid AWD · 312 km/h",
    massKg: 1960,
    frontWeightBias: 0.55,
    yawInertiaScale: 1.28,
    cogH: 0.59,
    wheelbase: 2.86,
    trackW: 1.74,
    hullHalfW: 1.00,
    hullHalfL: 2.33,
    steerLockRad: 0.58,
    pacejkaB: 7.4,
    pacejkaC: 1.38,
    pacejkaE: -0.24,
    lsdLock: 0.76,
    topSpeed: 87.0,
    boostTopSpeed: 101.0,
    accel: 37.8,
    brakeForce: 45.0,
    turnGain: 1.00,
    cdAero: 0.00345,
    clDownforce: 0.00006,
    rollRes: 1.85,
    offroadCap: 1.32,
    unlockCost: 7500,
    gearRatios: [-3.4, 3.95, 2.7, 1.95, 1.45, 1.12, 0.9, 0.75],
    gearSpeeds: [0, 16, 30, 44, 57, 70, 82, 104],
  },
  {
    id: "classic",
    name: "Monza 68 Classic",
    category: "Classic Racing Coupe",
    drivetrainType: "RWD",
    drivetrain: "4.4L Vintage V12 · RWD · 1,140 kg",
    shortSpec: "V12 RWD · 336 km/h",
    massKg: 1140,
    frontWeightBias: 0.47,
    yawInertiaScale: 0.96,
    cogH: 0.44,
    wheelbase: 2.40,
    trackW: 1.52,
    hullHalfW: 0.92,
    hullHalfL: 2.21,
    steerLockRad: 0.64,
    pacejkaB: 8.1,
    pacejkaC: 1.40,
    pacejkaE: -0.40,
    lsdLock: 0.62,
    topSpeed: 93.5,
    boostTopSpeed: 107.0,
    accel: 38.6,
    brakeForce: 46.5,
    turnGain: 1.12,
    cdAero: 0.00295,
    clDownforce: 0.00007,
    rollRes: 1.54,
    offroadCap: 0.74,
    unlockCost: 9000,
    gearRatios: [-3.1, 3.5, 2.4, 1.75, 1.32, 1.03, 0.85, 0.72],
    gearSpeeds: [0, 18, 33, 48, 63, 77, 89, 111],
  },
  {
    id: "concept",
    name: "Aether Concept X",
    category: "Experimental Concept",
    drivetrainType: "FWD",
    drivetrain: "Hybrid Turbine-FWD · 1,160 kg",
    shortSpec: "Turbine FWD · 358 km/h",
    massKg: 1160,
    frontWeightBias: 0.58,
    yawInertiaScale: 0.98,
    cogH: 0.39,
    wheelbase: 2.64,
    trackW: 1.68,
    hullHalfW: 0.97,
    hullHalfL: 2.28,
    steerLockRad: 0.56,
    pacejkaB: 9.4,
    pacejkaC: 1.48,
    pacejkaE: -0.22,
    lsdLock: 0.65,
    topSpeed: 99.5,
    boostTopSpeed: 115.0,
    accel: 42.0,
    brakeForce: 52.5,
    turnGain: 1.17,
    cdAero: 0.00268,
    clDownforce: 0.00023,
    rollRes: 1.48,
    offroadCap: 0.80,
    unlockCost: 16000,
    gearRatios: [-3.05, 3.45, 2.38, 1.74, 1.32, 1.03, 0.83, 0.69],
    gearSpeeds: [0, 20, 37, 54, 70, 85, 98, 120],
  },
];

export const SUPERCAR = VEHICLES[0];

export const LIVERIES = [
  { id: "porcelain", name: "Porcelain White", hex: "#eceee9", caliper: "#ff4938", accent: "#cbd5e1" },
  { id: "vermilion", name: "Racing Vermilion", hex: "#ff4938", caliper: "#facc15", accent: "#ff7266" },
  { id: "cyan", name: "Electric Cyan", hex: "#55dfff", caliper: "#ff4938", accent: "#8aeaff" },
  { id: "solar", name: "Touge Yellow", hex: "#facc15", caliper: "#d92323", accent: "#fde047" },
  { id: "emerald", name: "Emerald Racing", hex: "#15803d", caliper: "#eab308", accent: "#22c55e" },
  { id: "crimson", name: "Monza Red", hex: "#c8241b", caliper: "#eab308", accent: "#ef4444" },
  { id: "titanium", name: "Titanium Slate", hex: "#767d89", caliper: "#ff4938", accent: "#a7abb3" },
  { id: "obsidian", name: "Obsidian Black", hex: "#1a1d24", caliper: "#55dfff", accent: "#3f4654" },
  { id: "cobalt", name: "Apex Cobalt", hex: "#2563eb", caliper: "#facc15", accent: "#60a5fa" },
  { id: "copper", name: "Canyon Copper", hex: "#d96b27", caliper: "#101114", accent: "#f59e0b" },
  { id: "mint", name: "Glacier Mint", hex: "#14d8b4", caliper: "#ff4938", accent: "#5eead4" },
  { id: "silver", name: "Brushed Silver", hex: "#c7ced8", caliper: "#ff4938", accent: "#e2e8f0" },
];

export const COLORS = LIVERIES.map((l) => l.hex);

export const LIVERY_PATTERNS = [
  { id: "clean", name: "Factory Clean" },
  { id: "stripes", name: "Twin Center Stripes" },
  { id: "slash", name: "Apex Diagonal Slash" },
  { id: "endurance", name: "Endurance Number" },
  { id: "carbonhood", name: "Carbon Hood Spec" },
];

export const FINISHES = [
  { id: "metallic", name: "Metallic", metalness: 0.56, roughness: 0.21, clearcoat: 0.94, clearcoatRoughness: 0.13, env: 1.05 },
  { id: "satin", name: "Satin Pearl", metalness: 0.38, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.26, env: 0.84 },
  { id: "matte", name: "Matte Stealth", metalness: 0.14, roughness: 0.72, clearcoat: 0.05, clearcoatRoughness: 0.5, env: 0.45 },
  { id: "chrome", name: "Liquid Chrome", metalness: 0.92, roughness: 0.14, clearcoat: 0.96, clearcoatRoughness: 0.09, env: 1.38 },
];

export const WHEEL_STYLES = [
  { id: "centerlock", name: "Center-Lock GT3", gripMult: 1.03, topDelta: 0.0, accelMult: 1.0, desc: "10-spoke Y-split endurance wheel" },
  { id: "volk6", name: "Forged 6-Ray", gripMult: 1.01, topDelta: 0.0, accelMult: 1.02, desc: "Lightweight concave 6-spoke alloy" },
  { id: "turbofan", name: "Aero Turbofan", gripMult: 1.0, topDelta: 1.1, accelMult: 1.0, desc: "Vented disc cover for high-speed aero" },
  { id: "twin5", name: "Twin-5 Billet", gripMult: 1.01, topDelta: 0.4, accelMult: 1.01, desc: "Split 5-blade supercar billet rim" },
  { id: "rally16", name: "Rally 16-Fin", gripMult: 1.02, topDelta: -0.2, accelMult: 1.01, desc: "16-fin reinforced gravel & tarmac rim" },
];

export const TYRES = [
  { id: "street", name: "Sport Street", dryGrip: 1.0, wetGrip: 1.0, offroadGrip: 1.0, desc: "Balanced all-surface street rubber" },
  { id: "semislick", name: "Semi-Slick GT", dryGrip: 1.08, wetGrip: 0.9, offroadGrip: 0.84, desc: "Peak dry tarmac grip, softer in rain" },
  { id: "wet", name: "Wet Tread", dryGrip: 0.97, wetGrip: 1.16, offroadGrip: 1.02, desc: "Deep water channels for rain stages" },
  { id: "rally", name: "Gravel / Snow", dryGrip: 0.94, wetGrip: 1.06, offroadGrip: 1.28, desc: "Knobby shoulder blocks for off-road & snow" },
];

export const RIM_COLORS = [
  { id: "silver", name: "Forged Silver", hex: "#c4cdd6" },
  { id: "carbon", name: "Satin Carbon", hex: "#222730" },
  { id: "bronze", name: "Motorsport Bronze", hex: "#9a6b3b" },
  { id: "gold", name: "Champagne Gold", hex: "#d6b25e" },
  { id: "white", name: "Rally White", hex: "#f1f5f9" },
  { id: "vermilion", name: "Vermilion Lip", hex: "#ff4938" },
  { id: "cyan", name: "Electric Cyan", hex: "#55dfff" },
  { id: "titanium", name: "Brushed Titanium", hex: "#8e96a3" },
];

export const CALIPER_COLORS = [
  { id: "red", name: "Racing Red", hex: "#ff4938" },
  { id: "amber", name: "Copper Orange", hex: "#ff7a00" },
  { id: "lime", name: "Acid Lime", hex: "#a3e635" },
  { id: "gold", name: "Solar Gold", hex: "#eab308" },
  { id: "cyan", name: "Electric Cyan", hex: "#55dfff" },
  { id: "silver", name: "Raw Billet", hex: "#cbd5e1" },
];

export const BOOSTERS = [
  { id: "n2o", name: "Twin-N2O", thrust: 30.0, topBonus: 0.0, drain: 19, regen: 13.5, brakeRegen: 14, hex: "#55dfff", desc: "Instant cyan nitrous launch burst" },
  { id: "ersk", name: "Hybrid ERS-K", thrust: 24.5, topBonus: 3.5, drain: 13.5, regen: 11.5, brakeRegen: 34, hex: "#14d8b4", desc: "Sustained electric top-end + 3x brake harvest" },
  { id: "antilag", name: "Anti-Lag Turbo", thrust: 27.5, topBonus: 1.2, drain: 17, regen: 15.5, brakeRegen: 18, hex: "#ff4938", desc: "Punchy spool with aggressive exhaust fire" },
  { id: "mach", name: "Mach Overdrive", thrust: 36.0, topBonus: 4.8, drain: 19.5, regen: 11.0, brakeRegen: 14, hex: "#f4f4f2", desc: "Peak straight-line surge past 415 km/h" },
];

export const WINGS = [
  { id: "factory", name: "Factory Aero", gripMult: 1.0, topDelta: 0.0 },
  { id: "gt", name: "GT Swan-Neck", gripMult: 1.05, topDelta: -0.6 },
  { id: "ducktail", name: "Carbon Ducktail", gripMult: 1.02, topDelta: 0.5 },
  { id: "timeattack", name: "Dual Time-Attack", gripMult: 1.08, topDelta: -1.1 },
];

export const TUNES = [
  { id: "balanced", name: "Balanced", gripMult: 1.0, brakeMult: 1.0, topDelta: 0.0, accelMult: 1.0, stiff: 1.0 },
  { id: "grip", name: "Circuit Grip", gripMult: 1.06, brakeMult: 1.06, topDelta: -0.9, accelMult: 1.02, stiff: 1.25 },
  { id: "speed", name: "Top Speed", gripMult: 0.97, brakeMult: 0.98, topDelta: 2.3, accelMult: 1.0, stiff: 1.1 },
];

export const STANCES = [
  { id: "low", name: "Track Low", yOffset: -0.024, stiff: 1.3, offroadBonus: 0.94 },
  { id: "std", name: "Balanced GT", yOffset: 0.0, stiff: 1.0, offroadBonus: 1.0 },
  { id: "rally", name: "Rally Lift", yOffset: 0.042, stiff: 0.72, offroadBonus: 1.16 },
];

export const LEVELS = [
  {
    id: 1,
    name: "Beginner",
    aiPace: 0.78,
    cornerAggro: 0.74,
    cornerGripUse: 0.72,
    brakeMargin: 1.44,
    lookHorizon: 156,
    reactionHz: 6.5,
    errorAmp: 0.75,
    errorFreq: 0.22,
    overtakeConf: 0.35,
    throttleCap: 0.80,
    boostChance: 0.05,
    xpMult: 1.0,
    desc: "Forgiving rivals with conservative cornering and early braking",
  },
  {
    id: 2,
    name: "Amateur",
    aiPace: 0.86,
    cornerAggro: 0.83,
    cornerGripUse: 0.80,
    brakeMargin: 1.28,
    lookHorizon: 180,
    reactionHz: 9.0,
    errorAmp: 0.42,
    errorFreq: 0.13,
    overtakeConf: 0.55,
    throttleCap: 0.88,
    boostChance: 0.22,
    xpMult: 1.15,
    desc: "Moderately competitive rivals with occasional braking and line errors",
  },
  {
    id: 3,
    name: "Professional",
    aiPace: 0.93,
    cornerAggro: 0.91,
    cornerGripUse: 0.87,
    brakeMargin: 1.15,
    lookHorizon: 204,
    reactionHz: 12.0,
    errorAmp: 0.18,
    errorFreq: 0.055,
    overtakeConf: 0.76,
    throttleCap: 0.94,
    boostChance: 0.48,
    xpMult: 1.35,
    desc: "Consistent apex lines, clean slipstream overtakes and race awareness",
  },
  {
    id: 4,
    name: "Expert",
    aiPace: 0.97,
    cornerAggro: 0.96,
    cornerGripUse: 0.93,
    brakeMargin: 1.06,
    lookHorizon: 228,
    reactionHz: 16.0,
    errorAmp: 0.07,
    errorFreq: 0.022,
    overtakeConf: 0.90,
    throttleCap: 0.98,
    boostChance: 0.74,
    xpMult: 1.65,
    desc: "Late trail-braking, inside-line defense and high race consistency",
  },
  {
    id: 5,
    name: "Legend",
    aiPace: 1.00,
    cornerAggro: 1.00,
    cornerGripUse: 0.98,
    brakeMargin: 1.00,
    lookHorizon: 252,
    reactionHz: 22.0,
    errorAmp: 0.02,
    errorFreq: 0.008,
    overtakeConf: 1.00,
    throttleCap: 1.00,
    boostChance: 0.95,
    xpMult: 2.0,
    desc: "Peak precision permitted strictly by the identical vehicle simulation",
  },
];

export const AI_PERSONALITIES = [
  {
    id: "technical",
    name: "Kenji Sato",
    style: "Technical Specialist",
    apexShift: 1.14,
    brakeBias: 0.97,
    slipTol: 0.14,
    overtakeBias: 0.86,
    defendDist: 11,
    aggro: 0.62,
    errorScale: 0.72,
    preferredModels: [0, 3, 9],
  },
  {
    id: "consistent",
    name: "Elena Vance",
    style: "Consistent Racer",
    apexShift: 1.00,
    brakeBias: 1.02,
    slipTol: 0.11,
    overtakeBias: 0.76,
    defendDist: 10,
    aggro: 0.50,
    errorScale: 0.55,
    preferredModels: [1, 0, 4],
  },
  {
    id: "aggressive",
    name: "Marcus Thorne",
    style: "Aggressive Competitor",
    apexShift: 0.94,
    brakeBias: 0.93,
    slipTol: 0.18,
    overtakeBias: 1.18,
    defendDist: 15,
    aggro: 0.92,
    errorScale: 1.15,
    preferredModels: [5, 1, 2],
  },
  {
    id: "drift",
    name: "Sora Takahashi",
    style: "Drift-Oriented Driver",
    apexShift: 1.08,
    brakeBias: 0.96,
    slipTol: 0.25,
    overtakeBias: 0.88,
    defendDist: 9,
    aggro: 0.74,
    errorScale: 0.95,
    preferredModels: [3, 6, 5],
  },
  {
    id: "defensive",
    name: "Liam O'Connor",
    style: "Defensive Racer",
    apexShift: 0.92,
    brakeBias: 1.04,
    slipTol: 0.12,
    overtakeBias: 0.68,
    defendDist: 18,
    aggro: 0.66,
    errorScale: 0.78,
    preferredModels: [2, 7, 8],
  },
  {
    id: "precision",
    name: "Aria Lindqvist",
    style: "Precision Driver",
    apexShift: 1.18,
    brakeBias: 0.98,
    slipTol: 0.10,
    overtakeBias: 0.96,
    defendDist: 13,
    aggro: 0.58,
    errorScale: 0.50,
    preferredModels: [4, 9, 0],
  },
];

export function getAiPersonality(botId) {
  return AI_PERSONALITIES[mod(Math.max(0, (Number(botId) || 1) - 1), AI_PERSONALITIES.length)];
}

export const WRISTBANDS = [
  { name: "Tourist", minXp: 0, hex: "#a7abb3" },
  { name: "Rookie", minXp: 350, hex: "#55dfff" },
  { name: "Clubman", minXp: 900, hex: "#14d8b4" },
  { name: "Pro", minXp: 1800, hex: "#2ee59d" },
  { name: "Apex", minXp: 3200, hex: "#ff4938" },
  { name: "Horizon Legend", minXp: 5200, hex: "#facc15" },
];

export const WEATHERS = [
  "clear",
  "golden",
  "overcast",
  "rain",
  "fog",
  "night",
  "sunrise",
  "sunset",
  "snow",
];

export function normalizeWeather(w) {
  if (w === "wet") return "rain";
  return WEATHERS.includes(w) ? w : "clear";
}

export function getWristband(xp = 0) {
  let cur = WRISTBANDS[0];
  for (const w of WRISTBANDS) {
    if (xp >= w.minXp) cur = w;
  }
  return cur;
}

function mod(n, len) {
  return ((Number(n) || 0) % len + len) % len;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function wrapAngle(a) {
  let r = Number(a) || 0;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

// =========================================================================
// V5 AUTHORED 2D CLOSED SPLINE ROAD NETWORKS, VARIABLE WIDTHS,
// PLAYABLE DRIFT ZONES & CONNECTED OPEN ASPHALT DRIFT PLAZAS (ALL 8 WORLDS)
// Waypoint format: [x, z, elev, roadHalf]
// Start is anchored at (0, 0) moving North (-Z, yaw=0) for clean vistas & grids!
// =========================================================================

const TRACK_DEFS = {
  hakone: {
    id: "hakone",
    name: "Sakura Summit",
    season: "sakura-day",
    seasonLabel: "Japanese Mountain Region · Touge & Drift Plaza",
    lighting: "sakura",
    subtitle: "Wide mountain touge, linked drift hairpins, open summit drift plaza, Pagoda & Mt. Fuji vista",
    elevLabel: "+34m climb · Wide touge & plaza",
    offroadSurface: "dirt",
    urbanWalls: false,
    laps: 3,
    roadHalf: 10.5,
    wallHalf: 18.0,
    grip: 1.09,
    bridges: [[0.42, 0.49]],
    tunnels: [[0.76, 0.83]],
    vistas: [
      { frac: 0.22, x: -24, name: "Crimson Tea-Village Overlook" },
      { frac: 0.46, x: 0, name: "Sakura Gorge Arch Bridge" },
      { frac: 0.65, x: 26, name: "Summit Touge Drift Plaza" },
    ],
    driftZones: [
      { id: "hakone_s", name: "Blossom S-Bend Drift Zone", startFrac: 0.16, endFrac: 0.34, goldPts: 4500 },
      { id: "hakone_touge", name: "Summit Switchback Drift Zone", startFrac: 0.52, endFrac: 0.72, goldPts: 6000 },
    ],
    plazas: [
      { id: "hakone_summit_pad", name: "Summit Touge Drift Plaza", frac: 0.65, side: 1, rx: 40, rz: 30, throatHalf: 42 },
      { id: "hakone_tea_turnout", name: "Tea-Village Overlook", frac: 0.21, side: -1, rx: 24, rz: 18, throatHalf: 26 },
    ],
    // True multi-corner mountain touge with straightaway, right-left S-bends, river bridge & switchback hairpins!
    waypoints: [
      [0, 120, 0, 10.5],
      [0, -145, 2, 10.5],
      [16, -320, 8, 11.2],
      [155, -425, 16, 13.5],
      [310, -370, 22, 13.0],
      [430, -455, 27, 14.0],
      [595, -405, 31, 13.5],
      [680, -245, 24, 11.0],
      [635, -60, 16, 10.5],
      [680, 120, 14, 13.5],
      [570, 285, 22, 15.0],
      [405, 250, 26, 15.0],
      [310, 385, 24, 14.5],
      [140, 395, 15, 12.5],
      [16, 285, 4, 10.8],
    ],
  },
  drift_arena: {
    id: "drift_arena",
    name: "Apex Drift Complex",
    season: "eifel-forest",
    seasonLabel: "Open Drift Skidpad · Linked Stadium Hairpins",
    lighting: "eifel",
    subtitle: "135m open asphalt donut skidpad + wide 32m linked drift stadium with instant practice swap",
    elevLabel: "+7m camber · 135m Open Skidpad",
    offroadSurface: "gravel",
    urbanWalls: false,
    laps: 3,
    roadHalf: 15.5,
    wallHalf: 25.0,
    grip: 0.99,
    bridges: [],
    tunnels: [],
    vistas: [
      { frac: 0.08, x: 32, name: "Central Open Drift Skidpad" },
      { frac: 0.54, x: 0, name: "East Linked Clipping Hairpins" },
    ],
    driftZones: [
      { id: "arena_north", name: "North Sweeper Clipping Zone", startFrac: 0.14, endFrac: 0.36, goldPts: 5500 },
      { id: "arena_south", name: "South Switchback Drift Stadium", startFrac: 0.52, endFrac: 0.84, goldPts: 7500 },
    ],
    plazas: [
      { id: "arena_central_pad", name: "Apex Central Drift Skidpad", frac: 0.07, side: 1, rx: 68, rz: 82, throatHalf: 74 },
    ],
    waypoints: [
      [0, 120, 0, 16.0],
      [0, -145, 0, 16.0],
      [25, -320, 3, 16.5],
      [215, -395, 6, 17.5],
      [415, -325, 7, 16.5],
      [510, -160, 5, 16.0],
      [405, -10, 4, 17.0],
      [520, 155, 6, 17.5],
      [415, 330, 5, 16.5],
      [205, 365, 3, 16.5],
      [25, 275, 1, 16.0],
    ],
  },
  nurburgring: {
    id: "nurburgring",
    name: "Apex Circuit",
    season: "eifel-forest",
    seasonLabel: "Motorsport GP Facility · Esses & Banked Carousel",
    lighting: "eifel",
    subtitle: "GP pit straight, fast flowing Esses, banked Carousel hairpin, paddock skidpad & overpass bridge",
    elevLabel: "+38m climb · 9° Carousel bank",
    offroadSurface: "grass",
    urbanWalls: false,
    laps: 3,
    roadHalf: 10.5,
    wallHalf: 18.0,
    grip: 1.12,
    bridges: [[0.62, 0.69]],
    tunnels: [],
    vistas: [
      { frac: 0.30, x: 24, name: "Banked Carousel Overlook" },
      { frac: 0.65, x: 0, name: "Apex Steel Overpass" },
    ],
    driftZones: [
      { id: "apex_esses", name: "Forest Esses Drift Zone", startFrac: 0.22, endFrac: 0.42, goldPts: 5000 },
      { id: "apex_carousel", name: "Eifel Carousel Switchback", startFrac: 0.69, endFrac: 0.87, goldPts: 5600 },
    ],
    plazas: [
      { id: "apex_paddock_pad", name: "GP Paddock Skidpad Apron", frac: 0.06, side: 1, rx: 38, rz: 26, throatHalf: 38 },
    ],
    waypoints: [
      [0, 135, 0, 11.0],
      [0, -170, 3, 11.0],
      [18, -355, 10, 11.5],
      [180, -455, 19, 13.0],
      [355, -410, 26, 12.5],
      [490, -480, 34, 13.5],
      [665, -410, 38, 13.0],
      [740, -235, 29, 11.5],
      [675, -55, 20, 11.0],
      [725, 130, 16, 12.5],
      [615, 305, 22, 13.5],
      [435, 330, 18, 12.0],
      [315, 275, 12, 12.5],
      [180, 365, 9, 12.0],
      [22, 305, 3, 11.0],
    ],
  },
  tokyo: {
    id: "tokyo",
    name: "Neon District",
    season: "shuto-night",
    seasonLabel: "Urban Expressway · Daikoku Night Drift Yard",
    lighting: "night",
    subtitle: "High-speed Wangan straight, Daikoku pier drift plaza, acoustic harbor tunnel & neon skyline",
    elevLabel: "+16m expressway · Acoustic Tunnel",
    offroadSurface: "gravel",
    urbanWalls: true,
    laps: 3,
    roadHalf: 10.0,
    wallHalf: 16.5,
    grip: 1.07,
    bridges: [[0.68, 0.76]],
    tunnels: [[0.36, 0.48]],
    vistas: [
      { frac: 0.25, x: 0, name: "Skyline Tower Straight" },
      { frac: 0.42, x: 0, name: "Harbor Acoustic Tunnel" },
      { frac: 0.56, x: 24, name: "Daikoku Pier Night Drift Yard" },
    ],
    driftZones: [
      { id: "tokyo_loop", name: "C1 Neon Sweeper Drift Zone", startFrac: 0.10, endFrac: 0.25, goldPts: 5200 },
      { id: "tokyo_harbor", name: "Shibaura Harbor Hairpins", startFrac: 0.75, endFrac: 0.91, goldPts: 5400 },
    ],
    plazas: [
      { id: "tokyo_daikoku", name: "Daikoku Pier Drift Plaza", frac: 0.57, side: 1, rx: 42, rz: 30, throatHalf: 44 },
    ],
    waypoints: [
      [0, 135, 0, 10.2],
      [0, -170, 2, 10.2],
      [18, -365, 5, 10.5],
      [195, -460, 10, 11.5],
      [425, -425, 14, 11.0],
      [615, -315, 8, 10.5],
      [685, -100, -3, 10.0],
      [665, 140, -2, 10.5],
      [540, 325, 8, 13.5],
      [345, 365, 12, 13.0],
      [185, 320, 9, 12.0],
      [32, 305, 4, 10.5],
    ],
  },
  bayside: {
    id: "bayside",
    name: "Pacific Run",
    season: "golden-sunset",
    seasonLabel: "Coastal Highway · Ocean Cliffs & Overlook",
    lighting: "golden-dusk",
    subtitle: "Wide golden-hour ocean sweepers, cliffside lighthouse plaza, harbor causeway & coastal hairpins",
    elevLabel: "+16m cliffs · Coastal Overlook",
    offroadSurface: "sand",
    urbanWalls: false,
    laps: 3,
    roadHalf: 10.2,
    wallHalf: 17.5,
    grip: 1.08,
    bridges: [[0.54, 0.62]],
    tunnels: [],
    vistas: [
      { frac: 0.24, x: -24, name: "Lighthouse Cliff Overlook" },
      { frac: 0.58, x: 0, name: "Golden Harbor Causeway" },
    ],
    driftZones: [
      { id: "pacific_cliff", name: "Sea-Stack S-Curve Drift Zone", startFrac: 0.26, endFrac: 0.46, goldPts: 4800 },
      { id: "pacific_headland", name: "Harbor Headland Hairpins", startFrac: 0.73, endFrac: 0.91, goldPts: 5200 },
    ],
    plazas: [
      { id: "pacific_lighthouse_pad", name: "Lighthouse Overlook Plaza", frac: 0.23, side: -1, rx: 34, rz: 24, throatHalf: 34 },
    ],
    waypoints: [
      [0, 135, 0, 10.2],
      [0, -155, 2, 10.2],
      [28, -345, 7, 11.0],
      [190, -455, 13, 12.5],
      [385, -395, 16, 13.0],
      [545, -470, 14, 13.5],
      [695, -325, 10, 12.5],
      [685, -95, 6, 10.5],
      [660, 125, 5, 10.5],
      [550, 315, 11, 13.5],
      [355, 365, 13, 13.0],
      [195, 325, 8, 11.5],
      [28, 315, 3, 10.5],
    ],
  },
  frozen: {
    id: "frozen",
    name: "Alpine Rush",
    season: "winter-snow",
    seasonLabel: "Snowy Mountain Pass · Switchbacks & Snow Pad",
    lighting: "winter",
    subtitle: "Wide alpine pass switchbacks, snow-cleared lodge drift pad, rock gallery tunnel & glacier span",
    elevLabel: "+30m alpine pass · Snow Switchbacks",
    offroadSurface: "snow",
    urbanWalls: false,
    laps: 3,
    roadHalf: 10.4,
    wallHalf: 18.0,
    grip: 1.03,
    bridges: [[0.24, 0.31]],
    tunnels: [[0.56, 0.66]],
    vistas: [
      { frac: 0.27, x: 0, name: "Glacier Span Bridge" },
      { frac: 0.61, x: 0, name: "Avalanche Rock Gallery" },
    ],
    driftZones: [
      { id: "alpine_pines", name: "Summit Pine Sweepers", startFrac: 0.12, endFrac: 0.23, goldPts: 4400 },
      { id: "alpine_hairpins", name: "Glacier Switchback Drift Zone", startFrac: 0.68, endFrac: 0.88, goldPts: 5000 },
    ],
    plazas: [
      { id: "alpine_lodge_pad", name: "Alpine Lodge Snow Skidpad", frac: 0.44, side: 1, rx: 36, rz: 26, throatHalf: 36 },
    ],
    waypoints: [
      [0, 130, 0, 10.5],
      [0, -150, 4, 10.5],
      [30, -340, 12, 11.5],
      [215, -435, 19, 12.0],
      [435, -395, 25, 12.5],
      [620, -255, 30, 13.5],
      [670, -45, 28, 13.0],
      [585, 175, 22, 12.0],
      [445, 350, 18, 14.5],
      [275, 275, 14, 14.5],
      [155, 410, 9, 13.5],
      [20, 310, 3, 11.0],
    ],
  },
  derwent: {
    id: "derwent",
    name: "Emerald Valley",
    season: "horizon-day",
    seasonLabel: "Highland Countryside · Forest S-Bends & Paddock",
    lighting: "day",
    subtitle: "Flowing beech-forest sweepers, festival stone-barn paddock, old stone river bridge & meadows",
    elevLabel: "+26m crest · Flowing Forest Road",
    offroadSurface: "grass",
    urbanWalls: false,
    laps: 3,
    roadHalf: 10.5,
    wallHalf: 18.0,
    grip: 1.09,
    bridges: [[0.47, 0.54]],
    tunnels: [],
    vistas: [
      { frac: 0.50, x: 0, name: "Old Stone River Arch" },
      { frac: 0.78, x: 24, name: "Highland Meadow Crest" },
    ],
    driftZones: [
      { id: "emerald_ridge", name: "Highland Ridge S-Bends", startFrac: 0.20, endFrac: 0.38, goldPts: 5200 },
      { id: "emerald_meadow", name: "Meadow Sweeper Drift Zone", startFrac: 0.66, endFrac: 0.85, goldPts: 4800 },
    ],
    plazas: [
      { id: "emerald_barn_pad", name: "Stone-Barn Festival Paddock", frac: 0.14, side: 1, rx: 36, rz: 24, throatHalf: 36 },
    ],
    waypoints: [
      [0, 125, 0, 10.5],
      [0, -145, 3, 10.5],
      [20, -315, 9, 11.5],
      [175, -425, 18, 12.5],
      [365, -370, 24, 13.0],
      [510, -415, 26, 13.0],
      [635, -255, 18, 11.5],
      [600, -55, 11, 10.5],
      [635, 135, 15, 13.0],
      [500, 300, 21, 14.0],
      [320, 270, 16, 13.5],
      [170, 355, 10, 12.5],
      [18, 285, 3, 10.8],
    ],
  },
  desert: {
    id: "desert",
    name: "Desert Mirage",
    season: "desert-canyon",
    seasonLabel: "Red Rock Canyons · High-Speed Straight & Airfield",
    lighting: "desert",
    subtitle: "380+ km/h desert highway straight, open airfield drift apron, canyon switchbacks & rock bore",
    elevLabel: "+28m mesas · 95m Airfield Apron",
    offroadSurface: "sand",
    urbanWalls: false,
    laps: 3,
    roadHalf: 10.8,
    wallHalf: 18.5,
    grip: 1.07,
    bridges: [[0.38, 0.45]],
    tunnels: [[0.69, 0.77]],
    vistas: [
      { frac: 0.41, x: 0, name: "Red Canyon Span" },
      { frac: 0.73, x: 0, name: "Sandstone Rock Bore" },
    ],
    driftZones: [
      { id: "desert_canyon", name: "Red Mesa Switchback Drift Zone", startFrac: 0.48, endFrac: 0.66, goldPts: 5400 },
      { id: "desert_badlands", name: "Badlands Canyon S-Bends", startFrac: 0.77, endFrac: 0.92, goldPts: 5200 },
    ],
    plazas: [
      { id: "desert_airfield", name: "Mirage Airfield Drift Apron", frac: 0.10, side: 1, rx: 50, rz: 34, throatHalf: 52 },
    ],
    waypoints: [
      [0, 145, 0, 11.0],
      [0, -195, 2, 11.0],
      [14, -395, 6, 11.2],
      [175, -495, 14, 12.5],
      [390, -460, 22, 12.5],
      [595, -380, 28, 12.5],
      [690, -185, 22, 11.5],
      [625, 5, 16, 13.5],
      [695, 195, 24, 14.5],
      [540, 340, 26, 14.0],
      [345, 275, 18, 13.5],
      [180, 375, 11, 12.0],
      [16, 305, 4, 11.0],
    ],
  },
};

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

const compiledNetworks = {};

export function compileTrackNetwork(trackOrId) {
  const t = typeof trackOrId === "string" ? TRACKS[trackOrId] || TRACKS.nurburgring : trackOrId || TRACKS.nurburgring;
  if (compiledNetworks[t.id]) return compiledNetworks[t.id];

  const wp = t.waypoints;
  const M = wp.length;
  const denseSteps = 44;
  const rawX = [];
  const rawZ = [];
  const rawE = [];
  const rawW = [];
  const cumS = [0];

  for (let seg = 0; seg < M; seg++) {
    const p0 = wp[(seg - 1 + M) % M];
    const p1 = wp[seg];
    const p2 = wp[(seg + 1) % M];
    const p3 = wp[(seg + 2) % M];
    for (let k = 0; k < denseSteps; k++) {
      const u = k / denseSteps;
      const x = catmullRom(p0[0], p1[0], p2[0], p3[0], u);
      const z = catmullRom(p0[1], p1[1], p2[1], p3[1], u);
      const e = catmullRom(p0[2], p1[2], p2[2], p3[2], u);
      const w = catmullRom(p0[3], p1[3], p2[3], p3[3], u);
      if (rawX.length > 0) {
        const px = rawX[rawX.length - 1];
        const pz = rawZ[rawZ.length - 1];
        cumS.push(cumS[cumS.length - 1] + Math.hypot(x - px, z - pz));
      }
      rawX.push(x);
      rawZ.push(z);
      rawE.push(e);
      rawW.push(w);
    }
  }
  const closeDist = Math.hypot(rawX[0] - rawX[rawX.length - 1], rawZ[0] - rawZ[rawZ.length - 1]);
  const totalLen = cumS[cumS.length - 1] + closeDist;
  rawX.push(rawX[0]);
  rawZ.push(rawZ[0]);
  rawE.push(rawE[0]);
  rawW.push(rawW[0]);
  cumS.push(totalLen);

  // Rotate index so d = 0 sits cleanly at the closest point to (0, 0) heading North (-Z)
  let zeroIdx = 0;
  let bestZeroD = Infinity;
  for (let i = 0; i < rawX.length - 1; i++) {
    const d2 = rawX[i] * rawX[i] + rawZ[i] * rawZ[i];
    if (d2 < bestZeroD) {
      bestZeroD = d2;
      zeroIdx = i;
    }
  }
  const sZero = cumS[zeroIdx];
  const L = Math.max(400, Math.round(totalLen));

  const ptsX = new Float64Array(L + 1);
  const ptsZ = new Float64Array(L + 1);
  const elevs = new Float64Array(L + 1);
  const roadHalfs = new Float64Array(L + 1);

  const sampleRawAtS = (sTarget) => {
    const sm = mod(sTarget, totalLen);
    let lo = 0;
    let hi = cumS.length - 2;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumS[mid + 1] < sm) lo = mid + 1;
      else hi = mid;
    }
    const span = Math.max(1e-6, cumS[lo + 1] - cumS[lo]);
    const f = (sm - cumS[lo]) / span;
    return [
      rawX[lo] + (rawX[lo + 1] - rawX[lo]) * f,
      rawZ[lo] + (rawZ[lo + 1] - rawZ[lo]) * f,
      rawE[lo] + (rawE[lo + 1] - rawE[lo]) * f,
      rawW[lo] + (rawW[lo + 1] - rawW[lo]) * f,
    ];
  };

  const originSample = sampleRawAtS(sZero);
  const ox = originSample[0];
  const oz = originSample[1];
  const oe = originSample[2];
  // Measure initial forward tangent and rotate frame cleanly so yaw(0) === 0 (pointing -Z!)
  const aheadSample = sampleRawAtS(sZero + 6);
  const initYaw = Math.atan2(aheadSample[0] - ox, -(aheadSample[1] - oz));
  const cosAlign = Math.cos(-initYaw);
  const sinAlign = Math.sin(-initYaw);

  for (let i = 0; i <= L; i++) {
    const s = sZero + (i / L) * totalLen;
    const p = sampleRawAtS(s);
    const dx = p[0] - ox;
    const dz = p[1] - oz;
    ptsX[i] = dx * cosAlign - dz * sinAlign;
    ptsZ[i] = dx * sinAlign + dz * cosAlign;
    elevs[i] = p[2] - oe;
    roadHalfs[i] = p[3];
  }
  ptsX[L] = ptsX[0];
  ptsZ[L] = ptsZ[0];
  elevs[L] = elevs[0];
  roadHalfs[L] = roadHalfs[0];

  const yaws = new Float64Array(L + 1);
  const curvs = new Float64Array(L + 1);
  const banks = new Float64Array(L + 1);

  for (let i = 0; i < L; i++) {
    const iPrev = (i - 2 + L) % L;
    const iNext = (i + 2) % L;
    const tx = ptsX[iNext] - ptsX[iPrev];
    const tz = ptsZ[iNext] - ptsZ[iPrev];
    yaws[i] = Math.atan2(tx, -tz);
  }
  yaws[L] = yaws[0];

  // Unwrap continuous yaw and compute smooth signed curvature kappa (rad/m) & road banking
  for (let i = 0; i < L; i++) {
    const yPrev = yaws[(i - 4 + L) % L];
    const yNext = yaws[(i + 4) % L];
    const dy = wrapAngle(yNext - yPrev);
    const kappa = dy / 8.0; // positive = turning right, negative = turning left
    curvs[i] = kappa;
    banks[i] = clamp(kappa * 10.5, -0.14, 0.14);
  }
  curvs[L] = curvs[0];
  banks[L] = banks[0];

  // Resolve fractional bridges, tunnels, vistas, driftZones, and connected open plazas into meter coordinates
  const bridges = (t.bridges || []).map((b) => [Math.round(b[0] * L), Math.round(b[1] * L)]);
  const tunnels = (t.tunnels || []).map((b) => [Math.round(b[0] * L), Math.round(b[1] * L)]);
  const vistas = (t.vistas || []).map((v) => ({
    d: Math.round(v.frac * L),
    x: v.x || 0,
    name: v.name,
  }));
  const driftZones = (t.driftZones || []).map((dz) => ({
    id: dz.id,
    name: dz.name,
    startD: Math.round(dz.startFrac * L),
    endD: Math.round(dz.endFrac * L),
    goldPts: dz.goldPts || 5000,
  }));

  const plazas = (t.plazas || []).map((pl) => {
    const dAnchor = Math.round(pl.frac * L) % L;
    const a = yaws[dAnchor];
    const rHalfHere = roadHalfs[dAnchor];
    const rightX = Math.cos(a);
    const rightZ = Math.sin(a);
    // Position plaza flush with road outer edge so cars drive smoothly off the highway right onto the tarmac pad!
    const offset = pl.side * (rHalfHere + pl.rx - 2.5);
    const cx = ptsX[dAnchor] + rightX * offset;
    const cz = ptsZ[dAnchor] + rightZ * offset;
    const elev = elevs[dAnchor];
    return {
      id: pl.id,
      name: pl.name,
      dAnchor,
      side: pl.side,
      cx,
      cz,
      elev,
      yaw: a,
      cosA: Math.cos(a),
      sinA: Math.sin(a),
      rx: pl.rx,
      rz: pl.rz,
      throatStartD: mod(dAnchor - (pl.throatHalf || 36), L),
      throatEndD: mod(dAnchor + (pl.throatHalf || 36), L),
    };
  });

  // Build O(1) 2D spatial hash grid (36 m cells) for instant world -> track projection!
  const CELL = 36;
  const gridMap = new Map();
  for (let i = 0; i < L; i += 2) {
    const gx = Math.floor(ptsX[i] / CELL);
    const gz = Math.floor(ptsZ[i] / CELL);
    for (let ox2 = -1; ox2 <= 1; ox2++) {
      for (let oz2 = -1; oz2 <= 1; oz2++) {
        const key = (gx + ox2) + "," + (gz + oz2);
        let bucket = gridMap.get(key);
        if (!bucket) {
          bucket = [];
          gridMap.set(key, bucket);
        }
        bucket.push(i);
      }
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < L; i++) {
    if (ptsX[i] < minX) minX = ptsX[i];
    if (ptsX[i] > maxX) maxX = ptsX[i];
    if (ptsZ[i] < minZ) minZ = ptsZ[i];
    if (ptsZ[i] > maxZ) maxZ = ptsZ[i];
  }

  const net = {
    id: t.id,
    length: L,
    roadHalf: t.roadHalf,
    wallHalf: t.wallHalf,
    season: t.season,
    urbanWalls: !!t.urbanWalls,
    ptsX,
    ptsZ,
    elevs,
    roadHalfs,
    yaws,
    curvs,
    banks,
    bridges,
    tunnels,
    vistas,
    driftZones,
    plazas,
    gridMap,
    cellSize: CELL,
    minX,
    maxX,
    minZ,
    maxZ,
    cx: (minX + maxX) * 0.5,
    cz: (minZ + maxZ) * 0.5,
    colliders: [],
    triggerZones: [],
    colliderGrid: new Map(),
    colliderCellSize: 20,
    sceneryPlan: null,
  };
  compileTrackSceneryAndColliders(t, net);
  compiledNetworks[t.id] = net;
  return net;
}

const WORLD_CHUNK_COUNT = 8;

function compileTrackSceneryAndColliders(t, net) {
  const L = net.length;
  const rHalf = t.roadHalf;
  const wHalf = t.wallHalf;
  const isEifel = t.season === "eifel-forest";
  const isSakura = t.season === "sakura-day";
  const isNight = t.season === "shuto-night";
  const isWinter = t.season === "winter-snow";
  const isDay = t.season === "horizon-day";
  const isDesert = t.season === "desert-canyon";
  const isSunset = t.season === "golden-sunset";
  const isNaturalRoad = isEifel || isSakura || isWinter || isDay || isDesert || isSunset;

  const colliders = [];
  const triggerZones = [];
  const colliderGrid = new Map();
  const C_CELL = 20;

  let seed =
    t.id === "nurburgring"
      ? 929
      : t.id === "hakone"
        ? 809
        : t.id === "derwent"
          ? 509
          : t.id === "frozen"
            ? 733
            : t.id === "desert"
              ? 617
              : t.id === "bayside"
                ? 311
                : 137;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const sampleNet = (d) => {
    const u = mod(d, L);
    const i = Math.floor(u);
    const f = u - i;
    const i2 = (i + 1) % L;
    const wx = net.ptsX[i] + (net.ptsX[i2] - net.ptsX[i]) * f;
    const wz = net.ptsZ[i] + (net.ptsZ[i2] - net.ptsZ[i]) * f;
    const elev = net.elevs[i] + (net.elevs[i2] - net.elevs[i]) * f;
    const rh = net.roadHalfs[i] + (net.roadHalfs[i2] - net.roadHalfs[i]) * f;
    const yaw = net.yaws[i] + wrapAngle(net.yaws[i2] - net.yaws[i]) * f;
    const curv = net.curvs[i] + (net.curvs[i2] - net.curvs[i]) * f;
    return {
      d: u,
      wx,
      wz,
      elev,
      roadHalf: rh,
      yaw,
      curv,
      rightX: Math.cos(yaw),
      rightZ: Math.sin(yaw),
      fwdX: Math.sin(yaw),
      fwdZ: -Math.cos(yaw),
    };
  };

  const pointNet = (d, latX) => {
    const s = sampleNet(d);
    return {
      wx: s.wx + s.rightX * latX,
      wz: s.wz + s.rightZ * latX,
      elev: s.elev,
      yaw: s.yaw,
      roadHalf: s.roadHalf,
      curv: s.curv,
    };
  };

  const inTunnelNet = (d) => {
    const dm = mod(d, L);
    for (let i = 0; i < net.tunnels.length; i++) {
      if (dm >= net.tunnels[i][0] && dm <= net.tunnels[i][1]) return true;
    }
    return false;
  };

  const onBridgeNet = (d) => {
    const dm = mod(d, L);
    for (let i = 0; i < net.bridges.length; i++) {
      if (dm >= net.bridges[i][0] && dm <= net.bridges[i][1]) return true;
    }
    return false;
  };

  const inPlazaThroatNet = (d, side) => {
    const dm = mod(d, L);
    for (let i = 0; i < net.plazas.length; i++) {
      const pl = net.plazas[i];
      if (side !== 0 && Math.sign(side) !== pl.side) continue;
      const sD = pl.throatStartD;
      const eD = pl.throatEndD;
      if (sD <= eD ? dm >= sD && dm <= eD : dm >= sD || dm <= eD) return pl;
    }
    return null;
  };

  const isNearAnyPlazaNet = (wx, wz, margin) => {
    for (let i = 0; i < net.plazas.length; i++) {
      const pl = net.plazas[i];
      const dx = wx - pl.cx;
      const dz = wz - pl.cz;
      const lx = dx * pl.cosA + dz * pl.sinA;
      const lz = -dx * pl.sinA + dz * pl.cosA;
      if (Math.abs(lx) <= pl.rx + margin && Math.abs(lz) <= pl.rz + margin) return true;
    }
    return false;
  };

  const nearestTrackInfo = (wx, wz) => {
    let bestD2 = Infinity;
    let bestIdx = 0;
    const gx = Math.floor(wx / net.cellSize);
    const gz = Math.floor(wz / net.cellSize);
    const bucket = net.gridMap.get(gx + "," + gz);
    if (bucket) {
      for (let k = 0; k < bucket.length; k++) {
        const idx = bucket[k];
        const dx = wx - net.ptsX[idx];
        const dz = wz - net.ptsZ[idx];
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
    }
    if (bestD2 > 3600) {
      for (let i = 0; i < L; i += 6) {
        const dx = wx - net.ptsX[i];
        const dz = wz - net.ptsZ[i];
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = i;
        }
      }
    }
    return { dist: Math.sqrt(bestD2), roadHalf: net.roadHalfs[bestIdx] || rHalf, idx: bestIdx };
  };

  const minDistToTrackNet = (wx, wz) => nearestTrackInfo(wx, wz).dist;
  const bendNet = (d) => (sampleNet(d).curv * L) / (Math.PI * 2);

  const indexCollider = (col) => {
    const id = colliders.length;
    col.id = id;
    colliders.push(col);
    let rad = col.r || 1;
    if (col.shape === "obb") {
      rad = Math.hypot(col.hx, col.hz);
    }
    const gx0 = Math.floor((col.wx - rad) / C_CELL);
    const gx1 = Math.floor((col.wx + rad) / C_CELL);
    const gz0 = Math.floor((col.wz - rad) / C_CELL);
    const gz1 = Math.floor((col.wz + rad) / C_CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = gx + "," + gz;
        let bucket = colliderGrid.get(key);
        if (!bucket) {
          bucket = [];
          colliderGrid.set(key, bucket);
        }
        bucket.push(id);
      }
    }
    return id;
  };

  const addObb = (wx, wz, yaw, hx, hz, kind, cat, e, mu, allowRoadEdge) => {
    const info = nearestTrackInfo(wx, wz);
    const minClear = allowRoadEdge ? info.roadHalf + 0.45 : info.roadHalf + Math.min(hx, hz) + 0.85;
    if (info.dist < minClear) return -1;
    const cosA = Math.cos(yaw);
    const sinA = Math.sin(yaw);
    return indexCollider({
      cat: cat || COLLIDER_CAT.SOLID_STATIC,
      shape: "obb",
      wx,
      wz,
      yaw,
      cosA,
      sinA,
      hx,
      hz,
      e: e !== undefined ? e : 0.14,
      mu: mu !== undefined ? mu : 0.30,
      kind,
    });
  };

  const addCircle = (wx, wz, r, kind, cat, e, mu, allowRoadEdge) => {
    const info = nearestTrackInfo(wx, wz);
    const minClear = allowRoadEdge ? info.roadHalf + r + 0.35 : info.roadHalf + r + 0.85;
    if (info.dist < minClear) return -1;
    return indexCollider({
      cat: cat || COLLIDER_CAT.SOLID_STATIC,
      shape: "circle",
      wx,
      wz,
      r,
      e: e !== undefined ? e : 0.16,
      mu: mu !== undefined ? mu : 0.28,
      kind,
    });
  };

  const sceneryPlan = {
    bridgeWalls: [],
    tunnelWalls: [],
    checkpointGantries: [],
    startGantryPillars: [],
    vistaDecks: [],
    plazaTireStacks: [],
    plazaMasts: [],
    plazaPavilions: [],
    cornerTireStacks: [],
    startFlags: [],
    driftZoneFlags: [],
    grandstands: [],
    toriiGates: [],
    pagoda: null,
    teahouse: null,
    toroLanterns: [],
    utilityPoles: [],
    lighthouse: null,
    snowBerms: [],
    stoneWalls: [],
    tokyoTower: null,
    shutoSigns: [],
    shutoLamps: [],
    pitGarages: [],
    controlTower: null,
    chevronSigns: [],
    brakeBoards: [],
    buildings: [],
    mesas: [],
    streetlamps: [],
    highwayGantries: [],
    paddockVehicles: [],
    chunks: Array.from({ length: WORLD_CHUNK_COUNT }, () => ({ rocks: [], trees: [] })),
  };

  const hasGuardrailNet = (d, side) => {
    if (inPlazaThroatNet(d, side)) return false;
    if (t.urbanWalls) return true;
    if (inTunnelNet(d) || onBridgeNet(d)) return true;
    const dm = mod(d, L);
    if (dm < 68 || dm > L - 44) return true;
    const k = net.curvs[Math.floor(dm) % L];
    if (Math.abs(k) > 0.0085) {
      const outSide = k > 0 ? -1 : 1;
      if (side === 0 || Math.sign(side) === outSide) return true;
    }
    return false;
  };

  // 0. Guardrail End-Cap Colliders + Outer-Bend Corner Tire Walls (100% solid, zero shoulder-entry bypass!)
  for (const side of [-1, 1]) {
    for (let i = 0; i < L; i++) {
      if (inTunnelNet(i) || onBridgeNet(i)) continue;
      const curW = hasGuardrailNet(i, side);
      const prevW = hasGuardrailNet((i - 1 + L) % L, side);
      if (curW !== prevW) {
        const dEnd = curW ? i : (i - 1 + L) % L;
        if (!inTunnelNet(dEnd) && !onBridgeNet(dEnd)) {
          const se = sampleNet(dEnd);
          const whE = Math.max(wHalf, se.roadHalf + 4.8);
          const ex = se.wx + se.rightX * (side * (whE + 0.22));
          const ez = se.wz + se.rightZ * (side * (whE + 0.22));
          if (!isNearAnyPlazaNet(ex, ez, 1.5)) {
            addCircle(ex, ez, 0.38, "guardrail_endcap", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.28, true);
          }
        }
      }
      if (curW && i % 8 === 0) {
        const bVal = bendNet(i);
        if (Math.abs(bVal) > 1.48) {
          const outSide = bVal > 0 ? -1 : 1;
          if (side === outSide) {
            const st = sampleNet(i);
            const whT = Math.max(wHalf, st.roadHalf + 4.8);
            const tx = st.wx + st.rightX * (side * (whT + 0.95));
            const tz = st.wz + st.rightZ * (side * (whT + 0.95));
            if (!isNearAnyPlazaNet(tx, tz, 1.5)) {
              const tCol = isEifel ? (i % 16 === 0 ? 0xff4938 : 0xf4f4f2) : i % 16 === 0 ? 0x2a2f38 : 0x181c22;
              sceneryPlan.cornerTireStacks.push({ d: i, side, lat: side * (whT + 0.95), wx: tx, wz: tz, yaw: st.yaw, color: tCol });
              addCircle(tx, tz, 0.86, "corner_tire_wall", COLLIDER_CAT.SOLID_STATIC, 0.30, 0.28, true);
            }
            if (isEifel) {
              const d2 = (i + 2) % L;
              const st2 = sampleNet(d2);
              const whT2 = Math.max(wHalf, st2.roadHalf + 4.8);
              const tx2 = st2.wx + st2.rightX * (side * (whT2 + 1.55));
              const tz2 = st2.wz + st2.rightZ * (side * (whT2 + 1.55));
              if (!isNearAnyPlazaNet(tx2, tz2, 1.5)) {
                sceneryPlan.cornerTireStacks.push({ d: d2, side, lat: side * (whT2 + 1.55), wx: tx2, wz: tz2, yaw: st2.yaw, color: 0x1c2026 });
                addCircle(tx2, tz2, 0.86, "corner_tire_wall", COLLIDER_CAT.SOLID_STATIC, 0.30, 0.28, true);
              }
            }
          }
        }
      }
    }
  }

  // 1. Bridge parapets & piers (respecting variable road width so asphalt stays 100% open!)
  for (let bi = 0; bi < net.bridges.length; bi++) {
    const bStart = net.bridges[bi][0];
    const bEnd = net.bridges[bi][1];
    for (let d = bStart; d <= bEnd; d += 5) {
      const s = sampleNet(d);
      const rh = Math.max(rHalf, s.roadHalf);
      for (const side of [-1, 1]) {
        const px = s.wx + s.rightX * (side * (rh + 1.05));
        const pz = s.wz + s.rightZ * (side * (rh + 1.05));
        addObb(px, pz, s.yaw, 0.34, 2.6, "bridge_parapet", COLLIDER_CAT.SOLID_STATIC, 0.18, 0.22, true);
        if ((d - bStart) % 15 === 0) {
          const pierX = s.wx + s.rightX * (side * (rh + 1.25));
          const pierZ = s.wz + s.rightZ * (side * (rh + 1.25));
          addObb(pierX, pierZ, s.yaw, 0.65, 0.9, "bridge_pier", COLLIDER_CAT.SOLID_STATIC, 0.14, 0.30, true);
        }
      }
    }
  }

  // 2. Tunnel side walls & entry/exit portal pillars (leaving roadway interior 100% open!)
  for (let ti = 0; ti < net.tunnels.length; ti++) {
    const tStart = net.tunnels[ti][0];
    const tEnd = net.tunnels[ti][1];
    for (let d = tStart; d <= tEnd; d += 8) {
      const s = sampleNet(d);
      const rh = Math.max(rHalf, s.roadHalf);
      for (const side of [-1, 1]) {
        const wx = s.wx + s.rightX * (side * (rh + 1.75));
        const wz = s.wz + s.rightZ * (side * (rh + 1.75));
        addObb(wx, wz, s.yaw, 0.55, 4.15, "tunnel_wall", COLLIDER_CAT.SOLID_STATIC, 0.15, 0.24, true);
      }
    }
    for (const dPort of [tStart, tEnd]) {
      const s = sampleNet(dPort);
      const rh = Math.max(rHalf, s.roadHalf);
      for (const side of [-1, 1]) {
        const wx = s.wx + s.rightX * (side * (rh + 2.4));
        const wz = s.wz + s.rightZ * (side * (rh + 2.4));
        addObb(wx, wz, s.yaw, 0.9, 0.9, "tunnel_portal", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.30, true);
      }
    }
  }

  // 3. Start Gantry Pillars & Sequential Sector Checkpoint Gantry Pillars + Trigger Zones
  {
    const s0 = sampleNet(0);
    const rh0 = Math.max(rHalf, s0.roadHalf);
    for (const side of [-1, 1]) {
      const px = s0.wx + s0.rightX * (side * (rh0 + 2.2));
      const pz = s0.wz + s0.rightZ * (side * (rh0 + 2.2));
      sceneryPlan.startGantryPillars.push({ d: 0, side, wx: px, wz: pz, yaw: s0.yaw, lat: side * (rh0 + 2.2) });
      addObb(px, pz, s0.yaw, 0.38, 0.38, "start_gantry_pillar", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.26, true);
    }
  }
  for (let cp = 1; cp < CHECKPOINTS_PER_LAP; cp++) {
    const dCp = Math.round((cp / CHECKPOINTS_PER_LAP) * L);
    const sCp = sampleNet(dCp);
    triggerZones.push({
      cat: COLLIDER_CAT.NON_SOLID_TRIGGER,
      kind: "checkpoint",
      d: dCp,
      wx: sCp.wx,
      wz: sCp.wz,
      yaw: sCp.yaw,
      hx: sCp.roadHalf,
      hz: 1.2,
    });
    if (inTunnelNet(dCp)) continue;
    const rhCp = Math.max(rHalf, sCp.roadHalf);
    sceneryPlan.checkpointGantries.push({ d: dCp, yaw: sCp.yaw, rh: rhCp });
    for (const side of [-1, 1]) {
      const px = sCp.wx + sCp.rightX * (side * (rhCp + 1.9));
      const pz = sCp.wz + sCp.rightZ * (side * (rhCp + 1.9));
      addObb(px, pz, sCp.yaw, 0.26, 0.26, "checkpoint_pillar", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.26, true);
    }
  }

  // Record Drift Zone non-solid triggers for debug overlay
  for (let dzi = 0; dzi < net.driftZones.length; dzi++) {
    const dz = net.driftZones[dzi];
    const sMid = sampleNet(dz.startD);
    triggerZones.push({
      cat: COLLIDER_CAT.NON_SOLID_TRIGGER,
      kind: "drift_zone",
      id: dz.id,
      d: dz.startD,
      wx: sMid.wx,
      wz: sMid.wz,
      yaw: sMid.yaw,
      hx: sMid.roadHalf,
      hz: 2.0,
    });
    // Feather-flag poles on Drift Zone gates -> LIGHTWEIGHT_PROP (with 3D breakaway colId!)
    for (const dGate of [dz.startD, dz.endD]) {
      const isEntry = dGate === dz.startD;
      const sg = sampleNet(dGate);
      const rhg = sg.roadHalf || rHalf;
      for (const side of [-1, 1]) {
        const px = sg.wx + sg.rightX * (side * (rhg + 1.55));
        const pz = sg.wz + sg.rightZ * (side * (rhg + 1.55));
        const colId = addCircle(px, pz, 0.22, "feather_flag", COLLIDER_CAT.LIGHTWEIGHT_PROP, 0.08, 0.12, true);
        sceneryPlan.driftZoneFlags.push({ d: dGate, isEntry, side, wx: px, wz: pz, yaw: sg.yaw, rh: rhg, colId });
      }
    }
  }

  // Start/Finish Festival Flagpoles -> LIGHTWEIGHT_PROP (synced 1:1 with world.js & breakaway!)
  for (let fi = -30; fi <= 90; fi += 15) {
    const fd = mod(fi, L);
    for (const side of [-1, 1]) {
      if (inPlazaThroatNet(fd, side)) continue;
      const fp = pointNet(fd, side * (wHalf + 1.5));
      if (isNearAnyPlazaNet(fp.wx, fp.wz, 1.5)) continue;
      const colId = addCircle(fp.wx, fp.wz, 0.22, "start_flag", COLLIDER_CAT.LIGHTWEIGHT_PROP, 0.08, 0.12, true);
      sceneryPlan.startFlags.push({ i: fi, d: fd, side, wx: fp.wx, wz: fp.wz, yaw: fp.yaw, colId });
    }
  }

  // 4. Scenic Vista Decks (off-road overlook structures)
  for (let vi = 0; vi < net.vistas.length; vi++) {
    const vista = net.vistas[vi];
    const vx = vista.x || 0;
    if (Math.abs(vx) > rHalf + 4) {
      const vp = pointNet(vista.d, vx);
      if (!isNearAnyPlazaNet(vp.wx, vp.wz, 4.5) && minDistToTrackNet(vp.wx, vp.wz) > rHalf + 5.0) {
        sceneryPlan.vistaDecks.push({ d: vista.d, lat: vx, wx: vp.wx, wz: vp.wz, yaw: vp.yaw });
        addObb(vp.wx, vp.wz, vp.yaw, 4.15, 2.9, "vista_deck", COLLIDER_CAT.SOLID_STATIC, 0.14, 0.30, false);
      }
    }
  }

  // 5. Open Drift Plaza Perimeter Tire Stacks, Floodlight Masts & Outer Pavilions (road throat 100% OPEN!)
  for (let pi = 0; pi < net.plazas.length; pi++) {
    const pl = net.plazas[pi];
    const outerSide = pl.side;
    const toW = (lx, lz) => ({
      wx: pl.cx + lx * pl.cosA - lz * pl.sinA,
      wz: pl.cz + lx * pl.sinA + lz * pl.cosA,
    });
    for (let lz = -pl.rz + 4; lz <= pl.rz - 4; lz += 6) {
      const p = toW(outerSide * (pl.rx + 1.4), lz);
      const col = Math.abs(lz) % 12 < 6 ? 0xff4938 : 0xf4f4f2;
      sceneryPlan.plazaTireStacks.push({ wx: p.wx, wz: p.wz, elev: pl.elev, yaw: pl.yaw, color: col });
      indexCollider({
        cat: COLLIDER_CAT.SOLID_STATIC,
        shape: "circle",
        wx: p.wx,
        wz: p.wz,
        r: 0.90,
        e: 0.28,
        mu: 0.30,
        kind: "plaza_tire_barrier",
      });
    }
    for (const endZ of [-1, 1]) {
      for (let lx = -pl.rx + 8; lx <= pl.rx - 4; lx += 7) {
        if (Math.sign(lx) === -outerSide && Math.abs(lx) > pl.rx - 14) continue;
        const p = toW(lx, endZ * (pl.rz + 1.4));
        const tInfo = nearestTrackInfo(p.wx, p.wz);
        if (tInfo.dist < tInfo.roadHalf + 1.35) continue;
        const col = Math.abs(lx) % 14 < 7 ? 0xff4938 : 0xf4f4f2;
        sceneryPlan.plazaTireStacks.push({ wx: p.wx, wz: p.wz, elev: pl.elev, yaw: pl.yaw, color: col });
        indexCollider({
          cat: COLLIDER_CAT.SOLID_STATIC,
          shape: "circle",
          wx: p.wx,
          wz: p.wz,
          r: 0.90,
          e: 0.28,
          mu: 0.30,
          kind: "plaza_tire_barrier",
        });
      }
      const mp = toW(outerSide * (pl.rx + 3.2), endZ * (pl.rz - 2));
      sceneryPlan.plazaMasts.push({ wx: mp.wx, wz: mp.wz, elev: pl.elev, yaw: pl.yaw });
      indexCollider({
        cat: COLLIDER_CAT.SOLID_STATIC,
        shape: "circle",
        wx: mp.wx,
        wz: mp.wz,
        r: 0.36,
        e: 0.16,
        mu: 0.25,
        kind: "floodlight_mast",
      });
    }
    const pavP = toW(outerSide * (pl.rx + 10.5), 0);
    sceneryPlan.plazaPavilions.push({ wx: pavP.wx, wz: pavP.wz, elev: pl.elev, yaw: pl.yaw, w: 9.5, h: 5.2, d: 18.0 });
    indexCollider({
      cat: COLLIDER_CAT.SOLID_STATIC,
      shape: "obb",
      wx: pavP.wx,
      wz: pavP.wz,
      yaw: pl.yaw,
      cosA: pl.cosA,
      sinA: pl.sinA,
      hx: 4.75,
      hz: 9.0,
      e: 0.12,
      mu: 0.32,
      kind: "plaza_pavilion",
    });
  }

  // 6. Spectator Grandstands (d=20, 56)
  for (const dStand of [20, 56]) {
    const gx = -(wHalf + 6.5);
    const sp = pointNet(dStand, gx);
    if (minDistToTrackNet(sp.wx, sp.wz) >= wHalf + 4.5 && !isNearAnyPlazaNet(sp.wx, sp.wz, 10.0)) {
      const centerP = pointNet(dStand, gx - 2.1);
      sceneryPlan.grandstands.push({ d: dStand, gx, yaw: sp.yaw, wx: centerP.wx, wz: centerP.wz });
      addObb(centerP.wx, centerP.wz, sp.yaw, 3.25, 11.8, "grandstand", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.32, false);
    }
  }

  // 7. Corner Chevron Signs & Brake Distance Marker Boards (LIGHTWEIGHT_PROP — visibly knockable!)
  for (let i = 40; i < L - 40; i += 24) {
    const bVal = bendNet(i);
    if (Math.abs(bVal) > 1.4) {
      const outSide = bVal > 0 ? -1 : 1;
      if (inPlazaThroatNet(i, outSide)) continue;
      const p = pointNet(i, outSide * (wHalf + 0.65));
      const colId = addCircle(p.wx, p.wz, 0.32, "chevron_sign", COLLIDER_CAT.LIGHTWEIGHT_PROP, 0.08, 0.15, true);
      sceneryPlan.chevronSigns.push({ d: i, outSide, bVal, wx: p.wx, wz: p.wz, yaw: p.yaw, colId });
    }
  }
  let lastBoardD = -220;
  for (let i = 180; i < L - 100; i += 10) {
    const bNow = Math.abs(bendNet(i));
    const bPrev = Math.abs(bendNet(i - 10));
    const bNext = Math.abs(bendNet(i + 10));
    if (bNow > 1.48 && bNow >= bPrev && bNow >= bNext && i - lastBoardD > 250) {
      lastBoardD = i;
      const outSide = bendNet(i) > 0 ? -1 : 1;
      for (const dist of [150, 100, 50]) {
        const bd = mod(i - dist, L);
        if (inPlazaThroatNet(bd, outSide)) continue;
        const p = pointNet(bd, outSide * (wHalf + 0.9));
        const colId = addCircle(p.wx, p.wz, 0.30, "brake_board", COLLIDER_CAT.LIGHTWEIGHT_PROP, 0.08, 0.15, true);
        sceneryPlan.brakeBoards.push({ d: bd, dist, outSide, wx: p.wx, wz: p.wz, yaw: p.yaw, colId });
      }
    }
  }

  // 8. Iconic Regional Landmarks & Trackside Hardware
  if (isSakura) {
    const pagP = pointNet(195, wHalf + 17.5);
    if (minDistToTrackNet(pagP.wx, pagP.wz) > wHalf + 9 && !isNearAnyPlazaNet(pagP.wx, pagP.wz, 8.0)) {
      sceneryPlan.pagoda = { d: 195, lat: wHalf + 17.5, wx: pagP.wx, wz: pagP.wz, yaw: pagP.yaw + 0.25 };
      addObb(pagP.wx, pagP.wz, pagP.yaw + 0.25, 7.1, 7.1, "pagoda", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.34, false);
    }
    const teaP = pointNet(540, -(wHalf + 14.5));
    if (minDistToTrackNet(teaP.wx, teaP.wz) > wHalf + 7 && !isNearAnyPlazaNet(teaP.wx, teaP.wz, 8.0)) {
      sceneryPlan.teahouse = { d: 540, lat: -(wHalf + 14.5), wx: teaP.wx, wz: teaP.wz, yaw: teaP.yaw };
      addObb(teaP.wx, teaP.wz, teaP.yaw, 5.75, 3.8, "teahouse", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.32, false);
    }
    for (let dL = 70; dL < L - 60; dL += 95) {
      for (const side of [-1, 1]) {
        if (inPlazaThroatNet(dL, side) || inTunnelNet(dL) || onBridgeNet(dL)) continue;
        const lp = pointNet(dL, side * (wHalf + 1.8));
        if (isNearAnyPlazaNet(lp.wx, lp.wz, 2.5)) continue;
        sceneryPlan.toroLanterns.push({ d: dL, side, wx: lp.wx, wz: lp.wz, yaw: lp.yaw });
        addCircle(lp.wx, lp.wz, 0.42, "stone_lantern", COLLIDER_CAT.SOLID_STATIC, 0.14, 0.32, true);
      }
      if (!inPlazaThroatNet(dL + 35, 1) && !inTunnelNet(dL + 35) && !onBridgeNet(dL + 35)) {
        const up = pointNet(dL + 35, wHalf + 3.1);
        if (!isNearAnyPlazaNet(up.wx, up.wz, 3.0)) {
          sceneryPlan.utilityPoles.push({ d: dL + 35, wx: up.wx, wz: up.wz, yaw: up.yaw });
          addCircle(up.wx, up.wz, 0.24, "utility_pole", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.26, true);
        }
      }
    }
    for (const dToriiRaw of [150, 560, 1140, 1680]) {
      const dTorii = inPlazaThroatNet(dToriiRaw, 0) ? dToriiRaw - 70 : dToriiRaw;
      if (dTorii <= 0 || dTorii >= L || inPlazaThroatNet(dTorii, 0)) continue;
      const st = sampleNet(dTorii);
      const rhT = Math.max(rHalf, st.roadHalf);
      sceneryPlan.toriiGates.push({ d: dTorii, yaw: st.yaw, rh: rhT });
      for (const side of [-1, 1]) {
        const px = st.wx + st.rightX * (side * (rhT + 2.4));
        const pz = st.wz + st.rightZ * (side * (rhT + 2.4));
        addCircle(px, pz, 0.50, "torii_pillar", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.28, true);
      }
    }
  }
  if (t.id === "bayside") {
    const lhP = pointNet(320, -(wHalf + 22));
    if (minDistToTrackNet(lhP.wx, lhP.wz) > wHalf + 10) {
      sceneryPlan.lighthouse = { d: 320, lat: -(wHalf + 22), wx: lhP.wx, wz: lhP.wz };
      addCircle(lhP.wx, lhP.wz, 3.55, "lighthouse", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.34, false);
    }
  }
  if (isWinter) {
    for (let i = 24; i < L; i += 14) {
      if (inTunnelNet(i) || onBridgeNet(i)) continue;
      for (const side of [-1, 1]) {
        if (inPlazaThroatNet(i, side)) continue;
        const bp = pointNet(i, side * (wHalf + 1.8));
        if (isNearAnyPlazaNet(bp.wx, bp.wz, 3.0)) continue;
        sceneryPlan.snowBerms.push({ d: i, side, wx: bp.wx, wz: bp.wz, yaw: bp.yaw });
        addObb(bp.wx, bp.wz, bp.yaw, 1.05, 3.0, "snow_berm", COLLIDER_CAT.SOLID_STATIC, 0.06, 0.48, true);
      }
    }
  }
  if (isDay) {
    for (let i = 30; i < L; i += 10) {
      if (onBridgeNet(i)) continue;
      for (const side of [-1, 1]) {
        if (inPlazaThroatNet(i, side)) continue;
        const wp = pointNet(i, side * (wHalf + 2.2));
        if (isNearAnyPlazaNet(wp.wx, wp.wz, 3.0)) continue;
        sceneryPlan.stoneWalls.push({ d: i, side, wx: wp.wx, wz: wp.wz, yaw: wp.yaw });
        addObb(wp.wx, wp.wz, wp.yaw, 0.36, 4.85, "stone_wall", COLLIDER_CAT.SOLID_STATIC, 0.14, 0.34, true);
      }
    }
  }
  if (isNight) {
    const c1Vista = pointNet(615, -148);
    const useVista = minDistToTrackNet(c1Vista.wx, c1Vista.wz) > wHalf + 76;
    const tWx = useVista ? c1Vista.wx : net.cx - 110;
    const tWz = useVista ? c1Vista.wz : net.cz - 140;
    sceneryPlan.tokyoTower = { wx: tWx, wz: tWz };
    addObb(tWx, tWz, 0, 24.5, 24.5, "landmark_tower", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.32, false);

    for (const dSign of [190, 820, 1520, 2120]) {
      if (dSign >= L || inTunnelNet(dSign)) continue;
      const sa = sampleNet(dSign);
      const sRh = Math.max(rHalf, sa.roadHalf);
      sceneryPlan.shutoSigns.push({ d: dSign, yaw: sa.yaw, rh: sRh });
      for (const side of [-1, 1]) {
        const px = sa.wx + sa.rightX * (side * (sRh + 2.0));
        const pz = sa.wz + sa.rightZ * (side * (sRh + 2.0));
        addObb(px, pz, sa.yaw, 0.25, 0.25, "sign_gantry_pillar", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.26, true);
      }
    }
    for (let dL = 24; dL < L - 24; dL += 36) {
      if (inTunnelNet(dL)) continue;
      const la = sampleNet(dL);
      const lWh = Math.max(wHalf, la.roadHalf + 4.8);
      for (const side of [-1, 1]) {
        if (inPlazaThroatNet(dL, side)) continue;
        const px = la.wx + la.rightX * (side * (lWh + 0.6));
        const pz = la.wz + la.rightZ * (side * (lWh + 0.6));
        sceneryPlan.shutoLamps.push({ d: dL, side, lWh, yaw: la.yaw, wx: px, wz: pz });
        addCircle(px, pz, 0.22, "highway_lamp", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.25, true);
      }
    }
  }
  if (t.id === "nurburgring") {
    const pitBaseX = wHalf + 11.5;
    for (let dPit = 16; dPit <= 96; dPit += 20) {
      const pp = pointNet(dPit, pitBaseX);
      if (minDistToTrackNet(pp.wx, pp.wz) < wHalf + 7.0 || isNearAnyPlazaNet(pp.wx, pp.wz, 12.0)) continue;
      sceneryPlan.pitGarages.push({ d: dPit, lat: pitBaseX, wx: pp.wx, wz: pp.wz, yaw: pp.yaw });
      addObb(pp.wx, pp.wz, pp.yaw, 5.25, 9.3, "pit_garage", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.32, false);
    }
    const ctrlP = pointNet(12, pitBaseX + 2.0);
    if (minDistToTrackNet(ctrlP.wx, ctrlP.wz) > wHalf + 7.0) {
      sceneryPlan.controlTower = { d: 12, lat: pitBaseX + 2.0, wx: ctrlP.wx, wz: ctrlP.wz, yaw: ctrlP.yaw };
      addObb(ctrlP.wx, ctrlP.wz, ctrlP.yaw, 3.6, 3.6, "race_control_tower", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.32, false);
    }
  }

  // 9. Trackside Buildings, Villas, Chalets & Urban Towers (exact deterministic PRNG shared with world.js!)
  const bldgStep = isNaturalRoad ? 68 : 24;
  for (let i = 0; i < L; i += bldgStep) {
    const sB = sampleNet(i);
    for (const side of [-1, 1]) {
      if (isNaturalRoad && i > 160 && i < L - 140 && rand() < 0.64) continue;
      if (t.id === "bayside" && side === 1 && rand() < 0.45) continue;
      if (rand() < 0.18) continue;

      const dist = wHalf + 18 + rand() * 34;
      const w = isNaturalRoad ? 9.5 + rand() * 5.5 : 12 + rand() * 15;
      const h = isNight ? 32 + rand() * 82 : isNaturalRoad ? 4.6 + rand() * 3.2 : 15 + rand() * 44;
      const d = isNaturalRoad ? 8 + rand() * 4.5 : 12 + rand() * 15;
      const wx = sB.wx + sB.rightX * (side * dist);
      const wz = sB.wz + sB.rightZ * (side * dist);
      const objRadius = Math.hypot(w, d) * 0.5;
      if (minDistToTrackNet(wx, wz) < wHalf + objRadius + 6.5) continue;
      if (isNearAnyPlazaNet(wx, wz, objRadius + 6.0)) continue;
      if (!isNight && !isEifel && wx < net.minX - 82) continue;

      const hueRand = rand();
      const signRand = rand();
      const signColorIdx = Math.floor(rand() * 5);
      const signY = Math.min(h * 0.65, 22 + rand() * 14);
      const signH = 8 + rand() * 9;
      sceneryPlan.buildings.push({
        i,
        side,
        dist,
        wx,
        wz,
        elev: sB.elev,
        yaw: sB.yaw,
        w,
        h,
        d,
        hueRand,
        signRand,
        signColorIdx,
        signY,
        signH,
      });
      addObb(wx, wz, sB.yaw, w * 0.5 + 0.25, d * 0.5 + 0.25, "building", COLLIDER_CAT.SOLID_STATIC, 0.12, 0.34, false);
    }
  }

  // 10. Stratified Desert Mirage Sandstone Mesas (flat-top canyon formations)
  if (isDesert) {
    for (let dM = 45; dM < L - 40; dM += 88) {
      const sM = sampleNet(dM);
      for (const side of [-1, 1]) {
        if (rand() < 0.25) continue;
        const mDist = wHalf + 34 + rand() * 58;
        const wx = sM.wx + sM.rightX * (side * mDist);
        const wz = sM.wz + sM.rightZ * (side * mDist);
        if (minDistToTrackNet(wx, wz) < wHalf + 24 || isNearAnyPlazaNet(wx, wz, 26)) continue;
        const mw = 22 + rand() * 24;
        const md = 18 + rand() * 22;
        const mh = 15 + rand() * 14;
        const mRot = sM.yaw + (rand() - 0.5) * 0.8;
        sceneryPlan.mesas.push({ d: dM, side, mDist, wx, wz, mw, md, mh, mRot });
        addObb(wx, wz, mRot, mw * 0.60, md * 0.60, "sandstone_mesa", COLLIDER_CAT.SOLID_STATIC, 0.10, 0.38, false);
      }
    }
  }

  // 11. 8-Chunk Rocks & 3D Branching Tree Trunks (exact deterministic cSeed per chunk!)
  const chunkLen = L / WORLD_CHUNK_COUNT;
  const rockStep = isDesert ? 18 : isWinter || t.id === "bayside" || isSakura ? 22 : 34;
  const treeStep = isDesert ? 26 : isSakura ? 7 : isEifel ? 8 : isNaturalRoad ? 10 : 16;

  for (let cIdx = 0; cIdx < WORLD_CHUNK_COUNT; cIdx++) {
    const startI = Math.floor(cIdx * chunkLen);
    const endI = Math.min(L, Math.floor((cIdx + 1) * chunkLen));
    let cSeed = (seed + cIdx * 7919) % 2147483647;
    const cRand = () => (cSeed = (cSeed * 16807) % 2147483647) / 2147483647;
    const chunkRec = sceneryPlan.chunks[cIdx];

    for (let i = Math.max(12, startI); i < endI; i += rockStep) {
      const sR = sampleNet(i);
      for (const side of [-1, 1]) {
        if (!isDesert && cRand() < 0.40) continue;
        const rDist = wHalf + (t.id === "drift_arena" ? 14.5 : 7.5) + cRand() * 42;
        const wx = sR.wx + sR.rightX * (side * rDist);
        const wz = sR.wz + sR.rightZ * (side * rDist);
        if (minDistToTrackNet(wx, wz) < wHalf + 5.5 || isNearAnyPlazaNet(wx, wz, 8.0)) continue;
        const rx = isDesert ? 4.2 + cRand() * 8.5 : 2.2 + cRand() * 5.6;
        const ry = isDesert ? Math.min(rx * 0.70, 2.6 + cRand() * 4.8) : Math.min(rx * 0.95, 1.6 + cRand() * 4.6);
        const rz = isDesert ? 4.2 + cRand() * 8.5 : 2.2 + cRand() * 5.6;
        const rotX = cRand() * 0.25;
        const rotY = sR.yaw + cRand() * Math.PI;
        const rotZ = cRand() * 0.25;
        const colChoice = cRand();
        chunkRec.rocks.push({ d: i, side, rDist, wx, wz, rx, ry, rz, rotX, rotY, rotZ, colChoice });
        addObb(wx, wz, rotY, Math.max(1.0, rx * 0.44), Math.max(1.0, rz * 0.44), "rock_boulder", COLLIDER_CAT.SOLID_STATIC, 0.14, 0.36, false);
      }
    }

    for (let i = Math.max(10, startI); i < endI; i += treeStep) {
      const sT = sampleNet(i);
      for (const side of [-1, 1]) {
        if (cRand() < (isNight ? 0.72 : isDesert ? 0.48 : 0.12)) continue;
        const dist = wHalf + 4.4 + cRand() * (isNaturalRoad ? 38 : 12);
        const wx = sT.wx + sT.rightX * (side * dist);
        const wz = sT.wz + sT.rightZ * (side * dist);
        if (minDistToTrackNet(wx, wz) < wHalf + 3.6 || isNearAnyPlazaNet(wx, wz, 6.5)) continue;
        if (!isNight && !isEifel && !isDesert && wx < net.minX - 80) continue;

        const sc = (0.85 + cRand() * 0.65) * (isSakura ? 1.12 : 1.05);
        const rotX = (cRand() - 0.5) * 0.06;
        const rotY = cRand() * Math.PI * 2;
        const rotZ = (cRand() - 0.5) * 0.06;
        const sy = sc * (0.92 + cRand() * 0.28);
        const kindRoll = cRand();
        const shadeRoll = cRand();
        let kind = "broadleaf";
        if (isWinter || (isEifel && kindRoll < 0.44) || (isSakura && dist > wHalf + 18 && kindRoll < 0.36)) {
          kind = "conifer";
        } else if (isDesert) {
          kind = "scrub";
        } else if (isSakura && kindRoll < 0.22) {
          kind = "accent";
        }
        chunkRec.trees.push({ d: i, side, dist, wx, wz, sc, sy, rotX, rotY, rotZ, kind, shadeRoll });
        // Physical wooden tree trunk base (matched to flared bark trunk, never wide leafy canopy!)
        const trunkR = Math.max(0.45, 0.50 * sc);
        addCircle(wx, wz, trunkR, "tree_trunk", COLLIDER_CAT.SOLID_STATIC, 0.15, 0.34, false);
      }
    }
  }

  // 12. Solid Steel Streetlamps & Overhead Highway Sign Gantries
  const lampStep = isNaturalRoad ? 64 : 30;
  const lampLat = t.id === "drift_arena" ? wHalf + 4.8 : wHalf + 1.45;
  for (let i = 20; i < L; i += lampStep) {
    if (inTunnelNet(i) || onBridgeNet(i)) continue;
    const sL = sampleNet(i);
    for (const side of [-1, 1]) {
      if (inPlazaThroatNet(i, side)) continue;
      const px = sL.wx + sL.rightX * (side * lampLat);
      const pz = sL.wz + sL.rightZ * (side * lampLat);
      if (minDistToTrackNet(px, pz) < wHalf + 1.0 || isNearAnyPlazaNet(px, pz, 2.5)) continue;
      sceneryPlan.streetlamps.push({ d: i, side, lat: side * lampLat, wx: px, wz: pz, yaw: sL.yaw });
      addCircle(px, pz, 0.26, "streetlamp_pole", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.26, true);
    }
  }
  const gantryStart = isNight ? 260 : 540;
  const gantryStep = isNight ? 280 : 580;
  for (let i = gantryStart; i < L; i += gantryStep) {
    if (inTunnelNet(i) || inPlazaThroatNet(i, 0)) continue;
    const sG = sampleNet(i);
    const rhG = Math.max(rHalf, sG.roadHalf);
    if (isNearAnyPlazaNet(sG.wx, sG.wz, rhG + 3.0)) continue;
    sceneryPlan.highwayGantries.push({ d: i, yaw: sG.yaw, rh: rhG });
    for (const side of [-1, 1]) {
      const px = sG.wx + sG.rightX * (side * (rhG + 2.2));
      const pz = sG.wz + sG.rightZ * (side * (rhG + 2.2));
      addObb(px, pz, sG.yaw, 0.28, 0.28, "gantry_pillar", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.26, true);
    }
  }

  // 13. Parked Paddock Vehicles (safety trucks & sedans)
  const paddockSpecs = [
    [42, -1, "truck"],
    [68, 1, "sedan"],
    [720, -1, "truck"],
    [1380, -1, "sedan"],
  ];
  for (let pi = 0; pi < paddockSpecs.length; pi++) {
    const dSpot = paddockSpecs[pi][0];
    const side = paddockSpecs[pi][1];
    const kind = paddockSpecs[pi][2];
    if (dSpot < L && !inPlazaThroatNet(dSpot, side)) {
      const sp = pointNet(dSpot, side * (wHalf + 3.2));
      if (minDistToTrackNet(sp.wx, sp.wz) >= wHalf + 2.4 && !isNearAnyPlazaNet(sp.wx, sp.wz, 4.5)) {
        const vehYaw = sp.yaw + side * 0.18;
        sceneryPlan.paddockVehicles.push({ d: dSpot, side, kind, wx: sp.wx, wz: sp.wz, yaw: vehYaw, rotY: -vehYaw });
        const hx = kind === "truck" ? 1.22 : 1.00;
        const hz = kind === "truck" ? 3.05 : 2.32;
        addObb(sp.wx, sp.wz, vehYaw, hx, hz, "parked_vehicle", COLLIDER_CAT.SOLID_STATIC, 0.16, 0.30, false);
      }
    }
  }

  net.colliders = colliders;
  net.triggerZones = triggerZones;
  net.colliderGrid = colliderGrid;
  net.colliderCellSize = C_CELL;
  net.sceneryPlan = sceneryPlan;
}

const _queryVisitedStamp = new Int32Array(4096);
let _queryStampSeq = 1;

export function queryColliderGrid(net, minX, minZ, maxX, maxZ, outIds) {
  outIds.length = 0;
  if (!net || !net.colliderGrid || !net.colliders || !net.colliders.length) return 0;
  const cell = net.colliderCellSize || 20;
  const gx0 = Math.floor(minX / cell);
  const gx1 = Math.floor(maxX / cell);
  const gz0 = Math.floor(minZ / cell);
  const gz1 = Math.floor(maxZ / cell);
  _queryStampSeq = (_queryStampSeq + 1) & 0x3fffffff;
  if (_queryStampSeq === 0) {
    _queryVisitedStamp.fill(0);
    _queryStampSeq = 1;
  }
  const stamp = _queryStampSeq;
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const bucket = net.colliderGrid.get(gx + "," + gz);
      if (!bucket) continue;
      for (let k = 0; k < bucket.length; k++) {
        const id = bucket[k];
        if (id < _queryVisitedStamp.length) {
          if (_queryVisitedStamp[id] === stamp) continue;
          _queryVisitedStamp[id] = stamp;
        } else if (outIds.indexOf(id) >= 0) {
          continue;
        }
        outIds.push(id);
      }
    }
  }
  return outIds.length;
}

const _satRes = { hit: false, pen: 0, nx: 0, nz: 0, px: 0, pz: 0 };
const _candBuf = [];

function testObbVsCircle(cx, cz, ux, uz, vx, vz, hx, hz, ox, oz, r, out) {
  const dx = ox - cx;
  const dz = oz - cz;
  const localU = dx * ux + dz * uz;
  const localV = dx * vx + dz * vz;
  const clampedU = clamp(localU, -hx, hx);
  const clampedV = clamp(localV, -hz, hz);
  const closeX = cx + ux * clampedU + vx * clampedV;
  const closeZ = cz + uz * clampedU + vz * clampedV;
  const diffX = closeX - ox;
  const diffZ = closeZ - oz;
  const distSq = diffX * diffX + diffZ * diffZ;
  if (distSq >= r * r) {
    out.hit = false;
    return false;
  }
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    out.hit = true;
    out.pen = r - dist;
    out.nx = diffX / dist;
    out.nz = diffZ / dist;
    out.px = closeX;
    out.pz = closeZ;
    return true;
  }
  // Circle center is inside OBB: push out along shallowest local axis
  const penU = hx - Math.abs(localU) + r;
  const penV = hz - Math.abs(localV) + r;
  out.hit = true;
  if (penU < penV) {
    const s = localU >= 0 ? -1 : 1;
    out.pen = penU;
    out.nx = ux * s;
    out.nz = uz * s;
  } else {
    const s = localV >= 0 ? -1 : 1;
    out.pen = penV;
    out.nx = vx * s;
    out.nz = vz * s;
  }
  out.px = ox;
  out.pz = oz;
  return true;
}

function testObbVsObb(ax, az, aux, auz, avx, avz, ahx, ahz, bx, bz, bux, buz, bvx, bvz, bhx, bhz, out) {
  const dx = ax - bx;
  const dz = az - bz;
  let minPen = Infinity;
  let bestNx = 1;
  let bestNz = 0;

  // Test all 4 separating axes: A.u, A.v, B.u, B.v
  for (let axisIdx = 0; axisIdx < 4; axisIdx++) {
    let lx, lz;
    if (axisIdx === 0) {
      lx = aux;
      lz = auz;
    } else if (axisIdx === 1) {
      lx = avx;
      lz = avz;
    } else if (axisIdx === 2) {
      lx = bux;
      lz = buz;
    } else {
      lx = bvx;
      lz = bvz;
    }
    const dist = dx * lx + dz * lz;
    const radA = ahx * Math.abs(aux * lx + auz * lz) + ahz * Math.abs(avx * lx + avz * lz);
    const radB = bhx * Math.abs(bux * lx + buz * lz) + bhz * Math.abs(bvx * lx + bvz * lz);
    const pen = radA + radB - Math.abs(dist);
    if (pen <= 0) {
      out.hit = false;
      return false;
    }
    if (pen < minPen) {
      minPen = pen;
      const s = dist >= 0 ? 1 : -1;
      bestNx = lx * s;
      bestNz = lz * s;
    }
  }

  out.hit = true;
  out.pen = minPen;
  out.nx = bestNx;
  out.nz = bestNz;
  // Approximate contact point on A's extreme support along -normal
  const sU = -(bestNx * aux + bestNz * auz) >= 0 ? 1 : -1;
  const sV = -(bestNx * avx + bestNz * avz) >= 0 ? 1 : -1;
  out.px = ax + aux * (sU * ahx) + avx * (sV * ahz);
  out.pz = az + auz * (sU * ahx) + avz * (sV * ahz);
  return true;
}

function resolveStaticImpulse(c, mass, Iz, nx, nz, px, pz, pen, e, mu, cat, kind, colId) {
  const cid = colId !== undefined ? colId : -1;
  if (cat === COLLIDER_CAT.LIGHTWEIGHT_PROP) {
    // Knockable lightweight sign/flag: scrub speed once per hit + preserve SOLID_STATIC lastContact!
    if (cid >= 0 && c._lastPropColId === cid && (c._propCooldown || 0) > 0) return;
    c._lastPropColId = cid;
    c._propCooldown = 0.65;
    c.vx *= 0.97;
    c.vz *= 0.97;
    c.collided = Math.max(c.collided || 0, 0.20);
    c.sparkPower = Math.max(c.sparkPower || 0, 0.25);
    c._propHitCount = (c._propHitCount || 0) + 1;
    c.lastPropContact = { wx: px, wz: pz, cat, kind, colId: cid };
    if (!(c.lastContact && c.lastContact.cat === COLLIDER_CAT.SOLID_STATIC && (c.contactTimer || 0) > 0.05)) {
      c.lastContact = { wx: px, wz: pz, nx, nz, cat, kind, impact: 0.20, colId: cid };
      c.contactTimer = 0.18;
    }
    return;
  }

  // Position correction with 0.004m slop to prevent resting-contact jitter
  const corr = Math.max(0, pen - 0.004);
  if (corr > 0) {
    c.wx += nx * corr;
    c.wz += nz * corr;
  }

  const rx = px - c.wx;
  const rz = pz - c.wz;
  const omega = c.yawRate || 0;
  // Contact point velocity in Three.js XZ frame: v_r = (-omega * rz, +omega * rx)
  const vcx = (c.vx || 0) - omega * rz;
  const vcz = (c.vz || 0) + omega * rx;
  const vn = vcx * nx + vcz * nz;

  const rightX = Math.cos(c.psi);
  const rightZ = Math.sin(c.psi);
  const sideDot = -(nx * rightX + nz * rightZ);
  c.sparkSide = sideDot >= 0 ? 1 : -1;

  if (vn < 0) {
    const closing = -vn;
    const rCrossN = rx * nz - rz * nx;
    const invMass = 1 / Math.max(500, mass);
    const invIz = 1 / Math.max(400, Iz);
    const denom = invMass + rCrossN * rCrossN * invIz;
    const restit = closing < 2.2 ? 0 : e;
    const jn = ((1 + restit) * closing) / Math.max(1e-6, denom);

    c.vx += nx * jn * invMass;
    c.vz += nz * jn * invMass;
    const dOmegaN = clamp(rCrossN * jn * invIz, -1.25, 1.25);
    c.yawRate = clamp((c.yawRate || 0) + dOmegaN, -3.4, 3.4);

    // Tangential Coulomb scraping friction (smooth glancing wall slides!)
    const tx = -nz;
    const tz = nx;
    const vt = vcx * tx + vcz * tz;
    if (Math.abs(vt) > 0.05) {
      const rCrossT = rx * tz - rz * tx;
      const denomT = invMass + rCrossT * rCrossT * invIz;
      let jt = -vt / Math.max(1e-6, denomT);
      const maxJt = mu * jn;
      jt = clamp(jt, -maxJt, maxJt);
      c.vx += tx * jt * invMass;
      c.vz += tz * jt * invMass;
      const dOmegaT = clamp(rCrossT * jt * invIz, -0.45, 0.45);
      c.yawRate = clamp((c.yawRate || 0) + dOmegaT, -3.4, 3.4);
    }

    // Damp extreme residual spin on heavy hits so impacts feel weighty & controllable
    if (closing > 4.0) {
      c.yawRate *= 0.72;
    }

    const impact = clamp(closing / 16.0, 0.14, 1.0);
    if (closing > 1.2) {
      c.collided = Math.max(c.collided || 0, impact);
    }
    if (Math.hypot(vcx, vcz) > 8.0 && closing > 0.9) {
      c.sparkPower = Math.max(c.sparkPower || 0, clamp(0.32 + closing * 0.06, 0.32, 1.0));
    }
    c.lastContact = { wx: px, wz: pz, nx, nz, cat, kind, impact, colId: cid };
    c.contactTimer = 0.18;
  } else if (corr > 0.01) {
    // Resting contact against solid surface
    c.lastContact = { wx: px, wz: pz, nx, nz, cat, kind, impact: 0.05, colId: cid };
    c.contactTimer = 0.12;
  }
}

// Hydrate TRACKS object with live compiled spline methods & exact lengths!
export const TRACKS = {};
for (const key of Object.keys(TRACK_DEFS)) {
  const def = TRACK_DEFS[key];
  const net = compileTrackNetwork(def);
  TRACKS[key] = {
    ...def,
    length: net.length,
    bridges: net.bridges,
    tunnels: net.tunnels,
    vistas: net.vistas,
    driftZones: net.driftZones,
    plazas: net.plazas,
    bend(d) {
      const s = sampleTrackWorld(key, d);
      return (s.curv * net.length) / (Math.PI * 2);
    },
    elev(d) {
      return sampleTrackWorld(key, d).elev;
    },
    bank(d) {
      return sampleTrackWorld(key, d).bank;
    },
    roadHalfAt(d) {
      return sampleTrackWorld(key, d).roadHalf;
    },
  };
}

export const TRACK_LIST = Object.values(TRACKS);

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

export function getTyre(index) {
  return TYRES[mod(index, TYRES.length)];
}

export function getBooster(index) {
  return BOOSTERS[mod(index, BOOSTERS.length)];
}

export function getLevel(levelId) {
  const n = Math.max(1, Math.min(LEVELS.length, Math.round(Number(levelId) || 3)));
  return LEVELS[n - 1];
}

export function sampleTrackWorld(trackOrId, d) {
  const net = compileTrackNetwork(trackOrId);
  const L = net.length;
  const u = mod(d, L);
  const i = Math.floor(u);
  const f = u - i;
  const i2 = (i + 1) % L;
  const wx = net.ptsX[i] + (net.ptsX[i2] - net.ptsX[i]) * f;
  const wz = net.ptsZ[i] + (net.ptsZ[i2] - net.ptsZ[i]) * f;
  const elev = net.elevs[i] + (net.elevs[i2] - net.elevs[i]) * f;
  const roadHalf = net.roadHalfs[i] + (net.roadHalfs[i2] - net.roadHalfs[i]) * f;
  const yaw = net.yaws[i] + wrapAngle(net.yaws[i2] - net.yaws[i]) * f;
  const curv = net.curvs[i] + (net.curvs[i2] - net.curvs[i]) * f;
  const bank = net.banks[i] + (net.banks[i2] - net.banks[i]) * f;
  const fwdX = Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = Math.sin(yaw);
  return { d: u, wx, wz, elev, roadHalf, yaw, curv, bank, fwdX, fwdZ, rightX, rightZ };
}

export function roadHalfAt(trackOrId, d) {
  return sampleTrackWorld(trackOrId, d).roadHalf;
}

export function isInPlaza(trackOrId, wx, wz) {
  const net = compileTrackNetwork(trackOrId);
  for (let i = 0; i < net.plazas.length; i++) {
    const pl = net.plazas[i];
    const dx = wx - pl.cx;
    const dz = wz - pl.cz;
    // Transform into plaza local coordinates (localX along road right, localZ along road forward)
    const lx = dx * pl.cosA + dz * pl.sinA;
    const lz = -dx * pl.sinA + dz * pl.cosA;
    if (Math.abs(lx) <= pl.rx && Math.abs(lz) <= pl.rz) {
      return pl;
    }
  }
  return null;
}

function inWrapRange(dMod, startD, endD) {
  if (startD <= endD) return dMod >= startD && dMod <= endD;
  return dMod >= startD || dMod <= endD;
}

export function inPlazaThroat(trackOrId, d, side = 0) {
  const net = compileTrackNetwork(trackOrId);
  const dm = mod(d, net.length);
  for (let i = 0; i < net.plazas.length; i++) {
    const pl = net.plazas[i];
    if (side !== 0 && Math.sign(side) !== pl.side) continue;
    if (inWrapRange(dm, pl.throatStartD, pl.throatEndD)) return pl;
  }
  return null;
}

export function driftZoneAt(trackOrId, d) {
  const net = compileTrackNetwork(trackOrId);
  const dm = mod(d, net.length);
  for (let i = 0; i < net.driftZones.length; i++) {
    const dz = net.driftZones[i];
    if (inWrapRange(dm, dz.startD, dz.endD)) return dz;
  }
  return null;
}

export function projectWorldToTrack(trackOrId, wx, wz, hintD = null) {
  const net = compileTrackNetwork(trackOrId);
  const L = net.length;
  let bestIdx = 0;
  let bestD2 = Infinity;

  if (typeof hintD === "number" && Number.isFinite(hintD)) {
    const center = Math.floor(mod(hintD, L));
    for (let off = -28; off <= 28; off += 2) {
      const idx = (center + off + L) % L;
      const dx = wx - net.ptsX[idx];
      const dz = wz - net.ptsZ[idx];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = idx;
      }
    }
  }

  // If hint wasn't close enough (or absent), use O(1) spatial grid hash
  if (bestD2 > 1800) {
    const gx = Math.floor(wx / net.cellSize);
    const gz = Math.floor(wz / net.cellSize);
    const bucket = net.gridMap.get(gx + "," + gz);
    if (bucket) {
      for (let k = 0; k < bucket.length; k++) {
        const idx = bucket[k];
        const dx = wx - net.ptsX[idx];
        const dz = wz - net.ptsZ[idx];
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = idx;
        }
      }
    }
  }

  // Fallback full coarse scan if way out in deep off-road wilderness
  if (bestD2 > 3600) {
    for (let i = 0; i < L; i += 6) {
      const dx = wx - net.ptsX[i];
      const dz = wz - net.ptsZ[i];
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
  }

  // Fine local refinement around bestIdx (±3m at 1m resolution + sub-meter projection)
  let fineIdx = bestIdx;
  for (let off = -3; off <= 3; off++) {
    const idx = (bestIdx + off + L) % L;
    const dx = wx - net.ptsX[idx];
    const dz = wz - net.ptsZ[idx];
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      fineIdx = idx;
    }
  }

  const yaw = net.yaws[fineIdx];
  const fwdX = Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = Math.sin(yaw);
  const rx = wx - net.ptsX[fineIdx];
  const rz = wz - net.ptsZ[fineIdx];
  const along = clamp(rx * fwdX + rz * fwdZ, -0.95, 0.95);
  const dMod = mod(fineIdx + along, L);
  const s = sampleTrackWorld(net, dMod);
  const ddx = wx - s.wx;
  const ddz = wz - s.wz;
  const latX = ddx * s.rightX + ddz * s.rightZ;
  const plaza = isInPlaza(net, wx, wz);

  return {
    d: dMod,
    x: latX,
    elev: plaza ? plaza.elev : s.elev,
    yaw: s.yaw,
    bank: plaza ? 0 : s.bank,
    curv: s.curv,
    roadHalf: s.roadHalf,
    fwdX: s.fwdX,
    fwdZ: s.fwdZ,
    rightX: s.rightX,
    rightZ: s.rightZ,
    distSq: ddx * ddx + ddz * ddz,
    plaza,
  };
}

export function inTunnel(trackOrId, d) {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  if (!t.tunnels || !t.tunnels.length) return false;
  const dm = mod(d, t.length);
  for (let i = 0; i < t.tunnels.length; i++) {
    if (dm >= t.tunnels[i][0] && dm <= t.tunnels[i][1]) return true;
  }
  return false;
}

export function onBridge(trackOrId, d) {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  if (!t.bridges || !t.bridges.length) return false;
  const dm = mod(d, t.length);
  for (let i = 0; i < t.bridges.length; i++) {
    if (dm >= t.bridges[i][0] && dm <= t.bridges[i][1]) return true;
  }
  return false;
}

export function hasGuardrail(trackOrId, d, side = 0) {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  // Open guardrail cleanly across any connected Drift Plaza throat so players drive freely in & out!
  if (inPlazaThroat(t, d, side)) return false;
  if (t.urbanWalls) return true;
  if (inTunnel(t, d) || onBridge(t, d)) return true;
  const dm = mod(d, t.length);
  if (dm < 68 || dm > t.length - 44) return true;
  const s = sampleTrackWorld(t, dm);
  if (Math.abs(s.curv) > 0.0085) {
    const outSide = s.curv > 0 ? -1 : 1;
    if (side === 0 || Math.sign(side) === outSide) return true;
  }
  return false;
}

export function surfaceAt(trackOrId, d, x, weather = "clear") {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  const s = sampleTrackWorld(t, d);
  const wx = s.wx + s.rightX * x;
  const wz = s.wz + s.rightZ * x;
  return surfaceAtWorld(t, wx, wz, weather, { d: s.d, x, roadHalf: s.roadHalf, curv: s.curv, plaza: isInPlaza(t, wx, wz) });
}

export function surfaceAtWorld(trackOrId, wx, wz, weather = "clear", projOverride = null) {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  const w = normalizeWeather(weather);
  const proj = projOverride || projectWorldToTrack(t, wx, wz);
  const sheltered = inTunnel(t, proj.d);

  if (proj.plaza) {
    if (!sheltered && w === "rain") return "wet";
    if (!sheltered && w === "snow" && t.season === "winter-snow") return "snow";
    return "asphalt";
  }

  const absX = Math.abs(proj.x);
  const rHalf = proj.roadHalf || t.roadHalf;
  if (absX <= rHalf) {
    if (!sheltered && w === "rain") return "wet";
    if (!sheltered && w === "snow" && t.season === "winter-snow") return "snow";
    if (absX >= rHalf - 0.65 && Math.abs(proj.curv || 0) > 0.004) return "curb";
    return "asphalt";
  }
  if (absX <= rHalf + 3.6) {
    if (!sheltered && (w === "snow" || t.season === "winter-snow")) return "snow";
    if (t.offroadSurface === "sand") return "sand";
    return "gravel";
  }
  if (!sheltered && w === "snow") return "snow";
  return t.offroadSurface || "grass";
}

export function sanitizeDriverName(raw) {
  const clean = String(raw || "")
    .replace(/<[^>]*>/g, "")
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
      tyre: 0,
      pattern: 0,
      engineStage: 0,
      turboStage: 0,
      weightStage: 0,
      aeroKit: 0,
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
    tyre: mod(src.tyre ?? 0, TYRES.length),
    pattern: mod(src.pattern ?? 0, LIVERY_PATTERNS.length),
    engineStage: clamp(Math.round(Number(src.engineStage) || 0), 0, 2),
    turboStage: clamp(Math.round(Number(src.turboStage) || 0), 0, 2),
    weightStage: clamp(Math.round(Number(src.weightStage) || 0), 0, 2),
    aeroKit: src.aeroKit ? 1 : 0,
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
    c.tyre,
    c.pattern,
    c.engineStage,
    c.turboStage,
    c.weightStage,
    c.aeroKit,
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
    tyre: parts[10] ?? 0,
    pattern: parts[11] ?? 0,
    engineStage: parts[12] ?? 0,
    turboStage: parts[13] ?? 0,
    weightStage: parts[14] ?? 0,
    aeroKit: parts[15] ?? 0,
  });
}

export function computeCarStats(cfgRaw) {
  const cfg = normalizeCarConfig(cfgRaw);
  const veh = getVehicle(cfg.model);
  const wing = WINGS[cfg.wing];
  const tune = TUNES[cfg.tune];
  const wheel = WHEEL_STYLES[cfg.wheel];
  const tyre = TYRES[cfg.tyre];
  const stance = STANCES[cfg.stance];
  const booster = BOOSTERS[cfg.booster];

  const engTop = cfg.engineStage * 2.1;
  const engAccel = 1 + cfg.engineStage * 0.045;
  const turboTop = cfg.turboStage * 1.6;
  const turboAccel = 1 + cfg.turboStage * 0.055;
  const weightScale = 1 - cfg.weightStage * 0.055;
  const weightAccel = 1 + cfg.weightStage * 0.045;
  const weightGrip = 1 + cfg.weightStage * 0.032;
  const aeroGrip = cfg.aeroKit ? 1.035 : 1.0;
  const aeroDragBonus = cfg.aeroKit ? -0.4 : 0;

  const massKg = Math.round(veh.massKg * weightScale);
  const topSpeed = veh.topSpeed + wing.topDelta + tune.topDelta + wheel.topDelta + engTop + turboTop + aeroDragBonus;
  const boostTopSpeed = topSpeed + (veh.boostTopSpeed - veh.topSpeed) + booster.topBonus;
  const accel = veh.accel * tune.accelMult * wheel.accelMult * engAccel * turboAccel * weightAccel;
  const brakeForce = veh.brakeForce * tune.brakeMult * (1 + cfg.weightStage * 0.03);
  const gripMult = veh.turnGain * wing.gripMult * tune.gripMult * wheel.gripMult * tyre.dryGrip * weightGrip * aeroGrip;
  const offroadScore = Math.round(clamp(veh.offroadCap * tyre.offroadGrip * stance.offroadBonus * 66, 42, 99));
  const speedScore = Math.round(clamp((topSpeed - 76) * 3.4, 58, 99));
  const gripScore = Math.round(clamp(gripMult * 68, 55, 99));
  const accelScore = Math.round(clamp((accel - 26) * 4.4, 58, 99));
  const brakeScore = Math.round(clamp((brakeForce - 34) * 3.8, 56, 99));
  const pi = Math.round(clamp(420 + speedScore * 1.9 + accelScore * 1.9 + gripScore * 1.7 + brakeScore * 0.8, 500, 999));
  const piClass = pi >= 940 ? "X" : pi >= 875 ? "S2" : pi >= 800 ? "S1" : pi >= 710 ? "A" : "B";

  return {
    cfg,
    veh,
    wheel,
    tyre,
    stance,
    booster,
    massKg,
    topSpeed,
    boostTopSpeed,
    accel,
    brakeForce,
    gripMult,
    gearSpeeds: veh.gearSpeeds,
    speedScore,
    gripScore,
    accelScore,
    brakeScore,
    offroadScore,
    pi,
    piClass,
  };
}

export function finishDistance(trackId = "nurburgring", lapsOverride = 0) {
  const t = getTrack(trackId);
  const laps = lapsOverride >= 1 && lapsOverride <= 10 ? lapsOverride : t.laps;
  return t.length * laps;
}

export function placeCarOnTrack(c, trackOrId, d = 0, x = 0, headingOffset = 0) {
  const s = sampleTrackWorld(trackOrId, d);
  c.d = d;
  c.x = x;
  c.wx = s.wx + s.rightX * x;
  c.wz = s.wz + s.rightZ * x;
  c.wy = s.elev;
  c.psi = wrapAngle(s.yaw + headingOffset);
  const fwdX = Math.sin(c.psi);
  const fwdZ = -Math.cos(c.psi);
  const rightX = Math.cos(c.psi);
  const rightZ = Math.sin(c.psi);
  const vL = Number(c.v) || 0;
  const vLat = Number(c.dx) || 0;
  c.vx = fwdX * vL + rightX * vLat;
  c.vz = fwdZ * vL + rightZ * vLat;
  c.vLong = vL;
  c.vLat = vLat;
  c.prevWx = c.wx;
  c.prevWz = c.wz;
  c.prevPsi = c.psi;
  c.prevD = c.d;
  c.prevX = c.x;
  c.prevYaw = headingOffset;
  c._worldTrackId = typeof trackOrId === "string" ? trackOrId : (trackOrId && trackOrId.id) || "nurburgring";
  c._worldInit = true;
  return c;
}

export function grid(id, bot = false, liveryOrCfg = id % LIVERIES.length, trackId = null) {
  const cfg = normalizeCarConfig(liveryOrCfg);
  const d0 = -(id >> 1) * 9.0 - (id % 2 ? 2.5 : 0);
  const x0 = id % 2 ? 3.2 : -3.2;
  const c = {
    id,
    bot,
    traffic: false,
    livery: cfg.paint,
    cfg,
    d: d0,
    x: x0,
    wx: x0,
    wz: -d0,
    wy: 0,
    psi: 0,
    vx: 0,
    vz: 0,
    vLong: 0,
    vLat: 0,
    prevWx: x0,
    prevWz: -d0,
    prevPsi: 0,
    prevD: d0,
    prevX: x0,
    prevYaw: 0,
    prevPitch: 0,
    prevRoll: 0,
    renderAlpha: 1,
    v: 0,
    dx: 0,
    yawOffset: 0,
    yawRate: 0,
    alphaF: 0,
    alphaR: 0,
    aLong: 0,
    aLat: 0,
    steerSmooth: 0,
    steerAngle: 0,
    driftAngle: 0,
    drifting: false,
    driftDuration: 0,
    driftScore: 0,
    driftChain: 1,
    activeDriftZone: null,
    driftZoneScore: 0,
    inPlaza: null,
    brakeTapTimer: 0,
    reverseHold: 0,
    reversing: false,
    absActive: false,
    tcsActive: false,
    satActive: false,
    susp: [0, 0, 0, 0],
    suspVel: [0, 0, 0, 0],
    wheelLoad: [3200, 3200, 3200, 3200],
    wheelSlip: [0, 0, 0, 0],
    wheelSpin: [0, 0, 0, 0],
    dirtness: 0,
    wetness: 0,
    inTunnel: false,
    sparkSide: 0,
    sparkPower: 0,
    wipeout: 0,
    wipeoutDir: 1,
    justTakedown: 0,
    takedownDir: 1,
    perfectShift: 0,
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
    nextCp: 0,
    cpCount: 0,
    lastCpTime: 0,
    cpMissed: false,
    stuckTimer: 0,
    time: 0,
    lastContact: null,
    _broadCandidates: 0,
    _physStepMs: 0,
    _propHitCount: 0,
    _worldInit: false,
    _worldTrackId: "",
  };
  if (trackId) placeCarOnTrack(c, trackId, d0, x0, 0);
  return c;
}

export function spawnTrafficCars(trackId = "nurburgring", count = 6) {
  const track = getTrack(trackId);
  const res = [];
  for (let i = 0; i < count; i++) {
    const d0 = 140 + (i * track.length) / count;
    const rH = roadHalfAt(track, d0);
    const lane = i % 2 === 0 ? rH - 2.6 : -(rH - 2.6);
    const tr = grid(100 + i, true, { model: 1, paint: (i + 4) % LIVERIES.length });
    tr.traffic = true;
    tr.laneX = lane;
    tr.v = 26;
    tr.gear = 3;
    tr.rpm = 0.42;
    placeCarOnTrack(tr, track, d0, lane, 0);
    res.push(tr);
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

function evaluateTorqueCurve(rpmNorm, isElectric) {
  const r = clamp(rpmNorm, 0.14, 1.0);
  if (isElectric) {
    return 1.32 - 0.18 * Math.pow(r, 1.6);
  }
  const bell = 1.0 - 0.34 * Math.pow((r - 0.72) / 0.72, 2);
  return 0.92 + 0.42 * bell;
}

function pacejkaLat(alpha, B, C, E) {
  const x = B * alpha;
  return Math.sin(C * Math.atan(x - E * (x - Math.atan(x))));
}

function updateCheckpoints(c, track, time, totalLaps, finish, freeRoam, sprintFinishD) {
  if (c.traffic) return;
  if (freeRoam) return;

  if (sprintFinishD > 0) {
    const gateStep = sprintFinishD / CHECKPOINTS_PER_LAP;
    const expectedD = (c.nextCp + 1) * gateStep;
    const gateHalf = Math.max(track.roadHalf * 2.8, 24.0);
    if (c.d >= expectedD && c.nextCp < CHECKPOINTS_PER_LAP) {
      if (Math.abs(c.x) <= gateHalf) {
        c.nextCp += 1;
        c.cpCount = (c.cpCount || 0) + 1;
        c.lastCpTime = time;
        c.cpMissed = false;
      } else {
        c.cpMissed = true;
      }
    }
    if (c.d >= sprintFinishD && c.nextCp >= CHECKPOINTS_PER_LAP - 1) {
      c.d = sprintFinishD;
      c.time = time;
      c.lastLap = time;
      c.bestLap = time;
    }
    return;
  }

  const lapBase = (c.lap - 1) * track.length;
  const gateHalf = Math.max(track.roadHalf * 2.8, 24.0);
  if (c.nextCp < CHECKPOINTS_PER_LAP - 1) {
    const cpTargetD = lapBase + ((c.nextCp + 1) / CHECKPOINTS_PER_LAP) * track.length;
    if (c.d >= cpTargetD) {
      if (Math.abs(c.x) <= gateHalf) {
        c.nextCp += 1;
        c.cpCount = (c.cpCount || 0) + 1;
        c.lastCpTime = time;
        c.cpMissed = false;
      } else {
        c.cpMissed = true;
      }
    }
  }

  if (c.d >= c.lap * track.length) {
    if (c.nextCp >= CHECKPOINTS_PER_LAP - 1 || c.bot) {
      c.cpCount = (c.cpCount || 0) + 1;
      c.lastCpTime = time;
      c.cpMissed = false;
      if (c.lap < totalLaps) {
        const lapDuration = time - (c.lapStart || 0);
        c.lastLap = lapDuration;
        c.bestLap = c.bestLap ? Math.min(c.bestLap, lapDuration) : lapDuration;
        c.lapStart = time;
        c.lap += 1;
        c.nextCp = 0;
      } else if (c.d >= finish) {
        const finalLap = time - (c.lapStart || 0);
        c.lastLap = finalLap;
        c.bestLap = c.bestLap ? Math.min(c.bestLap, finalLap) : finalLap;
        c.d = finish;
        c.time = time;
      }
    } else {
      c.cpMissed = true;
    }
  }
}

export function stepFixed(cars, inputs, elapsedDt, clockState, trackId = "nurburgring", opts = {}) {
  const MAX_SUBSTEPS = 8;
  clockState.accum = Math.min(FIXED_DT * MAX_SUBSTEPS, (clockState.accum || 0) + Math.max(0, elapsedDt));
  let stepsRun = 0;
  while (clockState.accum >= FIXED_DT && stepsRun < MAX_SUBSTEPS) {
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.prevWx = c.wx;
      c.prevWz = c.wz;
      c.prevPsi = c.psi;
      c.prevD = c.d;
      c.prevX = c.x;
      c.prevYaw = c.yawOffset || 0;
      c.prevPitch = c.pitch || 0;
      c.prevRoll = c.roll || 0;
    }
    clockState.clock += FIXED_DT;
    clockState.accum -= FIXED_DT;
    if (clockState.clock > 0) {
      step(cars, inputs, FIXED_DT, clockState.clock, trackId, opts);
    }
    stepsRun += 1;
  }
  const alpha = clamp((clockState.accum || 0) / FIXED_DT, 0, 1);
  for (let i = 0; i < cars.length; i++) {
    cars[i].renderAlpha = alpha;
  }
  return stepsRun;
}

export function step(cars, inputs, dt, time, trackId = "nurburgring", opts = {}) {
  const track = getTrack(trackId);
  const net = compileTrackNetwork(track);
  const totalLaps = opts.laps >= 1 && opts.laps <= 10 ? opts.laps : track.laps;
  const finish = track.length * totalLaps;
  const freeRoam = !!opts.freeRoam;
  const sprintFinishD = opts.sprint ? Math.round(track.length * 0.94) : 0;
  const levelCfg = getLevel(opts.level || 2);
  const profile = getHandlingProfile(opts.handlingProfile || "simcade");
  const tcsMode = opts.tcs || profile.tcsDefault || "on";
  const absEnabled = opts.abs !== "off";
  const driftAssistOff = opts.driftAssist === "off";
  const steerAssistMode = opts.steerAssist || "normal";
  const manualGear = !!opts.manualGear;
  const autoNitro = !!opts.autoNitro;
  const boostAllowed = opts.boostAllowed !== false;
  const weather = normalizeWeather(opts.weather || "clear");
  const isWetWeather = weather === "rain";

  for (let ci = 0; ci < cars.length; ci++) {
    const c = cars[ci];

    // Lazy world-space initialization if caller spawned car with legacy (d, x, v) fields
    if (!c._worldInit || c._worldTrackId !== track.id) {
      placeCarOnTrack(c, track, c.d || 0, c.x || 0, c.yawOffset || 0);
    }

    c.collided = Math.max(0, (c.collided || 0) - dt * 4);
    c._propCooldown = Math.max(0, (c._propCooldown || 0) - dt);
    if (c._propCooldown <= 0) c.lastPropContact = null;
    c.overrun = Math.max(0, (c.overrun || 0) - dt);
    c.sparkPower = Math.max(0, (c.sparkPower || 0) - dt * 4.2);
    c.justTakedown = Math.max(0, (c.justTakedown || 0) - dt);
    c.perfectShift = Math.max(0, (c.perfectShift || 0) - dt);

    const projPre = projectWorldToTrack(net, c.wx, c.wz, c.d);
    c.inTunnel = inTunnel(track, projPre.d);
    c.inPlaza = projPre.plaza ? projPre.plaza.id : null;

    if (c.time) {
      const spd = Math.hypot(c.vx || 0, c.vz || 0);
      const nextSpd = Math.max(0, spd - 18 * dt);
      const scale = spd > 0.01 ? nextSpd / spd : 0;
      c.vx *= scale;
      c.vz *= scale;
      c.wx += c.vx * dt;
      c.wz += c.vz * dt;
      c.v = nextSpd;
      c.vLong = nextSpd;
      c.vLat = 0;
      c.dx = 0;
      c.d += nextSpd * dt;
      c.braking = false;
      c.reversing = false;
      c.absActive = false;
      c.boost = false;
      c.drafting = false;
      c.drifting = false;
      c.yawRate = 0;
      c.driftAngle = (c.driftAngle || 0) * Math.max(0, 1 - dt * 6);
      c.onCurb = false;
      c.offTrack = false;
      c.slip = 0;
      c.brakeHeat = Math.max(0, (c.brakeHeat || 0) - dt * 0.5);
      continue;
    }

    // Taken-out wipeout spin-out animation state (recovers cleanly after 1.55s!)
    if (c.wipeout > 0) {
      c.wipeout = Math.max(0, c.wipeout - dt);
      const wDir = c.wipeoutDir || 1;
      const spd = Math.max(16, Math.hypot(c.vx || 0, c.vz || 0) - 24 * dt);
      const fwdX = projPre.fwdX;
      const fwdZ = projPre.fwdZ;
      const rightX = projPre.rightX;
      const rightZ = projPre.rightZ;
      c.vx = fwdX * spd + rightX * (wDir * 5.2);
      c.vz = fwdZ * spd + rightZ * (wDir * 5.2);
      c.wx += c.vx * dt;
      c.wz += c.vz * dt;
      c.psi = wrapAngle(c.psi + wDir * 4.2 * dt);
      const projW = projectWorldToTrack(net, c.wx, c.wz, c.d);
      const wLim = hasGuardrail(track, projW.d, Math.sign(projW.x || wDir)) ? track.wallHalf - 1.05 : 78.0;
      if (Math.abs(projW.x) > wLim && !projW.plaza) {
        const clampedX = clamp(projW.x, -wLim, wLim);
        const sW = sampleTrackWorld(net, projW.d);
        c.wx = sW.wx + sW.rightX * clampedX;
        c.wz = sW.wz + sW.rightZ * clampedX;
        c.x = clampedX;
      } else {
        c.x = projW.x;
      }
      c.d += spd * dt;
      c.v = spd;
      c.vLong = spd;
      c.drifting = false;
      c.driftAngle = 0;
      c.boost = false;
      c.braking = true;
      c.reversing = false;
      c.slip = 1.2;
      c.sparkPower = Math.max(c.sparkPower, c.wipeout > 0.55 ? 0.8 : 0.28);
      if (c.wipeout === 0) {
        placeCarOnTrack(c, track, c.d, clamp(c.x, -projW.roadHalf + 1.5, projW.roadHalf - 1.5), 0);
      }
      updateCheckpoints(c, track, time, totalLaps, finish, freeRoam, sprintFinishD);
      continue;
    }

    // Street traffic cruisers glide smoothly along compiled 2D road spline
    if (c.traffic) {
      c.v += (26 - c.v) * Math.min(1, dt * 3);
      c.d += c.v * dt;
      c.x += ((c.laneX ?? 4.5) - c.x) * Math.min(1, dt * 3);
      const sT = sampleTrackWorld(net, c.d);
      c.wx = sT.wx + sT.rightX * c.x;
      c.wz = sT.wz + sT.rightZ * c.x;
      c.wy = sT.elev;
      c.psi = sT.yaw;
      c.vx = sT.fwdX * c.v;
      c.vz = sT.fwdZ * c.v;
      c.vLong = c.v;
      c.vLat = 0;
      c.dx = 0;
      c.braking = false;
      c.reversing = false;
      c.boost = false;
      c.drifting = false;
      c.driftAngle = 0;
      c.yawOffset = 0;
      c.slip = 0;
      c.offTrack = false;
      continue;
    }

    if (!c.wheelLoad) c.wheelLoad = [3200, 3200, 3200, 3200];
    if (!c.wheelSlip) c.wheelSlip = [0, 0, 0, 0];
    if (!c.wheelSpin) c.wheelSpin = [0, 0, 0, 0];
    if (!c.susp) c.susp = [0, 0, 0, 0];
    if (!c.suspVel) c.suspVel = [0, 0, 0, 0];

    const stats = computeCarStats(c.cfg ?? c.livery);
    const veh = stats.veh;
    const tyre = stats.tyre;
    const stance = stats.stance;
    const booster = stats.booster;
    let ctrl = decodeInput(inputs[c.id]);

    if (!c.bot && boostAllowed && autoNitro && ctrl.throttle > 0.85 && !ctrl.brake && c.v > 24 && c.fuel > 12) {
      ctrl.boost = true;
    }
    if (!boostAllowed) ctrl.boost = false;

    // Slipstream drafting check in real world-space proximity
    let drafting = false;
    if ((c.vLong || 0) > 36) {
      for (let oi = 0; oi < cars.length; oi++) {
        const other = cars[oi];
        if (other.id === c.id || other.time || other.traffic) continue;
        const ahead = other.d - c.d;
        if (ahead > 3.5 && ahead < 22 && Math.abs(other.x - c.x) < 2.4) {
          drafting = true;
          break;
        }
      }
    }
    c.drafting = drafting;

    // =========================================================================
    // PHASE 02: 10-LAYER INTELLIGENT RACING AI (STAGGERED 20Hz PLANNING + 120Hz CONTROL)
    // Uses the EXACT SAME 4-wheel Pacejka + Phase 01 collision physics as human players.
    // ZERO speed/grip cheats, ZERO obstacle pass-through, ZERO forward catch-up teleports!
    // =========================================================================
    if (c.bot) {
      const pers = getAiPersonality(c.id);
      if (!c._ai) {
        c._ai = {
          state: "RACE",
          personality: pers.id,
          driverName: pers.name,
          style: pers.style,
          passSide: 0,
          passTimer: 0,
          defendTimer: 0,
          defendX: 0,
          recoverTimer: 0,
          recoverDir: 1,
          errorPhase: c.id * 2.17 + 0.4,
          errorOff: 0,
          planTargetX: 0,
          planDesiredV: 50,
          planBoost: false,
          planMaxCurv: 0,
          smoothSteer: 0,
          smoothThrottle: 0,
          smoothBrake: 0,
          stepTick: c.id,
          totalWedgedSec: 0,
          recoveryCount: 0,
          overtakeCount: 0,
          planMs: 0,
        };
      }
      const ai = c._ai;
      ai.stepTick = (ai.stepTick + 1) & 0x3fffffff;

      const fwdXNow = Math.sin(c.psi);
      const fwdZNow = -Math.cos(c.psi);
      const rightXNow = Math.cos(c.psi);
      const rightZNow = Math.sin(c.psi);
      const vLongNow = (c.vx || 0) * fwdXNow + (c.vz || 0) * fwdZNow;
      const vLatNow = (c.vx || 0) * rightXNow + (c.vz || 0) * rightZNow;
      const speedNow = Math.hypot(vLongNow, vLatNow);
      const headingErrTrack = wrapAngle(c.psi - projPre.yaw);
      const rHalfNow = projPre.roadHalf || track.roadHalf;

      // Layer 9: Physical Reverse-and-Steer Recovery FSM (no instant catch-up teleports!)
      if (time > 2.2) {
        const stalled = speedNow < 2.2 || (Math.abs(headingErrTrack) > 1.88 && speedNow < 11.0);
        if (stalled && ai.state !== "RECOVER_REV") {
          c.stuckTimer = (c.stuckTimer || 0) + dt;
          ai.totalWedgedSec += dt;
        } else if (ai.state === "RECOVER_REV") {
          ai.totalWedgedSec += dt;
        } else {
          c.stuckTimer = Math.max(0, (c.stuckTimer || 0) - dt * 2);
          if (speedNow > 6.5 && Math.abs(headingErrTrack) < 0.85) ai.totalWedgedSec = 0;
        }

        if (c.stuckTimer >= 0.85 && ai.state !== "RECOVER_REV") {
          ai.state = "RECOVER_REV";
          ai.recoverTimer = 1.20;
          ai.recoveryCount += 1;
          c.stuckTimer = 0;
          // Choose reverse steer direction away from contact normal or toward road centerline
          if (c.lastContact) {
            const sideNorm = c.lastContact.nx * projPre.rightX + c.lastContact.nz * projPre.rightZ;
            ai.recoverDir = sideNorm >= 0 ? -1 : 1;
          } else {
            ai.recoverDir = projPre.x >= 0 ? 1 : -1;
          }
        }
      }

      // Stationary safety unstuck ONLY if physically wedged > 8.5s after repeated reverse attempts
      // NEVER advances c.d forward or grants catch-up velocity!
      if (ai.totalWedgedSec >= 8.5) {
        ai.totalWedgedSec = 0;
        ai.state = "RACE";
        ai.recoverTimer = 0;
        c.v = 0;
        c.dx = 0;
        c.yawRate = 0;
        const safeX = clamp(projPre.x * 0.35, -(rHalfNow - 2.6), rHalfNow - 2.6);
        placeCarOnTrack(c, track, c.d, safeX, 0);
        continue;
      }

      if (ai.state === "RECOVER_REV") {
        ai.recoverTimer -= dt;
        ctrl.throttle = 0;
        ctrl.brake = 1.0; // Engages real reverse gear (-1) via shared reverse state machine!
        ctrl.boost = false;
        ctrl.handbrake = false;
        ctrl.steer = clamp(ai.recoverDir * 0.85, -1, 1);
        if (ai.recoverTimer <= 0 || (vLongNow < -5.5 && Math.abs(projPre.x) < rHalfNow - 2.0 && Math.abs(headingErrTrack) < 1.05)) {
          ai.state = "RECOVER_FWD";
          ai.recoverTimer = 0.95;
        }
      } else {
        if (ai.state === "RECOVER_FWD") {
          ai.recoverTimer -= dt;
          if (ai.recoverTimer <= 0 || (vLongNow > 10.5 && Math.abs(headingErrTrack) < 0.45)) {
            ai.state = "RACE";
          }
        }

        // Layer 10: Staggered High-Level Planning (20 Hz near player, 10 Hz distant >260m)
        let nearHuman = false;
        for (let hi = 0; hi < cars.length; hi++) {
          if (!cars[hi].bot && !cars[hi].traffic) {
            if (Math.hypot(cars[hi].wx - c.wx, cars[hi].wz - c.wz) < 260) {
              nearHuman = true;
              break;
            }
          }
        }
        const planCadence = nearHuman ? 6 : 12;
        if (ai.stepTick % planCadence === 0 || ai.planStepTick < 0) {
          const planT0 = typeof performance !== "undefined" && performance.now ? performance.now() : 0;
          ai.planStepTick = ai.stepTick;

          // Layer 1 & 2: Route Planning & Dynamic Outside-Inside-Outside Racing-Line Solver
          const sEntry = sampleTrackWorld(net, projPre.d + clamp(36 + speedNow * 0.45, 36, 84));
          const kNow = projPre.curv;
          const kEntry = sEntry.curv;
          const usableHalf = Math.max(3.0, rHalfNow - 2.6);
          let lineX = 0;
          if (Math.abs(kNow) > 0.0028) {
            // Inside apex of turn (right bend curv>0 -> inside is +X; left bend curv<0 -> inside is -X)
            lineX = Math.sign(kNow) * Math.min(usableHalf * 0.58, Math.abs(kNow) * 240 * pers.apexShift);
          } else if (Math.abs(kEntry) > 0.0038) {
            // Swing gently to outside on corner entry before turning into apex
            lineX = -Math.sign(kEntry) * Math.min(usableHalf * 0.42, Math.abs(kEntry) * 180 * pers.apexShift);
          } else {
            lineX = ((c.id % 3) - 1) * 0.85;
          }

          // Natural organic human micro-variation (Beginner/Amateur wander more; Legend holds razor precision)
          ai.errorPhase += 0.05 * (1.2 + levelCfg.errorFreq * 4.0);
          ai.errorOff = Math.sin(ai.errorPhase) * levelCfg.errorAmp * pers.errorScale;
          lineX = clamp(lineX + ai.errorOff, -usableHalf, usableHalf);

          // Layer 3: Local Static-Obstacle & Rival Spatial Awareness
          // Check 3 lateral candidate lanes across 0..42m ahead against BOTH net.colliderGrid and nearby cars!
          const laneCands = [
            lineX,
            clamp(lineX - 3.6, -usableHalf, usableHalf),
            clamp(lineX + 3.6, -usableHalf, usableHalf),
          ];
          const sProbe = sampleTrackWorld(net, projPre.d + 22);
          const pMinX = Math.min(c.wx, sProbe.wx) - rHalfNow - 4;
          const pMaxX = Math.max(c.wx, sProbe.wx) + rHalfNow + 4;
          const pMinZ = Math.min(c.wz, sProbe.wz) - rHalfNow - 4;
          const pMaxZ = Math.max(c.wz, sProbe.wz) + rHalfNow + 4;
          const nObs = queryColliderGrid(net, pMinX, pMinZ, pMaxX, pMaxZ, _candBuf);

          let closestAheadGap = Infinity;
          let closestAheadV = 999;
          let closestAheadX = 0;
          let challengerBehind = null;
          let closestBehindGap = Infinity;

          for (let oi = 0; oi < cars.length; oi++) {
            const other = cars[oi];
            if (other.id === c.id || other.time) continue;
            let dDiff = other.d - c.d;
            if (dDiff < -track.length * 0.5) dDiff += track.length;
            if (dDiff > track.length * 0.5) dDiff -= track.length;
            if (dDiff > 2.0 && dDiff < 44.0) {
              if (Math.abs(other.x - c.x) < 3.4 && dDiff < closestAheadGap) {
                closestAheadGap = dDiff;
                closestAheadV = Math.max(0, other.vLong || other.v || 0);
                closestAheadX = other.x;
              }
            } else if (dDiff < -5.2 && dDiff > -(pers.defendDist + 4)) {
              if (-dDiff < closestBehindGap && (other.vLong || 0) > vLongNow - 1.5) {
                closestBehindGap = -dDiff;
                challengerBehind = other;
              }
            }
          }

          // Score each candidate lane for static obstacle & rival clearance
          let bestLaneX = lineX;
          let bestScore = -1e9;
          for (let li = 0; li < laneCands.length; li++) {
            const candX = laneCands[li];
            let score = -Math.abs(candX - lineX) * 0.35;
            // Static obstacle corridor check along 6..40m ahead
            for (let oi = 0; oi < nObs; oi++) {
              const col = net.colliders[_candBuf[oi]];
              if (!col || col.cat !== COLLIDER_CAT.SOLID_STATIC) continue;
              const colR = col.shape === "circle" ? col.r : Math.max(col.hx, col.hz);
              const dOx = col.wx - c.wx;
              const dOz = col.wz - c.wz;
              const along = dOx * projPre.fwdX + dOz * projPre.fwdZ;
              if (along > 1.5 && along < 42.0) {
                const latCol = (col.wx - projPre.wx) * projPre.rightX + (col.wz - projPre.wz) * projPre.rightZ;
                const clearLat = Math.abs(candX - latCol) - (colR + 1.45);
                if (clearLat < 0) score -= 240 / Math.max(3, along);
              }
            }
            // Nearby car clearance check
            for (let oi = 0; oi < cars.length; oi++) {
              const other = cars[oi];
              if (other.id === c.id || other.time) continue;
              let dDiff = other.d - c.d;
              if (dDiff < -track.length * 0.5) dDiff += track.length;
              if (dDiff > track.length * 0.5) dDiff -= track.length;
              if (dDiff > -2.5 && dDiff < 36.0) {
                const latSep = Math.abs(candX - other.x);
                if (latSep < 2.65) {
                  const closing = Math.max(0, vLongNow - (other.vLong || 0));
                  score -= (65 + closing * 4.5) / Math.max(4, Math.abs(dDiff) + 2);
                }
              }
            }
            if (score > bestScore) {
              bestScore = score;
              bestLaneX = candX;
            }
          }

          // Layer 7: Clean Overtaking State Machine (non-ramming!)
          if (ai.passTimer > 0) ai.passTimer = Math.max(0, ai.passTimer - 0.05);
          if (closestAheadGap < 34.0 && closestAheadV < vLongNow + 4.0) {
            if (ai.passTimer <= 0 && levelCfg.overtakeConf * pers.overtakeBias > 0.25) {
              const roomR = usableHalf - closestAheadX;
              const roomL = closestAheadX + usableHalf;
              ai.passSide = roomR >= roomL ? 1 : -1;
              ai.passTimer = 1.4;
              ai.state = "OVERTAKE";
              ai.overtakeCount += 1;
            }
            const passX = clamp(closestAheadX + ai.passSide * 3.55, -usableHalf, usableHalf);
            if (Math.abs(passX - bestLaneX) < 5.0 || bestScore > -10) {
              bestLaneX = passX;
            }
          } else if (ai.state === "OVERTAKE" && ai.passTimer <= 0) {
            ai.state = "RACE";
          }

          // Layer 8: Fair Single-Move Inside Defensive Positioning (Pro/Expert/Legend)
          if (ai.defendTimer > 0) ai.defendTimer = Math.max(0, ai.defendTimer - 0.05);
          if (
            ai.state === "RACE" &&
            levelCfg.id >= 3 &&
            challengerBehind &&
            Math.abs(kEntry) > 0.0050 &&
            closestAheadGap > 24
          ) {
            if (ai.defendTimer <= 0) {
              ai.defendX = clamp(Math.sign(kEntry) * usableHalf * 0.58, -usableHalf, usableHalf);
              ai.defendTimer = 1.6;
            }
            bestLaneX = ai.defendX;
          }

          // Layer 4: Surface, Weather & Slope-Aware Physics Speed Planning (ZERO grip/speed cheats!)
          const surfAiName = surfaceAtWorld(track, c.wx, c.wz, weather, projPre);
          const surfAi = SURFACE_PHYSICS[surfAiName] || SURFACE_PHYSICS.asphalt;
          const aiSurfGrip =
            surfAiName === "wet"
              ? clamp(surfAi.grip * tyre.wetGrip, 0.66, 1.02)
              : surfAiName === "snow"
                ? clamp(surfAi.grip * Math.min(1.05, tyre.offroadGrip), 0.56, 0.80)
                : surfAi.grip;

          const baseLatConst = surfAiName === "snow" ? 13.8 : surfAiName === "wet" ? 15.8 : 16.8;
          const physLatG =
            (track.grip || 1.08) *
            aiSurfGrip *
            Math.max(1.0, stats.gripMult) *
            baseLatConst *
            ((veh.frontWeightBias || 0.48) > 0.54 ? 0.91 : 1.0);
          const aBrakePhys = (stats.brakeForce * 0.58 * clamp(aiSurfGrip, 0.54, 1.0)) / (levelCfg.brakeMargin * pers.brakeBias);
          const maxStraightV = Math.min(
            boostAllowed ? stats.boostTopSpeed : stats.topSpeed,
            stats.topSpeed * (0.82 + 0.18 * levelCfg.throttleCap) + (boostAllowed && levelCfg.id >= 4 ? 8 : 0),
          );

          let allowedV = maxStraightV;
          let maxCurvNear = Math.abs(kNow);
          const boostLookM = Math.max(84, vLongNow * 1.45);
          const horizon = levelCfg.lookHorizon || 204;
          for (let lk = 0; lk <= horizon; lk += 12) {
            const sLk = lk === 0 ? projPre : sampleTrackWorld(net, projPre.d + lk);
            const kAbs = Math.abs(sLk.curv);
            if (lk <= boostLookM && kAbs > maxCurvNear) maxCurvNear = kAbs;
            if (kAbs > 0.0012) {
              const sLkNext = sampleTrackWorld(net, projPre.d + lk + 6);
              const gradeDown = Math.max(0, (sLk.elev - sLkNext.elev) / 6.0);
              const vCorner = Math.sqrt(physLatG / kAbs) * levelCfg.cornerGripUse * (1 - gradeDown * 0.40);
              const effBrake = Math.max(10, aBrakePhys - gradeDown * 8.5);
              const vEntry = Math.sqrt(vCorner * vCorner + 2 * effBrake * Math.max(0, lk - 12));
              if (vEntry < allowedV) allowedV = vEntry;
            }
          }
          if (Math.abs(projPre.x) > rHalfNow - 1.2) {
            allowedV = Math.min(allowedV, (Math.abs(projPre.x) > rHalfNow + 2.4 ? 21 : 33) * aiSurfGrip + 5);
          }

          // TTC Rear-End Safety Braking (bots NEVER intentionally ram the player from behind!)
          if (closestAheadGap < 18.0 && Math.abs(closestAheadX - bestLaneX) < 2.35) {
            const safeV = Math.max(closestAheadV - 2.0, (closestAheadGap - 5.5) * 1.9 + closestAheadV * 0.65);
            allowedV = Math.min(allowedV, Math.max(6.0, safeV));
          }
          if (ai.state === "RECOVER_FWD") {
            allowedV = Math.min(allowedV, 26);
          }

          ai.planTargetX = bestLaneX;
          ai.planDesiredV = allowedV;
          ai.planMaxCurv = maxCurvNear;
          ai.planBoost =
            boostAllowed &&
            ai.state !== "RECOVER_FWD" &&
            maxCurvNear < 0.0072 &&
            closestAheadGap > 20 &&
            Math.abs(projPre.x) < rHalfNow - 1.8 &&
            vLongNow < allowedV - 0.8 &&
            vLongNow > 32 &&
            c.fuel > (levelCfg.id >= 4 ? 14 : 38) &&
            ((c.id * 3 + levelCfg.id) % 10) / 10 <= levelCfg.boostChance;

          if (planT0 > 0) ai.planMs = performance.now() - planT0;
        }

        // Layers 5 & 6: 120 Hz Steering, Slip Counter-Steer, Throttle & Trail-Braking Control
        const lookDist = clamp(13 + Math.max(0, vLongNow) * 0.30, 13, 40);
        const sLook = sampleTrackWorld(net, projPre.d + lookDist);
        const aimX = sLook.wx + sLook.rightX * ai.planTargetX;
        const aimZ = sLook.wz + sLook.rightZ * ai.planTargetX;
        const desiredHeading = Math.atan2(aimX - c.wx, -(aimZ - c.wz));
        const headingErr = wrapAngle(desiredHeading - c.psi);
        const botGripLock = Math.max(
          clamp(
            Math.atan((veh.wheelbase * 19.5) / Math.max(22, speedNow * speedNow)) +
              0.017 * clamp(1 - speedNow / 120, 0.2, 1),
            0.025,
            veh.steerLockRad || 0.62,
          ),
          0.22,
        );
        const botBeta = speedNow > 4.0 ? -Math.atan2(vLatNow, Math.max(1.0, Math.abs(vLongNow))) : 0;
        const ackFeedFwd = Math.atan(veh.wheelbase * projPre.curv) * 1.42;
        const counterSteer = Math.abs(botBeta) > pers.slipTol ? -botBeta * 0.55 : 0;
        const rawDelta = clamp(headingErr * 0.88 + ackFeedFwd + counterSteer - (c.yawRate || 0) * 0.06, -botGripLock, botGripLock);
        const rawSteer = clamp(rawDelta / botGripLock, -1, 1);

        const slipThrottleScale = Math.abs(botBeta) > pers.slipTol + 0.08 ? 0.68 : 1.0;
        const rawThrottle =
          vLongNow < ai.planDesiredV - 0.4
            ? clamp(levelCfg.throttleCap * slipThrottleScale, 0.45, 1.0)
            : 0;
        const rawBrake =
          vLongNow > ai.planDesiredV + 1.2
            ? clamp((vLongNow - ai.planDesiredV) / 8.5, 0.28, 1.0)
            : 0;

        // Reaction-time filter (slower response on Beginner/Amateur, crisp on Expert/Legend)
        const alphaReact = Math.min(1, dt * (levelCfg.reactionHz || 12));
        ai.smoothSteer += (rawSteer - ai.smoothSteer) * alphaReact;
        ai.smoothThrottle += (rawThrottle - ai.smoothThrottle) * Math.min(1, dt * 16);
        ai.smoothBrake += (rawBrake - ai.smoothBrake) * Math.min(1, dt * 18);

        ctrl.steer = clamp(ai.smoothSteer, -1, 1);
        ctrl.throttle = clamp(ai.smoothThrottle, 0, 1);
        ctrl.brake = clamp(ai.smoothBrake, 0, 1);
        ctrl.boost = !!ai.planBoost && ctrl.brake < 0.05;
        ctrl.handbrake = false;
      }
    }

    // Manual recovery ([R]) for human driver ONLY (bots recover physically via Layer 9 Reverse-and-Steer!)
    const speedMag0 = Math.hypot(c.vx || 0, c.vz || 0);
    if (!c.bot) {
      if (time > 2.2 && speedMag0 < 2.2) {
        c.stuckTimer = (c.stuckTimer || 0) + dt;
      } else {
        c.stuckTimer = 0;
      }
    }
    if (ctrl.reset && !c.bot) {
      c.v = Math.max(0, Math.min(c.v || 0, 10));
      c.dx = 0;
      c.yawRate = 0;
      c.driftAngle = 0;
      c.drifting = false;
      c.gear = 1;
      c.reversing = false;
      c.stuckTimer = 0;
      placeCarOnTrack(c, track, c.d, 0, 0);
      continue;
    }

    // Body-local velocity decomposition (exact world -> car frame)
    const fwdX = Math.sin(c.psi);
    const fwdZ = -Math.cos(c.psi);
    const rightX = Math.cos(c.psi);
    const rightZ = Math.sin(c.psi);
    const vLong = (c.vx || 0) * fwdX + (c.vz || 0) * fwdZ;
    const vLat = (c.vx || 0) * rightX + (c.vz || 0) * rightZ;
    const speedAbs = Math.hypot(vLong, vLat);
    const prevVLong = vLong;
    const prevVLat = vLat;

    // Exact surface from world position (recognizes variable road width & connected open drift plazas!)
    const surfName = surfaceAtWorld(track, c.wx, c.wz, weather, projPre);
    const surf = SURFACE_PHYSICS[surfName] || SURFACE_PHYSICS.asphalt;
    const rHalfHere = projPre.roadHalf || track.roadHalf;
    const onVerge = !projPre.plaza && Math.abs(projPre.x) > rHalfHere;
    const onCurb = surfName === "curb";

    c.offTrack = false;
    c.onVerge = onVerge;
    c.onCurb = onCurb;
    c.surface = surfName;

    // Rain wetness & off-road dirt accumulation
    const wetTarget = !c.inTunnel && isWetWeather ? 1 : 0;
    c.wetness = clamp((c.wetness || 0) + (wetTarget - (c.wetness || 0)) * dt * 0.65, 0, 1);
    if (onVerge && speedAbs > 8) {
      c.dirtness = clamp((c.dirtness || 0) + dt * 0.09, 0, 1);
    } else if (isWetWeather && speedAbs > 16) {
      c.dirtness = Math.max(0, (c.dirtness || 0) - dt * 0.06);
    }

    let surfGrip = surf.grip;
    let surfDrag = surf.rollDrag;
    let offBonus = 1.0;
    if (surfName === "wet") {
      surfGrip = clamp(surf.grip * tyre.wetGrip, 0.66, 1.02);
    } else if (onVerge) {
      offBonus = clamp(veh.offroadCap * tyre.offroadGrip * stance.offroadBonus, 0.62, 1.42);
      surfGrip = clamp(surf.grip * (0.75 + 0.35 * offBonus), 0.52, 0.98);
      surfDrag = Math.max(1.12, surf.rollDrag / (0.65 + 0.45 * offBonus));
    }

    // Exhaust overrun pop-and-bang (skipped on electric hypercar!)
    const isAntiLag = booster.id === "antilag" || veh.id === "rally";
    const throttleDrop = (c.prevThrottle || 0) - ctrl.throttle;
    if (!c.bot && !veh.isElectric && c.prevThrottle > 0.55 && ctrl.throttle < 0.12 && c.rpm > 0.58 && vLong > 22) {
      c.overrun = isAntiLag ? 0.36 : 0.24;
    }
    c.liftTransfer = clamp(
      (c.liftTransfer || 0) * Math.max(0, 1 - dt * 5.5) +
        (!c.bot && throttleDrop > 0.32 && speedAbs > 16 ? 0.055 : 0),
      0,
      0.065,
    );
    c.prevThrottle = ctrl.throttle;

    // Reverse Gear & ABS Braking State Machine (shared by human drivers AND AI physical reverse recovery!)
    let wantReverse = false;
    let activeBrake = ctrl.brake;
    let activeThrottle = ctrl.throttle;
    if (!c.bot || (c._ai && c._ai.state === "RECOVER_REV")) {
      if (ctrl.brake > 0.15 && ctrl.throttle < 0.1) {
        if (vLong <= 0.65) {
          c.reverseHold = (c.reverseHold || 0) + dt;
          if (c.reverseHold >= 0.14 || vLong < -0.1) {
            wantReverse = true;
            activeBrake = 0;
          }
        } else {
          c.reverseHold = 0;
        }
      } else if (vLong < -0.15 && ctrl.throttle > 0.1) {
        activeBrake = ctrl.throttle;
        activeThrottle = 0;
        c.reverseHold = 0;
      } else {
        c.reverseHold = 0;
      }
    }
    c.reversing = wantReverse || vLong < -0.2;
    c.braking = activeBrake > 0.08 && speedAbs > 1.0;
    c.absActive = absEnabled && c.braking && activeBrake > 0.65 && speedAbs > 14 && surfGrip < 0.96;
    c.brakeHeat = clamp(
      (c.brakeHeat || 0) + (c.braking && speedAbs > 26 ? dt * 1.45 * activeBrake : -dt * 0.42),
      0,
      1,
    );

    c.boost = boostAllowed && ctrl.boost && c.fuel > 0 && vLong > 5 && !c.braking && !c.reversing;
    const regenRate = (c.braking ? booster.brakeRegen : booster.regen) + (c.drifting ? 24 : 0);
    c.fuel = clamp(c.fuel + dt * (c.boost ? -booster.drain : ctrl.boost ? 0 : regenRate), 0, 100);
    c.shiftTimer = Math.max(0, (c.shiftTimer || 0) - dt);

    // =========================================================================
    // TRUE 4-WHEEL COMBINED-SLIP PACEJKA RIGID-BODY DYNAMICS (WORLD X, Z, PSI)
    // =========================================================================
    const mass = stats.massKg;
    const g = 9.81;
    const weightN = mass * g;
    const Lwb = veh.wheelbase;
    const frontBias = veh.frontWeightBias || 0.48;
    const aDist = Lwb * (1 - frontBias); // CoG to front axle
    const bDist = Lwb * frontBias;       // CoG to rear axle
    const Iz = mass * (aDist * aDist + bDist * bDist) * (veh.yawInertiaScale || 1.04);

    // True chassis slip angle beta (+ = nose rotated right of velocity vector, matching right-hand drift!)
    const betaRad = speedAbs > 2.4 ? -Math.atan2(vLat, Math.max(0.5, Math.abs(vLong))) : 0;
    const absBeta = Math.abs(betaRad);

    // Steering input smoothing + physical Ackermann speed-sensitive rack + pneumatic-trail SAT
    const handbrakeOn = !c.bot && ctrl.handbrake && speedAbs > 3.2;
    const prevSmooth = c.steerSmooth || 0;
    const reversingSteer = ctrl.steer !== 0 && prevSmooth * ctrl.steer < -0.01;
    const steerRate = reversingSteer
      ? 38.0
      : Math.abs(ctrl.steer) > Math.abs(prevSmooth)
        ? 23.0
        : 28.0;
    c.steerSmooth = prevSmooth + (ctrl.steer - prevSmooth) * Math.min(1, dt * steerRate);
    const steerInput = c.bot ? ctrl.steer : c.steerSmooth;

    const maxLock = veh.steerLockRad || 0.62;
    const turnAgility = clamp((veh.turnGain || 1.08) / 1.08, 0.95, 1.08);
    // Speed-sensitive steering rack WITH low/mid-speed Pacejka front tire slip authority & counter-steer-only drift lock
    const lowMidSlip = 0.082 * Math.pow(clamp(1 - speedAbs / 60, 0, 1), 1.35) * turnAgility;
    const gripLock = c.bot
      ? clamp(
          Math.atan((Lwb * 19.5) / Math.max(22, speedAbs * speedAbs)) +
            0.017 * clamp(1 - speedAbs / 120, 0.2, 1),
          0.025,
          maxLock,
        )
      : clamp(
          Math.atan((Lwb * 24.5 * turnAgility) / Math.max(14, speedAbs * speedAbs)) + lowMidSlip + 0.006,
          0.021,
          maxLock,
        );
    const isCounterOrSlide =
      handbrakeOn || (absBeta > 0.14 && (steerInput * betaRad < -0.01 || speedAbs < 32));
    const isCounterNow = steerInput * betaRad < -0.01;
    const driftLockBoost = isCounterOrSlide
      ? Math.min(maxLock, absBeta * (isCounterNow ? 1.24 : 0.96) + (handbrakeOn ? 0.10 : 0.04))
      : 0;
    const effLock = c.bot ? Math.max(gripLock, 0.22) : Math.max(gripLock, driftLockBoost);
    const satBoost = !c.bot && !driftAssistOff && steerAssistMode === "high" ? 0.14 : 0;
    const satGain = c.bot ? 0 : driftAssistOff ? 0 : profile.satAssist + satBoost;
    // Self-Aligning Torque (SAT): scales cleanly with slip angle to assist counter-steering
    const satCounter = !c.bot && vLong > 6 && absBeta > 0.09 ? -betaRad * satGain : 0;
    c.satActive = Math.abs(satCounter) > 0.04;
    // Optional active-corner steering assist (only during gripped cornering; never fights drifts or centered free-roam!)
    let assistDelta = 0;
    if (
      !c.bot &&
      !handbrakeOn &&
      absBeta < 0.12 &&
      steerAssistMode !== "off" &&
      !projPre.plaza &&
      Math.abs(projPre.x) <= rHalfHere + 1.5 &&
      speedAbs > 10 &&
      Math.abs(steerInput) > 0.12
    ) {
      const roadAck = Math.atan(Lwb * (projPre.curv || 0));
      if (steerInput * roadAck > 0) {
        const assistFade = clamp(1 - (speedAbs - 42) / 28, 0, 1);
        const assistGain = (steerAssistMode === "high" ? 0.24 : 0.12) * assistFade;
        assistDelta = clamp(roadAck * assistGain, -0.04, 0.04);
      }
    }
    const delta = clamp(steerInput * effLock + satCounter + assistDelta, -maxLock, maxLock);
    c.steerAngle += (delta - c.steerAngle) * Math.min(1, dt * (c.bot ? 22 : 36));

    // Dynamic 4-corner vertical loads Fz[FL, FR, RL, RR] with aero downforce, lift-off bite & weight transfer
    const dfN = mass * veh.clDownforce * vLong * vLong * g * (1.05 + 0.18 * stats.gripMult);
    const liftN = !c.bot && !handbrakeOn && absBeta < 0.14 ? weightN * (c.liftTransfer || 0) : 0;
    const fzFStatic = weightN * frontBias + dfN * 0.36 + liftN;
    const fzRStatic = weightN * (1 - frontBias) + dfN * 0.64 - liftN;
    const clampedALongForLoad = clamp(c.aLong || 0, -18, 16);
    const clampedALatForLoad = clamp(c.aLat || 0, -24, 24);
    const dFzLong = clamp(mass * clampedALongForLoad * (veh.cogH / Lwb), -weightN * 0.22, weightN * 0.22);
    const dFzLat = clamp(mass * clampedALatForLoad * (veh.cogH / veh.trackW), -weightN * 0.28, weightN * 0.28);

    const fzF = clamp(fzFStatic - dFzLong, weightN * 0.20, weightN * 0.80);
    const fzR = clamp(fzRStatic + dFzLong, weightN * 0.20, weightN * 0.80);
    const fzFL = Math.max(weightN * 0.06, fzF * 0.5 - dFzLat * frontBias);
    const fzFR = Math.max(weightN * 0.06, fzF * 0.5 + dFzLat * frontBias);
    const fzRL = Math.max(weightN * 0.06, fzR * 0.5 - dFzLat * (1 - frontBias));
    const fzRR = Math.max(weightN * 0.06, fzR * 0.5 + dFzLat * (1 - frontBias));
    c.wheelLoad[0] = fzFL;
    c.wheelLoad[1] = fzFR;
    c.wheelLoad[2] = fzRL;
    c.wheelLoad[3] = fzRR;

    // Peak tire friction coefficient: sharper front bite for human drivers, calibrated baseline for AI
    const rearStagger = 1.08 + Math.max(0, 0.52 - frontBias) * 1.15;
    const baseMu = (track.grip || 1.08) * surfGrip * (0.94 + 0.22 * stats.gripMult) * 1.56;
    const muF = baseMu * (c.bot ? 0.94 : 0.965);
    const muR = baseMu * rearStagger;

    // Longitudinal powertrain, braking & handbrake forces (coupled via friction circle!)
    const massAccelRatio = 1280 / Math.max(950, mass);
    const torqueCurve = evaluateTorqueCurve(c.rpm || 0.2, !!veh.isElectric);
    const shiftFactor = c.shiftTimer > 0 ? 0.84 : 1.0;

    let gearEff = 1.0;
    if (!c.bot && manualGear && !c.reversing) {
      const gs = stats.gearSpeeds;
      const gCur = clamp(c.gear || 1, 1, 7);
      if (vLong > gs[gCur] + 3.5) gearEff = 0.28;
      else if (gCur > 2 && vLong < gs[gCur - 1] * 0.52) gearEff = 0.66;
    }

    const isRwd = veh.drivetrainType === "RWD";
    const isAwd = veh.drivetrainType === "AWD";
    const isFwd = veh.drivetrainType === "FWD";

    const driveTraction = isAwd
      ? Math.min(1.05, surfGrip * 1.12)
      : isFwd
        ? Math.min(1.0, surfGrip * 1.02)
        : tcsMode === "on"
          ? Math.min(1.0, surfGrip * 1.04)
          : surfGrip;

    let fxDriveTotal = 0;
    let fxBrakeF = 0;
    let fxBrakeR = 0;
    let rearSlipRatio = 0;

    if (wantReverse) {
      const revA = 16.5 * clamp(massAccelRatio, 0.85, 1.15) * Math.max(0.65, surfGrip);
      fxDriveTotal = -ctrl.brake * revA * mass;
    } else if (vLong < -0.15 && activeBrake > 0.1) {
      const dec = activeBrake * stats.brakeForce * 0.85 * mass;
      fxBrakeF = dec * 0.62;
      fxBrakeR = dec * 0.38;
    } else {
      const fwdAccel =
        activeThrottle * stats.accel * torqueCurve * shiftFactor * gearEff * driveTraction * (0.88 + 0.12 * massAccelRatio) +
        (c.boost ? booster.thrust : 0);
      fxDriveTotal = fwdAccel * mass;
      const brakeLockPen = !absEnabled && c.braking && activeBrake > 0.72 && surfGrip < 0.92 ? 0.78 : 1.0;
      const totalBrakeN = activeBrake * stats.brakeForce * Math.max(0.62, surfGrip) * brakeLockPen * mass;
      const signV = vLong >= 0 ? 1 : -1;
      fxBrakeF = -signV * totalBrakeN * 0.62;
      fxBrakeR = -signV * totalBrakeN * 0.38;
    }

    const driveSplitF = isFwd ? 1.0 : isAwd ? 0.36 : 0.0;
    const driveSplitR = 1.0 - driveSplitF;

    // Handbrake locks rear wheels -> consumes rear friction circle & initiates clean slide!
    if (handbrakeOn) {
      rearSlipRatio = Math.max(rearSlipRatio, isFwd ? 0.56 : isAwd ? 0.90 : 0.93);
    }

    // Genuine RWD/AWD Power-Oversteer rear traction saturation:
    // - Steering INTO turn or holding counter-steer on throttle maintains smooth slide
    // - Centering wheel (|steerInput| < 0.15) lets rear tires hook up cleanly (faster in Assisted/Simcade, slower in Advanced!)
    c.tcsActive = false;
    const steeringActive = Math.abs(steerInput) > 0.18;
    const steeringIntoSlide = steerInput * betaRad > 0.02;
    const counterSteering = steerInput * betaRad < -0.02;
    if (!c.bot && activeThrottle > 0.48 && !c.reversing) {
      const torqueDemand = Math.abs(fxDriveTotal * driveSplitR) / Math.max(1, muR * fzR);
      if (tcsMode === "on" && !handbrakeOn && absBeta < 0.16) {
        c.tcsActive = torqueDemand > 0.95;
      } else if (isRwd) {
        if (tcsMode === "off" && steeringActive && (Math.abs(steerInput) > 0.35 || absBeta > 0.10)) {
          const satMult = counterSteering ? 0.70 : 0.88;
          rearSlipRatio = Math.max(rearSlipRatio, clamp(activeThrottle * satMult, 0, 0.90));
        } else if (tcsMode === "sport" && steeringActive && (Math.abs(steerInput) > 0.56 || absBeta > 0.15)) {
          const satMult = counterSteering ? 0.64 : 0.80;
          rearSlipRatio = Math.max(rearSlipRatio, clamp(activeThrottle * satMult, 0, 0.85));
        } else if (absBeta > 0.18 && profile.id === "advanced" && activeThrottle > 0.65) {
          rearSlipRatio = Math.max(rearSlipRatio, 0.68);
        } else if (absBeta > 0.16 && steeringIntoSlide) {
          rearSlipRatio = Math.max(rearSlipRatio, 0.76);
        }
      } else if (isAwd && steeringActive && (absBeta > 0.14 || (tcsMode === "off" && Math.abs(steerInput) > 0.68)) && activeThrottle > 0.58) {
        rearSlipRatio = Math.max(rearSlipRatio, clamp(activeThrottle * (counterSteering ? 0.66 : 0.82), 0, 0.85));
      }
    }
    // Trail-braking load shift rotates the rear gently when braking hard into a turn
    if (!c.bot && c.braking && activeBrake > 0.50 && Math.abs(steerInput) > 0.52 && speedAbs > 18) {
      rearSlipRatio = Math.max(rearSlipRatio, 0.56);
    }

    // Real Friction Circle longitudinal cap when spinning/sliding!
    // Keeps low-speed 360° donuts tight (12-22 m/s inside open skidpad) while straight launches stay full supercar power!
    const isDonutSpin = !c.bot && !isFwd && (handbrakeOn || rearSlipRatio > 0.68) && Math.abs(steerInput) > 0.65 && speedAbs < 28;
    let fxF = fxDriveTotal * driveSplitF + fxBrakeF;
    let fxR = fxDriveTotal * driveSplitR + fxBrakeR;
    if (isDonutSpin) {
      const donutFwdMax = mass * clamp(6.2 - Math.max(0, speedAbs - 14) * 0.45, 0.8, 6.2);
      fxR = Math.min(fxR, donutFwdMax);
    } else if (rearSlipRatio > 0.50 && absBeta > 0.15) {
      const slideCap = mass * (11.5 + (1 - rearSlipRatio) * 26.0);
      fxR = Math.min(fxR, slideCap);
    }
    if (handbrakeOn) {
      const signV = vLong >= 0 ? 1 : -1;
      fxR -= signV * mass * 5.6;
    }

    // Friction Circle lateral capacity multipliers for Front & Rear axles
    const fMaxF = Math.max(100, muF * fzF);
    const fMaxR = Math.max(100, muR * fzR);
    const frontLongRatio = clamp(Math.abs(fxF) / (fMaxF * 1.9), 0, 0.58);
    const latCapF = Math.sqrt(Math.max(0.45, 1 - frontLongRatio * frontLongRatio));
    const rawLatCapR = Math.sqrt(Math.max(0.08, 1 - rearSlipRatio * rearSlipRatio));
    // Front-engine RWD/AWD chassis break rear cleanly on handbrake while rear-engine GT3 stays controllable
    const hbFloor = isFwd ? 0.68 : isAwd ? 0.19 : frontBias > 0.48 ? 0.20 : 0.33;
    const latCapR = handbrakeOn
      ? Math.max(hbFloor, rawLatCapR)
      : Math.max(isFwd ? 0.86 : profile.rearSlipFloor, rawLatCapR);

    // True Front & Rear Axle Tire Slip Angles (rad)
    const omega = c.yawRate || 0;
    const vDen = Math.max(2.6, Math.abs(vLong));
    const dirSign = vLong >= -0.2 ? 1 : -1;
    const alphaF = Math.atan2(vLat + aDist * omega, vDen) - delta * dirSign;
    const alphaR = Math.atan2(vLat - bDist * omega, vDen);
    c.alphaF = alphaF;
    c.alphaR = alphaR;

    // Pacejka Magic Formula lateral axle forces (crisp front bite + rock-solid high-stiffness rear grip!)
    const pacB = veh.pacejkaB || 8.8;
    const pacC = veh.pacejkaC || 1.46;
    const pacE = veh.pacejkaE || -0.32;
    const lowSpeedFade = clamp(speedAbs / 2.2, 0, 1);

    let fyF = -fMaxF * latCapF * pacejkaLat(alphaF, pacB * (c.bot ? 0.94 : 1.06), pacC, pacE) * lowSpeedFade;
    let fyR = -fMaxR * latCapR * pacejkaLat(alphaR, pacB * (c.bot ? 1.22 : 1.30), pacC, pacE * 0.82) * lowSpeedFade;

    // Clean standstill stability (no creeping/jitter at speed < 1.8 m/s)
    if (speedAbs < 1.8) {
      fyF *= speedAbs / 1.8;
      fyR *= speedAbs / 1.8;
    }

    // Aerodynamic drag, rolling resistance, deep off-road viscous drag & elevation/bank gravity
    const draftFactor = drafting ? 0.74 : 1.0;
    const aeroDragN = vLong * Math.abs(vLong) * veh.cdAero * draftFactor * mass;
    const deepOffroad = !projPre.plaza && Math.abs(projPre.x) > track.wallHalf;
    const offViscous = deepOffroad
      ? Math.abs(vLong) * Math.max(0.25, surfDrag - 1.0) * (0.165 / Math.max(0.65, offBonus)) * Math.sign(vLong || 0)
      : onVerge
        ? Math.abs(vLong) * Math.max(0, surfDrag - 1.0) * (0.025 / Math.max(0.65, offBonus)) * Math.sign(vLong || 0)
        : 0;
    const rollDragN = (Math.sign(vLong || 0) * veh.rollRes * surfDrag + offViscous) * mass;
    const sAhead = sampleTrackWorld(net, projPre.d + 2);
    const sBehind = sampleTrackWorld(net, projPre.d - 2);
    const slopeGrad = projPre.plaza ? 0 : (sAhead.elev - sBehind.elev) * 0.25;
    const headingAlign = fwdX * projPre.fwdX + fwdZ * projPre.fwdZ;
    const gradeForceN = clamp(-slopeGrad * headingAlign * 7.0, -3.2, 3.2) * mass;
    const bankGravN = projPre.plaza ? 0 : Math.sin(projPre.bank || 0) * 6.5 * mass * (rightX * projPre.rightX + rightZ * projPre.rightZ);

    const cosD = Math.cos(delta);
    const sinD = Math.sin(delta);
    const fxBody = fxF * cosD - fyF * sinD + fxR - aeroDragN - rollDragN + gradeForceN;
    const fyBody = fxF * sinD + fyF * cosD + fyR + bankGravN;

    const aLongBody = fxBody / mass;
    const aLatBody = fyBody / mass;
    c.aLong = aLongBody;
    c.aLat = aLatBody;

    // World-space rigid-body velocity integration
    let nextVx = (c.vx || 0) + (aLongBody * fwdX + aLatBody * rightX) * dt;
    let nextVz = (c.vz || 0) + (aLongBody * fwdZ + aLatBody * rightZ) * dt;

    // Prevent brake overshoot across zero velocity
    const nextVLongRaw = nextVx * fwdX + nextVz * fwdZ;
    const nextVLatRaw = nextVx * rightX + nextVz * rightZ;
    let clampedVLong = nextVLongRaw;
    if (!wantReverse && vLong >= 0 && activeBrake > 0.1 && clampedVLong < 0) clampedVLong = 0;
    if (vLong < 0 && activeBrake > 0.1 && !wantReverse && clampedVLong > 0) clampedVLong = 0;

    // Soft top-speed governor (boost vs non-boost)
    clampedVLong = clamp(clampedVLong, -18.0, stats.boostTopSpeed);
    if (!c.boost && clampedVLong > stats.topSpeed) {
      clampedVLong =
        vLong > stats.topSpeed
          ? Math.max(stats.topSpeed, vLong - (8.0 + (vLong - stats.topSpeed) * 1.5) * dt)
          : stats.topSpeed;
    }

    // Low-speed lateral static friction damping so parked cars don't drift sideways
    let clampedVLat = nextVLatRaw;
    if (Math.abs(clampedVLong) < 1.6 && !handbrakeOn) {
      clampedVLat *= Math.max(0, 1 - dt * 10);
    }

    nextVx = clampedVLong * fwdX + clampedVLat * rightX;
    nextVz = clampedVLong * fwdZ + clampedVLat * rightZ;
    const totalSpd = Math.hypot(nextVx, nextVz);
    if (totalSpd > stats.boostTopSpeed) {
      const capScale = stats.boostTopSpeed / totalSpd;
      nextVx *= capScale;
      nextVz *= capScale;
    }

    // Rigid-body yaw torque & rotational integration (with RWD LSD donut yaw & profile stability guard)
    let tauZ = aDist * (fyF * cosD + fxF * sinD) - bDist * fyR;
    // RWD/AWD Limited-Slip Differential (LSD) power-oversteer / donut yaw couple!
    if (!c.bot && !isFwd && rearSlipRatio > 0.55 && activeThrottle > 0.45 && speedAbs > 3.5) {
      const lsdSign = Math.abs(steerInput) > 0.18 ? Math.sign(steerInput) : 0;
      if (lsdSign !== 0 && lsdSign * steerInput > 0) {
        const biasScale = clamp(frontBias / 0.45, 0.85, 1.38);
        const donutGain = isDonutSpin ? 5.8 : 1.75 * biasScale;
        const capAngle = isDonutSpin ? 1.35 : 0.50;
        if (absBeta < capAngle) {
          tauZ += lsdSign * activeThrottle * (rearSlipRatio - 0.38) * (isRwd ? donutGain : donutGain * 0.62) * (veh.lsdLock || 0.7) * Iz;
        }
      }
    }
    // Pneumatic yaw damping + smooth counter-steer return damper (nimble on active turn-in, crisp straight, smooth drift exit!)
    const activeTurnIn = !c.bot && speedAbs < 56 && Math.abs(steerInput) > 0.18 && absBeta < 0.14;
    const centeringStraight = !c.bot && Math.abs(steerInput) < 0.10 && absBeta < 0.08;
    let yawDampCoeff =
      (speedAbs < 4 ? 2.2 : isDonutSpin ? 0.65 : activeTurnIn ? 0.92 : centeringStraight ? 1.26 : 1.15) * Iz;
    if (c.bot) yawDampCoeff = (speedAbs < 4 ? 2.2 : 1.15) * Iz;
    if (!c.bot && !driftAssistOff && absBeta > 0.14 && Math.abs(steerInput) < 0.16 && omega * betaRad < 0) {
      const returnDamp = profile.id === "assisted" ? 0.32 : profile.id === "simcade" ? 0.18 : 0;
      yawDampCoeff += returnDamp * Iz;
    }
    tauZ -= omega * yawDampCoeff;
    if (!c.bot && !driftAssistOff && profile.yawGuardGain > 0 && absBeta > profile.yawGuardRad) {
      const excess = (absBeta - profile.yawGuardRad) * Math.sign(betaRad);
      tauZ -= excess * profile.yawGuardGain * Iz;
    }

    let nextOmega = omega + (tauZ / Math.max(200, Iz)) * dt;
    // Low-speed kinematic Ackermann steering so 1-15 km/h maneuvering turns naturally
    if (speedAbs < 8.0 && !handbrakeOn && rearSlipRatio < 0.5) {
      const ackOmega = (clampedVLong / Lwb) * Math.tan(delta);
      const blendK = clamp(1 - speedAbs / 8.0, 0, 1);
      nextOmega = nextOmega * (1 - blendK * 0.72) + ackOmega * (blendK * 0.72);
    }
    nextOmega = clamp(nextOmega, -3.8, 3.8);

    const stepStartMs = typeof performance !== "undefined" && performance.now ? performance.now() : 0;
    c.vx = nextVx;
    c.vz = nextVz;
    c.yawRate = nextOmega;
    c.contactTimer = Math.max(0, (c.contactTimer || 0) - dt);
    if (c.contactTimer <= 0) c.lastContact = null;

    // =========================================================================
    // CONTINUOUS COLLISION DETECTION (ADAPTIVE SUB-SWEEPS <= 0.30m)
    // Prevents high-speed (115+ m/s) tunnelling through thin barriers, pillars,
    // rocks, tree trunks, buildings, plaza tire walls, bridges & tunnels!
    // =========================================================================
    const hullW = veh.hullHalfW || 0.95;
    const hullL = veh.hullHalfL || 2.20;
    const hullRad = Math.hypot(hullW, hullL);
    const moveDist = Math.hypot(c.vx * dt, c.vz * dt);
    const subSteps = clamp(Math.ceil(moveDist / 0.22), 1, 10);
    const dtSub = dt / subSteps;

    // Pre-query spatial hash grid once over the full swept AABB for O(1) broad phase!
    const sweepMinX = Math.min(c.wx, c.wx + c.vx * dt) - hullRad - 0.6;
    const sweepMaxX = Math.max(c.wx, c.wx + c.vx * dt) + hullRad + 0.6;
    const sweepMinZ = Math.min(c.wz, c.wz + c.vz * dt) - hullRad - 0.6;
    const sweepMaxZ = Math.max(c.wz, c.wz + c.vz * dt) + hullRad + 0.6;
    const candCount = queryColliderGrid(net, sweepMinX, sweepMinZ, sweepMaxX, sweepMaxZ, _candBuf);
    c._broadCandidates = candCount;

    let proj = projPre;
    for (let ss = 0; ss < subSteps; ss++) {
      const prevSubX = proj.x;
      c.wx += c.vx * dtSub;
      c.wz += c.vz * dtSub;
      c.psi = wrapAngle(c.psi + (c.yawRate || 0) * dtSub);

      // 1. Two-sided Continuous Spline Guardrail / Bridge / Tunnel / World-Edge Barrier Check
      proj = projectWorldToTrack(net, c.wx, c.wz, c.d);
      const sideSign = Math.sign(proj.x || prevSubX || 1);
      const onBr = onBridge(track, proj.d);
      const inTun = inTunnel(track, proj.d);
      const walled = !proj.plaza && hasGuardrail(track, proj.d, sideSign);
      const barrierFace = onBr
        ? proj.roadHalf + 0.72
        : inTun
          ? proj.roadHalf + 1.20
          : Math.max(track.wallHalf, proj.roadHalf + 4.8);
      const innerLimit = barrierFace - hullW;
      const outerLimit = barrierFace + hullW + 0.65;
      const worldEdgeLimit = 240.0;

      if (walled) {
        const absPrev = Math.abs(prevSubX);
        const absCur = Math.abs(proj.x);
        if (absPrev <= innerLimit + 0.45 && absCur > innerLimit) {
          // Hit guardrail from inside the road corridor
          const sWall = sampleTrackWorld(net, proj.d);
          const nx = -sideSign * sWall.rightX;
          const nz = -sideSign * sWall.rightZ;
          const pen = absCur - innerLimit;
          const px = c.wx - nx * hullW;
          const pz = c.wz - nz * hullW;
          resolveStaticImpulse(
            c,
            mass,
            Iz,
            nx,
            nz,
            px,
            pz,
            pen + 0.005,
            onBr || inTun ? 0.15 : 0.18,
            0.22,
            COLLIDER_CAT.SOLID_STATIC,
            onBr ? "bridge_barrier" : inTun ? "tunnel_wall" : "guardrail",
          );
          proj = projectWorldToTrack(net, c.wx, c.wz, c.d);
        } else if (absPrev >= outerLimit - 0.35 && absCur < outerLimit && Math.sign(prevSubX || sideSign) === sideSign) {
          // Off-road explorer hitting the back side of a guardrail: push cleanly outward without teleporting onto track!
          const sWall = sampleTrackWorld(net, proj.d);
          const nx = sideSign * sWall.rightX;
          const nz = sideSign * sWall.rightZ;
          const pen = outerLimit - absCur;
          const px = c.wx - nx * hullW;
          const pz = c.wz - nz * hullW;
          resolveStaticImpulse(c, mass, Iz, nx, nz, px, pz, pen + 0.005, 0.16, 0.24, COLLIDER_CAT.SOLID_STATIC, "guardrail_outer");
          proj = projectWorldToTrack(net, c.wx, c.wz, c.d);
        } else if (absCur > innerLimit && absCur < outerLimit) {
          // Watertight shoulder-entry catch: prevent entering a guardrail end-on from an unwalled shoulder!
          const sWall = sampleTrackWorld(net, proj.d);
          const pushIn = absPrev <= barrierFace;
          const nx = (pushIn ? -sideSign : sideSign) * sWall.rightX;
          const nz = (pushIn ? -sideSign : sideSign) * sWall.rightZ;
          const pen = pushIn ? absCur - innerLimit : outerLimit - absCur;
          const px = c.wx - nx * hullW;
          const pz = c.wz - nz * hullW;
          resolveStaticImpulse(
            c,
            mass,
            Iz,
            nx,
            nz,
            px,
            pz,
            pen + 0.005,
            0.16,
            0.26,
            COLLIDER_CAT.SOLID_STATIC,
            pushIn ? "guardrail_endcap" : "guardrail_outer",
          );
          proj = projectWorldToTrack(net, c.wx, c.wz, c.d);
        }
      } else if (!proj.plaza && Math.abs(proj.x) > worldEdgeLimit) {
        const sWall = sampleTrackWorld(net, proj.d);
        const nx = -sideSign * sWall.rightX;
        const nz = -sideSign * sWall.rightZ;
        const pen = Math.abs(proj.x) - worldEdgeLimit;
        resolveStaticImpulse(c, mass, Iz, nx, nz, c.wx, c.wz, pen + 0.005, 0.10, 0.35, COLLIDER_CAT.SOLID_STATIC, "world_boundary");
        proj = projectWorldToTrack(net, c.wx, c.wz, c.d);
      }

      // 2. Narrow-Phase Static Obstacle & Lightweight Prop Collision (2D SAT OBB-vs-OBB & OBB-vs-Circle)
      if (candCount > 0) {
        const cUx = Math.cos(c.psi);
        const cUz = Math.sin(c.psi);
        const cVx = Math.sin(c.psi);
        const cVz = -Math.cos(c.psi);
        for (let ci = 0; ci < candCount; ci++) {
          const col = net.colliders[_candBuf[ci]];
          if (!col) continue;
          // Fast bounding-circle rejection before SAT
          const colRad = col.shape === "circle" ? col.r : Math.hypot(col.hx, col.hz);
          const dcx = c.wx - col.wx;
          const dcz = c.wz - col.wz;
          const maxR = hullRad + colRad;
          if (dcx * dcx + dcz * dcz > maxR * maxR) continue;

          let hit = false;
          if (col.shape === "circle") {
            hit = testObbVsCircle(c.wx, c.wz, cUx, cUz, cVx, cVz, hullW, hullL, col.wx, col.wz, col.r, _satRes);
          } else {
            hit = testObbVsObb(
              c.wx,
              c.wz,
              cUx,
              cUz,
              cVx,
              cVz,
              hullW,
              hullL,
              col.wx,
              col.wz,
              col.cosA,
              col.sinA,
              col.sinA,
              -col.cosA,
              col.hx,
              col.hz,
              _satRes,
            );
          }
          if (hit) {
            resolveStaticImpulse(
              c,
              mass,
              Iz,
              _satRes.nx,
              _satRes.nz,
              _satRes.px,
              _satRes.pz,
              _satRes.pen,
              col.e,
              col.mu,
              col.cat,
              col.kind,
              col.id,
            );
          }
        }
      }
    }

    proj = projectWorldToTrack(net, c.wx, c.wz, c.d);
    if (stepStartMs > 0) {
      c._physStepMs = performance.now() - stepStartMs;
    }

    // Update unwrapped continuous lap distance c.d cleanly from world projection!
    const prevModD = mod(c.d, track.length);
    let deltaD = proj.d - prevModD;
    if (deltaD < -track.length * 0.5) deltaD += track.length;
    if (deltaD > track.length * 0.5) deltaD -= track.length;
    c.d += deltaD;
    if (freeRoam && c.d < 0) c.d += track.length;
    c.x = proj.x;
    c.wy = proj.elev;

    // Update local velocity & derived telemetry strictly from real rigid-body state
    const fX2 = Math.sin(c.psi);
    const fZ2 = -Math.cos(c.psi);
    const rX2 = Math.cos(c.psi);
    const rZ2 = Math.sin(c.psi);
    c.vLong = c.vx * fX2 + c.vz * fZ2;
    c.vLat = c.vx * rX2 + c.vz * rZ2;
    c.v = c.vLong;
    c.dx = c.vLat;
    c.yawOffset = wrapAngle(c.psi - proj.yaw);

    const newSpd = Math.hypot(c.vLong, c.vLat);
    const trueBeta = newSpd > 3.0 ? -Math.atan2(c.vLat, Math.max(0.5, Math.abs(c.vLong))) : 0;
    c.driftAngle = trueBeta;

    // Exact per-wheel slip & angular spin rates (drives visual wheel spin, smoke & skid marks!)
    const wheelR = veh.id === "suv" ? 0.415 : 0.338;
    const baseSpin = c.vLong / wheelR;
    c.wheelSpin[0] = c.braking && !absEnabled ? baseSpin * 0.25 : baseSpin;
    c.wheelSpin[1] = c.wheelSpin[0];
    const rearSpinMult = handbrakeOn ? 0 : 1 + rearSlipRatio * 0.45;
    c.wheelSpin[2] = baseSpin * rearSpinMult;
    c.wheelSpin[3] = c.wheelSpin[2];

    const frontSlipMag = Math.abs(alphaF);
    const rearSlipMag = Math.max(Math.abs(alphaR), handbrakeOn ? 0.65 : rearSlipRatio * 0.72);
    c.wheelSlip[0] = frontSlipMag;
    c.wheelSlip[1] = frontSlipMag;
    c.wheelSlip[2] = rearSlipMag;
    c.wheelSlip[3] = rearSlipMag;
    c.slip = clamp(Math.max(rearSlipMag * 1.4, frontSlipMag * 0.9), 0, 1.45);

    // Genuine drift detection & scoring (zero false drift during gripped turns!)
    const wasDrifting = !!c.drifting;
    const prevDur = c.driftDuration || 0;
    const isSliding = Math.abs(trueBeta) > 0.19 && newSpd > 9.5 && (rearSlipMag > 0.17 || Math.abs(alphaR) > 0.16);
    c.drifting = !c.bot && isSliding;
    c.driftDuration = c.drifting ? prevDur + dt : 0;

    // Track On-Map Playable Drift Zone scoring (optional in Free-Roam & Drift)
    const activeDz = driftZoneAt(net, proj.d);
    if (activeDz) {
      if (c.activeDriftZone !== activeDz.id) {
        c.activeDriftZone = activeDz.id;
        c.driftZoneScore = 0;
      }
    } else if (c.activeDriftZone) {
      c.activeDriftZone = null;
    }

    if (c.drifting) {
      const deg = Math.min(75, Math.abs(trueBeta) * 57.3);
      const pts = (125 + deg * 7.2 + newSpd * 1.9) * dt * (c.driftChain || 1);
      c.driftScore = (c.driftScore || 0) + pts;
      if (activeDz) c.driftZoneScore = (c.driftZoneScore || 0) + pts;
      c.driftChain = Math.min(5, 1 + Math.floor((c.driftDuration || 0) / 1.4));
    } else if (wasDrifting && prevDur > 0.65 && activeThrottle > 0.5 && !veh.isElectric) {
      c.overrun = 0.32;
    }

    // =========================================================================
    // 4-CORNER INDEPENDENT SUSPENSION COMPRESSION, REBOUND & WEIGHT TRANSFER
    // =========================================================================
    const pitchTransfer = clamp(-aLongBody * (veh.cogH / Math.max(2.0, Lwb)) * 0.011, -0.055, 0.042);
    const rollTransfer = clamp(-aLatBody * (veh.cogH / Math.max(1.4, veh.trackW)) * 0.012, -0.088, 0.088);
    c.pitch += (pitchTransfer - (c.pitch || 0)) * Math.min(1, dt * 11);
    c.roll += (rollTransfer - (c.roll || 0)) * Math.min(1, dt * 9.5);

    if (!c.susp || c.susp.length !== 4) c.susp = [0, 0, 0, 0];
    if (!c.suspVel || c.suspVel.length !== 4) c.suspVel = [0, 0, 0, 0];
    const stiffK = 140 * stance.stiff * (TUNES[c.cfg?.tune || 0]?.stiff || 1);
    const dampC = 20 * Math.sqrt(stance.stiff);
    const leftOnCurb = !proj.plaza && proj.x < -(rHalfHere - 0.85) && proj.x > -(rHalfHere + 0.9);
    const rightOnCurb = !proj.plaza && proj.x > (rHalfHere - 0.85) && proj.x < (rHalfHere + 0.9);
    const bumpFreq = time * (24 + newSpd * 0.75);
    const surfBumpAmp = surf.bump * clamp(newSpd / 32, 0, 1.4);

    for (let wi = 0; wi < 4; wi++) {
      const isFront = wi < 2;
      const isLeft = wi % 2 === 0;
      const staticLoad =
        (isFront ? -c.pitch : c.pitch) * 0.55 +
        (isLeft ? c.roll : -c.roll) * 0.45;
      const kerbBump =
        ((isLeft && leftOnCurb) || (!isLeft && rightOnCurb)) && newSpd > 6
          ? 0.032 + Math.sin(bumpFreq + wi * 1.1) * 0.012
          : 0;
      const roadBump = Math.sin(bumpFreq + wi * 1.7 + c.d * 0.35) * surfBumpAmp;
      const targetComp = clamp(staticLoad + kerbBump + roadBump, -0.075, 0.082);
      const springF = (targetComp - c.susp[wi]) * stiffK - c.suspVel[wi] * dampC;
      c.suspVel[wi] += springF * dt;
      c.susp[wi] = clamp(c.susp[wi] + c.suspVel[wi] * dt, -0.085, 0.085);
    }

    // 7-speed DCT (Auto or Manual Q/E / LB/RB) + Reverse Gear (-1) + Perfect Shift
    const gs = stats.gearSpeeds;
    if (c.reversing) {
      c.gear = -1;
      c.rpm = clamp(0.24 + (Math.abs(c.vLong) / 18.0) * 0.68, 0.18, 0.96);
    } else {
      let nextGear = clamp(c.gear > 0 ? c.gear : 1, 1, 7);
      const spdForGear = Math.max(0, c.vLong) * (1 + rearSlipRatio * 0.16);
      if (!c.bot && manualGear) {
        if (ctrl.shiftUp && nextGear < 7) {
          if (c.rpm >= 0.85 && c.rpm <= 0.97 && spdForGear > 14) {
            c.perfectShift = 0.7;
            c.vx += fX2 * 1.15;
            c.vz += fZ2 * 1.15;
            c.shiftTimer = 0.018;
          } else {
            c.shiftTimer = 0.065;
          }
          nextGear += 1;
        } else if (ctrl.shiftDown && nextGear > 1) {
          nextGear -= 1;
        }
      } else {
        nextGear = 1;
        for (let gIdx = 1; gIdx <= 7; gIdx++) {
          if (spdForGear >= gs[gIdx - 1] - (gIdx > 1 ? 2.4 : 0)) nextGear = gIdx;
        }
        if (nextGear > c.gear && c.gear > 0) c.shiftTimer = 0.058;
      }
      c.gear = nextGear;
      const low = gs[nextGear - 1];
      const high = gs[nextGear];
      const gearFrac = clamp((spdForGear - low) / Math.max(1, high - low), 0, 1);
      c.rpm = newSpd < 1 && activeThrottle < 0.05 ? 0.16 : clamp(0.32 + gearFrac * 0.68, 0.16, 1);
    }

    updateCheckpoints(c, track, time, totalLaps, finish, freeRoam, sprintFinishD);
  }

  // Symmetric 2D SAT OBB-vs-OBB Car-to-Car Collision, Rigid-Body Impulse & Optional Takedown Physics
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      if (a.time || b.time || a.wipeout > 0.25 || b.wipeout > 0.25) continue;

      const ddx = b.wx - a.wx;
      const ddz = b.wz - a.wz;
      const distSq = ddx * ddx + ddz * ddz;
      if (distSq > 28) continue;

      const vehA = getVehicle(a.cfg?.model || 0);
      const vehB = getVehicle(b.cfg?.model || 0);
      const ahx = vehA.hullHalfW || 0.95;
      const ahz = vehA.hullHalfL || 2.20;
      const bhx = vehB.hullHalfW || 0.95;
      const bhz = vehB.hullHalfL || 2.20;
      const aux = Math.cos(a.psi);
      const auz = Math.sin(a.psi);
      const avx = Math.sin(a.psi);
      const avz = -Math.cos(a.psi);
      const bux = Math.cos(b.psi);
      const buz = Math.sin(b.psi);
      const bvx = Math.sin(b.psi);
      const bvz = -Math.cos(b.psi);

      if (!testObbVsObb(a.wx, a.wz, aux, auz, avx, avz, ahx, ahz, b.wx, b.wz, bux, buz, bvx, bvz, bhx, bhz, _satRes)) {
        continue;
      }

      // _satRes.nx, nz points from B toward A!
      const nx = _satRes.nx;
      const nz = _satRes.nz;
      const pen = _satRes.pen;
      const px = _satRes.px;
      const pz = _satRes.pz;

      const touchSideA = -(nx * aux + nz * auz) >= 0 ? 1 : -1;
      a.sparkSide = touchSideA;
      b.sparkSide = -touchSideA;

      const relVx = (a.vx || 0) - (b.vx || 0);
      const relVz = (a.vz || 0) - (b.vz || 0);
      const closingN = -(relVx * nx + relVz * nz);
      const latClosing = Math.abs(relVx * aux + relVz * auz);
      const relSpeed = Math.hypot(relVx, relVz);
      const sparkAmt = clamp((relSpeed + pen * 8) / 14, 0.35, 1);
      a.sparkPower = Math.max(a.sparkPower || 0, sparkAmt);
      b.sparkPower = Math.max(b.sparkPower || 0, sparkAmt);

      const canTakedown = (atk, vic) =>
        !atk.traffic &&
        !vic.wipeout &&
        (vic.bot || vic.traffic) &&
        atk.v > 24 &&
        ((atk.boost && pen > 0.16) ||
          (atk.drifting && pen > 0.18) ||
          latClosing > 4.6 ||
          atk.v - vic.v > 10.5);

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
        const shuntDir = atk === a ? touchSideA : -touchSideA;
        vic.wipeout = 1.65;
        vic.wipeoutDir = shuntDir;
        vic.vx += aux * shuntDir * 9.5;
        vic.vz += auz * shuntDir * 9.5;
        vic.collided = 1.0;
        vic.sparkPower = 1.0;
        vic.wx += aux * shuntDir * (pen + 0.65);
        vic.wz += auz * shuntDir * (pen + 0.65);
        atk.fuel = clamp((atk.fuel || 0) + 25, 0, 100);
        atk.justTakedown = 0.45;
        atk.takedownDir = shuntDir;
        atk.collided = Math.max(atk.collided || 0, 0.35);
        atk.lastContact = { wx: px, wz: pz, nx, nz, cat: COLLIDER_CAT.DYNAMIC_VEHICLE, kind: "takedown", impact: 0.7 };
        atk.contactTimer = 0.22;
        continue;
      }

      // Symmetric mass-weighted positional separation + momentum/friction impulse
      const invMA = a.traffic ? 0 : 1 / Math.max(900, vehA.massKg || 1300);
      const invMB = b.traffic ? 0 : 1 / Math.max(900, vehB.massKg || 1300);
      const invSum = invMA + invMB;
      if (invSum <= 0) continue;

      const corr = Math.max(0, pen - 0.004);
      if (corr > 0) {
        const fracA = invMA / invSum;
        const fracB = invMB / invSum;
        a.wx += nx * corr * fracA;
        a.wz += nz * corr * fracA;
        b.wx -= nx * corr * fracB;
        b.wz -= nz * corr * fracB;
      }

      if (closingN > 0.1) {
        const eCar = 0.24;
        const jn = ((1 + eCar) * closingN) / invSum;
        a.vx += nx * jn * invMA;
        a.vz += nz * jn * invMA;
        b.vx -= nx * jn * invMB;
        b.vz -= nz * jn * invMB;

        // Tangential rub friction
        const tx = -nz;
        const tz = nx;
        const vt = relVx * tx + relVz * tz;
        const jt = clamp(-vt / invSum, -0.22 * jn, 0.22 * jn);
        a.vx += tx * jt * invMA;
        a.vz += tz * jt * invMA;
        b.vx -= tx * jt * invMB;
        b.vz -= tz * jt * invMB;

        // Subtle bounded yaw response on off-center corner taps
        const rax = px - a.wx;
        const raz = pz - a.wz;
        const rbx = px - b.wx;
        const rbz = pz - b.wz;
        const invIzA = a.traffic ? 0 : 1 / Math.max(1200, (vehA.massKg || 1300) * 2.2);
        const invIzB = b.traffic ? 0 : 1 / Math.max(1200, (vehB.massKg || 1300) * 2.2);
        a.yawRate = clamp((a.yawRate || 0) + clamp((rax * nz - raz * nx) * jn * invIzA * 0.45, -0.85, 0.85), -3.4, 3.4);
        b.yawRate = clamp((b.yawRate || 0) - clamp((rbx * nz - rbz * nx) * jn * invIzB * 0.45, -0.85, 0.85), -3.4, 3.4);

        const hit = clamp((closingN + pen * 4) / 14, 0.20, 1);
        a.collided = Math.max(a.collided || 0, hit);
        b.collided = Math.max(b.collided || 0, hit);
        a.lastContact = { wx: px, wz: pz, nx, nz, cat: COLLIDER_CAT.DYNAMIC_VEHICLE, kind: "vehicle", impact: hit };
        a.contactTimer = 0.18;
        b.lastContact = { wx: px, wz: pz, nx: -nx, nz: -nz, cat: COLLIDER_CAT.DYNAMIC_VEHICLE, kind: "vehicle", impact: hit };
        b.contactTimer = 0.18;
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
