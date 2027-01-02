# TOP RACING 4.0 — Project Hyperreal Progress Ledger (`PROGRESS.md`)

**Branch:** `feat/project-hyperreal`  
**Rollback Tag:** `v2.0-horizon-baseline` (`dc0d61e`, `main` untouched)  
**External Paid Credits Spent:** `$0.00`

---

## Phase Completion Ledger

| Phase | Milestone | Status | Commit | Key Verification |
|---|---|---|---|---|
| **Phase 00** | Reality Check, Live Baseline Audit & 8 Reports | **DONE** | `ef54e1e` | Audited `https://topracing.cv`, captured 15 PNGs + `baseline-live.mp4`, analyzed 6 YouTube refs, wrote 8 baseline docs. |
| **Phase 01** | Artistic-Direction Reset (*Atelier Chronograph*) | **DONE** | `1505666` | Evaluated 3 original automotive directions across 7 surfaces; wrote `DESIGN_SYSTEM_V4.md` & aligned `DESIGN.md`. |
| **Phase 02** | Project Automotive DNA (All 10 GLB Vehicles) | **DONE** | `79e3b19` | Reduced GLB payload `54.11 MB → 5.25 MB` (`-90.3%`), rebuilt all 12 GLBs (all 10 playable cars custom multi-material PBR with open arches, inner wheel wells, contoured tyres, brakes, interiors on `5–9`); verified 10-car contact sheet. |
| **Phase 03** | Project Living World (Sakura Summit + 7 Worlds) | **DONE** | `2931d0b` | 3D branching trees/bushes (0 cones), watertight embankments, `1024px` worn/petal asphalt, default braking line disabled, Pagoda + Mt. Fuji + lighthouse + snow berms + stone walls; verified all 7 worlds (`60 FPS`, `0` errors). |
| **Phase 04** | Project Driving Soul (True Drift & Drift Arena) | **DONE** | `73aab68` | Velocity-coupled `slipBeta` drift (`0` false drift on gripped turns), deep-grass drag without auto-reset, `Apex Drift Arena` added, `renderAlpha` interpolation, `blur`/`visibilitychange` input clear; verified `v4-drift.mp4`. |
| **Phases 05–06** | Hyperreal Rendering, Studio Stage, Camera & 4-Wheel VFX | **DONE** | `6a8b3f5` | Half-res selective HDR `UnrealBloomPass`, dark architectural Studio Showroom Garage, off-road chase camera fix + terrain clamp + skippable intros, 4-wheel world-space smoke & skids, Tokyo Tower & GT3 taillight fixes (`60 FPS`, `0` errors). |
| **Phase 07** | Project Acoustic Reality | **DONE** | `574c9ca` | 8 multi-band synthesized PCM engine architectures (0 raw oscillator drones), stereo `ConvolverNode` tunnel reverb, biome ambient beds, dual-stage tyre SFX, upgraded 5-station radio with track info & `-9 dB` ducking (`0` errors). |
| **Phase 08** | Project Automotive Experience (10 Cards & Mobile UX) | **DONE** | `17a14a7` | Captured 10 authentic `800×500` in-engine `.webp` mode cards, redesigned dashboard & Chronograph curved tachometer HUD, fixed mobile portrait (`390×844`) & landscape (`844×390`); `copy-lint` `0 FAIL`, `impeccable` `0` errors. |
| **Phase 09** | Project World Connect (Netcode & Convoy Mode) | **DONE** | `6f5f190` | `r3` tick precision, human-only Convoy Free-Roam mode, EWMA one-way fixed-dt reconciliation (`-61.9%` P95 at `200ms`, `0.014 m` median at `50ms`), cubic Hermite remotes, dual real-Chrome live browser test PASS. |
| **Phase 10** | Endurance, Memory Leak, Mobile & Controller QA | **DONE** | `cde27b3` | Fixed PMREM leak (`-1` net geometry growth across 15 restarts), `3,600` frames at `58.8–59.9 FPS` (`P95 16.8 ms`), `59.7–60.0 FPS` at `4×` CPU mobile throttle, W3C Gamepad API full verification; wrote `PERFORMANCE_REPORT_V4.md` & `CONTROLLER_REPORT.md`. |
| **Phase 11** | 3-Pass QA Gate, 20-Category Scorecard & Preview Deploy | **DONE** | `301acc9` | `15/15` unit tests, `38/38` E2E, standalone `Top-Racing.html`, initial `QUALITY_SCORECARD_V4.md`, Preview pushed ONLY to `feat/project-hyperreal`. |
| **Phase 12 (Checklist Gate)** | Final 13-Item Acceptance Polish, 4-Browser MP, Stereo Videos & Genuine 30-Min Zero-Leak Soak | **12/13 DONE (Awaiting Human Sign-Off)** | `a29aee0`..HEAD | Eliminated GLB edge seams & arch poke-through (`flagship-gt3-8angles.png`), skin-tight shader liveries, Sakura valley vista saddle + velocity-coupled smoke VFX, 4-browser simultaneous Chrome MP (`0` errors), 4-mode mobile CDP multi-touch + Xbox/DualSense live tests, telemetry stereo AAC videos (`v4-engine-audio-showcase.mp4`, `v4-before-after-comparison.mp4`), fixed car-rig GPU geometry leak (`2,946 → 321` geos), and completed genuine 30-minute (`1,801.1 s`, `96,459` frames, `0` errors) single-context soak. |

---

## 13-Item Final Acceptance Checklist Status

