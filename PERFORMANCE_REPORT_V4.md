# TOP RACING 4.0 — Extended Performance, Memory & Streaming Report (`PERFORMANCE_REPORT_V4.md`)

**Branch:** `feat/project-hyperreal`  
**Test Harness:** `scripts/bench-endurance.mjs` (Headless Chrome ANGLE/Metal WebGL2 on macOS, `1440×900` desktop & CDP `4×` CPU-throttled mobile `390×844` / `844×390`)  
**Comparison Baseline:** `dc0d61e` (`PERFORMANCE_BASELINE_V4.md`)

---

## 1. Asset Payload Reduction (Phase 02–08)

| Metric | Baseline (`dc0d61e`) | Top Racing 4.0 (`feat/project-hyperreal`) | Delta |
|---|---:|---:|---:|
| Playable custom GLB vehicles | 5 of 10 (cars 5–9 were `BoxGeometry`) | **10 of 10** multi-material PBR `.glb` | +5 custom vehicles |
| Total `public/assets/models/*.glb` payload | 54.11 MB (7 files) | **5.25 MB (12 files)** | **-90.3% payload** |
| Mode card artwork | 0 images (grey text buttons) | **10 authentic `800×500` `.webp` cards (265 KB total)** | +10 key-art cards |
| Standalone offline bundle (`Top-Racing.html`) | Built cleanly | Built cleanly (WOFF2 fonts + 10 WebP cards + Three.js postprocessing inlined) | Verified |

---

## 2. Extended 3,600-Frame Continuous Endurance Benchmark

Measured continuously during live 3D driving with AI pack, 4-wheel contact-patch VFX, chunked 3D branching foliage, and animated skies (`0` console/WebGL errors):

| Scene & Preset | Rendered Frames | Average FPS | P50 Frame Time | P95 Frame Time | P99 Frame Time | Draw Calls | Triangles | JS Heap |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Sakura Summit (`hakone`) — Golden Hour** | 1,800 | **58.8 FPS** | **16.7 ms** | **16.8 ms** | 33.3 ms | 158 | 227,503 | 32.61 MB |
| **Neon District (`tokyo`) — Night Lights** | 1,800 | **59.9 FPS** | **16.7 ms** | **16.8 ms** | **16.8 ms** | 175 | 160,781 | 53.35 MB |
| **Total Continuous Endurance** | **3,600** | **59.35 FPS** | **16.7 ms** | **16.8 ms** | — | 158–175 | 160k–227k | 32.6–53.4 MB |

### Render Pipeline Optimization Applied in Phase 10
- During initial endurance testing, running full-resolution MSAA `EffectComposer` + `UnrealBloomPass` on `High` caused `tokyoHigh` to dip to `47.2 FPS` (`P95 50 ms`).
- Switching `UnrealBloomPass` to a **half-resolution mip chain** (`Math.floor(w * 0.5) × Math.floor(h * 0.5)`), using native hardware WebGL2 MSAA on `High`, and reserving half-res HDR selective bloom for `Ultra`, Studio Showroom Garage (`studioStageActive`), and Solo Photo Mode (`photoState.active`) restored locked **`59.9 FPS` (`P95 16.8 ms`, `P99 16.8 ms`)**.

---

## 3. 15-Restart Memory Leak Verification

Tracked across **15 consecutive track switches & race restarts** cycling all 8 circuits (`hakone`, `tokyo`, `nurburgring`, `bayside`, `frozen`, `derwent`, `desert`, `drift_arena`):

| Checkpoint | Active Track | WebGL Geometries | WebGL Textures | JS Heap (MB) |
|---|---|---:|---:|---:|
| Restart 1 (initial) | `hakone` | 145 | 34 | 73.85 |
| Restart 8 (all 8 tracks + livery cache warmed) | `drift_arena` | 147 | 51 | 113.50 |
| Restart 15 (7 additional full restarts) | `desert` | **144** | **51** | 122.00 |
| **Steady-State Growth (Restart 8 → Restart 15)** | — | **-3 (0 leak)** | **0 (0 leak)** | Bounded GC |
| **Net Geometry Growth (Restart 1 → Restart 15)** | — | **-1** | +17 (one-time cached liveries/tracks, flat after restart 8) | — |

