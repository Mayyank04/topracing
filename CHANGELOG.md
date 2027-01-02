# Top Racing — Project Horizon Evolution Changelog

## v2.0.0 — Project Horizon Evolution (Phases 00–10)

### Phase 00 — Audit, Benchmark Harness & Baseline (`585a869`)
- Tagged verified rollback point `v1.0-baseline` (`0fd3505`) and opened branch `feat/horizon-evolution`.
- Created zero-dependency headless Chrome CDP benchmark & E2E runner (`scripts/bench-e2e.mjs`).
- Authored baseline audit suite: `AUDIT.md`, `ROADMAP.md`, `PERFORMANCE_BASELINE.md`, `ASSET_INVENTORY.md`, `REFERENCE_ANALYSIS.md`, `LICENSES.md`, `PROGRESS.md`.

### Phase 01 — Project Velocity: Simcade Physics & Drift (`2c34abd`)
- Added `FIXED_DT = 1/120` fixed-timestep physics accumulator (`stepFixed`) with render interpolation for frame-rate-independent driving across 30/60/120 Hz displays.
- Upgraded vehicle dynamics across all 10 vehicles with mass, inertia, centre of gravity, 4-corner independent suspension (`susp[0..3]`), torque curves, 7-speed DCT + Reverse gear (`-1`), ABS, TCS, RWD/AWD/FWD differentials, and optional `boostAllowed` rule toggle.
- Rebuilt velocity-coupled drift system (slip angle `beta = yawOffset - velAngle`, progressive rear grip loss, countersteer recovery, optional Drift Assist, drift score & chaining).
- Eliminated `W` + `ArrowUp` double-acceleration stacking and removed forced off-track auto-reset punishment across 7 physical surfaces (`asphalt`, `wet`, `grass`, `gravel`, `dirt`, `sand`, `snow`) while preserving 4 sequential competitive sector checkpoints.

### Phase 02 — Project World: 7 Original Environments & Streaming (`bce91a7`)
- Expanded worlds to 7 original environments: `Apex Circuit`, `Sakura Summit`, `Neon District`, `Pacific Run`, `Alpine Rush`, `Emerald Valley`, and new red-rock canyon `Desert Mirage`.
- Added 3D bridges, illuminated acoustic tunnels (`inTunnel`), rock formations, checkpoint arches, scenic viewpoints, multi-detail worn/cracked/wet asphalt textures, `groundHeightAt()` off-road terrain elevation coupling, and 8-sector predictive chunk streaming (`WORLD_CHUNKS = 8`).

### Phase 03 — Project Reality: 10 Original Vehicles, PBR Materials & 9 Weathers (`838be00`)
- Replaced all OEM-resembling names with 10 original vehicles (`0–4` lazy Forge GLBs + `5–9` sculpted multi-material archetypes with transparent glass and visible interiors).
- Added woven carbon fibre PBR textures, 5 livery patterns, 4 spoilers + aero kit, white reverse lights, dynamic rain wetness & off-road dirt sheen, 2-tier distance wheel LODs (`> 44 m`), and 9 weather/time-of-day presets (`clear`, `golden`, `sunrise`, `sunset`, `overcast`, `rain`, `fog`, `night`, `snow`).

### Phase 04 — Project Pulse: 9 Cameras, VFX, 7-Bus Audio & 5-Station Radio (`40f2707`)
- Implemented 9 cameras (`chase`, `close`, `far`, `hood`, `bumper`, `cockpit` with dedicated 3D cabin/digital dash/540° GT3 steering wheel/wet wiper, `cinematic`, `replay`, and `garage` orbit).
- Built 7-bus WebAudio RTPC audio engine (`master`, `engine`, `music`, `env`, `ui`, `effects`, `voice`) with 10 vehicle harmonic/EV inverter profiles, off-road surface scrub, rain & garage ambience, real-time tunnel acoustics slapback reverb, and 5 radio stations (`Electronic`, `Synthwave`, `Racing Pulse`, generative `Cinematic`, generative `Chill`).
- Added 6 graphics quality presets (`battery`, `low`, `medium`, `high`, `ultra`, `auto`), shader pre-compilation, translucent 3D Ghost Car, and Solo Photo Mode camera/PNG export.

