# Top Racing — Phase 00 Complete Technical Audit

**Audit Date:** 2027-01-02  
**Baseline Commit:** `0fd3505` (tagged `v1.0-baseline`)  
**Development Branch:** `feat/horizon-evolution`  
**Repository:** `/Users/mayankgautam/Desktop/game/kumori-racing` (`https://github.com/Mayyank04/topracing`)

---

## 1. Rendering Engine & Framework
- **Engine:** Vanilla ES Modules + **Three.js `0.187.0`** WebGL2 direct MSAA renderer (`public/world.js`, 3,541 lines). No heavy UI framework (React/Vue/Next) — zero hydration overhead.
- **Pipeline:** Direct `WebGLRenderer({ antialias: true, powerPreference: "high-performance" })`, `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFShadowMap` (`1024×1024` quantized 1m shadow camera), seasonal `PMREMGenerator` environment lighting, custom procedural atmospheric sky dome shader, adaptive DPR governor (`0.85–1.35`).
- **Telemetry Gap Found:** `public/world.js` does not yet expose `renderer.info.render` draw calls/triangles/textures for automated profiling (`window.__TOPRACING_STATS__` to be added in Phase 02).

## 2. Physics Engine & Vehicle Controller (`race.js`, 1,073 lines)
- **Current Architecture:** Deterministic 1D track-spline coordinate model `(d, x, v, dx)` shared identically between browser client (`public/race.js`), Node dev server (`local.js`), and Cloudflare Durable Object (`room.js`).
- **Strengths:** 6 closed circuits with `< 5 cm` closure error, periodic 3D elevation & corner banking, 7-speed DCT auto/manual shifting, `W` & `ArrowUp` both map to bit `1` (no double-acceleration stacking), zero off-track auto-reset penalty.
- **Audit Gaps Identified (Fixed in Phase 01):**
  1. **No fixed physics accumulator with render interpolation:** `app.js` steps variable `frameDt` subdivided by `1/90`, which slightly varies step count across 30/60/120 Hz frame rates.
  2. **No Reverse gear (`gear = -1`):** `rawV = clamp(..., 0, boostTopSpeed)` prevents reversing when holding `S`/`ArrowDown` from rest, and no white reverse lights exist.
  3. **Drift is visual/lateral-bonus rather than velocity-coupled slip:** `driftAngle` rotates the car visually and grants a lateral gain multiplier without tracking chassis heading offset vs velocity vector angle (`slipAngle`), drivetrain differentiation (`RWD`/`AWD`/`FWD`), ABS modulation, or 4-corner independent suspension compression/rebound (`susp[0..3]`).
  4. **Hard narrow lateral wall clamp (`wallHalf - 1.05` ≈ `±12.5 m`):** Players cannot genuinely leave the road to explore surrounding meadows, dunes, or terrain heightmaps; surface differentiation (`grass`, `gravel`, `dirt`, `sand`, `snow`) is flattened to identical asphalt grip/drag.
  5. **No sequential checkpoint validation:** Lap increments solely on `c.d >= c.lap * track.length` without verifying sequential sector checkpoints.

## 3. Existing Game Scenes & Environments
- **6 circuits in baseline:** `nurburgring`, `hakone`, `tokyo`, `frozen`, `derwent`, `bayside`.
- **Gaps Identified (Fixed in Phase 02):**
  1. Missing a 7th desert canyon biome (`Desert Mirage`) and original non-trademarked map identities.
  2. No 3D bridges, no illuminated acoustic tunnels (`inTunnel`), limited rock formations, no scenic viewpoint discovery landmarks, and no chunk-based progressive scenery streaming (`setTrack()` constructs the entire circuit synchronously in one frame).
  3. Road asphalt texture (`512×512`) repeats visibly on long straights without cracks, patched slabs, or chipped kerb joints.

## 4. Asset-Loading Pipeline
- **Models:** 7 Forge GLB files (`54.12 MB` total, max `9.22 MB` single file) loaded lazily on demand with `<canvas>` texture downsampling (`1024px` albedo / `512px` PBR aux).
- **Audio:** 19 MP3 files (`4.29 MB`) loaded lazily after first user gesture (satisfies browser autoplay policies).
- **Unused Vendor Deadweight Found:** `build.js` and `offline.js` still copy/inline **10 unused Three.js postprocessing & shader files** (`48.5 KB` total: `EffectComposer.js`, `RenderPass.js`, `UnrealBloomPass.js`, `OutputPass.js`, `Pass.js`, `ShaderPass.js`, `MaskPass.js`, `CopyShader.js`, `LuminosityHighPassShader.js`, `OutputShader.js`) that `world.js` never imports. Safe to prune in Phase 09 while keeping `three.core.js`, `three.module.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`, and `SkeletonUtils.js`.

