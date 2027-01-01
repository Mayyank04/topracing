export const GRID_SIZE = 6;

export const LIVERIES = [
  {
    id: "papaya",
    name: "Papaya Spark",
    hex: "#ff7a00",
    caliper: "#d92323",
    accent: "#ff9e2c",
  },
  {
    id: "silica",
    name: "Silica White",
    hex: "#eef2f6",
    caliper: "#ff7a00",
    accent: "#d9e2ec",
  },
  {
    id: "napier",
    name: "Napier Teal",
    hex: "#14d8b4",
    caliper: "#ff7a00",
    accent: "#2ce6c8",
  },
  {
    id: "volcano",
    name: "Volcano Red",
    hex: "#d92323",
    caliper: "#eab308",
    accent: "#ff4742",
  },
  {
    id: "sarthe",
    name: "Sarthe Grey",
    hex: "#647285",
    caliper: "#ff7a00",
    accent: "#94a3b8",
  },
  {
    id: "solar",
    name: "Solar Gold",
    hex: "#eab308",
    caliper: "#d92323",
    accent: "#facc15",
  },
];

export const COLORS = LIVERIES.map((l) => l.hex);

export const TRACKS = {
  bayside: {
    id: "bayside",
    name: "Bayside Street Circuit",
    lighting: "golden-dusk",
    subtitle: "6.3 km · 3 Laps · Golden-Hour Harbor Avenue",
    length: 2100,
    laps: 3,
    roadHalf: 7.0,
    wallHalf: 9.2,
    bend(d) {
      const a = (2 * Math.PI * d) / 2100;
      return 1 + 0.96 * Math.sin(3 * a) + 0.58 * Math.cos(6 * a);
    },
  },
  tokyo: {
    id: "tokyo",
    name: "Tokyo Expressway",
    lighting: "night",
    subtitle: "5.4 km · 3 Laps · Elevated Wangan Night Loop",
    length: 1800,
    laps: 3,
    roadHalf: 6.8,
    wallHalf: 8.6,
    bend(d) {
      const a = (2 * Math.PI * d) / 1800;
      return 1 + 0.78 * Math.cos(2 * a) - 0.36 * Math.cos(4 * a);
    },
  },
};

export const TRACK_LIST = Object.values(TRACKS);

export const SUPERCAR = {
  name: "765LT GT-Spec",
  drivetrain: "4.0L Twin-Turbo V8 · 7-Speed DCT · RWD",
  massKg: 1339,
  topSpeed: 86, // 310 km/h
  boostTopSpeed: 92, // 331 km/h
  accel: 22.8,
  brakeForce: 42.0,
  gearSpeeds: [0, 17, 30, 44, 58, 70, 81, 95],
};

export function getTrack(trackId) {
  return TRACKS[trackId] || TRACKS.bayside;
}

export function getLivery(index) {
  return LIVERIES[((Number(index) || 0) % LIVERIES.length + LIVERIES.length) % LIVERIES.length];
}

export function finishDistance(trackId = "bayside") {
  const t = getTrack(trackId);
  return t.length * t.laps;
}

