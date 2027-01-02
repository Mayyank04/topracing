# TOP RACING 5.2 — Collision Acceptance Matrix (`COLLISION_ACCEPTANCE_MATRIX.md`)

- **Phase:** Phase 01 — Project Solid World
- **Physics Version:** `v5.2-pacejka-solid-world` (`5.2.0-project-precision`)
- **Verification Harness:** `scripts/verify-v52-collision.mjs` + `npm test` (`17/17 PASS`)
- **Status:** `VERIFIED TECHNICALLY` & `VERIFIED THROUGH GAMEPLAY` (Live browser screenshot & debug wireframe inspection completed)

---

## 1. Architecture Summary

- **Shared Deterministic Pipeline (`race.js` -> `compileTrackNetwork`):** `compileTrackSceneryAndColliders(t, net)` builds both `net.sceneryPlan` (consumed 1:1 by `public/world.js`) and `net.colliders` + `20 m` `net.colliderGrid` (consumed identically by browser client, Node dev server, and Cloudflare Worker `RaceRoom` — `0` backticks, `0` `${`).
- **Explicit Categories (`COLLIDER_CAT`):**
  1. `SOLID_STATIC (1)`: Buildings/villas/chalets/skyscrapers, FIA pit garages & Race Control Tower, grandstands, bridge parapets & piers, tunnel walls & portals, gantry & Torii pillars, plaza outer tire-stack barriers/floodlight masts/pavilions, sandstone mesas, boulders/rocks, 3D tree trunks (`r = 0.32–0.58 m`, trunk base only — never canopy), snow berms, dry-stone walls, parked paddock vehicles, two-sided Armco/concrete guardrails.
  2. `DYNAMIC_VEHICLE (2)`: True symmetric 2D SAT OBB-vs-OBB hulls derived from measured GLB bounds (`VEHICLES[0..9].hullHalfW/hullHalfL`).
  3. `LIGHTWEIGHT_PROP (3)`: Knockable streetlamp poles, corner chevron signposts, brake marker boards (`150/100/50`), and Drift Zone feather-flag poles (minor speed scrub + rattle without dead-stopping cars).
  4. `NON_SOLID_TRIGGER (4)`: Grass tufts, undergrowth bushes, smoke, checkpoints, and 16 On-Map Drift Zones (`0` blocking impulse).
- **Continuous Collision Detection (CCD):** Adaptive sub-sweeps (`<= 0.30 m` per micro-step, max `6`) during fixed `120 Hz` integration (`avgStepMs = 0.0123 ms`).
- **Developer Debug Overlay:** Disabled by default (`gameOpts.collisionDebug = false`, `[Alt+C]` or Settings). Renders 3D cyan vehicle OBBs, vermilion static colliders, yellow lightweight props, emerald triggers, white/magenta contact normals, broad-phase candidate count, and collision step time (`media/v52/collision/collision-debug-overlay.png`).

---

## 2. All 8 Maps — Collider Coverage & Clearance Verification

| Track ID | Map Name | `SOLID_STATIC` | `LIGHTWEIGHT_PROP` | Triggers | Grid Cells (`20 m`) | Road Intrusions | Plaza Intrusions | Representative Obstacle Tests | Verdict |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| `hakone` | Sakura Summit | 1,134 | 177 | 5 | 743 | **0** | **0** | `9 / 9` | **PASS** |
| `drift_arena` | Apex Drift Complex | 686 | 126 | 5 | 558 | **0** | **0** | `6 / 6` | **PASS** |
| `nurburgring` | Apex Circuit | 914 | 185 | 5 | 710 | **0** | **0** | `8 / 8` | **PASS** |
| `tokyo` | Neon District | 737 | 183 | 5 | 924 | **0** | **0** | `8 / 8` | **PASS** |
| `bayside` | Pacific Run | 810 | 146 | 5 | 647 | **0** | **0** | `7 / 7` | **PASS** |
| `frozen` | Alpine Rush | 1,156 | 123 | 5 | 742 | **0** | **0** | `9 / 9` | **PASS** |
| `derwent` | Emerald Valley | 1,159 | 158 | 5 | 751 | **0** | **0** | `8 / 8` | **PASS** |
| `desert` | Desert Mirage | 753 | 159 | 5 | 1,150 | **0** | **0** | `9 / 9` | **PASS** |
| **TOTAL** | **8 Worlds** | **7,349** | **1,257** | **40** | **6,225** | **0** | **0** | **`64 / 64`** | **PASS** |

---

## 3. All 10 Vehicles — Direct, Glancing & High-Speed (`115 m/s`) CCD Matrix

| # | Vehicle | OBB `halfW × halfL` | Direct Pillar Impact | Glancing `22°` Scrape | `115 m/s` CCD `30 Hz` | `115 m/s` CCD `60 Hz` | `115 m/s` CCD `120 Hz` | Verdict |
|---:|---|---:|---|---|---|---|---|---|
| 0 | Apex GT3 RS | `0.91 × 2.20 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 1 | Vendetta V8 GT | `0.98 × 2.19 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 2 | Raijin AWD-R | `0.89 × 2.18 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 3 | Kitsune Coupe | `0.94 × 2.14 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 4 | Voltara Hyper-EV | `0.95 × 2.22 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 5 | Ironclad 427 | `0.96 × 2.31 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 6 | Mistral Rally RS | `0.94 × 2.05 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 7 | Nomad Trail X | `1.00 × 2.33 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 8 | Monza 68 Classic | `0.92 × 2.21 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |
| 9 | Aether Concept X | `0.97 × 2.28 m` | PASS | PASS | PASS | PASS | PASS | **PASS** |

---

## 4. Dynamic Contact, Stability & Live Browser Proofs

| Verification Case | Measured Result | Verdict |
|---|---|---|
| Car-to-Car Symmetric 2D SAT OBB Contact | `hit = true`, `minCenterDist = 4.57 m`, mass-weighted momentum exchange, `0` NaN | **PASS** |
| Stable Resting Contact (`2.0 s` against wall) | `maxRestX = 17.09 m` (`wallHalf = 18.0 m`), `endYawRate = 0.000 rad/s`, `0` jitter/escape | **PASS** |
| Live Browser Pillar Impact (`nurburgring` start gantry) | Car stops cleanly at `0 km/h` (`d = 2841.4 m`, `wz = 2.57 m`), `0` JS errors (`after-collision-solid-stop.png`) | **PASS** |
| Live Browser Developer Collision Overlay (`[Alt+C]`) | Exact 1:1 cyan OBB + vermilion static wireframes + yellow prop wireframes (`collision-debug-overlay.png`) | **PASS** |
| Physics + Collision Step CPU Cost | `0.0123 ms` avg per fixed step (`~0.20 ms` / frame total at `120 Hz` on desktop Chrome) | **PASS** |
