# Top Racing — Project Horizon Evolution Progress Ledger

**Branch:** `feat/horizon-evolution`  
**Rollback Tag:** `v1.0-baseline` (`0fd3505`)

| Phase | Name | Status | Commit | Summary & Verification |
|---|---|---|---|---|
| **00** | Complete Project Audit & Baseline | **VERIFIED** | *(pending Phase 00 commit)* | Rollback tag `v1.0-baseline` created, `feat/horizon-evolution` active, `scripts/bench-e2e.mjs` built & run on Apple M4 Metal WebGL2 (`P50 16.7ms / P95 16.7ms / P99 16.8ms`, 0 console/network errors), live Vercel & Cloudflare `/health` verified, 7 baseline docs written. |
| **01** | Project Velocity — Simcade Physics & Drift | **NOT STARTED** | — | Fixed `1/120s` step + interpolation, 4-wheel suspension, torque curve, reverse gear, ABS/TCS/drivetrain, velocity-coupled drift, free off-road 7 surfaces, 4 checkpoints. |
| **02** | Project World — 7 Environments & Streaming | **NOT STARTED** | — | 7 original maps (incl. Desert Mirage), bridges, illuminated tunnels, water, rocks, multi-detail asphalt, 8-sector chunk streaming & foliage LOD. |
| **03** | Project Reality — 10 Vehicles, PBR & 9 Weather | **NOT STARTED** | — | 10 original non-trademarked vehicles, PBR clearcoat/carbon/glass/reverse lights/dirt/wetness, 2-tier vehicle LODs, 9 weather & time-of-day presets. |
| **04** | Project Pulse — 9 Cameras, VFX, 7-Bus Audio & Radio | **NOT STARTED** | — | 9 cameras (incl. 540° Cockpit & Replay), cinematic events, pooled VFX, 7-bus RTPC WebAudio (10 car profiles + tunnel acoustics), 5-station radio. |
| **05** | Project Identity — Motorsport Editorial UI & Garage | **NOT STARTED** | — | Obsidian/Vermilion/Cyan palette, Barlow Condensed + Space Grotesk + JetBrains Mono, 3D garage preview/apply/presets & performance upgrades, minimal HUD, accessibility. |
| **06** | Project Rival — Cloudflare Multiplayer & Net Bench | **NOT STARTED** | — | Human-only 4–6P rooms (0 AI bots), `/matchmake`, Ready, sequence-numbered inputs, reconciliation, jitter buffer, token reconnect, 50–200 ms latency/loss/jitter suite. |
| **07** | Project Legacy — 10 Modes, Career, Ghosts & Photo Mode | **NOT STARTED** | — | All 10 modes playable, fair progression/credits/mastery/16 achievements/12-event Career Tour, interpolated 3D Ghost Car, Solo Photo Mode PNG export. |
| **08** | Project Universal — Mobile, Gamepad & 6 Presets | **NOT STARTED** | — | Landscape-first mobile controls (buttons/pad/wheel/tilt + position), W3C Gamepad deadzone/remap/menu nav/disconnect pause, 6 graphics presets + Auto. |
| **09** | Project Apex — Performance & Memory Optimization | **NOT STARTED** | — | Prune 9 unused vendor files (`build.js` + `offline.js`), shader precompile, zero hot-loop allocations, 6-race memory stability, measured P50/P95/P99 report. |
| **10** | Testing, Security, 3-Pass Visual QA & Release | **NOT STARTED** | — | Full E2E + network + security checks, 3-pass 5-viewport visual audit, preview branch -> `main` Vercel + Cloudflare Worker production release, `DEPLOYMENT.md`, `CHANGELOG.md`. |
