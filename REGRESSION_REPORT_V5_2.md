# TOP RACING 5.2 — REGRESSION & 3-PASS QA REPORT

**Release:** `5.2.0-project-precision` (`feat/project-precision`)  
**Rollback Baseline Tag:** `v5.1.0-precision-baseline` (`ea6914c`)  
**Production Safety:** `main` (`94cc215`), `https://topracing.cv`, and Cloudflare Worker `kumori-racing` remain strictly untouched pending human approval.

---

## 1. Automated Verification Suite Summary

| Suite / Command | Scope | Result | Key Metrics |
|---|---|---|---|
| `npm test` (`test.js`) | **23 tests** (all 17 existing tests intact + 6 new V5.2 suites: colliders/intrusions, solid impacts, `115 m/s` CCD, 5-tier AI & reverse recovery, PWA/fullscreen/7-cat settings, MP collision parity) | **23 / 23 PASS** | `0` backticks & `0` `${` in `race.js`/`room.js`/`worker.js` |
| `node scripts/verify-v52-collision.mjs` | All 8 maps (`7,349` solid + `1,257` light colliders), all 10 vehicles, `64/64` obstacles, `30/60/120 Hz` CCD, car-to-car SAT OBB, resting contact, debug overlay | **PASS** | `0` road/plaza intrusions, `0.0123 ms` avg collision step, `0` JS errors |
| `node scripts/verify-v52-ai.mjs` | 5 difficulty levels (`Beginner..Legend`), 6 personalities, clear/rain/snow weather adaptation, non-ramming overtake, physical reverse recovery (`0` teleports) | **PASS** | Monotonic finishes (`134.15s` -> `97.55s`), min reverse `-6.11 m/s`, `0.0232 ms` avg CPU (`5` bots) |
| `node scripts/verify-v52-mobile-ui.mjs` | **19 viewports** (all 8 mobile sizes in landscape & portrait + tablet + 2 desktop), Fullscreen API + fallback, Pause Menu, 3 HUD modes, Touch customization & multi-touch, Collapsible Garage & 7 Settings categories | **19 / 19 PASS** | `568×320`: `51.4% -> 20.1%`, `844×390`: `34.8% -> 13.8%`, `390×844`: `35.5% -> 11.5%`, Garage `67–90%` stage open, `0` overlaps, `0` JS errors |
| `node scripts/verify-v5-worlds.mjs` | All 8 worlds, 16 curved drift zones, open asphalt drift plazas | **PASS** | `0` errors |
| `node scripts/verify-v5-gfx-vfx.mjs` | All 6 graphics presets, shadows, bloom, particles & skid marks | **PASS** | `0` errors |
| `node scripts/verify-v5-garage-and-ui.mjs` | All 10 selectable Blender vehicles fitment, Web Audio capture stream, multi-viewport UI | **PASS** | `0` clipped presets, `0` errors |
| `npm run test:net` | 4-player netcode benchmark (`0 ms`, `80 ms`, `150 ms + 5%` loss + `60 ms` jitter), 3 concurrent rooms (`12` players), reconnect, mixed matchmaking | **PASS** | `0.423 m` median recon (`80 ms`), `0` AI bots |
| `node scripts/mp-four-browser-test.mjs` | 4 real Chrome browser clients in Circuit Race + Convoy Free-Roam | **PASS** | `4/4` humans, `0` AI bots, `0` errors |
| `npm run test:e2e` (`bench-e2e.mjs --mode=full`) | Full browser E2E: all 10 modes, 8 maps, Career, Profile, Photo Mode, localStorage recovery, multi-viewport overflow | **PASS** | `108 ms` cold load, `0` errors |
| `node scripts/soak-30min-v52.mjs` | Genuine `1,800.7 s` (`30m`) single-context Metal WebGL2 soak across 8 maps, 9 weathers, 10 cars, 5 AI levels | **PASS** | `107,740` frames, `59.9 FPS` avg (`59.7` min), `16.8 ms` P95/P99, `0` tex leak, `0` errors |
| `npm run build && npm run offline` | Production static assets + standalone `Top-Racing.html` / `Kumori-Racing.html` | **PASS** | Built cleanly |
| `copy-lint.mjs` & `impeccable detect` | Editorial copy & UI craft floor audit on `public/index.html` | **PASS** | `0 FAIL` on copy-lint, `0` undersized-text defects |
| `node scripts/record-v52-gameplay.mjs` | Real-time `1.0×` live-audio gameplay & side-by-side Before/After `.mp4` videos | **PASS** | `-17.3 dB` mean / `-1.1 dB` peak live Web Audio, visually verified |

---

## 2. Three-Pass Final Review Ledger

### Pass 1 — Engineering Review
- **Worker & ES Module Safety:** Verified `0` backticks and `0` `${` tokens in `race.js`, `room.js`, and `worker.js`.
- **Shared Deterministic Physics:** Verified `compileTrackNetwork(track)` generates identical `sceneryPlan`, `colliders`, `triggerZones`, and `20 m` spatial hash grid across browser client, Node dev server, and Cloudflare Durable Object `RaceRoom` with zero Three.js dependency on the server.
- **No Unchecked Null Refs / Input Leaks:** Fixed Phase 04 `#touch-cam` null guard, eliminated duplicate `gameOpts` keys, verified `Map<pointerId, { bit, el }>` releases cleanly on `pointercancel` / `blur` / `visibilitychange`, and verified zero memory or GPU texture leaks across 30 continuous minutes (`texDelta: 0`, `heapDelta: -28.5 MB`).

### Pass 2 — Gameplay & Physics Review
- **Solid Obstacles:** Visually confirmed in both screenshots (`after-collision-solid-stop.png`, `collision-debug-overlay.png`) and `1.0×` video (`v52-collision-ai-gameplay.mp4`) that vehicles stop physically with sparks/dust/impact audio against concrete barriers, pit walls, Torii/gantry pillars, tree trunks, pavilion walls, and tire barriers, then cleanly reverse in Gear R (`S`) and recover.
- **Intelligent Rivals:** Confirmed all 5 difficulty tiers (`Beginner..Legend`) use identical Pacejka+collision physics without rubber-banding or teleports; bots race cleanly in packs, adapt speed in rain/snow, avoid static obstacles, overtake without default ramming, and physically reverse out of dead-ends.
- **Preservation:** Confirmed all 10 vehicles, 8 maps, 16 curved drift zones, open drift plazas, Garage customization, 9 cameras, and human-only 4-player multiplayer remain 100% functional.

### Pass 3 — Visual, Mobile & Usability Review
- **Multi-Viewport Inspection:** Directly inspected every key mobile portrait (`390×844`), small landscape (`568×320`, `640×360`, `844×390`), Pause Menu, Left-Handed touch layout, Mobile Main Menu, Open & Collapsed Mobile Garage, 7-Category Settings, and Desktop (`1440×900`) screenshot via `read_file`.
- **Fixes Applied During Visual Critique:** Repositioned `.hud-timing` beside `.hud-top-left` on desktop to eliminate overlap with `.hud-top-right`; lifted `.hud-skill-feed` below `.hud-telemetry` on mobile; fixed `844×390` open Garage subbar wrapping onto a single horizontal row; bumped preview widget text to `11px`; and fixed the 3-chapter PNG sequence filter in `v52-before-after-comparison.mp4`.
