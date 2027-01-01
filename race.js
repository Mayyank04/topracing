export const COLORS = ["#ff3b30", "#ff9e2c", "#2ce6c8", "#f3f1ec"];

export const TRACKS = {
  tokyo: {
    id: "tokyo",
    name: "Tokyo Expressway",
    subtitle: "3.6 km · 2 Laps · Elevated Wangan Viaduct",
    length: 1800,
    laps: 2,
    roadHalf: 6.6,
    wallHalf: 8.0,
    bend(d) {
      const a = (2 * Math.PI * d) / 1800;
      return 1 + 0.72 * Math.cos(2 * a) - 0.35 * Math.cos(4 * a);
    },
  },
  night: {
    id: "night",
    name: "Night Circuit",
    subtitle: "4.5 km · 3 Laps · Technical Touge Loop",
    length: 1500,
    laps: 3,
    roadHalf: 6.3,
    wallHalf: 7.6,
    bend(d) {
      const a = (2 * Math.PI * d) / 1500;
      return 1 + 1.05 * Math.sin(3 * a) + 0.55 * Math.cos(6 * a);
    },
  },
};

export const TRACK_LIST = Object.values(TRACKS);

export const CARS = [
  {
    id: "kmr34",
    name: "KMR-34 GT",
    classLabel: "AWD Twin-Turbo · 6-Speed",
    topSpeed: 82,
    accel: 19.6,
    evBoost: 0,
    grip: 1.05,
    gears: 6,
    audio: "turbo",
    summary: "Balanced AWD traction with steady corner exit.",
    stats: { speed: 88, accel: 84, grip: 86 },
  },
  {
    id: "huracan",
    name: "V10 Huracan Spec",
    classLabel: "RWD Mid-V10 · 7-Speed",
    topSpeed: 86,
    accel: 20.3,
    evBoost: 0,
    grip: 0.98,
    gears: 7,
    audio: "v10",
    summary: "Highest terminal velocity for long expressway runs.",
    stats: { speed: 96, accel: 88, grip: 78 },
  },
  {
    id: "taycan",
    name: "Taycan EV-S",
    classLabel: "AWD Dual-Motor · Direct EV",
    topSpeed: 79,
    accel: 18.6,
    evBoost: 5.4,
    grip: 1.04,
    gears: 1,
    audio: "ev",
    summary: "Instant electric launch torque with single-gear drive.",
    stats: { speed: 82, accel: 96, grip: 84 },
  },
  {
    id: "rallye",
    name: "AE-205 Rallye",
    classLabel: "FWD Lightweight · 5-Speed",
    topSpeed: 77,
    accel: 19.0,
    evBoost: 0,
    grip: 1.15,
    gears: 5,
    audio: "rally",
    summary: "Lightest chassis with sharp trail-brake turn-in.",
    stats: { speed: 78, accel: 82, grip: 96 },
  },
];

export function getTrack(trackId) {
  return TRACKS[trackId] || TRACKS.tokyo;
}

export function getCar(carIndex) {
  return CARS[((Number(carIndex) || 0) % CARS.length + CARS.length) % CARS.length];
}

export function finishDistance(trackId = "tokyo") {
  const t = getTrack(trackId);
  return t.length * t.laps;
}

export function grid(id, bot = false, carIndex = id % CARS.length) {
  const spec = getCar(carIndex);
  return {
    id,
    bot,
    car: ((Number(carIndex) || 0) % CARS.length + CARS.length) % CARS.length,
    d: -(id >> 1) * 7,
    x: id % 2 ? 2.2 : -2.2,
    v: 0,
    dx: 0,
    fuel: 100,
    boost: false,
    braking: false,
    gear: spec.gears === 1 ? 0 : 1,
    rpm: 0.18,
    time: 0,
  };
}