export function grid(id, bot = false, liveryIndex = id % LIVERIES.length) {
  const liv = ((Number(liveryIndex) || 0) % LIVERIES.length + LIVERIES.length) % LIVERIES.length;
  return {
    id,
    bot,
    livery: liv,
    d: -(id >> 1) * 8.5 - (id % 2 ? 2.5 : 0),
    x: id % 2 ? 2.8 : -2.8,
    v: 0,
    dx: 0,
    steerAngle: 0,
    pitch: 0,
    roll: 0,
    slip: 0,
    offTrack: false,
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

function decodeInput(raw) {
  if (raw && typeof raw === "object") {
    return {
      throttle: Math.max(0, Math.min(1, Number(raw.throttle) || 0)),
      brake: Math.max(0, Math.min(1, Number(raw.brake) || 0)),
      steer: Math.max(-1, Math.min(1, Number(raw.steer) || 0)),
      boost: !!raw.boost,
      handbrake: !!raw.handbrake,
      reset: !!raw.reset,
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
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function step(cars, inputs, dt, time, trackId = "bayside") {
  const track = getTrack(trackId);
  const finish = track.length * track.laps;
  const forceScale = track.id === "bayside" ? 4.9 : 5.3;

  for (const c of cars) {
    c.collided = Math.max(0, (c.collided || 0) - dt * 4);
    if (c.time) {
      c.v = Math.max(0, c.v - 18 * dt);
      c.d += c.v * dt;
      c.braking = false;
      c.boost = false;
      c.slip = 0;
      continue;
    }

    let ctrl = decodeInput(inputs[c.id]);
    const curve = track.bend(c.d);
    const force = curve * (c.v / 56) ** 2 * forceScale;

    if (c.bot) {
      // Corner lookahead across next 75m so opponents brake realistically before apexes
      const b1 = Math.abs(track.bend(c.d + 22));
      const b2 = Math.abs(track.bend(c.d + 46));
      const b3 = Math.abs(track.bend(c.d + 72));
      const upcoming = Math.max(Math.abs(curve), b1, b2, b3);

      // Apex racing line: outside -> inside -> outside
      const apexBias = -Math.sign(curve) * Math.min(3.4, Math.abs(curve) * 1.45);
      const laneOffset = ((c.id % 3) - 1) * 1.1;
      let targetX = clamp(apexBias + laneOffset, -(track.roadHalf - 1.5), track.roadHalf - 1.5);

      // Clean overtaking: detect slower car ahead within 24m in same lane
      let blockingGap = Infinity;
      for (const other of cars) {
        if (other.id === c.id || other.time) continue;
        const ahead = other.d - c.d;
        if (ahead > 2.5 && ahead < 26 && Math.abs(other.x - c.x) < 2.55) {
          if (other.v < c.v + 5) {
            blockingGap = Math.min(blockingGap, ahead);
            const passRight = other.x + 3.2;
            const passLeft = other.x - 3.2;
            if (Math.abs(passRight) < track.roadHalf - 1.2) targetX = passRight;
            else if (Math.abs(passLeft) < track.roadHalf - 1.2) targetX = passLeft;
            else targetX = -Math.sign(other.x || 1) * (track.roadHalf - 1.8);
          }
        }
      }

      // Pace variation across the 5 AI opponents so pack spreads organically
      const skill = 0.88 + ((c.id * 37) % 11) * 0.012;
      const cornerSpeedCap = Math.max(46, 84 - Math.max(0, upcoming - 0.95) * 14.5) * skill;
      const desiredV = blockingGap < 9 ? Math.min(cornerSpeedCap, 44) : cornerSpeedCap;

      ctrl.throttle = c.v < desiredV - 0.8 ? 1 : 0;
      ctrl.brake = c.v > desiredV + 2.5 ? clamp((c.v - desiredV) / 14, 0.28, 1) : 0;
      ctrl.boost = upcoming < 1.05 && c.v > 45 && c.fuel > 65 && c.id % 2 === 1;
      ctrl.handbrake = false;

      const lateralGain = Math.max(8, Math.min(14.5, c.v * 0.82));
      ctrl.steer = clamp((targetX - c.x) * 0.55 + force / lateralGain, -1, 1);
    }

    // Stuck recovery (both AI automatic after 2s and manual R reset for player)
    if (time > 2.2 && c.v < 3.0) {
      c.stuckTimer = (c.stuckTimer || 0) + dt;
    } else {
      c.stuckTimer = 0;
    }
    if (ctrl.reset || (c.bot && c.stuckTimer >= 2.0)) {
      c.x *= 0.25;
      c.dx = 0;
      c.v = Math.max(c.v, 11);
      c.stuckTimer = 0;
    }

    const prevV = c.v;
    const offTrack = Math.abs(c.x) > track.roadHalf;
    c.offTrack = offTrack;

    c.braking = ctrl.brake > 0.08 && c.v > 2.5;
    c.boost = ctrl.boost && c.fuel > 0 && c.v > 8 && !c.braking;
    c.fuel = clamp(c.fuel + dt * (c.boost ? -26 : ctrl.boost ? 0 : 6.5), 0, 100);

    // Gear shift torque dip timer
    c.shiftTimer = Math.max(0, (c.shiftTimer || 0) - dt);
    const shiftFactor = c.shiftTimer > 0 ? 0.68 : 1;

    // Longitudinal forces: engine torque curve, aero drag, braking, off-track gravel resistance
    const speedRatio = c.v / SUPERCAR.topSpeed;
    const torqueCurve = 1.15 - 0.35 * speedRatio;
    const aeroDrag = c.v * c.v * 0.0034;
    const rollingDrag = offTrack ? 8.5 + c.v * 0.48 : 1.9;
    const slipScrub = Math.max(0, c.slip - 0.55) * 9.5;
    const handbrakeDrag = ctrl.handbrake && c.v > 3 ? 22 : 0;

    const maxV = c.boost ? SUPERCAR.boostTopSpeed : SUPERCAR.topSpeed;
    const dv =
      ctrl.throttle * SUPERCAR.accel * torqueCurve * shiftFactor +
      (c.boost ? 17.5 : 0) -
      ctrl.brake * SUPERCAR.brakeForce -
      handbrakeDrag -
      aeroDrag -
      rollingDrag -
      slipScrub;

    c.v = clamp(c.v + dv * dt, 0, maxV);
    const aLong = (c.v - prevV) / Math.max(0.001, dt);

    // Weight transfer onto front axle during braking sharpens turn-in; off-track halves grip
    const surfaceGrip = offTrack ? 0.54 : 1.08;
    const frontLoadBonus = c.braking ? clamp(1 + Math.max(0, -aLong) * 0.006, 1, 1.2) : 1;
    const steerInput = ctrl.steer;
    const targetSteerAngle = steerInput * (0.48 - Math.min(0.28, (c.v / 90) * 0.28));
    c.steerAngle += (targetSteerAngle - c.steerAngle) * Math.min(1, dt * 14);

    // Friction circle lateral authority and progressive grip loss (slip)
    const maxLatAuthority = Math.min(14.6, c.v * 0.88) * surfaceGrip * frontLoadBonus;
    const desiredDx = steerInput * maxLatAuthority - force;
    const lateralDemand = Math.abs(force) + Math.abs(steerInput) * (c.v * 0.14) + (ctrl.handbrake ? 6.5 : 0);
    const gripCapacity = Math.max(3.5, (offTrack ? 6.2 : 11.4) * (1 - ctrl.brake * 0.15));
    const targetSlip = c.v > 10 ? clamp((lateralDemand / gripCapacity) - 0.58, 0, 1.4) : 0;
    c.slip += (targetSlip - c.slip) * Math.min(1, dt * 10);

    // Under heavy grip loss, response softens so car feels weighty and slides progressively
    const lateralStiffness = (ctrl.handbrake ? 3.2 : offTrack ? 3.6 : 6.4) * (1 - Math.min(0.45, c.slip * 0.35));
    c.dx += (desiredDx - c.dx) * Math.min(1, dt * lateralStiffness);
    c.x += c.dx * dt;

    // Chassis pitch (nose dive on brake, squat on gas) and roll (cornering weight transfer)
    const targetPitch = clamp(-aLong * 0.00145, -0.052, 0.032);
    const targetRoll = clamp((-force * 0.0044) + steerInput * (c.v / 85) * 0.038, -0.064, 0.064);
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 11);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 9);

    // Guardrail barrier collision with realistic glance-off (never glues car to wall)
    const wallLimit = track.wallHalf - 1.05;
    if (Math.abs(c.x) > wallLimit) {
      const sign = Math.sign(c.x);
      const intoWall = sign * c.dx;
      c.x = sign * wallLimit;
      if (intoWall > 1.2) {
        const impact = Math.min(1, intoWall / 12);
        c.v *= Math.max(0.76, 1 - intoWall * 0.024);
        c.dx = -sign * Math.max(1.4, intoWall * 0.35);
        c.collided = Math.max(c.collided, impact);
      } else {
        c.dx = -sign * 0.6;
        c.v = Math.max(0, c.v - c.v * 0.55 * dt);
      }
    }

    c.d += c.v * dt;

    // 7-speed dual-clutch gear & RPM simulation
    let nextGear = 1;
    const gs = SUPERCAR.gearSpeeds;
    for (let g = 1; g <= 7; g++) {
      if (c.v >= gs[g - 1] - (g > 1 ? 2.2 : 0)) nextGear = g;
    }
    if (nextGear > c.gear) c.shiftTimer = 0.075;
    c.gear = nextGear;
    const low = gs[nextGear - 1];
    const high = gs[nextGear];
    const gearFrac = clamp((c.v - low) / Math.max(1, high - low), 0, 1);
    c.rpm = c.v < 1 ? 0.16 : clamp(0.32 + gearFrac * 0.68, 0.16, 1);

    // Lap boundary crossing & lap timer tracking
    if (c.d >= c.lap * track.length && c.lap < track.laps) {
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

  // Car-to-car body collisions with realistic weight transfer & impact trigger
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
      a.x += dir * overlapX * 0.52;
      b.x -= dir * overlapX * 0.52;
      const [back, front] = a.d < b.d ? [a, b] : [b, a];
      const relV = Math.max(0, back.v - front.v);
      if (relV > 0.2) {
        const delta = relV * 0.52;
        back.v -= delta;
        front.v += delta * 0.85;
        const hit = clamp((relV + overlapX * 6) / 14, 0.2, 1);
        a.collided = Math.max(a.collided, hit);
        b.collided = Math.max(b.collided, hit);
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
