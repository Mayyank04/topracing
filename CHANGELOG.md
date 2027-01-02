# Top Racing — Changelog (`CHANGELOG.md`)

## v4.0.0 — TOP RACING 4.0: Project Hyperreal (`feat/project-hyperreal`, Preview Build)

### Phase 00 — Reality Check & Baseline Audit (`ef54e1e`)
- Tagged verified rollback baseline `v2.0-horizon-baseline` (`dc0d61e`) on untouched `main`.
- Built `scripts/record-gameplay.mjs` (Headless Chrome Metal WebGL2 + `ffmpeg` H.264 MP4 recorder) and audited live `https://topracing.cv`, capturing 15 baseline PNGs, `baseline-live.mp4`, and 6 YouTube reference analyses.
- Authored 8 baseline reports: `HYPERREAL_AUDIT.md`, `VISUAL_GAP_ANALYSIS.md`, `REFERENCE_VIDEO_ANALYSIS.md`, `TOOL_CAPABILITY_MATRIX.md`, `ASSET_QUALITY_REPORT.md`, `DRIVING_QUALITY_REPORT.md`, `PERFORMANCE_BASELINE_V4.md`, and `HYPERREAL_ROADMAP.md`.

### Phase 01 — Artistic-Direction Reset (`1505666`)
- Evaluated 3 distinct automotive visual directions (*Atelier Chronograph*, *Shuto Telemetry Nocturne*, *Paddock Concours Editorial*) across 7 surfaces and standardized *Atelier Chronograph* in `DESIGN_SYSTEM_V4.md` and `DESIGN.md`.

### Phase 02 — Project Automotive DNA (`79e3b19`)
- Built `scripts/build-automotive-dna.py` and `scripts/render-contact-sheet.mjs`, reducing total GLB payload by **90.3%** (`54.11 MB` across 7 files → **`5.25 MB` across 12 files**) while expanding custom GLBs from 5 to **all 10 playable vehicles**.
- Excised fused black wheel blocks on vehicles `0–4` while preserving painted fender lips via pre-excision UV filtering, added 3D matte-black inner wheel wells, ran crease-preserving Taubin smoothing, and split meshes into 5 PBR materials (`BodyPaint`, `CabinGlass`, `CarbonTrim`, `HeadlampLens`, `TaillampLens`).
- Generated shape-preserving `PchipInterpolator` spline-lofted multi-material `.glb` models for vehicles `5–9` (`Ironclad 427`, `Mistral Rally RS`, `Nomad Trail X`, `Monza 68 Classic`, `Aether Concept X`) with curved glass, visible 3D interiors, and swept 3D fender-arch lips.
- Added contoured `LatheGeometry` rubber tyres, spinning brake discs, upright calipers, and visible wishbone suspension arms in `public/world.js`.

### Phase 03 — Project Living World (`2931d0b`)
- Disabled default braking-line chevrons on asphalt; upgraded road maps to `1024×1024` dual-scale aggregate + racing-line rubber + cracks + patches + wet puddles + `asphaltSakura` fallen petals.
- Replaced all cone-triangle trees & lollipop spheres with 3D branching broadleaf, conifer, and multi-frond bush geometries with outward hemisphere normals, core AO vertex colors, and `512×512` species twig textures.
- Stitched continuous watertight cross-sectional embankment skirts seamlessly to `groundHeightAt(d, x)` out to `±38 m` (eliminating floating road strips).
- Rebuilt flagship **Sakura Summit (`hakone`)** with 5-tier vermilion Pagoda, horizon-framed Mt. Fuji, teahouse, carved stone Toro lanterns, utility poles, and valley river; upgraded all 6 other worlds with Pacific lighthouse, Alpine 3D snow berms, and Emerald dry-stone walls.

### Phase 04 — Project Driving Soul (`73aab68`)
- Repaired velocity-coupled drifting in `race.js` by tracking rear slip angle `slipBeta` directly (`0` false drift on gripped steering; controllable `14°–41°` slides with countersteer hold and spinout guard).
- Added realistic deep off-road viscous rolling drag across 7 surfaces without forced auto-reset (`Nomad Trail X` SUV outperforms GT3 on deep grass).
- Added **Apex Drift Arena** (`drift_arena`, `29 m` wide clipping hairpins & skidpad) to `race.js`, `worker.js`, and UI; wired `renderAlpha` sub-frame interpolation and `blur`/`visibilitychange` input clearing.

### Phases 05–06 — Hyperreal Rendering, Studio Showroom, Camera Director & 4-Wheel VFX (`6a8b3f5`)
- Vendored & import-mapped Three.js postprocessing (`EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`) in `build.js` and `offline.js` for selective high-threshold HDR bloom (`threshold: 1.08`).
- Built dedicated dark architectural **Showroom Studio Stage** (`setStudioStageMode`) with 3 overhead linear softbox light banks, honed clearcoat concrete floor reflections, and champagne turntable ring.
- Fixed off-road chase camera loss by anchoring directly to interpolated `playerPos`, added velocity-lead drift yaw spring, terrain height collision clamp, `280 ms` camera-switch blend, cockpit G-force shift, and skippable race intros (`#skip-intro` / `Space` / `Enter`).
- Upgraded smoke, dust, snow, wet spray, and aligned skid marks to emit strictly from actual 4-wheel world-space contact patches (`addSkidQuadWorld`), refined circular Gaussian smoke sprite masking, fixed Tokyo Tower skyline clearance, and aligned GT3 ruby taillights flush.