export function step(cars, inputs, dt, time, trackId = "tokyo") {
  const track = getTrack(trackId);
  const finish = track.length * track.laps;
  const forceScale = track.id === "night" ? 4.35 : 5.1;

  for (const c of cars) {
    if (c.time) continue;
    const spec = getCar(c.car);
    let k = inputs[c.id] || 0;
    const curve = track.bend(c.d);
    const force = curve * (c.v / 60) ** 2 * forceScale;
    let steer = Number(!!(k & 8)) - Number(!!(k & 4));

    const brakingNow = !!(k & 2) && c.v > 2;
    const lateralAuthority =
      Math.min(13.6, c.v * 0.84) *
      spec.grip *
      (brakingNow && c.v > 8 ? 1.18 : 1);

    if (c.bot) {
      const target = Math.sin(time * 0.62 + c.id * 2.5) * (track.roadHalf * 0.4);
      const safeLat = Math.max(7.5, lateralAuthority);
      steer = Math.max(-1, Math.min(1, (target - c.x) * 0.48 + force / safeLat));
      const cornerPenalty = Math.max(0, Math.abs(curve) - 1.05) * 9.5;
      const aiPace = spec.topSpeed * (0.76 + (c.id % 3) * 0.03) - cornerPenalty;
      k = c.v < aiPace ? 1 : c.v > aiPace + 7 ? 2 : 0;
    }

    c.braking = !!(k & 2) && c.v > 2;
    c.boost = !!(k & 16) && c.fuel > 0 && c.v > 5;
    c.fuel = Math.max(
      0,
      Math.min(100, c.fuel + dt * (c.boost ? -28 : k & 16 ? 0 : 6)),
    );

    const edge = Math.abs(c.x) > track.roadHalf;
    const lowEndEv =
      spec.evBoost > 0 && c.v < 56 ? spec.evBoost * (1 - c.v / 62) : 0;
    const drag = (c.v * c.v) * (0.0038 + (86 - spec.topSpeed) * 0.000045);
    const maxV = spec.topSpeed + (c.boost ? 7.5 : 0);

    const dv =
      (k & 1 ? spec.accel + lowEndEv : 0) -
      (k & 2 ? 36 : 0) -
      2.6 -
      drag +
      (c.boost ? 21 : 0) -
      (edge ? Math.min(22, c.v * 0.65) : 0);

    c.v = Math.max(0, Math.min(maxV, c.v + dt * dv));

    const effectiveLat =
      Math.min(13.6, c.v * 0.84) *
      spec.grip *
      (c.braking && c.v > 8 ? 1.18 : 1);

    c.dx += (steer * effectiveLat - force - c.dx) * Math.min(1, dt * 6.4);
    c.x += c.dx * dt;

    if (Math.abs(c.x) > track.wallHalf - 0.55) {
      c.x = Math.sign(c.x) * (track.wallHalf - 0.55);
      c.dx *= -0.28;
      c.v *= 0.85;
    }

    c.d += c.v * dt;

    if (spec.gears === 1) {
      c.gear = 0;
      c.rpm = Math.min(1, 0.14 + (c.v / spec.topSpeed) * 0.86);
    } else {
      const ratio = Math.min(0.999, Math.max(0, c.v / (spec.topSpeed * 1.03)));
      const scaled = ratio * spec.gears;
      c.gear = Math.min(spec.gears, Math.floor(scaled) + 1);
      c.rpm =
        c.v < 1
          ? 0.18
          : Math.min(1, 0.34 + (scaled - Math.floor(scaled)) * 0.66);
    }

    if (c.d >= finish) {
      c.d = finish;
      c.time = time;
    }
  }

  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      if (
        a.time ||
        b.time ||
        Math.abs(a.d - b.d) > 4.2 ||
        Math.abs(a.x - b.x) > 2.05
      ) {
        continue;
      }
      const push = (a.x < b.x ? -1 : 1) * (2.05 - Math.abs(a.x - b.x)) * 0.5;
      a.x += push;
      b.x -= push;
      const [back, front] = a.d < b.d ? [a, b] : [b, a];
      if (front.v < back.v) {
        const delta = (back.v - front.v) * 0.55;
        back.v -= delta;
        front.v += delta;
      }
    }
  }
}

export const order = (cars) =>
  [...cars].sort((a, b) => {
    if (a.time && b.time) return a.time - b.time;
    if (a.time) return -1;
    if (b.time) return 1;
    return b.d - a.d;
  });
