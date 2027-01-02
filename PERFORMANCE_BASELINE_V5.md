# TOP RACING 5.0 — Performance Baseline (`PERFORMANCE_BASELINE_V5.md`)

**Status:** `VERIFIED TECHNICALLY` (Starting Snapshot from `feat/project-hyperreal` @ `9de43b0`)

| Metric | V4 Preview Baseline (`9de43b0`) | V5 Target (`feat/apex-dynamics`) |
|---|---:|---:|
| **Desktop E2E Avg / P95 / P99 Frame Time (`1440×900`, Metal WebGL2)** | `16.67 ms` / `16.7 ms` / `16.8 ms` (`60 FPS`) | Maintain `<= 16.8 ms` avg (`~60 FPS`) on `High`/`Ultra`; `>= 45 FPS` on `Cinematic` (`2048px` soft shadows) |
| **Genuine 30-Min Single-Context Soak (`1,801.1 s`)** | `96,459` frames, `59.6–60.0 FPS` warm, `geoDelta +2`, `texDelta 0`, `0` errors | Maintain `>= 55 FPS` warm, `|geoDelta| <= 10`, `texDelta = 0`, `0` audio/event/context leaks, `0` errors |
| **Mobile `4×` CPU-Throttled Emulation (`390×844` / `844×390`)** | `59.7 FPS` / `60.0 FPS` (`Medium`) | Maintain `>= 30 FPS` (`>= 45 FPS` target) on `Performance`/`Low`/`Medium` |
| **Total 12-GLB Vehicle Payload (`public/assets/models/`)** | `5.94 MB` | Keep `<= 10.0 MB` total after full Blender 5.2.3 Catmull-Clark rebuild of cars `5–9` |
| **Multiplayer Netcode Reconciliation (`200 ms` RTT, 4 humans)** | Median `0.28 m` / P95 `1.157 m` | Maintain `< 2.0 m` P95 under `200 ms` RTT with full world-space `(wx, wz, psi, vx, vz, yawRate)` physics |
| **Automated Regression Suite (`npm test` + `npm run test:e2e`)** | `15/15` unit + `38/38` E2E (`0` console/network errors) | Expand unit tests for world-space Pacejka physics, 3 handling profiles, 360° donuts, 8 spline + plaza networks; keep `0` errors |
