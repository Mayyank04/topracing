// Top Racing — Deterministic Simcade Vehicle Physics, Worlds & Rules Engine
// Shared across browser client, Node dev server, and Cloudflare RaceRoom Durable Object.
// INVARIANT: Keep 0 backticks and 0 dollar-brace template tokens in this file for Worker deployment safety.

export const ENGINE_BUILD = {
  release: "5.0.0-apex-dynamics",
  physicsVersion: "v5-pacejka-world",
  netProtocol: 5,
  assetManifest: "v5-blender-pbr-10",
  storageSchema: "topracing_v5",
};

export const GRID_SIZE = 6;
export const FIXED_DT = 1 / 120;
export const CHECKPOINTS_PER_LAP = 4;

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
    cogH: 0.41,
    wheelbase: 2.48,
    trackW: 1.62,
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
    cogH: 0.42,
    wheelbase: 2.67,
    trackW: 1.65,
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
    cogH: 0.46,
    wheelbase: 2.74,
    trackW: 1.60,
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
    cogH: 0.43,
    wheelbase: 2.43,
    trackW: 1.54,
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
    cogH: 0.38,
    wheelbase: 2.75,
    trackW: 1.72,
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
    cogH: 0.49,
    wheelbase: 2.72,
    trackW: 1.66,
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
    cogH: 0.50,
    wheelbase: 2.52,
    trackW: 1.61,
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
    cogH: 0.59,
    wheelbase: 2.86,
    trackW: 1.74,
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
    cogH: 0.44,
    wheelbase: 2.40,
    trackW: 1.52,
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
    cogH: 0.39,
    wheelbase: 2.64,
    trackW: 1.68,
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
  { id: 1, name: "Clubman", aiPace: 0.84, cornerAggro: 0.92, boostChance: 0.15, xpMult: 1.0, desc: "Relaxed AI pace with forgiving corner entries" },
  { id: 2, name: "Pro", aiPace: 0.93, cornerAggro: 0.97, boostChance: 0.45, xpMult: 1.25, desc: "Clean apex lines and disciplined overtaking" },
  { id: 3, name: "Expert", aiPace: 1.0, cornerAggro: 1.02, boostChance: 0.75, xpMult: 1.6, desc: "Late braking, slipstream drafts and boost attacks" },
  { id: 4, name: "Legend", aiPace: 1.07, cornerAggro: 1.06, boostChance: 1.0, xpMult: 2.0, desc: "Apex Legend pace across every sector" },
];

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

