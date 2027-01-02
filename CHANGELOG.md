# Top Racing — Changelog (`CHANGELOG.md`)

## v5.3.0 — TOP RACING 5.3: Precision Drive, Watertight Collisions & Motorsport Road Overhaul (`main`, Live Production Release)

### Steering Agility & Simcade Physics (`race.js`, `public/app.js`)
- Upgraded `ENGINE_BUILD` to `{ release: "5.3.0-precision-drive", physicsVersion: "v5.3-pacejka-agile-solid", netProtocol: 5 }` (0 backticks, 0 `${` in Worker modules).
- Eliminated front-tire slip starvation in `gripLock` with speed-tapered `lowMidSlip` front slip authority (`+50%` to `+140%` faster turn-in across `30–215 km/h`), counter-steer-gated `driftLockBoost`, asymmetric fast steering filter (`23` turn-in / `28` center / `38` opposite-lock reversal), and `dt * 36` rack speed (`< 80 ms` full reversal).
- Wired `opts.steerAssist` (`off` / `normal` / `high`) for active gripped corner turn-in without pulling on centered free-roam headings, added lift-off front load transfer (`c.liftTransfer`), balanced front/rear Pacejka stiffness (`1.06` front / `1.30` rear) & smart yaw damping, and tuned touch pad/wheel deadzones & gamepad curves to honor `steerSensitivity`.
- Expanded `arena_central_pad` open skidpad (`rz: 82`, `throatHalf: 74`) and added a total-speed physical governor + off-road AI rejoin speed control (`100%` strict monotonic 5-tier AI scaling: `131.07 -> 115.11 -> 107.04 -> 101.92 -> 94.91s`).

### Watertight Solid Collisions & 3D Breakaway Props (`race.js`, `public/world.js`)
- Increased CCD resolution to `<= 0.22 m` micro-sweeps (`subSteps <= 10`) and added an unconditional guardrail thickness overlap catch + solid `guardrail_endcap` colliders at every open guardrail start/end so cars can never enter a barrier end-on from an unwalled shoulder.
- Added missing `corner_tire_wall` (`SOLID_STATIC`) and `start_flag` (`LIGHTWEIGHT_PROP`) colliders synced 1:1 with `sceneryPlan`, promoted roadside steel `streetlamp_pole`s (`8,534` total solid colliders, `0` road/plaza intrusions across all 8 worlds), tightened rock/tree/building/grandstand footprints, and added substep breakaway cooldown (`0.65 s`) preserving `SOLID_STATIC` contacts.
- Implemented live 3D breakaway knock-down & tumble physics in `public/world.js` for `chevron_sign`, `brake_board`, `feather_flag`, and `start_flag` props (auto-righting after `12 s` when >38 m away) so lightweight signs visibly fly away instead of visually ghosting.

### Realistic 3D Motorsport Road, Continuous FIA Kerbs & Smooth Curved Barriers (`public/world.js`)
- Upgraded `makeAsphaltTextures` (`1024×1024` fine stone aggregate, longitudinal paver joint seams, tire-polished racing-groove specular contrast, weathered thermoplastic edge lines, braking streaks) and synced `roadMat` roughness/normalScale in both `setTrack` and `applyLightingAndRoadSurface`.
- Replaced the 2-vertex flat road strip with a **7-vertex crowned 3D road + paved/compacted shoulder apron mesh** (`+0.034 m` crown camber, `-0.048 m` bevelled outer shoulder).
- Replaced discrete 4 m kerb boxes and segmented guardrail boxes with **continuous 1 m-sampled spline-extruded 3D bevelled & serrated FIA kerbs** and **continuous 3D double-wave W-beam Armco steel / sloped concrete Jersey barriers** with bullnose end-caps, galvanized I-beam posts, and retroreflective cat's-eye road studs.
- Promoted `feat/project-precision` (`V5.2` + `V5.3`) into `main` so live `https://topracing.cv` serves the full solid-collision, agile-steering, motorsport-road build (`25/25` unit tests, `64/64` collision matrix, `19/19` mobile viewports, `60.4 FPS`, `0` errors).