### Phase 07 — Project Acoustic Reality (`574c9ca`)
- Replaced continuous raw oscillator engine drones with **8 multi-band synthesized PCM `AudioBuffer` loop architectures** (`flat6_gt3`, `tt_v8`, `tt_i6`, `rotary_jdm`, `sc_v8_muscle`, `rally_als`, `v12_classic`, `hyper_ev`) crossfaded cleanly across 4 RPM bands with throttle-load richness, ignition-cut shifts, turbo blow-off flutter, and zero exhaust pops on EVs.
- Added stereo synthetic-impulse `ConvolverNode` tunnel reverb (`car.inTunnel`), per-biome ambient beds, dual-stage tyre scrub/squeal, gravel stone pings, kerb thumps, suspension thuds, and upgraded 5-station radio with named track titles, `240 ms` crossfade, and `-9 dB` voice ducking.

### Phase 08 — Project Automotive Experience (`17a14a7`)
- Created `scripts/render-mode-cards.mjs` and captured **10 authentic `800×500` in-engine `.webp` mode cards** (`public/assets/cards/*.webp`, `265 KB` total, also inlined in standalone `Top-Racing.html`).
- Redesigned dashboard, photographic mode card showcase (`2px` GPU lift + `1.03×` image zoom), and peripheral **Chronograph SVG curved tachometer HUD**.
- Fixed mobile portrait (`390×844`, zero clipped topbar buttons and all 6 dock tabs visible) and mobile landscape (`844×390`, dedicated `@media (max-height: 500px)` `44vh` dock and overlap-free landscape race HUD with `>= 44×44 px` touch pedals). Passed `copy-lint.mjs` (`0 FAIL`) and `impeccable detect` (`0` errors).

### Phase 09 — Project World Connect (`6f5f190`)
- Upgraded `room.js` (preserving 0 backticks / 0 `${` and the 15-element compact tick tuple) with `r3` millimeter/millisecond tick precision and human-only **Convoy Free-Roam** lobby mode (`mode:freeroam` / `mode:race` / `end`, skipping 260s race-end timeout).
- Upgraded `public/app.js` and `scripts/net-bench.mjs` to EWMA one-way `120 Hz` `stepFixed` reconciliation with exponential `_netOffD`/`_netOffX` visual decay (`50 ms` median `0.014 m`, `200 ms` P95 `-61.9%`, `150 ms + 5% loss` P95 `-35.2%`) and adaptive EWMA cubic Hermite spline remote interpolation.
- Built & ran `scripts/mp-dual-browser-test.mjs` verifying 2 simultaneous real Chrome instances racing & convoying together with `0` AI bots and `0` errors.

### Phase 10 — Endurance, Memory & Controller Verification (`cde27b3`)
- Fixed `buildEnvironment()` PMREM/softbox disposal leak (`geometries: 145 → 147 → 144`, `textures: 51 → 51` steady-state across 15 restarts) and optimized `UnrealBloomPass` to half-resolution mip chain (`58.8–59.9 FPS`, `P95 16.8 ms` over `3,600` continuous frames; `59.7–60.0 FPS` under `4×` CPU-throttled mobile emulation).
- Authored `PERFORMANCE_REPORT_V4.md` and `CONTROLLER_REPORT.md` (full W3C Gamepad API verification).

### Phase 11 — 3-Pass QA Gate, Scorecard & Preview Release
- Passed `npm test` (`15/15`), `npm run test:e2e` (`38/38`, `110 ms` cold load, `16.67 ms` avg / `16.8 ms` P99), `npm run test:net`, standalone offline `Top-Racing.html` boot check, final gameplay video capture (`v4-showcase.mp4`, `v4-drift.mp4`), and authored `QUALITY_SCORECARD_V4.md` (`8.65/10` honest 20-category average), `REGRESSION_TEST_REPORT_V4.md`, `VISUAL_COMPARISON_V4.md`, updated `LICENSES.md`, `CHANGELOG.md`, `DEPLOYMENT.md`, and `PROGRESS.md`.
- Published **Preview Build ONLY** on branch `feat/project-hyperreal` while keeping `main` (`dc0d61e`), `https://topracing.cv`, and Cloudflare Worker `kumori-racing` untouched pending human artistic approval.

---

## v2.0.0 — Project Horizon Evolution (`dc0d61e`, Rollback Tag `v2.0-horizon-baseline`)
- Initial 10-phase browser upgrade establishing `120 Hz` `stepFixed` simulation, 7 original environments, 10 vehicle classes, 9 weather conditions, 9 dynamic cameras, 10 game modes, 12-event Career ladder, 16 achievements, Solo Photo Mode, and human-only Cloudflare Durable Objects multiplayer (`ROOM` + `__MATCHMAKER__`).
