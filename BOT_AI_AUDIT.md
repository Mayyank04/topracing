# TOP RACING 5.2 — Racing AI Audit (`BOT_AI_AUDIT.md`)

- **Status:** `VERIFIED TECHNICALLY` (Audited on `ea6914c` / `v5.1.0-precision-baseline`)
- **Primary Files Audited:** `race.js` (lines `480–486`, `2056–2134`), `public/index.html` (`#rivals-picker`, `#level-picker`), `public/app.js` (`CAREER_EVENTS`, `startSolo`), `room.js`

---

## 1. Current V5.1 AI Architecture Findings

### What Works Today
- Bots already run on the same 4-wheel Pacejka rigid-body vehicle physics loop in `race.js` (`step()`) rather than a disconnected kinematic spline.
- Multiplayer (`room.js`) is strictly human-only (`botsInMultiplayer: false`).

### Critical Weaknesses Identified
1. **Only 4 Difficulty Levels Instead of 5 (`race.js:480–486`):**
   - Current `LEVELS`: `Clubman (1)`, `Pro (2)`, `Expert (3)`, `Legend (4)`.
   - Difficulty scales `aiPace` (`0.84`..`1.07`) and `cornerAggro` (`0.90`..`1.05`) directly as simple scalar pace multipliers rather than altering genuine decision-making (braking margin, lookahead, reaction latency, error modeling, overtaking/defensive awareness).
   - Missing required 5-tier scale: **Beginner, Amateur, Professional, Expert, Legend**.
2. **Zero Static Obstacle Awareness:**
   - Because V5.1 has no static colliders, bots only follow `sampleTrackWorld(net, d + lookDist)` + fixed `laneOffset = ((c.id % 3) - 1) * 1.25`. Once Phase 01 introduces solid obstacles (pillars, walls, barriers, stalled cars), stateless pure-pursuit bots will collide repeatedly without steering around obstructions.
3. **Robotic Identical Behavior & Missing Personalities:**
   - Every bot shares the exact same braking formula (`aBrakeEff = stats.brakeForce * 0.64`), identical steering gain (`0.85`), identical lookahead, and zero controlled human-like variation in reaction time, apex preference, slip tolerance, overtaking confidence, or defensive positioning.
   - Results display generic `AI Driver 1..5` instead of recognizable fictional competitors.
4. **Simplistic 1D Overtaking & No Defensive Line Logic:**
   - Overtaking only checks `other.d - c.d` in `2.5..34 m` and jumps `targetX = other.x ± 3.6` without verifying corridor clearance, closing-rate TTC safety, or slipstream timing. Zero defensive inside-line positioning when leading into a corner.
5. **Instant 2.0 s Teleport Recovery (`race.js:2125–2132`):**
   - Baseline test confirmed `teleportTriggeredAt2s: true`: when stalled (`speed < 2.2 m/s` for `2.0 s`), bots instantly snap forward (`c.d + 2`) with `v = 16 m/s` and `psi = track.yaw`, instead of physically engaging reverse gear, steering clear of the obstacle, and accelerating back onto the racing line.
6. **Limited Opponent Count Selector:**
   - `#rivals-picker` only offers `Solo (0)`, `3 AI`, `5 AI`, `Pure` — missing direct selection of `1`, `2`, `4` AI rivals.

---

## 2. Target Phase 02 Architecture ("Project Intelligent Rivals")

1. **10-Layer Layered Racing AI** on identical 4-wheel Pacejka + Phase 01 collision physics (zero artificial grip/speed/boost cheats, zero forward catch-up teleports).
2. **Staggered `20 Hz` High-Level Planning + `120 Hz` Control:** High-level route/corridor/overtake planning runs staggered by `(stepTick + c.id) % 6 === 0`, keeping 5-bot AI overhead `< 0.3 ms/step`.
3. **5 Meaningful Difficulty Levels:** `Beginner`, `Amateur`, `Professional`, `Expert`, `Legend` altering braking margins, corner grip usage, lookahead horizon, reaction lag, micro-error frequency, overtake confidence, and fuel-honest straightaway boost.
4. **6 Distinct Driver Personalities:** `Technical Specialist`, `Consistent Racer`, `Aggressive Competitor`, `Drift-Oriented Driver`, `Defensive Racer`, `Precision Driver` — each driving genuinely different lines, braking points, slip angles, and defensive/overtaking behavior.
5. **Physical Reverse-and-Steer Recovery FSM:** Stalled or wedged bots engage real Reverse (`gear = -1`), back away from contact normal, turn toward open track, and resume forward racing cleanly.
