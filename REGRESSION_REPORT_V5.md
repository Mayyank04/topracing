# Top Racing 5.0 (Project Apex Dynamics) — Regression & Verification Report (`REGRESSION_REPORT_V5.md`)

**Date:** 2027-01-02  
**Branch:** `feat/apex-dynamics`  
**Protected Production Status:** `main` remains untouched at `dc0d61e` (`v2.0-horizon-baseline`); live `https://topracing.cv` and live Cloudflare Worker `kumori-racing` were **NOT** modified or redeployed.

---

## 1. Automated Verification Matrix

| Suite / Command | Scope Covered | Result | Key Metrics / Evidence |
|---|---|---|---|
| `npm test` ([test.js](file:///Users/mayankgautam/Desktop/game/kumori-racing/test.js)) | **16/16 unit & physics tests**: zero backticks / `${` in Worker modules (`race.js`, `room.js`, `worker.js`); 30/60/120 Hz invariance; W/ArrowUp alias anti-stacking; reverse gear; velocity-coupled Pacejka drift (`0` false drift on gripped 230 km/h slalom, RWD/AWD/FWD profiles); off-road freedom without auto-reset; 8 closed 2D spline tracks (`0.000 m` closure, `> 100 m` clearance); 6/6 AI 3-lap completion on all 8 tracks (`Legend` beats `Clubman`); 21-field world-space room ticks (`0` AI bots, 48 msg/s rate cap, mid-race reconnect); unrestricted `389.6°` donut inside `arena_central_pad` | **16 / 16 PASS** | `0` failures, `0` backticks / `0` `${` |
| `npm run test:net` ([net-bench.mjs](file:///Users/mayankgautam/Desktop/game/kumori-racing/scripts/net-bench.mjs)) | World-space reconciliation P50/P95 across 50/100/150/200 ms RTT + 5% loss/jitter, 3-room/12-player concurrency, mid-race reconnect, mixed desktop/mobile matchmake | **PASS** | `200 ms` RTT P95 = **`1.264 m`** (`< 2.0 m` target), `0` AI bots |
| `node scripts/mp-four-browser-test.mjs` | **4 simultaneous independent Chrome Metal WebGL2 browsers** racing in Circuit Race (`4/4` humans, `0` AI bots) + Convoy Free-Roam (`4/4` humans, `0` AI bots) | **PASS** | `totalErrors: 0`, [mp-4browser-lobby.png](file:///Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/mp-4browser-lobby.png), [mp-4browser-grid.png](file:///Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/mp-4browser-grid.png) |
| `npm run test:e2e` ([bench-e2e.mjs](file:///Users/mayankgautam/Desktop/game/kumori-racing/scripts/bench-e2e.mjs)) | Full Chrome E2E: 5 viewports (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`), corrupted `localStorage` recovery, XSS name sanitization, Garage preview/apply/delta, 12 Career events, 16 Achievements, Solo Photo Mode, all 10 game modes, all maps, Cockpit camera, HTTP `/matchmake` + WS create/join | **ALL CHECKS PASS** | `170 ms` cold load, `16.67 ms` avg / `16.8 ms` P99 (60.0 FPS), `0` console errors, `0` network failures |
| `node scripts/mobile-controller-live-test.mjs` | Real CDP `Input.dispatchTouchEvent` across all 4 touch modes (Slide Pad `266 km/h`, Virtual Wheel `174 km/h` + 3-finger Drift, Directional Buttons `130 km/h`, Tilt `128 km/h`) + Xbox Wireless (`343 km/h`, manual shift `1→5`, `24` rumbles) & Sony DualSense (`310 km/h`, `35` rumbles) + Disconnect Auto-Pause | **PASS** | `errors: []`, [mobile-multitouch-proof.png](file:///Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/mobile-multitouch-proof.png), [controller-live-proof.png](file:///Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/v5/controller-live-proof.png) |
| `node scripts/render-v5-all10-vehicles.mjs` | Fail-closed Blender `5.2.3 LTS` GLB audit & 8-angle studio capture for **ALL 10 selectable vehicles (`0..9`)** | **10 / 10 PASS** | `fallbackUsed === false`, `8,740–13,268` tris each, `0` errors |
| `node scripts/verify-v5-worlds.mjs` & `verify-v5-gfx-vfx.mjs` | All 8 V5 worlds, open Drift Plazas, 6 Graphics Presets (`Cinematic` dappled canopy shadows), grounded chase cam, zero false smoke on gripped turns vs active drift/donut smoke | **PASS** | `0` console/JS errors |
| `node scripts/verify-v5-garage-and-ui.mjs` & `render-mode-cards.mjs` | Runtime `MediaStreamDestination` audio stream check (`1` live track, `8` architectures), interactive Garage fitment across rebuilt cars, all 10 `800×500` `.webp` mode cards, desktop/tablet/mobile UI check, `copy-lint.mjs` (`0 FAIL`) & `impeccable detect` | **PASS** | `0` console errors, `0` horizontal overflow, `0` clipped buttons |
| `node scripts/record-v5-real-gameplay.mjs` | Real `1.0×` live CDP keyboard-driven gameplay capture + live runtime Web Audio (`canvas.captureStream(30)` + `window.__TOPRACING_AUDIO__.getCaptureStream()`) + V4-vs-V5 comparison | **PASS** | `mean_volume: -16.8 dB`, `max_volume: -0.9 dB`, `0` console errors, frames & audio verified via `read_file` |
| `node scripts/soak-30min.mjs` | Genuine `1,800.8 s` (30-min) single-context soak across `8/8` worlds, `9/9` weathers, `10/10` Blender vehicles (`103,646` frames) | **PASS** | `60.0 FPS` steady state (Min 16–30), `texDelta: 0`, `heapDelta: -3.0 MB`, `0` errors |
| `npm run build && npm run offline` | Production `public/` bundle & self-contained `Top-Racing.html` / `Kumori-Racing.html` offline builds | **PASS** | Clean build |

---

## 2. Paid Credit Spend & Asset Integrity Audit

- **Paid Generation Credits Spent:** **`\$0.00`** (zero paid calls to `meshy_meshy`, `forge-mcp`, `renoise`, or `elevenlabs`; all vehicle rebuilds and refinements executed locally in Blender `5.2.3 LTS`).
- **Primitive Car Fallback Audit:** Dead `buildArchetypeBody` `BoxGeometry` function completely deleted from [world.js](file:///Users/mayankgautam/Desktop/game/kumori-racing/public/world.js); fail-closed `#asset-status` banner verified.