export const TRACKS = {
  nurburgring: {
    id: "nurburgring",
    name: "Apex Circuit",
    season: "eifel-forest",
    seasonLabel: "Motorsport Facility · Banked Elevation",
    lighting: "eifel",
    subtitle: "7.1 km · Banked corners, forest climbs, overpass bridge & pit complex",
    elevLabel: "+38m climb · 9° bank",
    offroadSurface: "grass",
    urbanWalls: false,
    length: 2350,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 13.6,
    grip: 1.12,
    bridges: [[1480, 1610]],
    tunnels: [],
    vistas: [
      { d: 620, x: 24, name: "Carousel Overlook" },
      { d: 1545, x: 0, name: "Apex Steel Overpass" },
    ],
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
    name: "Sakura Summit",
    season: "sakura-day",
    seasonLabel: "Mountain Touge · Spring Blossoms",
    lighting: "sakura",
    subtitle: "6.5 km · Volcanic peak vista, cherry blossoms, red bridge & mountain pass",
    elevLabel: "+32m climb · 7° bank",
    offroadSurface: "dirt",
    urbanWalls: false,
    length: 2150,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 13.6,
    grip: 1.1,
    bridges: [[920, 1060]],
    tunnels: [],
    vistas: [
      { d: 560, x: -22, name: "Crimson Gate Ridge" },
      { d: 990, x: 0, name: "Sakura Gorge Bridge" },
    ],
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
    name: "Neon District",
    season: "shuto-night",
    seasonLabel: "Urban Night Circuit · Acoustic Tunnel",
    lighting: "night",
    subtitle: "5.6 km · Illuminated highway tunnel, steel truss bridge & night skyline",
    elevLabel: "+14m deck · 6° bank",
    offroadSurface: "gravel",
    urbanWalls: true,
    length: 1850,
    laps: 3,
    roadHalf: 6.8,
    wallHalf: 13.0,
    grip: 1.06,
    bridges: [[1340, 1480]],
    tunnels: [[780, 1040]],
    vistas: [
      { d: 615, x: 0, name: "Skyline Tower Straight" },
      { d: 910, x: 0, name: "Harbor Acoustic Tunnel" },
    ],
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
  bayside: {
    id: "bayside",
    name: "Pacific Run",
    season: "golden-sunset",
    seasonLabel: "Coastal Cliffs · Golden Ocean Highway",
    lighting: "golden-dusk",
    subtitle: "6.3 km · Ocean cliffs, sea stacks, golden harbor sweepers & lighthouse vista",
    elevLabel: "+12m coast · 5° bank",
    offroadSurface: "sand",
    urbanWalls: false,
    length: 2100,
    laps: 3,
    roadHalf: 7.0,
    wallHalf: 13.2,
    grip: 1.07,
    bridges: [[1180, 1310]],
    tunnels: [],
    vistas: [
      { d: 760, x: -20, name: "Pacific Sea-Stack Overlook" },
      { d: 1245, x: 0, name: "Harbor Causeway" },
    ],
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
  frozen: {
    id: "frozen",
    name: "Alpine Rush",
    season: "winter-snow",
    seasonLabel: "Snowy Mountain Pass · Avalanche Gallery",
    lighting: "winter",
    subtitle: "6.2 km · Falling snow, alpine peaks, rock snow-shed tunnel & glacial tarn",
    elevLabel: "+28m pass · 6° bank",
    offroadSurface: "snow",
    urbanWalls: false,
    length: 2050,
    laps: 3,
    roadHalf: 7.2,
    wallHalf: 13.4,
    grip: 1.02,
    bridges: [[460, 580]],
    tunnels: [[1120, 1320]],
    vistas: [
      { d: 520, x: 0, name: "Glacier Span Bridge" },
      { d: 1220, x: 0, name: "Avalanche Rock Gallery" },
    ],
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
    name: "Emerald Valley",
    season: "horizon-day",
    seasonLabel: "Countryside & Forest · Stone Bridge",
    lighting: "day",
    subtitle: "6.6 km · Rolling highland fells, dense beech forest, stone bridge & barn paddock",
    elevLabel: "+24m crest · 6° bank",
    offroadSurface: "grass",
    urbanWalls: false,
    length: 2200,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 13.6,
    grip: 1.09,
    bridges: [[1020, 1140]],
    tunnels: [],
    vistas: [
      { d: 1080, x: 0, name: "Old Stone River Arch" },
      { d: 1680, x: 24, name: "Highland Meadow Crest" },
    ],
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
  desert: {
    id: "desert",
    name: "Desert Mirage",
    season: "desert-canyon",
    seasonLabel: "Red Rock Canyons · Desert Highway",
    lighting: "desert",
    subtitle: "6.8 km · Sun-baked sandstone mesas, sandy off-road washes & canyon bridge",
    elevLabel: "+26m mesa · 7° bank",
    offroadSurface: "sand",
    urbanWalls: false,
    length: 2280,
    laps: 3,
    roadHalf: 7.4,
    wallHalf: 13.6,
    grip: 1.06,
    bridges: [[840, 970]],
    tunnels: [[1580, 1740]],
    vistas: [
      { d: 905, x: 0, name: "Red Canyon Span" },
      { d: 1660, x: 0, name: "Sandstone Rock Bore" },
    ],
    bend(d) {
      const a = (2 * Math.PI * d) / 2280;
      return 1 + 0.84 * Math.cos(2 * a) - 0.42 * Math.sin(4 * a) + 0.24 * Math.cos(6 * a);
    },
    elev(d) {
      const a = (2 * Math.PI * d) / 2280;
      return 10.5 * Math.sin(a) + 4.5 * Math.cos(2 * a) - 4.5;
    },
    bank(d) {
      return clamp(this.bend(d) * 0.038, -0.12, 0.12);
    },
  },
  drift_arena: {
    id: "drift_arena",
    name: "Apex Drift Arena",
    season: "eifel-forest",
    seasonLabel: "Virtual Drift Skidpad · Wide Hairpins",
    lighting: "eifel",
    subtitle: "4.8 km · Ultra-wide 29m drift stadium, clipping hairpins & skidpad testing circuit",
    elevLabel: "+6m camber · 4° bank",
    offroadSurface: "gravel",
    urbanWalls: false,
    length: 1600,
    laps: 3,
    roadHalf: 14.5,
    wallHalf: 24.0,
    grip: 0.98,
    bridges: [],
    tunnels: [],
    vistas: [
      { d: 400, x: 0, name: "North Clipping Sweeper" },
      { d: 1200, x: 0, name: "South Skidpad Hairpin" },
    ],
    bend(d) {
      const a = (2 * Math.PI * d) / 1600;
      return 1 + 0.86 * Math.sin(2 * a) + 0.42 * Math.cos(4 * a);
    },
    elev(d) {
      const a = (2 * Math.PI * d) / 1600;
      return 3.0 * Math.sin(2 * a);
    },
    bank(d) {
      return clamp(this.bend(d) * 0.025, -0.07, 0.07);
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

export function getTyre(index) {
  return TYRES[mod(index, TYRES.length)];
}

export function getBooster(index) {
  return BOOSTERS[mod(index, BOOSTERS.length)];
}

export function getLevel(levelId) {
  const n = Math.max(1, Math.min(LEVELS.length, Math.round(Number(levelId) || 2)));
  return LEVELS[n - 1];
}

export function inTunnel(trackOrId, d) {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  if (!t.tunnels || !t.tunnels.length) return false;
  const dm = mod(d, t.length);
  for (const seg of t.tunnels) {
    if (dm >= seg[0] && dm <= seg[1]) return true;
  }
  return false;
}

export function onBridge(trackOrId, d) {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  if (!t.bridges || !t.bridges.length) return false;
  const dm = mod(d, t.length);
  for (const seg of t.bridges) {
    if (dm >= seg[0] && dm <= seg[1]) return true;
  }
  return false;
}

export function hasGuardrail(trackOrId, d, side = 0) {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  if (t.urbanWalls) return true;
  if (inTunnel(t, d) || onBridge(t, d)) return true;
  const dm = mod(d, t.length);
  if (dm < 82 || dm > t.length - 44) return true;
  // On natural circuits, place guardrail only on extreme outside hairpins (>1.52 bend) so wide meadows/dunes stay open!
  const b = t.bend(dm);
  if (Math.abs(b) > 1.52) {
    const outSide = b > 0 ? -1 : 1;
    if (side === 0 || side === outSide) return true;
  }
  return false;
}

export function surfaceAt(trackOrId, d, x, weather = "clear") {
  const t = typeof trackOrId === "string" ? getTrack(trackOrId) : trackOrId || TRACKS.nurburgring;
  const w = normalizeWeather(weather);
  const absX = Math.abs(x);
  const sheltered = inTunnel(t, d);
  if (absX <= t.roadHalf) {
    if (!sheltered && w === "rain") return "wet";
    if (!sheltered && w === "snow" && t.season === "winter-snow") return "snow";
    if (absX >= t.roadHalf - 0.55 && Math.abs(t.bend(d)) > 1.05) return "curb";
    return "asphalt";
  }
  if (absX <= t.roadHalf + 3.4) {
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

export function grid(id, bot = false, liveryOrCfg = id % LIVERIES.length) {
  const cfg = normalizeCarConfig(liveryOrCfg);
  const d0 = -(id >> 1) * 8.5 - (id % 2 ? 2.5 : 0);
  const x0 = id % 2 ? 2.8 : -2.8;
  return {
    id,
    bot,
    traffic: false,
    livery: cfg.paint,
    cfg,
    d: d0,
    x: x0,
    prevD: d0,
    prevX: x0,
    prevYaw: 0,
    renderAlpha: 1,
    v: 0,
    dx: 0,
    yawOffset: 0,
    yawRate: 0,
    steerSmooth: 0,
    steerAngle: 0,
    driftAngle: 0,
    drifting: false,
    driftDuration: 0,
    driftScore: 0,
    driftChain: 1,
    brakeTapTimer: 0,
    reverseHold: 0,
    reversing: false,
    absActive: false,
    susp: [0, 0, 0, 0],
    suspVel: [0, 0, 0, 0],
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
  };
}

export function spawnTrafficCars(trackId = "nurburgring", count = 6) {
  const track = getTrack(trackId);
  const res = [];
  for (let i = 0; i < count; i++) {
    const lane = i % 2 === 0 ? track.roadHalf - 2.2 : -(track.roadHalf - 2.2);
    const d0 = 140 + (i * track.length) / count;
    res.push({
      ...grid(100 + i, true, { model: 1, paint: (i + 4) % LIVERIES.length }),
      traffic: true,
      d: d0,
      prevD: d0,
      x: lane,
      prevX: lane,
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

function evaluateTorqueCurve(rpmNorm, isElectric) {
  const r = clamp(rpmNorm, 0.14, 1.0);
  if (isElectric) {
    // High flat torque from 0 RPM tapering smoothly near peak speed
    return 1.32 - 0.18 * Math.pow(r, 1.6);
  }
  // Believable combustion torque band peaking around 0.68-0.84 RPM
  const bell = 1.0 - 0.34 * Math.pow((r - 0.72) / 0.72, 2);
  return 0.92 + 0.42 * bell;
}

function updateCheckpoints(c, track, time, totalLaps, finish, freeRoam, sprintFinishD) {
  if (c.traffic) return;
  if (freeRoam) return;

  // Sprint mode finishes at sprintFinishD cleanly after clearing sequential gates
  if (sprintFinishD > 0) {
    const gateStep = sprintFinishD / CHECKPOINTS_PER_LAP;
    const expectedD = (c.nextCp + 1) * gateStep;
    const gateHalf = Math.max(track.roadHalf * 2.6, 20.0);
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

  // Circuit sequential sector checkpoints at 25%, 50%, 75% of each lap
  const lapBase = (c.lap - 1) * track.length;
  const gateHalf = Math.max(track.roadHalf * 2.6, 20.0);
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

  // Lap & race completion require sequential sector checkpoints 1..3 cleared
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
    for (const c of cars) {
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
  for (const c of cars) {
    c.renderAlpha = alpha;
  }
  return stepsRun;
}

export function step(cars, inputs, dt, time, trackId = "nurburgring", opts = {}) {
  const track = getTrack(trackId);
  const totalLaps = opts.laps >= 1 && opts.laps <= 10 ? opts.laps : track.laps;
  const finish = track.length * totalLaps;
  const freeRoam = !!opts.freeRoam;
  const sprintFinishD = opts.sprint ? Math.round(track.length * 0.94) : 0;
  const levelCfg = getLevel(opts.level || 2);
  const tcsMode = opts.tcs || "on";
  const absEnabled = opts.abs !== "off";
  const driftAssist = opts.driftAssist !== "off";
  const steerAssist = opts.steerAssist || "normal"; // "off" | "normal" | "high"
  const manualGear = !!opts.manualGear;
  const autoNitro = !!opts.autoNitro;
  const boostAllowed = opts.boostAllowed !== false;
  const weather = normalizeWeather(opts.weather || "clear");
  const isWetWeather = weather === "rain";
  const isSnowWeather = weather === "snow";
  const forceScale = track.id === "tokyo" ? 5.0 : track.id === "bayside" ? 4.8 : 4.55;

  for (const c of cars) {
    c.collided = Math.max(0, (c.collided || 0) - dt * 4);
    c.overrun = Math.max(0, (c.overrun || 0) - dt);
    c.sparkPower = Math.max(0, (c.sparkPower || 0) - dt * 4.2);
    c.justTakedown = Math.max(0, (c.justTakedown || 0) - dt);
    c.perfectShift = Math.max(0, (c.perfectShift || 0) - dt);
    c.inTunnel = inTunnel(track, c.d);

    if (c.time) {
      c.v = Math.max(0, c.v - 18 * dt);
      c.d += c.v * dt;
      c.braking = false;
      c.reversing = false;
      c.absActive = false;
      c.boost = false;
      c.drafting = false;
      c.drifting = false;
      c.yawOffset = (c.yawOffset || 0) * Math.max(0, 1 - dt * 6);
      c.yawRate = 0;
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
      const wLim = hasGuardrail(track, c.d, Math.sign(c.x || wDir)) ? track.wallHalf - 1.05 : 74.0;
      c.x = clamp(c.x + c.dx * dt, -wLim, wLim);
      c.d += c.v * dt;
      c.drifting = false;
      c.driftAngle = 0;
      c.yawOffset = 0;
      c.yawRate = 0;
      c.boost = false;
      c.braking = true;
      c.reversing = false;
      c.slip = 1.2;
      c.sparkPower = Math.max(c.sparkPower, c.wipeout > 0.55 ? 0.8 : 0.28);
      updateCheckpoints(c, track, time, totalLaps, finish, freeRoam, sprintFinishD);
      continue;
    }

    // Street traffic cruisers glide smoothly in their lane around the circuit
    if (c.traffic) {
      c.v += (26 - c.v) * Math.min(1, dt * 3);
      c.d += c.v * dt;
      c.x += ((c.laneX ?? 4.5) - c.x) * Math.min(1, dt * 3);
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

    const curve = track.bend(c.d);
    const bankRad = track.bank ? track.bank(c.d) : 0;
    const rawForce = curve * (c.v / 62) * (c.v / 62) * forceScale * Math.sign(c.v || 1);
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
        boostAllowed &&
        upcoming < 1.15 &&
        c.v > 48 &&
        c.fuel > (levelCfg.id >= 3 ? 28 : 65) &&
        ((c.id + levelCfg.id) % 10) / 10 < levelCfg.boostChance;
      ctrl.handbrake = false;

      const lateralGain = Math.max(9.5, Math.min(17.2, c.v * 0.88));
      ctrl.steer = clamp((targetX - c.x) * 0.58 + force / lateralGain, -1, 1);
    }

    // Manual recovery ([R]) for human driver; automatic 2s stuck recovery for AI ONLY
    if (time > 2.2 && Math.abs(c.v) < 2.2) {
      c.stuckTimer = (c.stuckTimer || 0) + dt;
    } else {
      c.stuckTimer = 0;
    }
    if (ctrl.reset) {
      c.x = 0;
      c.dx = 0;
      c.slipBeta = 0;
      c.yawOffset = 0;
      c.yawRate = 0;
      c.driftAngle = 0;
      c.drifting = false;
      c.v = Math.max(0, Math.min(c.v, 10));
      c.gear = 1;
      c.reversing = false;
      c.stuckTimer = 0;
      continue;
    } else if (c.bot && c.stuckTimer >= 2.0) {
      c.x *= 0.25;
      c.dx = 0;
      c.slipBeta = 0;
      c.yawOffset = 0;
      c.yawRate = 0;
      c.v = Math.max(c.v, 14);
      c.stuckTimer = 0;
    }

    const prevV = c.v;
    const prevDx = c.dx || 0;
    const absX = Math.abs(c.x);
    const surfName = surfaceAt(track, c.d, c.x, weather);
    const surf = SURFACE_PHYSICS[surfName] || SURFACE_PHYSICS.asphalt;
    const onVerge = absX > track.roadHalf;
    const onCurb = surfName === "curb";

    // Zero automatic off-track punishment/reset; distinct physical surfaces!
    c.offTrack = false;
    c.onVerge = onVerge;
    c.onCurb = onCurb;
    c.surface = surfName;

    // Accumulate realistic wetness and off-road dirt/snow coating on lower body
    const wetTarget = !c.inTunnel && isWetWeather ? 1 : 0;
    c.wetness = clamp((c.wetness || 0) + (wetTarget - (c.wetness || 0)) * dt * 0.65, 0, 1);
    if (onVerge && Math.abs(c.v) > 8) {
      c.dirtness = clamp((c.dirtness || 0) + dt * 0.09, 0, 1);
    } else if (isWetWeather && Math.abs(c.v) > 16) {
      c.dirtness = Math.max(0, (c.dirtness || 0) - dt * 0.06);
    }

    // Surface grip combines vehicle offroad capability, tyre compound, and stance!
    let surfGrip = surf.grip;
    let surfDrag = surf.rollDrag;
    let offBonus = 1.0;
    if (surfName === "wet") {
      surfGrip = clamp(surf.grip * tyre.wetGrip, 0.65, 1.02);
    } else if (onVerge) {
      offBonus = clamp(veh.offroadCap * tyre.offroadGrip * stance.offroadBonus, 0.62, 1.42);
      surfGrip = clamp(surf.grip * (0.75 + 0.35 * offBonus), 0.52, 0.98);
      surfDrag = Math.max(1.12, surf.rollDrag / (0.65 + 0.45 * offBonus));
    }

    // Exhaust overrun pop-and-bang (skipped on electric hypercar!)
    const isAntiLag = booster.id === "antilag" || veh.id === "rally";
    if (!c.bot && !veh.isElectric && c.prevThrottle > 0.55 && ctrl.throttle < 0.12 && c.rpm > 0.58 && c.v > 24) {
      c.overrun = isAntiLag ? 0.36 : 0.24;
    }
    c.prevThrottle = ctrl.throttle;

    // Speed-sensitive steering response
    const speedSteerScale = clamp(1.04 - (Math.abs(c.v) / 118) * 0.46, 0.56, 1.04);
    const steerRate = Math.abs(ctrl.steer) > Math.abs(c.steerSmooth || 0) ? 12.2 : 19.5;
    c.steerSmooth = (c.steerSmooth || 0) + (ctrl.steer - (c.steerSmooth || 0)) * Math.min(1, dt * steerRate);
    const steerInput = c.bot ? ctrl.steer : c.steerSmooth;

    // Reverse Gear & ABS Braking State Machine
    let wantReverse = false;
    let activeBrake = ctrl.brake;
    let activeThrottle = ctrl.throttle;
    if (!c.bot) {
      if (ctrl.brake > 0.15 && ctrl.throttle < 0.1) {
        if (c.v <= 0.65) {
          c.reverseHold = (c.reverseHold || 0) + dt;
          if (c.reverseHold >= 0.14 || c.v < -0.1) {
            wantReverse = true;
            activeBrake = 0;
          }
        } else {
          c.reverseHold = 0;
        }
      } else if (c.v < -0.15 && ctrl.throttle > 0.1) {
        // Braking out of reverse back to forward gear
        activeBrake = ctrl.throttle;
        activeThrottle = 0;
        c.reverseHold = 0;
      } else {
        c.reverseHold = 0;
      }
    }
    c.reversing = wantReverse || c.v < -0.2;

    c.braking = activeBrake > 0.08 && Math.abs(c.v) > 1.2;
    const brakeLockPenalty = !absEnabled && c.braking && activeBrake > 0.72 && surfGrip < 0.92 ? 0.78 : 1.0;
    c.absActive = absEnabled && c.braking && activeBrake > 0.65 && Math.abs(c.v) > 14 && surfGrip < 0.96;
    c.brakeHeat = clamp(
      (c.brakeHeat || 0) + (c.braking && Math.abs(c.v) > 30 ? dt * 1.45 * activeBrake : -dt * 0.42),
      0,
      1,
    );

    c.boost = boostAllowed && ctrl.boost && c.fuel > 0 && c.v > 6 && !c.braking && !c.reversing;
    const regenRate = (c.braking ? booster.brakeRegen : booster.regen) + (c.drifting ? 22 : 0);
    c.fuel = clamp(c.fuel + dt * (c.boost ? -booster.drain : ctrl.boost ? 0 : regenRate), 0, 100);

    c.shiftTimer = Math.max(0, (c.shiftTimer || 0) - dt);
    const shiftFactor = c.shiftTimer > 0 ? 0.82 : 1;

    // Elevation gradient & aerodynamic downforce + drag
    const slope = track.elev ? (track.elev(c.d + 2) - track.elev(c.d - 2)) * 0.25 : 0;
    const gradeForce = clamp(-slope * 7.2, -3.2, 3.2);
    const downforceGrip = 1.0 + veh.clDownforce * c.v * c.v;

    // Longitudinal acceleration / braking / reverse
    const massAccelRatio = 1280 / Math.max(950, stats.massKg);
    const torqueCurve = evaluateTorqueCurve(c.rpm || 0.2, !!veh.isElectric);
    const draftFactor = drafting ? 0.74 : 1.0;
    const aeroDrag = c.v * Math.abs(c.v) * veh.cdAero * draftFactor;
    const deepOffroad = absX > track.wallHalf;
    const offViscous = deepOffroad
      ? Math.abs(c.v) * Math.max(0.25, surfDrag - 1.0) * (0.165 / Math.max(0.65, offBonus)) * Math.sign(c.v || 0)
      : onVerge
        ? Math.abs(c.v) * Math.max(0, surfDrag - 1.0) * (0.025 / Math.max(0.65, offBonus)) * Math.sign(c.v || 0)
        : 0;
    const rollingDrag = Math.sign(c.v || 0) * veh.rollRes * surfDrag + offViscous;
    const slipScrub = c.drifting ? 0 : Math.max(0, (c.slip || 0) - 0.65) * 6.5 * Math.sign(c.v || 1);
    const driftScrub = Math.abs(c.driftAngle || 0) * 2.2 * Math.sign(c.v || 1);
    const handbrakeDrag = ctrl.handbrake && Math.abs(c.v) > 3 ? 3.8 * Math.sign(c.v) : 0;

    let gearEff = 1;
    if (!c.bot && manualGear && !c.reversing) {
      const gs = stats.gearSpeeds;
      const g = clamp(c.gear || 1, 1, 7);
      if (c.v > gs[g] + 3.5) gearEff = 0.28;
      else if (g > 2 && c.v < gs[g - 1] * 0.52) gearEff = 0.66;
    }

    // Traction control limits wheelspin loss on loose/wet surfaces
    const driveTraction =
      veh.drivetrainType === "AWD"
        ? Math.min(1.05, surfGrip * 1.12)
        : veh.drivetrainType === "FWD"
          ? Math.min(1.0, surfGrip * 1.02)
          : tcsMode === "on"
            ? Math.min(1.0, surfGrip * 1.04)
            : surfGrip;

    let dv = 0;
    if (wantReverse) {
      const revAccel = 16.5 * clamp(massAccelRatio, 0.85, 1.15) * Math.max(0.65, surfGrip);
      dv = -ctrl.brake * revAccel + gradeForce - aeroDrag - rollingDrag;
    } else if (c.v < -0.15 && activeBrake > 0.1) {
      // Decelerating from reverse back to standstill
      dv = activeBrake * stats.brakeForce * 0.85 + gradeForce - rollingDrag;
    } else {
      const forwardDrive =
        activeThrottle * stats.accel * torqueCurve * shiftFactor * gearEff * driveTraction * (0.88 + 0.12 * massAccelRatio);
      const brakeDecel = activeBrake * stats.brakeForce * Math.max(0.62, surfGrip) * brakeLockPenalty;
      dv =
        forwardDrive +
        (c.boost ? booster.thrust : 0) +
        gradeForce -
        brakeDecel -
        handbrakeDrag -
        driftScrub -
        aeroDrag -
        rollingDrag -
        slipScrub;
    }

    let rawV = c.v + dv * dt;
    if (!wantReverse && c.v >= 0 && activeBrake > 0.1 && rawV < 0) {
      rawV = 0;
    }
    if (c.v < 0 && activeBrake > 0.1 && !wantReverse && rawV > 0) {
      rawV = 0;
    }
    rawV = clamp(rawV, -18.0, stats.boostTopSpeed);
    if (!c.boost && rawV > stats.topSpeed) {
      c.v =
        c.v > stats.topSpeed
          ? Math.max(stats.topSpeed, c.v - (8.0 + (c.v - stats.topSpeed) * 1.5) * dt)
          : stats.topSpeed;
    } else {
      c.v = rawV;
    }
    const aLong = (c.v - prevV) / Math.max(0.001, dt);

    // =========================================================================
    // TRUE SLIP-ANGLE (slipBeta) VELOCITY-COUPLED SIMCADE DRIFT PHYSICS (V4.0)
    // chassis yaw = velAngle + slipBeta -> zero false drift on normal gripped turns!
    // =========================================================================
    const baseTrackGrip = (track.grip || 1.08) * surfGrip * downforceGrip;
    const surfaceGrip = baseTrackGrip * stats.gripMult;
    const frontLoadBonus = c.braking ? clamp(1 + Math.max(0, -aLong) * 0.0055, 1, 1.2) : 1;
    const revSteerSign = c.v < -0.2 ? -1 : 1;
    const targetSteerAngle = steerInput * revSteerSign * (0.50 * speedSteerScale);
    c.steerAngle += (targetSteerAngle - c.steerAngle) * Math.min(1, dt * 15);

    const speedAbs = Math.abs(c.v);
    const velAngle = speedAbs > 2.0 ? Math.atan2(c.dx || 0, Math.max(3.5, speedAbs)) : 0;

    if (!c.bot && c.v > 6) {
      c.brakeTapTimer = ctrl.brake > 0.25 && c.v > 22 ? 0.42 : Math.max(0, (c.brakeTapTimer || 0) - dt);
      const isRwd = veh.drivetrainType === "RWD";
      const isAwd = veh.drivetrainType === "AWD";
      const isFwd = veh.drivetrainType === "FWD";
      const betaNow = c.slipBeta || 0;

      // Genuine rear traction loss conditions (never triggered by normal gripped lane changes!)
      const ebrakeSlip = ctrl.handbrake && speedAbs > 11;
      const brakeTapKick =
        c.brakeTapTimer > 0 && activeThrottle > 0.45 && Math.abs(steerInput) > 0.45 && c.v > 22;
      const rwdPowerOversteer =
        isRwd &&
        activeThrottle > 0.75 &&
        Math.abs(steerInput) > 0.58 &&
        c.v > 20 &&
        (tcsMode === "off" || (tcsMode === "sport" && Math.abs(betaNow) > 0.10) || Math.abs(betaNow) > 0.14);
      const awdHoldSlide = isAwd && Math.abs(betaNow) > 0.14 && activeThrottle > 0.42;
      const looseOverload =
        surfGrip < 0.84 && Math.abs(steerInput) > 0.68 && speedAbs > 26 && activeThrottle > 0.65;

      let rearGripScale = 1.0;
      if (ebrakeSlip) {
        rearGripScale = isFwd ? 0.54 : 0.20;
      } else if (brakeTapKick) {
        rearGripScale = isFwd ? 0.76 : 0.34;
      } else if (rwdPowerOversteer) {
        rearGripScale = tcsMode === "off" ? 0.36 : 0.46;
      } else if (awdHoldSlide) {
        rearGripScale = 0.54;
      } else if (looseOverload) {
        rearGripScale = 0.48;
      } else if (isFwd && activeThrottle > 0.5) {
        rearGripScale = 0.96;
      }

      const breakingRear = rearGripScale < 0.85;
      const counterSteering =
        Math.abs(betaNow) > 0.08 &&
        Math.sign(steerInput) === -Math.sign(betaNow) &&
        Math.abs(steerInput) > 0.10;

      // Under normal grip (rearGripScale >= 0.85), zero oversteer excitation -> |slipBeta| stays < 0.03 rad!
      let oversteerTorque = 0;
      if (breakingRear && !counterSteering) {
        const kickGain = ebrakeSlip ? (isFwd ? 4.4 : 11.5) : brakeTapKick ? 8.6 : isRwd ? 7.2 : 5.4;
        oversteerTorque = steerInput * kickGain * (1.0 - rearGripScale * 0.55);
        if (Math.abs(betaNow) > 0.12 && activeThrottle > 0.4 && !isFwd) {
          oversteerTorque += Math.sign(betaNow) * activeThrottle * (isRwd ? 2.1 : 1.35);
        }
      }

      // Pacejka-lite rear tyre restoring torque (strong when gripping; progressive when sliding!)
      const restoreGain = breakingRear
        ? 3.8 * rearGripScale * Math.max(0.65, surfGrip)
        : 14.5 * Math.max(0.65, surfGrip);
      const rearRestoringTorque = -Math.tanh(betaNow * 2.4) * restoreGain;

      // Countersteering balances and holds a controllable 18-35 deg drift smoothly!
      const counterTorque = counterSteering
        ? steerInput * (isRwd ? 4.4 : 3.6) - betaNow * 0.85
        : 0;

      // Spinout guard caps excessive angle smoothly without snapping
      const limitRad = isFwd ? 0.36 : driftAssist ? 0.58 : 0.82;
      const excessBeta = Math.max(0, Math.abs(betaNow) - limitRad) * Math.sign(betaNow);
      const assistDamp = clamp(-excessBeta * (driftAssist ? 9.5 : 5.5), -6.5, 6.5);
      const yawDamp = -(c.yawRate || 0) * (breakingRear ? (driftAssist ? 4.6 : 3.6) : 7.6);

      const betaAccel = oversteerTorque + rearRestoringTorque + counterTorque + assistDamp + yawDamp;
      c.yawRate = clamp((c.yawRate || 0) + betaAccel * dt, -4.2, 4.2);
      const maxBeta = isFwd ? 0.42 : driftAssist ? 0.72 : 0.94;
      c.slipBeta = clamp(betaNow + c.yawRate * dt, -maxBeta, maxBeta);

      // Clean rapid alignment back to velAngle when no drift excitation & wheel centered
      if (!breakingRear && Math.abs(steerInput) < 0.12) {
        c.slipBeta *= Math.max(0, 1 - dt * 7.5);
        c.yawRate *= Math.max(0, 1 - dt * 9.0);
      }
      if (Math.abs(c.slipBeta) < 0.002 && Math.abs(c.yawRate) < 0.02) {
        c.slipBeta = 0;
        c.yawRate = 0;
      }

      // Chassis heading = velocity angle + true rear slip angle (zero sideways crabbing!)
      c.driftAngle = c.slipBeta;
      c.yawOffset = velAngle + c.slipBeta;

      const wasDrifting = !!c.drifting;
      const prevDur = c.driftDuration || 0;
      c.drifting = Math.abs(c.slipBeta) > 0.175 && c.v > 13;
      c.driftDuration = c.drifting ? prevDur + dt : 0;
      if (c.drifting) {
        const deg = Math.abs(c.slipBeta) * 57.3;
        c.driftScore = (c.driftScore || 0) + (125 + deg * 6.8 + c.v * 1.8) * dt * (c.driftChain || 1);
        c.driftChain = Math.min(5, 1 + Math.floor((c.driftDuration || 0) / 1.4));
      } else if (wasDrifting && prevDur > 0.65 && activeThrottle > 0.5 && !veh.isElectric) {
        c.overrun = 0.32;
        c.v = Math.min(stats.boostTopSpeed, c.v + 2.4);
      }
      c._rearGripScale = rearGripScale;
    } else {
      c.slipBeta = (c.slipBeta || 0) * Math.max(0, 1 - dt * 9);
      c.yawRate = 0;
      c.driftAngle = c.slipBeta;
      c.yawOffset = velAngle * 0.85 + c.slipBeta;
      c.drifting = false;
      c.driftDuration = 0;
      c._rearGripScale = 1.0;
    }

    // Couple lateral velocity (dx) directly to front/rear tyre forces + heading thrust vector!
    const steerAssistGain = steerAssist === "high" ? 1.12 : steerAssist === "off" ? 0.92 : 1.0;
    const tcsSlipBonus =
      !c.bot && activeThrottle > 0.7 && Math.abs(steerInput) > 0.42 && c.v > 20
        ? tcsMode === "off"
          ? 0.4
          : tcsMode === "sport"
            ? 0.2
            : 0
        : 0;
    const wetSlipBonus = surfName === "wet" && Math.abs(steerInput) > 0.5 && c.v > 38 ? 0.14 : 0;

    // Velocity vector lags chassis yaw when rear tyres break traction, producing genuine slip angle beta!
    const rearTraction = c._rearGripScale ?? 1.0;
    const noseThrustLat =
      c.v > 8 ? Math.sin(c.slipBeta || 0) * (activeThrottle * (veh.drivetrainType === "AWD" ? 11.0 : 7.8)) : 0;
    const fwdUndersteer = veh.drivetrainType === "FWD" && activeThrottle > 0.8 && c.v > 35 ? 0.91 : 1.0;
    const maxLatAuthority =
      Math.min(18.5, speedAbs * 0.94) *
      surfaceGrip *
      frontLoadBonus *
      steerAssistGain *
      fwdUndersteer *
      (0.55 + 0.45 * rearTraction);
    const desiredDx =
      steerInput * revSteerSign * maxLatAuthority + noseThrustLat - force;

    const lateralDemand =
      Math.abs(force) +
      Math.abs(steerInput) * (speedAbs * 0.125) +
      (ctrl.handbrake ? 6.8 : 0);
    const gripCapacity = Math.max(4.5, 13.0 * baseTrackGrip * (1 - activeBrake * 0.12));
    const targetSlip =
      speedAbs > 10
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
      (c.drifting ? 4.8 : ctrl.handbrake ? 4.1 : 7.6) *
      (1 - Math.min(0.38, c.slip * 0.26)) *
      Math.max(0.65, surfGrip);
    c.dx += (desiredDx - c.dx) * Math.min(1, dt * lateralStiffness);
    if (!c.bot && Math.abs(ctrl.steer) < 0.05 && !ctrl.handbrake && !c.drifting) {
      c.dx *= Math.max(0, 1 - dt * 1.8);
    }
    c.x += c.dx * dt;
    const aLat = (c.dx - prevDx) / Math.max(0.001, dt) + force;

    // =========================================================================
    // 4-CORNER INDEPENDENT SUSPENSION COMPRESSION, REBOUND & WEIGHT TRANSFER
    // =========================================================================
    const pitchTransfer = clamp(-aLong * (veh.cogH / Math.max(2.0, veh.wheelbase)) * 0.011, -0.055, 0.042);
    const rollTransfer = clamp(-aLat * (veh.cogH / Math.max(1.4, veh.trackW)) * 0.012 + (c.driftAngle || 0) * 0.06, -0.088, 0.088);
    c.pitch += (pitchTransfer - (c.pitch || 0)) * Math.min(1, dt * 11);
    c.roll += (rollTransfer - (c.roll || 0)) * Math.min(1, dt * 9.5);

    if (!c.susp || c.susp.length !== 4) c.susp = [0, 0, 0, 0];
    if (!c.suspVel || c.suspVel.length !== 4) c.suspVel = [0, 0, 0, 0];
    const stiffK = 140 * stance.stiff * (TUNES[c.cfg?.tune || 0]?.stiff || 1);
    const dampC = 20 * Math.sqrt(stance.stiff);
    const leftOnCurb = c.x < -(track.roadHalf - 0.85) && c.x > -(track.roadHalf + 0.9);
    const rightOnCurb = c.x > (track.roadHalf - 0.85) && c.x < (track.roadHalf + 0.9);
    const bumpFreq = time * (24 + speedAbs * 0.75);
    const surfBumpAmp = surf.bump * clamp(speedAbs / 32, 0, 1.4);

    for (let wi = 0; wi < 4; wi++) {
      const isFront = wi < 2;
      const isLeft = wi % 2 === 0;
      const staticLoad =
        (isFront ? -c.pitch : c.pitch) * 0.55 +
        (isLeft ? c.roll : -c.roll) * 0.45;
      const kerbBump =
        ((isLeft && leftOnCurb) || (!isLeft && rightOnCurb)) && speedAbs > 6
          ? 0.032 + Math.sin(bumpFreq + wi * 1.1) * 0.012
          : 0;
      const roadBump = Math.sin(bumpFreq + wi * 1.7 + c.d * 0.35) * surfBumpAmp;
      const targetComp = clamp(staticLoad + kerbBump + roadBump, -0.075, 0.082);
      const springF = (targetComp - c.susp[wi]) * stiffK - c.suspVel[wi] * dampC;
      c.suspVel[wi] += springF * dt;
      c.susp[wi] = clamp(c.susp[wi] + c.suspVel[wi] * dt, -0.085, 0.085);
    }

    // Physical boundaries: guardrails on bridges/tunnels/urban/grandstands; open ±78m terrain elsewhere!
    const sideSign = Math.sign(c.x || 1);
    const walled = hasGuardrail(track, c.d, sideSign);
    const wallLimit = walled ? track.wallHalf - 1.05 : 78.0;
    if (Math.abs(c.x) > wallLimit) {
      const sign = Math.sign(c.x);
      const intoWall = sign * c.dx;
      c.x = sign * wallLimit;
      c.sparkSide = sign;
      if (walled && speedAbs > 14) {
        c.sparkPower = Math.max(c.sparkPower || 0, clamp(0.4 + Math.abs(intoWall) * 0.08, 0.4, 1));
      }
      if (intoWall > 1.2) {
        const impact = Math.min(1, intoWall / 12);
        c.v *= Math.max(0.84, 1 - intoWall * 0.016);
        c.dx = -sign * Math.max(1.2, intoWall * 0.32);
        if (walled) c.collided = Math.max(c.collided, impact);
      } else {
        c.dx = -sign * 0.5;
      }
    }

    c.d += c.v * dt;
    if (freeRoam && c.d < 0) c.d += track.length;

    // 7-speed DCT (Auto or Manual Q/E / LB/RB) + Reverse Gear (-1) + Perfect Shift
    const gs = stats.gearSpeeds;
    if (c.reversing) {
      c.gear = -1;
      c.rpm = clamp(0.24 + (Math.abs(c.v) / 18.0) * 0.68, 0.18, 0.96);
    } else {
      let nextGear = clamp(c.gear > 0 ? c.gear : 1, 1, 7);
      if (!c.bot && manualGear) {
        if (ctrl.shiftUp && nextGear < 7) {
          if (c.rpm >= 0.85 && c.rpm <= 0.97 && c.v > 14) {
            c.perfectShift = 0.7;
            c.v = Math.min(stats.boostTopSpeed, c.v + 1.15);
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
        for (let g = 1; g <= 7; g++) {
          if (c.v >= gs[g - 1] - (g > 1 ? 2.4 : 0)) nextGear = g;
        }
        if (nextGear > c.gear && c.gear > 0) c.shiftTimer = 0.058;
      }
      c.gear = nextGear;
      const low = gs[nextGear - 1];
      const high = gs[nextGear];
      const gearFrac = clamp((c.v - low) / Math.max(1, high - low), 0, 1);
      c.rpm = c.v < 1 ? 0.16 : clamp(0.32 + gearFrac * 0.68, 0.16, 1);
    }

    updateCheckpoints(c, track, time, totalLaps, finish, freeRoam, sprintFinishD);
  }

  // Car-to-car collision, side-swipe sparks & Takedown wipeout physics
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

      const wLimCol = hasGuardrail(track, a.d, 0) ? track.wallHalf - 1.05 : 74.0;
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
