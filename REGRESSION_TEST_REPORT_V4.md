# TOP RACING 4.0 — Regression & Automated Verification Report (`REGRESSION_TEST_REPORT_V4.md`)

**Branch:** `feat/project-hyperreal`  
**Production Safety Gate:** `main` (`dc0d61e`), `https://topracing.cv`, and live Cloudflare Worker `kumori-racing` untouched throughout testing.

---

## 1. Automated Verification Matrix

| Suite | Command | Result | Key Verified Metrics |
|---|---|---|---|
| **Build & Offline Bundle** | `npm run build && npm run offline` | **PASS** | Vendored Three.js `0.187.0` + 10 postprocessing/shader modules; rebuilt standalone `Top-Racing.html` & `Kumori-Racing.html` with inlined WOFF2 fonts & 10 WebP mode cards. |
| **Unit & Physics / Worker Suite** | `npm test` | **PASS (`15/15`)** | 0 backticks / 0 `${` in `race.js`, `room.js`, `worker.js`; 30/60/120 Hz `stepFixed` invariance; `W`+`ArrowUp` non-stacking; reverse gear; `slipBeta` zero false drift & RWD/AWD/FWD drift; 7-surface off-road drag + SUV advantage; 8 closed circuits; AI 3-lap completion; takedowns; human-only MP; Convoy Free-Roam 260s bypass; `/health` & CORS origin checks. |
| **Full Browser E2E Suite** | `npm run test:e2e` | **PASS (`38/38`)** | Cold load `110 ms`; `16.67 ms` avg / `16.8 ms` P95/P99/max on `Ultra` (`1440×900`, Apple M4 Metal WebGL2); all 5 viewports zero horizontal overflow; corrupted `localStorage` recovery; XSS-safe driver name persistence; Garage Preview/Apply/Delta; 12 Career events; 16 Achievements; Solo Photo Mode; all 10 game modes; 7 maps + Cockpit + Drift + Results; HTTP `/matchmake` & WS room join; `0` console errors; `0` network failures. |
| **Multiplayer Netcode Benchmark** | `npm run test:net` | **PASS (All 8 checks)** | `50 ms` RTT median `0.014 m` / P95 `1.235 m`; `100 ms` median `0.296 m` / P95 `1.050 m`; `150 ms` median `0.232 m` / P95 `1.108 m`; `200 ms` median `0.259 m` / P95 `1.214 m` (`-61.9%` vs baseline); `150 ms + 5% loss + ±30 ms jitter` median `0.728 m` / P95 `2.336 m` (`-35.2%` vs baseline); 3×4 concurrent rooms (12 sockets); mid-race token reconnect; mixed desktop/mobile matchmaking. |
| **Dual Real-Chrome Live MP Test** | `node scripts/mp-dual-browser-test.mjs` | **PASS** | 2 simultaneous Chrome WebGL2 instances created & joined room `QL9KA`, toggled Convoy Free-Roam (`0` AI bots), drove live together at `299–302 km/h` on Sakura Summit with rival marker visible on radar, `0` errors on both browsers. |
| **Endurance, Memory & Gamepad** | `node scripts/bench-endurance.mjs` | **PASS** | `3,600` continuous frames (`58.8 FPS` Sakura / `59.9 FPS` Neon District, `P95 16.8 ms`); 15 consecutive track restarts (`geometries: 145 → 147 → 144`, `textures: 51 → 51` steady-state, 0 leak); 8 tracks × 9 weathers × 9 cameras sweep; `4×` CPU-throttled mobile `390×844` (`59.7 FPS`) & `844×390` (`60.0 FPS`); W3C Gamepad API full check; `0` errors. |
| **WebAudio PCM Engine Check** | Headless Chrome WebAudio harness | **PASS** | Instantiated all 8 PCM engine architectures across models `0..9`, verified stereo `ConvolverNode` tunnel reverb transition, 5-station radio `getCurrentTrackInfo()` & `-9 dB` voice ducking, `0` exceptions. |
| **Frontend Static Audits** | `impeccable detect --json` + `copy-lint.mjs` | **PASS (`0` errors / `0 FAIL`)** | `copy-lint.mjs`: `0 FAIL` (2 benign warnings for lap selector `1/2/3/5` and `Apex Circuit` name). `impeccable detect`: `0` errors. |
| **Standalone Offline HTML Check** | Headless Chrome `file:///.../Top-Racing.html` | **PASS** | Verified standalone `Top-Racing.html` renders WebGL2 canvas, loads all `10/10` inlined WebP mode cards, hides multiplayer tab cleanly, `0` runtime exceptions. |

---

## 2. Three-Pass Final Quality Gate Summary

1. **Pass 1 — Technical Integrity:** Confirmed zero console/page/WebGL/network errors across all suites, zero backticks / `${` in Worker modules, 15-element compact tick tuple backward compatibility preserved, and all 28 deliverables generated.
2. **Pass 2 — Visual & Artistic Inspection:** Visually inspected every generated visual artifact via `read_file`: 10-car multi-angle GLB contact sheet, all 7 upgraded worlds + Sakura Summit landmarks, Studio Showroom Garage (`GT3` & `Ironclad 427`), Tokyo night HDR bloom, off-road chase camera tracking, 4-wheel contact-patch drift smoke & skids, all 10 authentic `800×500` `.webp` mode cards, all 7 responsive/HUD viewports (`1440×900`, `1280×800`, `768×1024`, `390×844`, `844×390`, desktop Chronograph HUD, mobile landscape race HUD), dual-Chrome multiplayer screenshots, and gameplay `.mp4` recordings (`v4-drift.mp4` and `v4-showcase.mp4`).
3. **Pass 3 — Cold New-Player Verification:** Tested fresh `localStorage.clear()` state and corrupted JSON recovery in `bench-e2e.mjs` and `record-gameplay.mjs`, confirming clean first-run dashboard arrival, legible photographic mode cards, instant Free Roam / Circuit Race entry, and clean mobile navigation.
