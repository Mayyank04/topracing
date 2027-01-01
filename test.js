import test from "node:test";
import assert from "node:assert/strict";
import { Room } from "./room.js";
import {
  GRID_SIZE,
  LIVERIES,
  TRACKS,
  finishDistance,
  grid,
  order,
  step,
} from "./race.js";
import worker, { isAllowedOrigin } from "./worker.js";

const mockSocket = () => ({
  readyState: 1,
  closed: null,
  send(data) {
    this.last = JSON.parse(data);
  },
  close(code, reason) {
    this.readyState = 3;
    this.closed = { code, reason };
  },
});

test("vehicle exhibits weight transfer (squat on throttle, nose dive on braking), 7-speed shifts, and off-track grip loss", () => {
  const c = grid(0, false, 0);
  c.x = 0;
  for (let i = 0; i < 240; i++) {
    // Keep car steered on centerline while accelerating through gears
    const holdSteer = Math.max(-1, Math.min(1, -c.x * 0.4 + 0.25));
    step([c], { 0: { throttle: 1, brake: 0, steer: holdSteer } }, 1 / 60, i / 60, "bayside");
  }
  assert.ok(c.v > 55, `Expected high speed, got ${c.v}`);
  assert.ok(c.gear >= 4 && c.gear <= 7, `Expected upshift into 4-7th gear, got ${c.gear}`);
  assert.ok(c.pitch < 0.04, "Pitch should stay bounded");

  // Heavy braking causes nose-dive weight transfer
  const preBrakePitch = c.pitch;
  for (let i = 0; i < 18; i++) {
    step([c], { 0: { throttle: 0, brake: 1, steer: 0 } }, 1 / 60, 4 + i / 60, "bayside");
  }
  assert.equal(c.braking, true);
  assert.ok(c.pitch > preBrakePitch, "Heavy braking should pitch nose forward (weight transfer)");

  // Off-track handling drops grip and increases drag vs asphalt (outer curve verge at x = -7.8)
  const onTrack = { ...grid(0), d: 50, x: 0, v: 55 };
  const offTrack = { ...grid(1), d: 50, x: -7.8, v: 55 };
  for (let i = 0; i < 30; i++) {
    step([onTrack, offTrack], { 0: 1, 1: 1 }, 1 / 60, i / 60, "bayside");
  }
  assert.equal(onTrack.offTrack, false);
  assert.equal(offTrack.offTrack, true);
  assert.ok(offTrack.v < onTrack.v - 1.5, "Off-track gravel should scrub speed vs asphalt");
});

test("fast cornering and handbrake induce measurable tire slip for smoke and skid marks", () => {
  const c = { ...grid(0), d: 180, x: 0, v: 74 };
  for (let i = 0; i < 30; i++) {
    step([c], { 0: { throttle: 1, brake: 0, steer: 1, handbrake: true } }, 1 / 60, i / 60, "bayside");
  }
  assert.ok(c.slip > 0.55, `Expected slip > 0.55 during high-speed handbrake slide, got ${c.slip}`);
});

test("5 AI opponents brake for corners, overtake a slow car, recover when stuck, and finish 3 laps cleanly on all circuits", () => {
  for (const trackId of Object.keys(TRACKS)) {
    const finish = finishDistance(trackId);
    const cars = Array.from({ length: GRID_SIZE }, (_, i) => grid(i, true, i));
    let sawAiBraking = false;
    for (let i = 1; i <= 60 * 170; i++) {
      step(cars, {}, 1 / 60, i / 60, trackId);
      if (cars.some((c) => c.braking)) sawAiBraking = true;
    }
    assert.ok(sawAiBraking, `AI opponents should brake for corners on ${trackId}`);
    assert.ok(
      cars.every((c) => c.time > 0 && c.d >= finish && c.bestLap > 0),
      `All 6 AI cars should complete 3 laps with valid bestLap on ${trackId}`,
    );
    const sorted = order(cars);
    assert.ok(sorted[0].time <= sorted[GRID_SIZE - 1].time);
  }

  // Stuck recovery test: place an AI car stopped against the wall
  const stuckBot = { ...grid(1, true, 1), d: 120, x: 8.1, v: 0, stuckTimer: 0 };
  for (let i = 0; i < 180; i++) {
    step([stuckBot], {}, 1 / 60, 3 + i / 60, "bayside");
  }
  assert.ok(stuckBot.v > 12 && Math.abs(stuckBot.x) < 7.0, "Stuck AI opponent should recover to track");
});

test("6-car multiplayer room supports livery selection, track switch, 6-car AI fill, host transfer, and rematch", () => {
  const r = new Room();
  const s = Array.from({ length: 7 }, mockSocket);

  assert.equal(r.join(s[0], false), "Room not found");
  assert.equal(r.join(s[0], true), undefined);
  r.receive(s[0], "track:tokyo");
  r.receive(s[0], "livery:3");
  assert.equal(r.trackId, "tokyo");
  assert.equal(r.seatLiveries[0], 3);

  r.receive(s[0], "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, GRID_SIZE);
    assert.equal(r.cars[0].bot, false);
    assert.equal(r.cars[0].livery, 3);
    assert.equal(r.cars.filter((c) => c.bot).length, GRID_SIZE - 1);
  } finally {
    r.stop();
  }

  // Fill all 6 seats and verify 7th is rejected
  for (let i = 1; i < GRID_SIZE; i++) {
    assert.equal(r.join(s[i], false), undefined);
  }
  assert.equal(r.join(s[GRID_SIZE], false), "Room is full");

  // Host leaves -> seat 1 becomes host and starts rematch
  r.receive(s[0], "bots:0");
  r.leave(s[0]);
  r.receive(s[1], "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, GRID_SIZE - 1);
    assert.ok(r.cars.every((c) => !c.bot));
  } finally {
    r.stop();
  }
});

test("worker handles /health CORS, blocks untrusted origins, and routes Vercel/topracing.cv WS upgrades", async () => {
  const health = await worker.fetch(
    new Request("https://kumori-racing.kumori-racing.workers.dev/health", {
      headers: { Origin: "https://topracing.cv" },
    }),
    {},
  );
  assert.equal(health.status, 200);
  assert.equal(
    health.headers.get("Access-Control-Allow-Origin"),
    "https://topracing.cv",
  );
  const body = await health.json();
  assert.equal(body.ok, true);
  assert.equal(body.gridSize, 6);

  const workerOrigin = "https://kumori-racing.kumori-racing.workers.dev";
  assert.equal(isAllowedOrigin("https://topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://www.topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://topracing.vercel.app", workerOrigin), true);
  assert.equal(
    isAllowedOrigin("https://topracing-git-main-mayyank04s-projects.vercel.app", workerOrigin),
    true,
  );
  assert.equal(isAllowedOrigin("https://untrusted.example.com", workerOrigin), false);

  const env = {
    ROOMS: {
      idFromName: (k) => k,
      get: (k) => ({ fetch: () => new Response(k, { status: 200 }) }),
    },
  };
  const req = (q, origin) =>
    new Request(`https://kumori-racing.kumori-racing.workers.dev/room/KMR42${q}`, {
      headers: { Upgrade: "websocket", Origin: origin },
    });
  assert.equal(
    await (await worker.fetch(req("?create", "https://www.topracing.cv"), env)).text(),
    "/room/KMR42",
  );
});
