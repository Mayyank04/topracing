import test from "node:test";
import assert from "node:assert/strict";
import { Room } from "./room.js";
import {
  CARS,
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

test("all 4 car archetypes accelerate, shift gears or run EV, and trail-brake with sharper turn-in", () => {
  for (let i = 0; i < CARS.length; i++) {
    const c = grid(0, false, i);
    for (let t = 0; t < 180; t++) {
      step([c], { 0: 1 }, 1 / 60, t / 60, "tokyo");
    }
    assert.ok(c.v > 40, `Car ${CARS[i].name} should exceed 40 m/s`);
    if (CARS[i].gears === 1) {
      assert.equal(c.gear, 0, "EV car should stay in EV gear 0");
    } else {
      assert.ok(c.gear >= 2 && c.gear <= CARS[i].gears, `Car ${CARS[i].name} should shift up`);
    }

    // Verify Kumori trail-braking rule: turning while braking rotates faster than coast-turning
    const coastCar = { ...c, d: 100, x: 0, v: 50, dx: 0 };
    const brakeCar = { ...c, d: 100, x: 0, v: 50, dx: 0 };
    step([coastCar], { 0: 8 }, 1 / 60, 1, "tokyo");
    step([brakeCar], { 0: 8 | 2 }, 1 / 60, 1, "tokyo");
    assert.ok(
      brakeCar.dx > coastCar.dx,
      `Car ${CARS[i].name} should gain sharper lateral turn-in under trail braking`,
    );
  }
});

test("boost drains fuel and recharges when released", () => {
  const c = grid(0, false, 0);
  c.v = 30;
  step([c], { 0: 1 | 16 }, 0.1, 1, "tokyo");
  assert.equal(c.boost, true);
  assert.ok(c.fuel < 100);
  const drained = c.fuel;
  step([c], { 0: 1 }, 0.1, 1.1, "tokyo");
  assert.equal(c.boost, false);
  assert.ok(c.fuel > drained);
});

test("AI rivals complete full races cleanly on both Tokyo Expressway and Night Circuit", () => {
  for (const trackId of Object.keys(TRACKS)) {
    const finish = finishDistance(trackId);
    const cars = [0, 1, 2, 3].map((i) => grid(i, true, i));
    for (let i = 1; i <= 90 * 140; i++) {
      step(cars, {}, 1 / 90, i / 90, trackId);
    }
    assert.ok(
      cars.every((c) => c.time > 0 && c.d === finish),
      `All AI rivals should finish ${trackId}`,
    );
    const sorted = order(cars);
    assert.ok(sorted[0].time <= sorted[3].time);
  }
});

test("room supports 1-player AI-filled start, car/track selection, 4-seat cap, host transfer, and rematch", () => {
  const r = new Room();
  const s = Array.from({ length: 5 }, mockSocket);

  assert.equal(r.join(s[0], false), "Room not found");
  assert.equal(r.join(s[0], true), undefined);
  r.receive(s[0], "track:night");
  r.receive(s[0], "car:2");
  assert.equal(r.trackId, "night");
  assert.equal(r.seatCars[0], 2);

  // With fillBots=true (default), host can start solo with 3 AI bots
  r.receive(s[0], "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, 4);
    assert.equal(r.cars[0].bot, false);
    assert.equal(r.cars[0].car, 2);
    assert.equal(r.cars.filter((c) => c.bot).length, 3);
    assert.equal(r.join(s[1], false), "Race already in progress");
  } finally {
    r.stop();
  }

  // Test PvP-only toggle (fillBots=false) requiring >= 2 humans
  r.receive(s[0], "bots:0");
  assert.equal(r.fillBots, false);
  r.receive(s[0], "start");
  assert.equal(r.phase, "results");

  // Fill all 4 seats and verify 5th is blocked
  assert.equal(r.join(s[1], false), undefined);
  assert.equal(r.join(s[2], false), undefined);
  assert.equal(r.join(s[3], false), undefined);
  assert.equal(r.join(s[4], false), "Room is full");

  // Non-host cannot start
  r.receive(s[1], "start");
  assert.equal(r.phase, "results");

  // Host leaves -> seat 1 becomes host and can start a pure 3-driver PvP race
  r.leave(s[0]);
  r.receive(s[1], "start");
  try {
    assert.equal(r.phase, "race");
    assert.equal(r.cars.length, 3);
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
  assert.equal(body.service, "kumori-racing");

  const workerOrigin = "https://kumori-racing.kumori-racing.workers.dev";
  assert.equal(isAllowedOrigin("https://topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://www.topracing.cv", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://topracing.vercel.app", workerOrigin), true);
  assert.equal(
    isAllowedOrigin("https://topracing-git-main-mayyank04s-projects.vercel.app", workerOrigin),
    true,
  );
  assert.equal(isAllowedOrigin("http://localhost:3000", workerOrigin), true);
  assert.equal(isAllowedOrigin("https://untrusted.example.com", workerOrigin), false);

  const badNoWs = await worker.fetch(
    new Request("https://kumori-racing.kumori-racing.workers.dev/room/12345"),
    {},
  );
  assert.equal(badNoWs.status, 400);

  const badOrigin = await worker.fetch(
    new Request("https://kumori-racing.kumori-racing.workers.dev/room/KMR42?create", {
      headers: { Upgrade: "websocket", Origin: "https://untrusted.example.com" },
    }),
    {},
  );
  assert.equal(badOrigin.status, 400);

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
    await (await worker.fetch(req("?create", "https://topracing.cv"), env)).text(),
    "/room/KMR42",
  );
  assert.equal(
    await (await worker.fetch(req("", "https://topracing-git-main-mayyank04s-projects.vercel.app"), env)).text(),
    "/room/KMR42",
  );
});
