# TOP RACING 5.2 — Bot AI Acceptance Matrix (`BOT_AI_ACCEPTANCE_MATRIX.md`)

- **Phase:** Phase 02 — Project Intelligent Rivals
- **Verification Harness:** `scripts/verify-v52-ai.mjs` + `npm test` (`17/17 PASS`)
- **Status:** `VERIFIED TECHNICALLY` (Complete multi-bot races across all 8 circuits, 5 difficulties, 3 weathers, obstacle/overtaking & physical reverse recovery)

---

## 1. 10-Layer Intelligent AI Architecture

All single-player bots run on the **identical 4-wheel Pacejka rigid-body dynamics and Phase 01 solid collision engine** as human players (`0` speed multipliers > vehicle top speed, `0` artificial grip cheats, `0` forward catch-up teleports, `0` obstacle pass-through, `0` bots in online multiplayer):

1. **Route Planning:** `156–252 m` multi-corner curvature, road width, bridge/tunnel & elevation slope scan.
2. **Racing-Line Selection:** Dynamic Outside -> Inside Apex -> Outside Exit solver modulated by driver personality `apexShift`.
3. **Local Obstacle & Rival Awareness:** `3`-lane forward corridor scoring against `net.colliderGrid` (`SOLID_STATIC` obstacles) and nearby vehicles (`cars[]`).
4. **Surface & Weather Speed Planning:** Physics-based corner & braking envelope using live surface friction (`asphalt`, `wet`, `snow`, `gravel`, `dirt`, `sand`), downhill grade penalty, and speed-scaled boost lookahead (`>= 84 m` / `1.45 s`).
5. **Steering Control:** Speed-sensitive Ackermann pure-pursuit + curvature feedforward + yaw/slip counter-steer damping filtered by difficulty `reactionHz`.
6. **Throttle & Brake Control:** Progressive throttle (`throttleCap` & slip-angle easing), smooth trail-braking, and fuel-limited straightaway boost.
7. **Overtaking FSM:** `RACE -> OVERTAKE` lane commitment verified against obstacles/rivals with Time-To-Collision rear-end safety braking (non-ramming).
8. **Defensive Positioning:** Fair single-move inside-line claim on `Professional`/`Expert`/`Legend` when challenged within `pers.defendDist` approaching a braking zone (`> 5.2 m` behind).
9. **Physical Reverse-and-Steer Recovery FSM:** Stalled or wrong-way bots engage actual Reverse Gear (`gear = -1`), steer away from contact normals, and smoothly rejoin (`0` catch-up teleports).
10. **Difficulty & Staggered Execution:** High-level planning staggered at `20 Hz` near human cars (`10 Hz` beyond `260 m`) feeding `120 Hz` vehicle control.

---

## 2. Five Physics-Honest Difficulty Levels (2-Lap 5-Bot Races, `nurburgring`)

| Level | Name | `cornerGripUse` | `brakeMargin` | `throttleCap` | `errorAmp` | `boostChance` | Avg Finish (5 Bots) | Best Finish | Within Physics Cap | All Finished |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| 1 | **Beginner** | `0.72` | `1.44` | `0.80` | `0.75` | `0.05` | **134.15 s** | `119.37 s` | **YES** | **5 / 5** |
| 2 | **Amateur** | `0.80` | `1.28` | `0.88` | `0.42` | `0.22` | **114.22 s** | `108.77 s` | **YES** | **5 / 5** |
| 3 | **Professional** | `0.87` | `1.15` | `0.94` | `0.18` | `0.48` | **106.24 s** | `101.06 s` | **YES** | **5 / 5** |
| 4 | **Expert** | `0.93` | `1.06` | `0.98` | `0.07` | `0.74` | **105.24 s** | `94.06 s` | **YES** | **5 / 5** |
| 5 | **Legend** | `0.98` | `1.00` | `1.00` | `0.02` | `0.95` | **97.55 s** | `90.20 s` | **YES** | **5 / 5** |

Monotonic Difficulty Scaling (`Legend < Expert < Professional < Amateur < Beginner`): **PASS**.

---

## 3. Six Distinct Fictional Driver Personalities

| ID | Driver Name | Driving Personality | `apexShift` | `brakeBias` | `slipTol` | `overtakeBias` | `defendDist` | Preferred Vehicles |
|---|---|---|---:|---:|---:|---:|---:|---|
| `technical` | **Kenji Sato** | Technical Specialist | `1.14` | `0.97` | `0.14` | `0.86` | `11 m` | GT3, Coupe, Concept |
| `consistent` | **Elena Vance** | Consistent Racer | `1.00` | `1.02` | `0.11` | `0.76` | `10 m` | Supercar, GT3, Hyper-EV |
| `aggressive` | **Marcus Thorne** | Aggressive Competitor | `0.94` | `0.93` | `0.18` | `1.18` | `15 m` | Muscle, Supercar, Tuner |
| `drift` | **Sora Takahashi** | Drift-Oriented Driver | `1.08` | `0.96` | `0.25` | `0.88` | `9 m` | Coupe, Rally, Muscle |
| `defensive` | **Liam O'Connor** | Defensive Racer | `0.92` | `1.04` | `0.12` | `0.68` | `18 m` | Tuner, SUV, Classic |
| `precision` | **Aria Lindqvist** | Precision Driver | `1.18` | `0.98` | `0.10` | `0.96` | `13 m` | Hyper-EV, Concept, GT3 |

---

## 4. Behavioral, Weather & CPU Verification

| Test Case | Measured Result | Verdict |
|---|---|---|
| All 8 Circuits 3-Lap Completion (`GRID_SIZE = 6` bots, `Professional`) | `48 / 48` bot finishes across all 8 circuits (`npm test` #10) | **PASS** |
| Weather Adaptation (`hakone` Clear vs Rain vs `frozen` Snow) | Clear `107.73 s` -> Rain `117.96 s` -> Snow `118.92 s` (`100%` finished) | **PASS** |
| Clean Non-Ramming Overtake (approaching `18 m/s` human car at `56 m/s`) | `passedCleanly: true`, `heavyHit: false`, `maxLatOffsetM: 2.83 m`, `overtakeCount: 1` | **PASS** |
| Physical Reverse-and-Steer Recovery (wedged nose-first into wall) | `engagedReverseGear: true`, `minReverseSpeedMs: -6.11 m/s`, `recoveredForward: true`, `maxSingleFrameMoveM: 0.49 m` (`noTeleport: true`) | **PASS** |
| Staggered AI + Physics CPU Benchmark (`1`, `3`, `5` Bots) | `1 bot: 0.0093 ms` / `3 bots: 0.0157 ms` / `5 bots: 0.0232 ms` avg (`0.0297 ms` P95) | **PASS** |
| Human-Only Multiplayer Restriction (`room.js` & `worker.js`) | `botsInMultiplayer: false`, `0` AI fillers in online rooms (`npm test` #12 & #15) | **PASS** |
