# TOP RACING 5.0 — Road Network & Map Geometry Audit (`ROAD_GEOMETRY_AUDIT.md`)

**Status:** `VERIFIED TECHNICALLY` (Baseline Road Diagnosis)

---

## 1. Root Cause of Poor Driving & Drift Layouts in V4 (`9de43b0`)

Inspecting `TRACKS` in `race.js` (lines `415–685`) exposed why none of the 8 maps felt like real Forza Horizon / touge roads or provided enjoyable drift areas:

| Map ID | V4 `bend(d)` Curvature Function | V4 Half-Width (`roadHalf`) | Actual Geometric Defect |
|---|---|---|---|
| `hakone` (*Sakura Summit*) | `1 + 0.86*sin(3a) - 0.44*cos(6a)` | `7.4 m` (`14.8 m` total) | Curvature stayed `> 0` almost everywhere (one-way wobbling oval); zero straightaways; zero linked left-right switchbacks; no open drift pad |
| `nurburgring` (*Apex Circuit*) | `1 + 0.78*cos(2a) + 0.52*sin(4a) - 0.28*cos(6a)` | `7.4 m` | Constant positive-bias turning; narrow hairpins; no paddock skidpad |
| `tokyo` (*Neon District*) | `1 + 0.78*cos(2a) - 0.36*cos(4a)` | `6.8 m` (`13.6 m` total) | Tight `13.6 m` walled chute with no Daikoku-style drift yard |
| `bayside` (*Pacific Run*) | `1 + 0.96*sin(3a) + 0.58*cos(6a)` | `7.0 m` | Continuous wobble without rhythmic coastal straights or wide scenic turnouts |
| `frozen` (*Alpine Rush*) | `1 + 0.88*cos(3a) + 0.42*sin(6a)` | `7.2 m` | Narrow uniform ribbon with no snow-cleared switchback drift pad |
| `derwent` (*Emerald Valley*) | `1 + 0.82*sin(2a) + 0.48*cos(4a)` | `7.4 m` | Uniform width; no festival paddock courtyard |
| `desert` (*Desert Mirage*) | `1 + 0.84*cos(2a) - 0.42*sin(4a) + 0.24*cos(6a)` | `7.4 m` | Lacked a true `380+ km/h` desert straight and open airfield tarmac apron |
| `drift_arena` (*Apex Drift Arena*) | `1 + 0.86*sin(2a) + 0.42*cos(4a)` | `14.5 m` | Still a 1D ribbon loop without an open 360° central asphalt skidpad |

---

## 2. V5 Reconstruction Specification (Phase 03 & 04)

1. **Authored 2D `(X, Z)` Closed Centripetal Catmull-Rom Splines (`compileTrackNetwork`):**
   - Guarantees **exact `0.000 m` loop closure** while allowing genuine **zero-curvature straights**, **negative & positive curvature linked S-bends**, **constant- and decreasing-radius hairpins**, and **smooth elevation & banking profiles**.
2. **Variable Road Width (`roadHalfAt(d)`):**
   - Main highways widened to `9.5–11.5 m` half-width (`19–23 m` total asphalt) with paved shoulders, widening organically to `13.5–16.5 m` half-width through touge hairpins and marked Drift Zones.
3. **Connected Open Asphalt Drift Plazas (`track.plazas`) on All 8 Maps:**
   - Guardrails open cleanly at plaza entrances, terrain height blends flush with plaza tarmac, and `surfaceAtWorld(track, wx, wz)` recognizes the full plaza footprint as high-grip asphalt so players can drive off the highway, spin 360° donuts / figure-8s, and rejoin seamlessly.
4. **Dedicated Central Skidpad + Stadium Drift Course on `drift_arena` (*Apex Drift Complex*):**
   - `135 m × 105 m` unobstructed central open asphalt pad seamlessly connected to an outer multi-corner linked drift stadium, with instant restart and live vehicle hot-swap in solo practice.
5. **Playable On-Map Drift Zones (`track.driftZones`):**
   - Marked with entry/exit roadside flags and painted tarmac chevrons on all main maps, featuring optional live Drift Zone scoring and personal-best tracking without ever blocking free-roam exploration.
