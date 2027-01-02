# TOP RACING 5.2 — PERFORMANCE & 30-MINUTE ENDURANCE SOAK REPORT

**Release:** `5.2.0-project-precision` (`feat/project-precision`)  
**Soak Script:** `scripts/soak-30min-v52.mjs`  
**Telemetry JSON:** `/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v52/perf/soak-30min-v52.json`  
**Minute-30 Screenshot:** `/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v52/perf/soak-30min-v52-final.png`

---

## 1. Subsystem CPU Cost Profiling (Measured Directly)

| Subsystem | Scope | Measured Avg Cost | P95 Cost | Budget / Notes |
|---|---|---:|---:|---|
| Phase 01 Collision Engine (`race.js`) | `7,349` solid + `1,257` light colliders, `20 m` spatial hash, `<=0.30 m` CCD sweeps, 2D SAT OBB/circle + car-to-car | **`0.0123 ms/frame`** | `0.028 ms` | `< 0.15%` of `8.33 ms` `120 Hz` physics budget |
| Phase 02 Intelligent Racing AI (`race.js`) | `1` bot (staggered `20 Hz` planning + `120 Hz` control) | **`0.0086 ms/frame`** | `0.0114 ms` | Exact same Pacejka + collision physics as player |
| Phase 02 Intelligent Racing AI (`race.js`) | `3` bots active in pack | **`0.0155 ms/frame`** | `0.0203 ms` | Scales sub-linearly via spatial grid & staggering |
| Phase 02 Intelligent Racing AI (`race.js`) | `5` bots active in full 6-car pack | **`0.0232 ms/frame`** | **`0.0297 ms`** | `< 0.36%` of `8.33 ms` physics budget |
| Multiplayer Authoritative Netcode (`npm run test:net`) | 4 humans, `80 ms` RTT / `150 ms + 5%` loss + `60 ms` jitter | **`0.423 m`** / **`0.673 m`** median recon | `1.402 m` / `2.727 m` | `9.45 KB/s` down, `0.26 KB/s` up, `0` AI bots |

---

## 2. Genuine 30-Minute (`1,800.7 s`) Single-Context WebGL2 Endurance Soak

Ran ONE continuous headless Chrome Metal WebGL2 tab (`1280×720`, Ultra quality, 5 active AI rivals cycling through all 5 difficulties, solid collisions, boost/drift inputs, and full track/weather/vehicle swaps every `90 s` with **ZERO page reloads**):

| Metric | Measured V5.2 Result | Acceptance Target | Status |
|---|---|---|---|
| Wall-Clock Duration | **`1,800.7 s`** (`30m 00.7s`) | `>= 1,800 s` | **PASS** |
| Total Rendered Frames | **`107,740`** | Continuous single context | **PASS** |
| Overall Average FPS | **`59.9 FPS`** | `>= 45 FPS` | **PASS** |
| Minimum 1-Minute Average FPS | **`59.7 FPS`** | Stable, no degradation | **PASS** |
| Maximum P95 / P99 Frame Time | **`16.8 ms` / `16.8 ms`** | No stutter spikes | **PASS** |
| In-Session Cycles Completed | **`19`** (`8/8` maps, `9/9` weathers, `10/10` cars, `5/5` AI tiers) | Full matrix | **PASS** |
| GPU Textures Steady-State (Min 16 -> Min 30) | **`105 -> 105` (`Δ = 0`)** | Bounded, `0` leak | **PASS** |
| GPU Geometries Same-Map Repeat (`drift_arena` Min 11 -> Min 23) | **`699 -> 699` (`Δ = 0`)** | Bounded, `0` leak | **PASS** |
| JS Heap Steady-State (Min 16 -> Min 30) | **`82.7 MB -> 54.2 MB` (`Δ = -28.5 MB`)** | Bounded GC | **PASS** |
| WebGL Context Losses | **`0`** (`contextLost: false`) | `0` | **PASS** |
| Console & Runtime JS Errors | **`0`** | `0` | **PASS** |

---

## 3. Minute-by-Minute Soak Progression Sample

| Minute | Map | Weather | Car | AI Tier | Avg FPS | P95 (ms) | P99 (ms) | JS Heap (MB) | Geometries | Textures | Errors |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 01 | `hakone` | `golden` | 0 | 3 | 60.0 | 16.7 | 16.8 | 56.5 | 537 | 61 | 0 |
| 05 | `bayside` | `sunset` | 3 | 4 | 60.0 | 16.7 | 16.8 | 60.7 | 700 | 92 | 0 |
| 10 | `desert` | `overcast` | 6 | 2 | 60.0 | 16.7 | 16.8 | 66.5 | 725 | 104 | 0 |
| 15 | `tokyo` | `clear` | 0 | 1 | 59.8 | 16.7 | 16.8 | 67.5 | 227 | 104 | 0 |
| 20 | `derwent` | `snow` | 3 | 4 | 59.8 | 16.7 | 16.8 | 75.2 | 710 | 105 | 0 |
| 25 | `hakone` | `sunrise` | 6 | 2 | 60.0 | 16.7 | 16.8 | 58.6 | 796 | 105 | 0 |
| 30 | `bayside` | `clear` | 9 | 5 | 60.0 | 16.8 | 16.8 | 54.2 | 717 | 105 | 0 |

*(Full 30-row minute-by-minute telemetry archived in `soak-30min-v52.json`.)*