### Phase 05 — Project Identity: Motorsport Editorial UI & 3D Garage (`3baba75`)
- Redesigned landing page, pit-wall dock, and racing HUD with Obsidian (`#101114`), Titanium (`#A7ABB3`), Porcelain (`#F4F4F2`), Racing Vermilion (`#FF4938`), and Electric Cyan (`#55DFFF`) palette and self-hosted `Barlow Condensed`, `Space Grotesk`, and `JetBrains Mono` typography (`DESIGN.md`).
- Upgraded 3D Garage with live Preview / Apply / Revert, live PI & performance stat deltas, 3 saved Build Presets (Slots A/B/C), and functional Engine/Turbo/Weight/Aero/Tyre/Stance/Wheel/Booster customization.
- Added full Accessibility & Settings modal (remappable keybinds, text scale, reduced motion, camera shake, gamepad deadzone, color-independent indicators, 4 mobile touch modes + offset).

### Phase 06 — Project Rival: Human-Only Cloudflare Multiplayer (`d1ce467`)
- Removed AI bot slots from multiplayer (`botsInMultiplayer: false`), added 4P default / 4–6P host seat toggle, lobby Ready system, `POST /matchmake` via `__MATCHMAKER__` Durable Object, `48 msg/s` per-socket rate limiting, sequence-numbered timestamped inputs with duplicate drop, `120 Hz` server `stepFixed` physics, forward `inputHistory` client reconciliation replay, `70 ms` remote jitter buffer, and `45 s` mid-race `reconnectToken` seat hold.
- Added `scripts/net-bench.mjs` (`npm run test:net`) verifying `50–200 ms` RTT, `5%` packet loss, `±30 ms` jitter, 3 concurrent rooms (12 sockets), mid-race reconnect, and mixed desktop/mobile streams.

### Phase 07–09 — 10 Modes, Progression, Vendor Pruning & E2E Benchmark (`9ac7d8e`, `ae40cdd`)
- Verified all 10 playable game modes (`Free Roam`, `Time Trial`, `Circuit Race`, `Sprint Race`, `Drift Challenge`, `Checkpoint`, `Rally Stage`, `Multiplayer`, `Ghost Race`, `Custom Race`), 12-event Career Championship Ladder, 16 achievements, Ghost recording/interpolation, Solo Photo Mode (locked during online multiplayer), and corrupted `localStorage` recovery.
- Pruned 10 unused Three.js postprocessing/shader vendor modules and 2 unused font files from `build.js`, `offline.js`, and `public/`, rebuilt `Top-Racing.html` & `Kumori-Racing.html`, and fixed a Photo Mode `draw()` ordering bug caught by automated E2E testing.

### Phase 10 — 3-Pass Visual QA, Security Audit & Release
- Completed 3-pass screenshot inspection across all 5 viewports (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`) and 19 views: fixed `GRID & RULES` truncation, Profile achievement pill height, Career 3rd-row fit, mobile menu CTA/topbar stacking, mobile/tablet HUD vs touch-control separation, and first-person Cockpit steering wheel sightline + exterior shell hide.
- Verified 0 leaked secrets, 0 `innerHTML` calls in `public/`, strict origin allowlisting, and full live production checks on `https://topracing.cv` and `https://kumori-racing.kumori-racing.workers.dev`.

---

## Known Limitations (Honest Disclosure)

1. **Audio Engine (WebAudio RTPC vs. FMOD):** No browser-licensed FMOD HTML5/WASM runtime binary is installed in this environment; equivalent 7-bus RTPC engine/surface/tunnel/radio behavior is implemented natively via the Web Audio API (`public/audio.js`) with zero external runtime fees.
2. **Cross-Platform Controller Support (W3C Gamepad API vs. Native Console Builds):** Xbox, PlayStation, and standard USB/Bluetooth controllers are supported natively in desktop/mobile browsers via the standard W3C Gamepad API (analog triggers, curved steering deadzone, D-pad menu navigation, haptics where supported by the browser). No native Xbox/PlayStation console executables are produced.
3. **Vehicles 5–9 Geometry:** Vehicles `0–4` load lazily from original Forge MCP GLB meshes; vehicles `5–9` (`Ironclad 427`, `Mistral Rally RS`, `Nomad Trail X`, `Monza 68 Classic`, `Aether Concept X`) are procedural multi-material Three.js sculpted archetypes to keep total download size under Cloudflare's asset limits without consuming additional external generation credits.
4. **External YouTube Reference Links:** The 5 YouTube reference links provided in earlier prompts could not be directly watched/streamed in this environment and are documented honestly in `REFERENCE_ANALYSIS.md`.
5. **Single-Environment Benchmark Hardware:** Frame times (`16.70 ms` P50/P95, `16.80 ms` P99, `110 ms` cold load) were measured on Apple M4 Metal WebGL2; lower-end mobile GPUs should use `Auto`, `Low`, or `Battery` presets (enabled automatically via the adaptive DPR governor).