---

## v5.2.0 — TOP RACING 5.2: Project Precision (`feat/project-precision`, Preview Build)

### Phase 00 — Audit, Rollback Baseline & Bug Reproduction (`59d56a1`)
- Tagged rollback baseline `v5.1.0-precision-baseline` (`ea6914c`) while preserving untouched production `main` (`94cc215`), `https://topracing.cv`, and Cloudflare Worker `kumori-racing`.
- Reproduced all 6 owner-reported release blockers (`scripts/reproduce-v52-baseline.mjs`): `0` obstacle colliders (gantry/Torii/forest pass-through), `4` AI tiers with `2.0 s` forward teleport, `0` fullscreen buttons, `51.4%` (`568×320`) / `41.5%` (`640×360`) / `34.8%` + overlap (`844×390`) / `35.5%` (`390×844`) HUD obstruction, and `44%` mobile Garage dock height.
- Authored `PRECISION_AUDIT.md`, `COLLISION_ROOT_CAUSE.md`, `BOT_AI_AUDIT.md`, `MOBILE_UX_AUDIT.md`, and `PRECISION_ROADMAP.md`.

### Phase 01 — Project Solid World: Shared Deterministic Collision Engine & CCD (`a60cb39`)
- Updated `ENGINE_BUILD` to `{ release: "5.2.0-project-precision", physicsVersion: "v5.2-pacejka-solid-world", netProtocol: 5 }` (preserving `0` backticks & `0` `${` in Worker modules).
- Built `compileTrackSceneryAndColliders` inside `compileTrackNetwork(track)` generating `7,349` solid static colliders (`SOLID_STATIC`), `1,257` breakaway lightweight props (`LIGHTWEIGHT_PROP`), `40` non-solid triggers (`NON_SOLID_TRIGGER`), deterministic `sceneryPlan` (1:1 visual-to-physics parity in `public/world.js`), and a `20 m` spatial hash grid (`queryColliderGrid`).
- Implemented adaptive `<= 0.30 m` CCD micro-sweeps (`subSteps <= 6`), two-sided continuous spline guardrails preserving off-road freedom (`!walled`), 2D SAT OBB/circle rigid-body impulse + Coulomb tangential friction solver (`0.18 s` `contactTimer` TTL), symmetric car-to-car SAT OBB collisions, dust/snow/spark contact VFX, and optional Developer Collision Debug Overlay (`Alt+C`, `#opt-collision-debug`, disabled by default).
- Verified `0` road/plaza intrusions across all 8 maps, `64/64` representative obstacle impacts, `10/10` vehicles across `30/60/120 Hz` `115 m/s` CCD, `0.0123 ms` avg collision step, and authored `COLLISION_ACCEPTANCE_MATRIX.md`.

### Phase 02 — Project Intelligent Rivals: 10-Layer Physics-Honest AI (`dd93304`)
- Expanded `LEVELS` to **5 physics-honest difficulty tiers** (`Beginner`, `Amateur`, `Professional`, `Expert`, `Legend`) and added **6 named driver personalities** (`Kenji Sato`, `Elena Vance`, `Marcus Thorne`, `Sora Takahashi`, `Liam O'Connor`, `Aria Lindqvist`) with zero artificial speed/grip cheats.
- Built 10-layer AI with staggered `20 Hz` planning + `120 Hz` control on identical Pacejka + Phase 01 collision physics: multi-horizon curvature scan, outside-inside-outside apex line, 3-lane obstacle & rival spatial probes, weather/surface-aware braking & speed-scaled boost lookahead (`>= 84 m` / `1.45 s`), TTC-safe non-ramming overtaking, single-move defense, and **physical Reverse-and-Steer Recovery FSM** (`gear = -1`, eliminating the old `2.0 s` forward teleport).
- Verified strictly monotonic 5-tier lap times (`134.15 s` -> `97.55 s`), clear/rain/snow weather adaptation (`100%` finish), clean non-ramming overtakes, physical reverse recovery (`-6.11 m/s`, `0` teleports), `0.0232 ms` avg CPU (`5` bots), and authored `BOT_AI_ACCEPTANCE_MATRIX.md`.

