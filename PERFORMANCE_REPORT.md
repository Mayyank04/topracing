# Top Racing — Project Horizon Evolution Performance & Benchmark Report

**Environment:** macOS (Apple Silicon M4), Google Chrome Headless CDP (`--use-angle=metal`, WebGL2: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4)`), Node.js `v22+`, Three.js `0.187.0`.  
**Measurement Scripts:** `scripts/bench-e2e.mjs` (Chrome CDP frame-time, heap, draw-call, and E2E suite) and `scripts/net-bench.mjs` (multiplayer latency/jitter/loss/concurrency/reconnect suite).

---

## 1. Frame Time, Cold Load & Rendering Budget (Baseline vs. Final Release)

| Metric | Phase 00 Baseline (`0fd3505`) | Final Release (Phases 00–10) | Delta |
|---|---:|---:|---|
| Cold Page Load (`1440×900`) | 178 ms | **110 ms** | **-38.2% faster** |
| Race Frame Time — Avg (260 frames, Ultra) | 16.68 ms | **16.67 ms** | Locked 60.0 Hz vsync |
| Race Frame Time — **P50 (Median)** | 16.70 ms | **16.70 ms** | 0.00 ms |
| Race Frame Time — **P95** | 16.70 ms | **16.70 ms** | 0.00 ms |
| Race Frame Time — **P99** | 16.80 ms | **16.80 ms** | 0.00 ms |
| Race Frame Time — **Max Spike** | 33.30 ms | **16.80 ms** | **-49.5% (0 dropped frames)** |
| Active Draw Calls (`nurburgring`, Ultra) | ~138 | **147** | +9 calls (with 7 worlds, bridges, tunnels, rocks, vistas, 8-sector streaming) |
| Active Triangles (`nurburgring`, Ultra) | ~165k | **182,569** | Streamed across 8 sectors (`7` active chunks visible) |
| GPU Textures / Geometries | — | **31 textures / 180 geometries** | Pooled particles & shared materials |
| Console Errors / Network Failures | 0 / 0 | **0 / 0** | Clean across 38 E2E checks |

## 2. Repeated-Session Memory Stability (6 Consecutive Race Starts)

Measured via Chrome DevTools Protocol `Performance.getMetrics` (`JSHeapUsedSize`) across 6 back-to-back race start/quit cycles on `nurburgring`:

| Run | JS Heap Used (MB) |
|---|---:|
| Menu Baseline | 10.66 MB |
| Race Start #1 | 15.82 MB |
| Race Start #2 | 23.16 MB |
| Race Start #3 | 17.61 MB |
| Race Start #4 | 24.74 MB |
| Race Start #5 | 19.19 MB |
| Race Start #6 | 13.48 MB |
| **Net Growth (Start #1 -> Start #6)** | **-2.34 MB (No leak; bounded GC sawtooth)** |

## 3. Asset & Bundle Optimization (Phase 09)

- **Pruned 10 dead Three.js vendor modules** (`public/vendor/postprocessing/*`, `public/vendor/shaders/*`, 48.5 KB) from `build.js`, `offline.js`, and `public/vendor/` (`3.0 MB -> 2.9 MB`).
- **Pruned 2 unused legacy font files** (`chakra-petch-600/700.woff2`) from `public/fonts/` (`152 KB -> 128 KB`).
- **6 Graphics Quality Presets:** `Battery` (0.75× DPR, minimal shadows/particles), `Low`, `Medium`, `High`, `Ultra`, and `Auto` (adaptive DPR governor + upfront `renderer.compile(scene, cam)` shader pre-warm to eliminate first-corner hitches).
- **8-Sector Predictive World Streaming:** `WORLD_CHUNKS = 8` loads current + next 2 road sectors predictively and distance-culls behind/opposite sectors (`activeChunks: 7` on Ultra, `5` on Battery/Low).

## 4. Multiplayer Network & Latency Benchmark (`npm run test:net`)

Measured with `scripts/net-bench.mjs` driving real WebSocket clients against `local.js` + `room.js` (`120 Hz` authoritative `stepFixed` server physics, `20 Hz` compact 15-element delta ticks, forward `inputHistory` client reconciliation, `70 ms` remote jitter buffer, 0 AI bots):

| Network Tier | Players | Bots | Ticks / Client | Recon Error (Median) | Recon Error (P95) | Inbound KB/s | Outbound KB/s |
|---|---:|---:|---:|---:|---:|---:|---:|
| 50 ms RTT (±4 ms jitter, 0% loss) | 4 | 0 | 101 | **0.471 m** | **1.341 m** | 7.56 | 0.32 |
| 100 ms RTT (±7.5 ms jitter, 0% loss) | 4 | 0 | 100 | **0.558 m** | **1.679 m** | 7.49 | 0.32 |
| 150 ms RTT (±10 ms jitter, 0% loss) | 4 | 0 | 100 | **0.809 m** | **2.037 m** | 7.48 | 0.32 |
| 200 ms RTT (±10 ms jitter, mixed 30/20 Hz) | 4 | 0 | 98 | **0.894 m** | **3.445 m** | 7.42 | 0.26 |
| 150 ms RTT + **5% Loss** + **±30 ms Jitter** | 4 | 0 | 95 | **0.960 m** | **3.524 m** | 7.47 | 0.24 |

- **Concurrent Multi-Room Load (3 Rooms × 4 Players = 12 simultaneous sockets):** `PASS` (`minTicksPerClient: 69`, 0 drops, 0 cross-room leakage).
- **Mid-Race Disconnect & `reconnectToken` Restoration:** `PASS` (Player seat `1` held during disconnect, restored live into `phase: "race"` with exact car progress preserved).
- **Public `POST /matchmake` + Mixed Desktop (30 Hz) / Mobile (20 Hz):** `PASS` (peer automatically matched into open public lobby; desktop `78` ticks, mobile `77` ticks).

## 5. Automated Test & Visual QA Coverage Summary

- **Unit & Simulation Tests (`npm test`):** **14 / 14 PASS** (`333 ms`) — covers 0-backtick Worker guard, 30/60/120 Hz frame-rate invariance, `W`/`ArrowUp` non-stacking, reverse gear, velocity-coupled drift across RWD/AWD/FWD, 7-surface off-road freedom, sequential checkpoints, 16-field garage codec & performance upgrades, 7 closed 3D tracks, 6-car AI race completion, takedowns, 0-bot MP + Ready + rate limit + reconnect, `/health` & `/matchmake` CORS, and Phase 07 modes.
- **Full Browser E2E (`npm run test:e2e`):** **38 / 38 PASS** (`0` console errors, `0` network failures) — covers all 5 viewports (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`), all 10 game modes, all 7 maps, corrupted `localStorage` recovery, Garage preview/delta/apply, Career 12 events, Profile 16 achievements, Solo Photo Mode, and live WS create/join.
- **3-Pass Multi-Viewport Visual QA:** Inspected rendered PNGs across all 5 viewports, Garage, Career, Maps, Profile, Photo Mode, Classification Results, Rain/Sakura/Neon/Desert worlds, Drift Action, and First-Person Cockpit; fixed all defects across Pass 1 -> Pass 2 -> Pass 3.