### Memory Leak Root Cause Fixed During Phase 10
- The initial endurance run detected `+126` leaked geometries and `+42` leaked textures across 15 restarts caused by `buildEnvironment()` allocating `7` temporary `PlaneGeometry`/`Material` softbox cards and a `PMREMGenerator` `WebGLRenderTarget` without disposing them on track/weather changes.
- Adding `envRT.dispose()`, caching `envCacheKey`, traversing and disposing all temporary `envScene` children, and handling `Array.isArray(obj.material)` plus `sharedTemplate` guards in `disposeGroup()` eliminated the leak completely (`geometries: 145 → 147 → 144`, `textures: 51 → 51` steady-state).

---

## 4. Full Matrix Sweep (8 Tracks × 9 Weathers × 9 Cameras)

- **Tracks verified (`8/8`):** `nurburgring`, `hakone`, `tokyo`, `bayside`, `frozen`, `derwent`, `desert`, `drift_arena` — `0` errors.
- **Weather presets verified (`9/9`):** `clear`, `golden`, `sunrise`, `sunset`, `overcast`, `rain`, `fog`, `night`, `snow` — `0` errors.
- **Cameras verified (`9/9`):** `Chase`, `Close`, `Far`, `Hood`, `Bumper`, `Cockpit`, `Cinematic`, plus `Replay` and `Studio Garage` orbit — `0` errors.

---

## 5. Mobile Emulation Under 4× CPU Throttling (`Medium` Preset)

Measured via Chrome DevTools Protocol `Emulation.setCPUThrottlingRate({ rate: 4 })`, `deviceScaleFactor: 2`, `mobile: true`:

| Mobile Viewport | Rendered Frames | Average FPS | P50 Frame Time | P95 Frame Time | P99 Frame Time | Draw Calls | Triangles |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Portrait `390×844` (4× CPU Throttle)** | 180 | **59.7 FPS** | **16.7 ms** | **16.8 ms** | **16.8 ms** | 155 | 214,524 |
| **Landscape `844×390` (4× CPU Throttle)** | 180 | **60.0 FPS** | **16.7 ms** | **16.8 ms** | **16.8 ms** | 194 | 278,262 |

---

## 6. Multiplayer Network Performance (`npm run test:net`)

| Network Tier (4 Humans, 0 AI Bots) | Baseline P95 (`dc0d61e`) | V4 Median Error | V4 P95 Error | P95 Reduction | Downstream | Upstream |
|---|---:|---:|---:|---:|---:|---:|
| `50 ms` RTT, `±4 ms` jitter | — | **0.014 m** | **1.235 m** | — | 7.54 KB/s | 0.32 KB/s |
| `100 ms` RTT, `±7.5 ms` jitter | — | **0.296 m** | **1.050 m** | — | 7.57 KB/s | 0.32 KB/s |
| `150 ms` RTT, `±10 ms` jitter | — | **0.232 m** | **1.108 m** | — | 7.51 KB/s | 0.32 KB/s |
| `200 ms` RTT, mixed 30/20 Hz | 3.187 m | **0.259 m** | **1.214 m** | **-61.9%** | 7.51 KB/s | 0.26 KB/s |
| `150 ms` RTT, `5%` loss, `±30 ms` jitter | 3.606 m | **0.728 m** | **2.336 m** | **-35.2%** | 7.51 KB/s | 0.26 KB/s |

- **3×4 Concurrent Rooms (12 humans):** PASS (`minTicksPerClient: 69`).
- **Mid-Race Disconnect & Token Reconnect:** PASS (`restoredSeatId: 1`, `resumedTicks: 10`).
- **Dual Real-Chrome Live Browser Convoy:** PASS (`2/2` humans driving simultaneously at `299–302 km/h`, `0` AI bots, `0` errors).

---

## 7. Scope & Honesty Disclosures

- **What was directly measured:** Headless Chrome ANGLE/Metal WebGL2 on macOS across desktop (`1440×900`, `1280×800`), tablet (`768×1024`), and CDP `4×` CPU-throttled mobile emulation (`390×844`, `844×390`).
- **What was NOT executed on physical hardware:** Sustained 15-minute thermal throttling tests on physical iOS Safari / Android Chrome smartphones and native Xbox / PlayStation hardware browsers were not executed in this environment. The `Battery` and `Low` presets (`DPR 0.85–1.0`, reduced shadow resolution, disabled bloom, reduced active chunk span) are provided for thermal headroom on mobile GPUs.
