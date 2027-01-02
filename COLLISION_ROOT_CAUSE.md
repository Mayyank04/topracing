# TOP RACING 5.2 — Collision System Root-Cause Investigation

- **Status:** `VERIFIED TECHNICALLY` (Reproduced on `ea6914c` / `v5.1.0-precision-baseline`)
- **Primary Files Audited:** `race.js` (lines `1200–1600`, `2515–2750`), `public/world.js` (lines `3195–4180`)

---

## 1. Root Cause of Obstacle Pass-Through

In V5.1 (`ea6914c`), **zero 3D environment objects exist in the physics engine (`race.js`)**:

1. **Single 1D Lateral Scalar Clamp Only (`race.js:2517–2546`):**
   - The only environment boundary check in `step()` is:
     ```js
     const walled = !proj.plaza && hasGuardrail(track, proj.d, sideSign);
     const wallLimit = walled ? Math.max(track.wallHalf, proj.roadHalf + 4.8) - 1.05 : 88.0;
     ```
   - Anything positioned **inside** `wallLimit` (start gantry pillars at `rHalf + 2.2`, checkpoint gantry pillars at `rHalf + 1.9`, Sakura Torii gate pillars at `rHalf + 2.4`, Shuto sign gantry pillars at `rHalf + 2.0`, bridge piers/parapets) or **anywhere off-road** when `!hasGuardrail` (buildings, chalets, coastal villas, urban towers, FIA pit-lane garages & Race Control Tower, spectator grandstands, Pagoda, Lighthouse, Tokyo Tower, Desert Mirage sandstone mesas, stratified rock boulders, 3D tree trunks, Alpine snow berms, Emerald Valley dry-stone walls, utility/lamp poles, parked paddock trucks/sedans, and Open Drift Plaza outer tire stacks, floodlight masts & pavilions) has **no physics representation whatsoever**.
2. **Renderer-Only PRNG Scenery Placement (`public/world.js:3200–4160`):**
   - `public/world.js` generates all trackside props, buildings, rocks, mesas, and 8-chunk trees with local seeded PRNG loops (`rand()` / `cRand()`) that are completely invisible to `race.js` and Cloudflare Worker `room.js`.
3. **Discrete Integration & High-Speed Tunnelling Risk:**
   - Although `FIXED_DT = 1/120 s` is fixed-timestep, at `415 km/h` (`115.3 m/s`) a single step translates `0.96 m`, which exceeds thin concrete barriers (`0.54 m`), Armco beams (`0.12–0.36 m`), and gantry/tree trunks (`0.36–0.72 m`). Without adaptive micro-sweeps / continuous time-of-impact checks, vehicles can tunnel across thin walls or resolve on the opposite normal.
4. **Asymmetric Car-to-Car Collision Check (`race.js:2645–2730`):**
   - Car-to-car contact projects `b.wx - a.wx` only into car A's local axes (`Math.abs(localFwd) > 4.55 || Math.abs(localLat) > 2.12`) without testing car B's heading axes (missing full 2D SAT OBB-vs-OBB) and applies hardcoded lateral velocity bumps instead of symmetric mass/inertia rigid-body impulse response.

---

## 2. Reproducible Baseline Evidence (`ea6914c`)

Executed via `scripts/reproduce-v52-baseline.mjs` and direct physics verification:

| Scenario | Track | Target Obstacle Coords | Result on V5.1 (`ea6914c`) | Pass-Through Confirmed? |
|---|---|---|---|---|
| Start Gantry Pillar | `nurburgring` | `d = 0, x = +12.7 m` | Drove from `d = 2826 m` to `2875.2 m` (`x = 12.47 m`), `maxCollided = 0` | **YES** (screenshot: `baseline-obstacle-passthrough.png`) |
| Sakura Torii Pillar | `hakone` | `d = 150, x = +12.9 m` | Drove from `d = 130 m` to `179.4 m` (`x = 13.46 m`), `maxCollided = 0` | **YES** |
| Off-Road Forest & Buildings | `nurburgring` | `d = 100..284, x = +32..34 m` | Drove `184 m` straight through trees, rocks & buildings, `maxCollided = 0` | **YES** |
| Open Drift Plaza Perimeter | `drift_arena` | `rx = 68, tire wall @ 69.4, pavilion @ 78.5` | `colliderCount = 0`, no tire-stack / floodlight / pavilion colliders | **YES** |

---

## 3. Target Phase 01 Architecture ("Project Solid World")

1. **Single Source of Truth (`race.js` -> `compileTrackNetwork(track)`):**
   - Deterministically generate `net.sceneryPlan` and `net.colliders` inside `race.js` (0 Three.js dependencies, 0 backticks, 0 `${`) and index all `SOLID_STATIC` and `LIGHTWEIGHT_PROP` colliders into a 2D spatial hash grid (`net.colliderGrid`, `20 m` cells).
   - Update `public/world.js` to render all solid obstacles directly from `net.sceneryPlan`, guaranteeing **1:1 visual-to-physics alignment** across browser client and Cloudflare Worker server.
2. **Explicit Categories:** `SOLID_STATIC` (1), `DYNAMIC_VEHICLE` (2), `LIGHTWEIGHT_PROP` (3), `NON_SOLID_TRIGGER` (4 — bushes, grass, smoke, checkpoints, drift zones).
3. **Continuous Collision Detection (CCD):** Adaptive sub-sweeps (`<= 0.30 m` per micro-step, max 6) for both continuous spline guardrails and spatial-hash OBB/circle static colliders, plus true symmetric 2D SAT OBB-vs-OBB impulse solver for vehicle-to-vehicle contact.
4. **Developer Collision Debug Overlay:** Disabled by default (`gameOpts.collisionDebug = false`, `[Alt+C]`), rendering 3D vehicle OBB wireframes, color-coded static colliders, contact points/normals, broad-phase candidate counts, and physics step duration.