### Phases 03–05 — Android Fullscreen, Pause Menu, Compact 3-Tier Mobile HUD, Collapsible Garage & 7-Category Settings (`f8711a6`, `da83e8e`, `0b2dfc6`)
- Added browser Fullscreen API (`requestFullscreen({ navigationUI: "hide" })`, optional landscape lock, honest unsupported fallback) across 4 triggers (`#btn-fullscreen`, `#hud-fullscreen`, `#pause-fullscreen`, `#opt-fullscreen-btn`), dynamic `100dvh`/`--vvh` + `env(safe-area-inset-*)`, network-first versioned Service Worker (`public/sw.js`, `topracing-v5.2.0`), `display: "fullscreen"` manifest, and `192×192` / `512×512` PNG icons.
- Built In-Race Pause Menu (`#pause-modal`) freezing solo physics cleanly without returning to Paddock.
- Implemented 3-tier HUD (`Minimal` / `Compact` / `Standard`, defaulting to `Compact` on phones/tablets) cutting mobile UI obstruction by **54–68%** (`568×320`: `51.4% -> 20.1%`, `844×390`: `34.8% -> 13.8%`, `390×844`: `35.5% -> 11.5%`, `Minimal`: `5.4%`) with **0 overlaps, 0 clipped buttons, and 0 center-sightline hits** across all **19 viewports**.
- Added customizable multi-touch controls (`Buttons`, `Slide Pad`, `Virtual Wheel`, `Tilt`, `Right/Left-Handed` swap, size/opacity/HUD-scale/sensitivity/offset sliders, live `#touch-preview-stage`, `Reset Controls`, and `Map<pointerId>` stuck-input prevention).
- Built single-row `32 px` mobile topbar, `#dock-collapse-btn` bottom-sheet Garage (`67–70%` 3D Showroom visible open, **`90%`** collapsed), and 7-category Settings modal (`Graphics`, `Controls`, `HUD`, `Audio`, `Gameplay`, `Fullscreen`, `Accessibility`), authoring `MOBILE_COMPATIBILITY_REPORT.md`.

### Phases 06–11 — V5.1 Parity, 4-Browser MP Sync, 30-Minute Endurance Soak, Expanded Regressions & `1.0×` Videos (`dd42968`)
- Verified `0` regressions across all 10 vehicles, 8 maps, 16 curved drift zones, Garage fitments, `npm run test:net` (`0.423 m` median recon at `80 ms` RTT), and 4-browser live Chrome multiplayer (`4/4` humans, `0` AI bots, `0` errors).
- Completed genuine **`1,800.7 s` (30-minute)** single-context Metal WebGL2 endurance soak (`107,740` frames, **`59.9 FPS`** avg / `59.7` min, `16.8 ms` max P95/P99, `0` texture leak, `0` errors) across all 8 maps, 9 weathers, 10 cars, and 5 AI levels.
- Expanded `test.js` to **23/23 passing tests**, passed `npm run build`, `npm run offline`, and `npm run test:e2e` (`108 ms` cold load), recorded & verified `1.0×` live-audio gameplay (`v52-collision-ai-gameplay.mp4`, `-17.3 dB` mean) and side-by-side Before/After comparison (`v52-before-after-comparison.mp4`), and authored `PERFORMANCE_REPORT_V5_2.md` & `REGRESSION_REPORT_V5_2.md`.

---

## v5.0.0 — TOP RACING 5.0: Project Apex Dynamics (`feat/apex-dynamics`, Preview Build)