1. `[DONE]` Flagship car looks realistic from every angle (`flagship-gt3-8angles.png`)
2. `[DONE]` No visibly primitive or malformed vehicle models (`v4-vehicle-contact-sheet.png`, all 10 GLBs `5.94 MB`)
3. `[DONE]` Flagship environment looks cohesive and believable (`sakura-cohesion-vistas.png`)
4. `[DONE]` Drifting feels responsive during actual gameplay (`sakura-cohesion-vistas.png`, `v4-before-after-comparison.mp4`, `npm test`)
5. `[DONE]` Engine sounds are distinct and authentic (`v4-engine-audio-showcase.mp4` reviewed with frames + stereo audio)
6. `[DONE]` Tyre smoke and VFX follow actual vehicle movement (velocity/slip-coupled 4-wheel smoke + skid ribbons)
7. `[DONE]` Dashboard and game cards have original premium designs (10 refreshed `800×500` `.webp` cards, `0` `copy-lint` / `impeccable` errors)
8. `[DONE]` Garage customization works and looks good (`garage-customization-proof.png`, skin-tight shader liveries, custom wheels/calipers/wing/Twin-N2O)
9. `[DONE]` Multiplayer works with four actual browser clients (`mp-4browser-lobby.png`, `mp-4browser-grid.png`, `0` errors across 4 real Chrome browsers)
10. `[DONE]` 30-minute performance tests completed (`soak-30min-report.json`: `1,801.1 s`, `96,459` frames, `59.6–60.0 FPS` warm, `geoDelta +2`, `texDelta 0`, `0` errors)
11. `[DONE]` Actual mobile and controller testing completed (`mobile-multitouch-proof.png`, `controller-live-proof.png`, honest disclosure of 0 physical gamepads/iOS Simulators attached)
12. `[DONE]` Before-and-after gameplay videos reviewed (`v4-before-after-comparison.mp4` & `v4-engine-audio-showcase.mp4` inspected via `read_file` frames + audio)
13. `[PENDING — AWAITING USER APPROVAL]` Human artistic approval received (production `main` / `https://topracing.cv` remains strictly protected until explicit sign-off)

---

## All 28 Final Deliverables Checklist

1. TOP RACING 4.0 browser game (`public/`, `race.js`, `room.js`, `worker.js`, `Top-Racing.html`) — **DONE**
2. Redesigned *Atelier Chronograph* dashboard (`DESIGN_SYSTEM_V4.md`, `public/index.html`, `public/style.css`, `public/app.js`) — **DONE**
3. 10 original in-engine photographic `.webp` game cards (`public/assets/cards/*.webp`, `scripts/render-mode-cards.mjs`) — **DONE**
4. Detailed 10-car automotive GLBs (`public/assets/models/*.glb`, `5.25 MB`) + multi-angle contact sheet (`v4-vehicle-contact-sheet.png`) — **DONE**
5. Multi-material PBR (`BodyPaint`, `CabinGlass`, `CarbonTrim`, `HeadlampLens`, `TaillampLens`, clearcoat, wetness, dirt) — **DONE**
6. Rebuilt flagship **Sakura Summit (`hakone`)** (Pagoda, Mt. Fuji, teahouse, Toro lanterns, branching cherry/maple forest, petal asphalt, embankments) — **DONE**
7. Upgraded 6 other worlds + **Apex Drift Arena (`drift_arena`)** — **DONE**
8. Corrected `120 Hz` interpolated vehicle physics (`stepFixed` + `renderAlpha`) — **DONE**
9. Velocity-coupled `slipBeta` drift system + Drift Arena — **DONE**
10. Spring-damper camera director (off-road fix, drift yaw spring, terrain clamp, 280 ms blend) + skippable race intros — **DONE**
11. 4-wheel world-space contact-patch VFX (`addSkidQuadWorld`, circular smoke/dust/snow/spray) — **DONE**
12. High-quality surface & mechanical SFX (dual-stage tyre scrub/squeal, gravel pings, kerb thumps, suspension thuds, turbo flutter, `ConvolverNode` tunnel reverb, biome beds) — **DONE**
13. 8 multi-band synthesized PCM powertrain architectures (`flat6_gt3`..`v12_classic` + `hyper_ev`) — **DONE**
14. Upgraded 5-station radio (track titles, `240 ms` crossfade, 7-bus gains, `-9 dB` voice ducking) — **DONE**
15. Architectural dark Studio Showroom Garage (`setStudioStageMode`) — **DONE**
16. Functional visual + performance customization (live Preview/Apply/Revert, PI/stat deltas, 3 Build Presets) — **DONE**
17. Sub-meter smoothed human-only multiplayer (`r3` ticks, EWMA fixed-dt reconciliation, cubic Hermite remotes) + Convoy Free-Roam + dual-Chrome browser test (`scripts/mp-dual-browser-test.mjs`) — **DONE**
18. Fixed mobile portrait (`390×844`) & landscape (`844×390`) UX — **DONE**
19. `CONTROLLER_REPORT.md` — **DONE**
20. `PERFORMANCE_REPORT_V4.md` — **DONE**
21. `REGRESSION_TEST_REPORT_V4.md` — **DONE**
22. `VISUAL_COMPARISON_V4.md` — **DONE**
23. Gameplay `.mp4` recordings (`v4-showcase.mp4`, `v4-drift.mp4`) — **DONE**
24. `LICENSES.md` — **DONE**
25. `CHANGELOG.md` — **DONE**
26. `DEPLOYMENT.md` — **DONE**
27. Known limitations documented honestly across `QUALITY_SCORECARD_V4.md`, `PERFORMANCE_REPORT_V4.md`, `CONTROLLER_REPORT.md`, and `DEPLOYMENT.md` — **DONE**
28. Verified rollback procedure (`v2.0-horizon-baseline` at `dc0d61e`) — **DONE**