## 5. Multiplayer Networking (`room.js`, `worker.js`, `public/app.js`)
- **Current Architecture:** Cloudflare Worker (`worker.js`) routes WebSockets `/room/[A-Z0-9]{5}` to `RaceRoom` SQLite Durable Object (`room.js`). Compact 20 Hz array ticks (`p: "t"`) + 30 Hz analog client input (`i:throttle,brake,steer,flags`).
- **Gaps Identified (Fixed in Phase 06):**
  1. `bots-toggle` (`fillBots`) still exists in multiplayer lobby UI and `room.js`; Phase 06 removes AI bot slots from human multiplayer completely.
  2. No `/matchmake` public matchmaking endpoint (only manual room code create/join).
  3. No lobby Ready toggle, no sequence numbers (`seq`) / input history buffer for true client reconciliation, no jitter snapshot buffer for remote cars, no per-socket message rate limiting, no checkpoint/anti-cheat bounds enforcement, and no mid-race reconnection token (`reconnectToken`) or post-finish spectator camera.

## 6. Cloudflare Infrastructure
- **Active Account:** `62356838a2a1b436949ab9b0e7c4649d`
- **Deployed Worker:** `kumori-racing` (`https://kumori-racing.kumori-racing.workers.dev`) with `compatibility_date: "2026-06-01"`, Static Assets (`ASSETS`), SQLite Durable Object binding `ROOMS -> RaceRoom` (migrated at tag `v1` — **never resend `migrations` on PUT**), observability logs & traces enabled (`head_sampling_rate: 1`).
- **Custom Domain:** `https://topracing.cv` / `https://www.topracing.cv` hosted via Vercel auto-deploy from GitHub `Mayyank04/topracing` (`main`), connecting WebSockets to `wss://kumori-racing.kumori-racing.workers.dev`.
- **Live Probe Results (2027-01-02):**
  - `https://www.topracing.cv/` -> `HTTP/2 200`, `server: Vercel`, `x-vercel-cache: HIT`, HSTS enabled (`max-age=63072000`), `33,493 B`.
  - `https://kumori-racing.kumori-racing.workers.dev/health` -> `HTTP 200` (`240 ms`), JSON `{"ok":true,"service":"top-racing","tracks":[...6 tracks],"gridSize":6}`.

## 7. UI Components, Garage & Accessibility (`public/index.html`, `public/style.css`, `public/app.js`)
- **Strengths:** Clean bottom pit-wall dock leaving ~75% 3D stage unobstructed, inline driver license, 360° orbit drag, zero off-track banners, rotating player-up minimap, zero console/network errors.
- **Gaps Identified (Fixed in Phases 05, 07, 08):**
  1. Palette currently uses amber (`#ff8c1a`) / Chakra Petch; Phase 05 updates `DESIGN.md` and UI to the Obsidian `#101114` / Titanium `#A7ABB3` / Porcelain `#F4F4F2` / Racing Vermilion `#FF4938` / Electric Cyan `#55DFFF` motorsport identity with self-hosted `Barlow Condensed` & `Space Grotesk`.
  2. Only 4 cameras (`chase`, `far`, `hood`, `bumper`) — missing Close Chase, 540° Cockpit, Cinematic, Replay, and Photo Mode.
  3. Only 3 audio volume sliders (missing 7-bus `Master / Engine / Music / Environment / UI / Effects / Voice` and 5-station radio).
  4. Garage has no preview-before-apply comparison, no save/restore build presets, no tyre compounds, no original liveries, and no real performance upgrade stages.
  5. Missing structured Career Tour, Ghost Race, Sprint, Drift Challenge, Checkpoint Challenge, Rally Challenge, Custom Race, Achievements, remappable bindings, text size scaling, reduced motion, camera shake slider, and gamepad menu navigation.

## 8. Connected Tools & Honest Capability Disclosure
- **Available & Verified:** Node.js `v26.15.0`, Google Chrome (Apple M4 ANGLE Metal WebGL2), `ws` `8.23.4`, Git + GitHub CLI (`Mayyank04`), Cloudflare MCP (`cloudflare_cloudflare`), Forge MCP (`forge-mcp`), ElevenLabs MCP (`elevenlabs`), Meshy MCP (`meshy_meshy`), ReNoise MCP (`renoise`), `impeccable` & `taste-skill` deterministic UI scripts.
- **NOT Connected / Not Installed:** FMOD MCP / browser WASM runtime (WebAudio RTPC used instead), Fish Audio, 3D AI Studio, Prism, Hunyuan, TRELLIS, Material Maker, ACE-Step, Kokoro, Playwright CLI (custom zero-dependency Chrome CDP harness `scripts/bench-e2e.mjs` used instead), Unreal/Unity native runtimes, and native Xbox/PlayStation console SDK builds (browser W3C Gamepad API used instead).

## 9. Persistence, Test Coverage & Licensing
- **Persistence:** `localStorage` keys `topracing_garage_v2`, `topracing_profile_v1`, `topracing_opts_v3`, `topracing_career_v1`, `topracing_audio_v2`. Needs defensive schema clamping against corrupted/tampered saves (Phase 07/10).
- **Test Coverage:** `test.js` runs `9/9` Node unit tests in `269 ms`. Zero automated browser E2E tests or network latency benchmarks existed prior to Phase 00 (`scripts/bench-e2e.mjs` added now; `scripts/net-bench.mjs` added in Phase 06).
- **Licensing:** Audited in `LICENSES.md`. Baseline commercial vehicle references (`765LT`, `GT-R`, `RX-7`, `Valkyrie`) are scheduled for replacement with 100% original Top Racing names in Phase 03.