### Phase 00 — Reopened Baseline Audit & Build Diagnostics (`bfc27b4`)
- Tagged verified V4 rollback anchor `v4.0-hyperreal-preview` (`9de43b0`) while keeping production `main` (`dc0d61e`) and `https://topracing.cv` strictly untouched.
- Added unified `ENGINE_BUILD` (`5.0.0-apex-dynamics`, `v5-pacejka-world`, `netProtocol: 5`, `v5-blender-pbr-10`) across `race.js`, `worker.js` (`/health`), `local.js`, and Settings diagnostics (`#build-diag-meta`).
- Authored 7 Phase 00 root-cause reports: `APEX_DYNAMICS_AUDIT.md`, `PHYSICS_ROOT_CAUSE_REPORT.md`, `ROAD_GEOMETRY_AUDIT.md`, `VEHICLE_QUALITY_AUDIT.md`, `REFERENCE_ANALYSIS_V5.md`, `TOOL_UTILIZATION_V5.md`, and `PERFORMANCE_BASELINE_V5.md`.

### Phases 01–03 — True World-Space 4-Wheel Combined-Slip Pacejka Dynamics & 2D Closed Spline Networks (`05e3b1c`)
- Replaced legacy 1D track-coordinate strafing in `race.js` with full world-space 4-wheel combined-slip Pacejka rigid-body dynamics `(wx, wz, wy, psi, vx, vz, yawRate)` featuring positive understeer gradient (`K_us > 0`), dynamic longitudinal/lateral weight transfer, Ackermann speed-sensitive steering, Friction-Circle LSD donut couple, per-wheel slip & spin arrays (`wheelSlip[0..3]`, `wheelSpin[0..3]`), and off-road freedom across 7 surfaces without auto-reset.
- Compiled true closed 2D Catmull-Rom S-bend road networks (`compileTrackNetwork`) for all 8 worlds (`0.000 m` closure, `> 100 m` non-adjacent clearance, variable `20–35 m` widths, playable `driftZones`, and connected Open Asphalt Drift Plazas including `136 × 108 m` `arena_central_pad` and `80 × 60 m` `hakone_summit_pad`).
- Added 3 Handling Profiles (`Assisted`, `Simcade`, `Advanced`), hidden-by-default Developer Physics Telemetry (`#dev-telemetry`, `Alt+T` / `` ` ``), Solo Practice live vehicle swap (`[B]`) & instant restart (`[Shift+R]`), and Drift Zone HUD/PB persistence.
- Verified `16/16` unit/physics tests (stable 230 km/h gripped slalom, RWD/AWD/FWD drift & recovery, unrestricted `389.6°` donut on skidpad, all 8 tracks 6/6 AI 3-lap completion with `Legend` beating `Clubman`).

### Phase 04 — Unified 2D World Geometry, Flush Drift Plazas & World-Space Rendering (`8875fd9`)
- Unified `public/world.js` and `public/app.js` minimaps directly to `compileTrackNetwork(track)`, added `+14 m` shelf flattening around plazas, lane-free cached aggregate plaza tarmac (`window.__TR_PLAZA_TEX__`) with vermilion/white circular bullseye rings, open plaza throats, Drift Zone feather flags/chevrons, and true world-space `(wx, wz, psi)` car & camera rendering.
- Visually audited all 8 worlds in Chrome Metal WebGL2 (`sakura-summit-4vistas.png`, `apex-drift-skidpad.png`, `other-6-worlds.png`, `0` errors).

### Phase 05 — Local Blender 5.2.3 LTS Vehicle Rebuilds & Fail-Closed Loader (`2da87d3`)
- Rebuilt vehicles `5–9` (`Ironclad 427`, `Mistral Rally RS`, `Nomad Trail X`, `Monza 68 Classic`, `Aether Concept X`) locally in **Blender 5.2.3 LTS** (`\$0.00`) with Catmull-Clark `SUBSURF L2`, `crease_edge`, `WEIGHTED_NORMAL`, cut window openings, transparent `CabinGlass`, matte-carbon A/B/C pillars, visible 3D bucket seats & roll cages, hollowed exhaust tips, and `1024×1024` metallic flake textures (`11,304–13,268` tris, `11` meshes each).
- Deleted all `182` lines of unused `buildArchetypeBody` `BoxGeometry` fallback code from `public/world.js`, removed protruding headlight whisker boxes on cars `1–4`, wired fail-closed `#asset-status` error surfacing, visually inspected 8-angle studio sheets for **all 10 vehicles (`0..9`)**, and authored `VEHICLE_ACCEPTANCE_MATRIX.md`.

### Phases 06–07 — 6 Named Graphics Presets, Exact Terrain Sampling, Grounded Chase Camera & Slip-Gated VFX (`86e4ecc`)
- Implemented the exact 6 documented Graphics Presets (`Perf`, `Low`, `Medium`, `High`, `Ultra`, `Cinematic`, plus `Auto`) with `2048px` `PCFSoftShadowMap`, `±30 m` frustum dappled canopy shadows, and per-wheel tyre contact AO decals.
- Implemented exact barycentric terrain triangle sampling (`sampleTerrainMeshHeight` over `192 × 192` `activeTerrainGrid`) eliminating off-road terrain sinking (`0.000 m` error).
- Tuned grounded Forza/GT7 chase camera (`baseDist 4.78`, `baseH 1.42`, `baseFov 50`, max `+5°` speed FOV, zero synthetic smooth-tarmac shake), per-wheel independent spin (`wheelAngles[0..3]` from `c.wheelSpin[wi]`), strict Ackermann front steering, and slip-gated smoke/skid marks (`wSlip[wi] > 0.17`).

### Phases 08–09 — Live Web Audio Capture Stream, Garage Fitment Proof, 10 On-Road Mode Cards & UI Polish (`b7d3937`)
- Added `MediaStreamDestination` capture (`window.__TOPRACING_AUDIO__.unlock()` / `getCaptureStream()`) in `public/audio.js` & `public/app.js`.
- Re-photographed all 10 `800×500` `.webp` mode cards on V5 worlds waiting for full GLB load, verified interactive Garage fitment across rebuilt Blender cars, ran `copy-lint.mjs` (`0 FAIL`) & `impeccable detect`, and verified desktop (`1440×900`), tablet (`768×1024`), and mobile (`390×844`) layouts (`0` horizontal overflow, `0` clipped controls).

### Phase 10 — World-Space Multiplayer Sync & 4-Browser Real Chrome Verification (`40b2105`)
- Extended `room.js` compact tick from `15` to `21` fields with quantized world-space `(wx, wz, psi, vx, vz, yawRate)` while preserving `0` backticks / `0` `${` and `0` AI bots.
- Upgraded `public/app.js` and `scripts/net-bench.mjs` to world-space `120 Hz` server reconciliation (`200 ms` RTT P95 = **`1.264 m`**) and cubic Hermite remote interpolation.
- Verified **4 simultaneous independent Chrome Metal WebGL2 browsers** in Circuit Race and Convoy Free-Roam (`0` AI bots, `0` errors).

### Phases 11–12 — Genuine 30-Min Single-Context Soak, Real `1.0×` Live-Audio Videos & Preview Release
- Completed genuine **`1,800.8 s` (30-minute)** single-context WebGL2 soak across all 8 worlds, 9 weathers, and 10 vehicles (`103,646` frames, **`60.0 FPS`** steady state Min 16–30, `texDelta: 0`, `heapDelta: -3.0 MB`, `0` errors).
- Verified mobile multi-touch across all 4 touch modes + Xbox Wireless & Sony DualSense W3C Gamepad profiles (`0` errors) and full E2E suite (`170 ms` cold load, `60.0 FPS` locked, `0` errors).
- Captured genuine `1.0×` input-driven gameplay (`v5-driving-and-drift-gameplay.mp4`, live captured Web Audio `-16.8 dB` RMS / `-0.9 dB` peak) and V4-vs-V5 side-by-side comparison (`v5-before-after-comparison.mp4`), authored `MAP_ACCEPTANCE_MATRIX.md`, `PERFORMANCE_REPORT_V5.md`, `REGRESSION_REPORT_V5.md`, and pushed isolated preview branch `feat/apex-dynamics` ONLY (production `main` & `https://topracing.cv` untouched).

---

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
