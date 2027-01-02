# TOP RACING 4.0 — Forensic Driving & Physics Quality Report (`DRIVING_QUALITY_REPORT.md`)

Forensic code and live gameplay analysis of `race.js` (`FIXED_DT = 1/120 s`), `public/world.js`, and `public/app.js` at baseline `dc0d61e`.

## 1. Root Cause #1 — False Drift Triggers & Sideways Crabbing (`race.js:1530–1566`)

During live playtesting on `https://topracing.cv` (`08-normal-steer.png` and `baseline-live.mp4 00:04–00:05`), holding only **`W + D`** (normal acceleration + right steering, **zero handbrake**) triggered **`DRIFT 28° +710 ×2`** and awarded drift points on ordinary gripped driving.

**Exact Mathematical Cause in `race.js`:**
- Line 1511 defines velocity heading angle relative to the road centerline: `velAngle = Math.atan2(c.dx, speedAbs)`. During a normal lane change at `60–90 m/s` with lateral velocity `c.dx = 12–16 m/s`, `velAngle` reaches `0.20–0.28 rad` (`11°–16°`).
- However, lines 1530–1566 evolve `c.yawOffset` (the chassis heading relative to road centerline) starting from `0`, damp `c.yawOffset` back toward `0` (not `velAngle`), and mute front steering torque by `(1 - rearGripScale * 0.62) = 0.38` when gripping (`rearGripScale = 1.0`).
- Consequently, during normal gripped steering, `c.yawOffset` stays near `0` while `velAngle` climbs to `0.25+ rad`, making `trueBeta = c.yawOffset - velAngle ≈ -0.25 rad` (`-14°` to `-28°`!).
- This causes **two simultaneous failures**:
  1. Visually, the car crabs diagonally across lanes while pointing straight down the track instead of steering nose-first into its velocity vector.
  2. `c.drifting = Math.abs(c.driftAngle) > 0.16 && c.v > 14` fires falsely during normal gripped turns and awards fake drift multipliers.

**Phase 04 Fix:** Track true rear slip angle `c.slipBeta` directly and set `c.yawOffset = velAngle + c.slipBeta` and `c.driftAngle = c.slipBeta`. Under normal gripped cornering, strong Pacejka-lite rear cornering stiffness keeps `|c.slipBeta| < 0.045 rad` (`< 2.6°`) so the nose aligns cleanly with travel direction and **normal turns produce `0` drift points**. Only genuine traction loss (handbrake `Space`, trail-brake weight transfer, RWD/AWD high-throttle oversteer, or loose/wet overload) builds controllable `12°–38°` `slipBeta` with stabilizing countersteer authority and spinout recovery.

## 2. Root Cause #2 — Chase Camera Loses Car Off-Road (`public/world.js`)

In `08-normal-steer.png`, `09-drift-action.png`, and `baseline-live.mp4 00:03–00:06`, steering off the right side of the road pushes the player vehicle completely to the right edge of the screen until half the car is clipped off-viewport.
- **Cause:** Chase camera `lookAt` blended laterally toward road centerline (`x * 0.65`) while camera lateral position damped slowly relative to `c.x`, creating a growing horizontal parallax offset whenever `|c.x| > 8 m`.
- **Phase 06 Fix:** Anchor the spring-damper chase camera directly to the vehicle's interpolated world transform + velocity-lead drift vector so the vehicle always remains framed cleanly both on asphalt and during unrestricted off-road exploration.

## 3. Root Cause #3 — Missing Sub-Frame `renderAlpha` Interpolation (`public/world.js`)

Although `race.js:1118` computes `c.prevD`, `c.prevX`, `c.prevYaw`, and `c.renderAlpha = accum / FIXED_DT`, `public/world.js` renders directly from uninterpolated `c.d`, `c.x`, and `c.yawOffset`, creating micro-aliasing jitter at variable refresh rates (`60 Hz` / `120 Hz` / `144 Hz`).
- **Phase 04 Fix:** Interpolate rendered transforms via `lerp(c.prevD, c.d, alpha)`, `lerp(c.prevX, c.x, alpha)`, and `lerp(c.prevYaw, c.yawOffset, alpha)` inside `public/world.js`.

## 4. Root Cause #4 — Off-Road Grass Top Speed (`353 km/h`)

Live captures `08-normal-steer.png` and `10-cockpit-cam.png` show the GT3 cruising on `GRASS` at `353 km/h` (its full asphalt Vmax).
- **Cause:** `SURFACE_PHYSICS.grass.rollDrag` (`2.1`) multiplied by tiny `veh.rollRes` (`0.08`) adds only `0.17 m/s²` drag vs `> 12 m/s²` drive thrust, leaving off-road top speed practically identical to asphalt.
- **Phase 04 Fix:** Add realistic speed-dependent off-road viscous/rolling drag scaled by surface (`grass`, `gravel`, `dirt`, `sand`, `snow`) and vehicle `offroadCap` (`Nomad Trail X` SUV & `Mistral Rally RS` preserve strong off-road pace while low-slung track GT3s slow realistically on deep grass/sand — with **zero forced auto-reset**).

## 5. Root Cause #5 — Centerline VFX Emitters (`public/world.js`)

Tyre smoke and skid marks currently spawn at fixed offsets `(c.d - 1.35, c.x ± 0.9)` along road coordinates instead of the 4 rotated world-space wheel hubs — visibly detaching smoke clouds from rear tyres whenever the car yaws during a drift.
- **Phase 06 Fix:** Emit tyre smoke, dust, gravel, rain spray, and skid-mark ribbons directly from all 4 `rig.wheels[i].knuckle.getWorldPosition()` contact patches.

## 6. Verified Working Baseline Mechanics (Preserved)

- `FIXED_DT = 1/120 s` frame-rate invariance (`30/60/120 Hz` verified in `test.js`).
- `W` and `ArrowUp` are unified throttle aliases with zero acceleration stacking (`test.js`).
- Reverse gear engages smoothly from standstill; manual `[R]` recovery works without forced off-road punishment.
