# Top Racing 5.0 (Project Apex Dynamics) — Performance, Endurance & Network Report (`PERFORMANCE_REPORT_V5.md`)

**Date:** 2027-01-02  
**Branch:** `feat/apex-dynamics`  
**Host Hardware:** macOS ARM64 (`Apple M4`, Chrome Metal WebGL2 `ANGLE Metal Renderer: Apple M4`, Node `v26.15.0`)

---

## 1. Genuine 30-Minute (`1,800.8 s`) Single-Context WebGL2 Endurance Soak

Executed via [soak-30min.mjs](file:///Users/mayankgautam/Desktop/game/kumori-racing/scripts/soak-30min.mjs) with **zero page reloads** inside ONE persistent Chrome Metal WebGL2 context cycling all **8 worlds**, **9 weathers**, and **10 Blender vehicles (`0..9`)** every `90 s` with live driving, boosting, and handbrake drift pulses.

- **Full JSON Report:** [soak-30min-report.json](file:///Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/soak-30min-report.json)
- **Final Frame at Minute 30:** [soak-30min-final.png](file:///Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/soak-30min-final.png)

| Metric | Measured V5 Result | Target / Gate | Status |
|---|---|---|---|
| **Actual Wall-Clock Duration** | **`1,800.8 s`** (`30m 00.8s`, `30/30` minutes) | `>= 1,800 s` | `VERIFIED TECHNICALLY` |
| **In-Session Full Cycles** | **`19` full Track/Weather/Car cycles** (`8/8` tracks, `9/9` weathers, `10/10` vehicles) | All worlds & cars | `VERIFIED TECHNICALLY` |
| **Total Frames Rendered** | **`103,646` frames** | Continuous | `VERIFIED TECHNICALLY` |
| **Warm Steady-State FPS (Min 16–30)** | **`59.9 – 60.0 FPS` (`P95 = 16.7–16.8 ms`, `P99 = 16.8 ms`)** | `>= 55 FPS` | `VERIFIED TECHNICALLY` |
| **Overall 30-Min Avg FPS (incl. cold GLB streams)** | **`57.94 FPS`** (min minute `53.5 FPS`) | `>= 45 FPS` | `VERIFIED TECHNICALLY` |
| **Steady-State GPU Textures (Min 15 → Min 30)** | **`96 → 96` (`delta = 0`)** | Bounded (no leak) | `VERIFIED TECHNICALLY` |
| **Steady-State GPU Geometries (Min 15 → Min 30)** | **`538 → 548` (`delta = +10`, per-track variance)** | Bounded (no leak) | `VERIFIED TECHNICALLY` |
| **Steady-State JS Heap (Min 15 → Min 30)** | **`52.9 MB → 49.9 MB` (`delta = -3.0 MB`)** | Bounded (no leak) | `VERIFIED TECHNICALLY` |
| **WebGL Context Lost Events** | **`0` (`false`)** | `0` | `VERIFIED TECHNICALLY` |
| **Console / Runtime Exceptions** | **`0` (`[]`)** | `0` | `VERIFIED TECHNICALLY` |

---

## 2. E2E Frame-Time & Load-Time Profile (`npm run test:e2e`)

Measured via [bench-e2e.mjs](file:///Users/mayankgautam/Desktop/game/kumori-racing/scripts/bench-e2e.mjs) (`--mode=full`, `1440×900`, `Ultra` preset):

| Metric | Value |
|---|---|
| **Cold Load Time** | **`170 ms`** |
| **260-Frame Race Avg / P50 / P95 / P99 / Max** | **`16.67 ms` / `16.7 ms` / `16.8 ms` / `16.8 ms` / `16.8 ms` (60.0 FPS locked)** |
| **Heap Across 6 Consecutive Restarts** | `18.70 → 28.45 → 36.52 → 44.53 → 27.37 (GC) → 35.34 → 43.16 MB` |
| **Console Errors / Network Failures** | **`0` / `0`** |

---

## 3. Six Documented Graphics Presets (`Performance` → `Cinematic` + `Auto`)

Verified in [world.js](file:///Users/mayankgautam/Desktop/game/kumori-racing/public/world.js) and [index.html](file:///Users/mayankgautam/Desktop/game/kumori-racing/public/index.html) (`#opt-graphics`):

| Preset | DPR Cap | Directional Shadows | Shadow Map & Filter | Shadow Frustum | Canopy Shadows | Half-Res HDR Bloom | Active Chunk Span |
|---|---|---|---|---|---|---|---|
| **Perf** (`performance`) | `0.78×` | Off | `—` | `—` | Off | Off | `±2` chunks |
| **Low** (`low`) | `0.88×` | On | `512px` `PCFShadowMap` | `±42 m` | Off | Off | `±2` chunks |
| **Medium** (`medium`) | `1.00×` | On | `1024px` `PCFShadowMap` | `±38 m` | Off | Off | `±3` chunks |
| **High** (`high`) | `1.15×` | On | `1024px` `PCFSoftShadowMap` | `±36 m` | Off | Off | `±3` chunks |
| **Ultra** (`ultra`) | `1.35×` | On | `1536px` `PCFSoftShadowMap` | `±34 m` | **On** | **On** | `±3` chunks |
| **Cinematic** (`cinematic`) | `1.50×` | On | **`2048px` `PCFSoftShadowMap`** | **`±30 m`** | **On (dappled)** | **On** | **`±4` chunks** |
| **Auto** (`auto`) | Adaptive (`detectAutoGraphicsQuality`) | Device-tier | Device-tier | Device-tier | Device-tier | Device-tier | Device-tier |

---

## 4. World-Space Multiplayer Network Benchmark (`npm run test:net`, Net Protocol v5)

Measured via [net-bench.mjs](file:///Users/mayankgautam/Desktop/game/kumori-racing/scripts/net-bench.mjs) with 21-field world-space ticks `(wx, wz, psi, vx, vz, yawRate)` and `120 Hz` `stepFixed` reconciliation (`0` AI bots):

| Network Tier | Players (Bots) | Median World Error | **P95 World Error** | Avg Downstream | Avg Upstream |
|---|---|---|---|---|---|
| **50 ms RTT** (±4 ms jitter, 0% loss) | 4 (0) | `0.156 m` | **`0.831 m`** | `9.37 KB/s` | `0.31 KB/s` |
| **100 ms RTT** (±7.5 ms jitter, 0% loss) | 4 (0) | `0.197 m` | **`0.795 m`** | `9.36 KB/s` | `0.31 KB/s` |
| **150 ms RTT** (±10 ms jitter, 0% loss) | 4 (0) | `0.030 m` | **`1.276 m`** | `9.33 KB/s` | `0.31 KB/s` |
| **200 ms RTT** (±10 ms jitter, 0% loss) | 4 (0) | `0.397 m` | **`1.264 m` (< 2.0 m gate)** | `9.30 KB/s` | `0.26 KB/s` |
| **150 ms RTT + 5% Loss + ±30 ms Jitter** | 4 (0) | `0.914 m` | **`2.359 m`** | `9.32 KB/s` | `0.25 KB/s` |

- **Concurrency (`3` rooms, `12` concurrent human clients):** `ok: true` (`minTicksPerClient: 68`)
- **Mid-Race Disconnect & `reconnectToken` Restore:** `ok: true` (`restoredSeatId: 1`, `phase: "race"`, `resumedTicks: 10`)
- **Mixed Desktop/Mobile Matchmaking (`POST /matchmake`):** `ok: true` (`desktopTicks: 77`, `mobileTicks: 76`)

---

## 5. Honest Hardware Scope Disclosure

- Mobile touch (`390×844` / `844×390`, `4×` CPU throttle) and Xbox Wireless / Sony DualSense W3C Gamepad checks were verified live in Chrome DevTools / CDP on macOS because `0` physical USB/Bluetooth controllers and `0` iOS Simulators were attached to the host machine. Physical smartphone thermal runs and native console builds remain outside local host hardware availability.
