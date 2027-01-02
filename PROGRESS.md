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
| **Phase 11** | 3-Pass QA Gate, 20-Category Scorecard & Preview Deploy | **DONE** | *(final commit)* | `15/15` unit tests, `38/38` E2E (`110 ms` cold load, `16.67 ms` avg / `16.8 ms` P99), standalone `Top-Racing.html` verified, `v4-showcase.mp4` + `v4-drift.mp4`, honest `QUALITY_SCORECARD_V4.md` (`8.65/10`), Preview pushed ONLY to `feat/project-hyperreal`. |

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
