# TOP RACING 4.0 — PROJECT HYPERREAL: Live Production Audit (`HYPERREAL_AUDIT.md`)

- **Audit Target (Live Production):** `https://topracing.cv` (deployed from `main` commit `dc0d61e`, rollback tag `v2.0-horizon-baseline`)
- **Development Branch:** `feat/project-hyperreal` (production untouched during development)
- **Live Capture Evidence:**
  - Baseline gameplay video: `/Users/mayankgautam/.gemini/antigravity/brain/1037514c-0be7-424f-b620-b76244135a48/media/baseline/baseline-live.mp4` (91 frames, H.264 MP4)
  - Baseline screenshots: `01-dashboard.png` through `15-mobile-landscape.png` under `media/baseline/`

## 1. Executive Summary

Although `dc0d61e` passes `14/14` simulation unit tests, loads live `https://topracing.cv` in `625 ms` with `0` console/network errors, and runs at `60.0 FPS` (`P95 16.7 ms`, `21.68 MB` JS heap) on Apple Silicon desktop Chrome, interactive live playtesting and frame-by-frame visual inspection confirm six critical artistic and experiential defects that prevent the game from feeling like a flagship automotive experience:

1. **Primitive & Fused Vehicle Geometry:** Vehicles `5–9` (*Ironclad 427*, *Mistral Rally RS*, *Nomad Trail X*, *Monza 68 Classic*, *Aether Concept X*) render as primitive `THREE.BoxGeometry` blocks with floating roof roll-hoops (`03-garage-car5-muscle.png`, `04-garage-car9-concept.png`). Vehicles `0–4` load raw single-mesh AI GLBs (`nodes=1, meshes=1, prims=1, mats=['<unnamed>']`, `7.3–9.2 MB` each) whose fused black wheels collide with procedural hubs, whose RGB-threshold paint tinting creates jagged pixel halos around window trim (`11-rain-stage.png`, `14-mobile-portrait.png`), and whose taillights appear as thin red strips floating outside the housings.
2. **Chase Camera Loss & False Drift Triggering:** During live play (`08-normal-steer.png`, `baseline-live.mp4 00:03–00:06`), ordinary gripped steering (`W + D`, zero handbrake) fired **`DRIFT 28° +710 ×2`** because `race.js` computed `trueBeta = c.yawOffset - velAngle` while `c.yawOffset` stayed anchored near `0` instead of tracking `velAngle`. Simultaneously, `world.js` aimed the chase camera back toward centerline (`x * 0.65`), pushing the player car off the right edge of the viewport whenever driving wide or off-road, and off-road grass allowed full `353 km/h` top speed without believable rolling-resistance differentiation.
3. **AI-Game Environment Look:** Roads carry large orange/red chevron arrows across the tarmac by default (`01-dashboard.png`, `07-race-chase.png`), roadside trees consist of solid black stacked `ConeGeometry` pine triangles and lollipop spheres (`08-normal-steer.png`, `10-cockpit-cam.png`), terrain lacks road-to-shoulder embankment integration, and buildings/rocks are flat untextured geometric primitives.
4. **Generic Dashboard & Text-Only Mode Cards:** All 10 game modes render as identical plain grey text buttons (`modeCardsWithArtwork: 0`) inside a dark bottom strip instead of photographic visual game cards. Garage opens on the open track rather than a dedicated studio showroom.
5. **Broken Mobile Landscape Layout & Portrait Clipping:** At `390×844` portrait (`14-mobile-portrait.png`), topbar actions (`Electronic`, `Sound On`, `Settings`) and the `MULTIPLAYER` tab clip past the right edge. At `844×390` mobile landscape (`15-mobile-landscape.png`), the bottom dock expands upward and covers both the top navigation bar and the entire 3D car stage.
6. **Synthetic Engine Audio & 3.6 m Multiplayer P95 Reconciliation Error:** Audio relies on continuous WebAudio oscillator layers over 2 static MP3 loops (`engine.mp3`, `engine-gt3.mp3`) rather than multi-band architecture-specific acoustic profiles. Under `150 ms RTT + 5% loss`, `npm run test:net` recorded `3.606 m` P95 reconciliation error (`3.187 m` at `200 ms RTT`) driven by `10 ms` (`r2`) server tick rounding and coarse variable-dt replay.

## 2. Live 20-Point Interactive Audit Matrix (`https://topracing.cv`)

| # | Audit Action | Observed Result on `dc0d61e` | Severity |
|---|---|---|---|
| 1 | Open Dashboard | Loads in `625 ms`; 3D GT3 visible but road chevrons & flat button strip dominate | High |
| 2 | Inspect 10 Game Cards | `0/10` cards have artwork; flat grey text pills only | Critical |
| 3 | Open Garage | Shares open racetrack backdrop; no studio lighting/floor reflection | High |
| 4 | Inspect All 10 Vehicles | `0–4` fused single-mesh GLBs (`7.3–9.2 MB`); `5–9` primitive Lego `BoxGeometry` blocks | Critical |
| 5 | Change Customization | Paint recolor creates jagged white/grey pixel halos around glass trim (`11-rain-stage.png`) | High |
| 6 | Open All 7 Maps | All 7 load; text-only selector cards; cone trees & flat green hills across circuits | High |
| 7 | Start Race | Starts cleanly after 3s countdown; no skippable grid intro sequence | Medium |
| 8 | Accelerate (`W` / `ArrowUp`) | Non-stacking verified (`test.js`); reaches `353 km/h` smoothly | Pass |
| 9 | Brake / Reverse (`S`) | Reverse engages cleanly after stop | Pass |
| 10 | Normal Steer (`A`/`D`) | **FAIL:** Triggers false `DRIFT 28°` banner/points on gripped lane changes; camera loses car at edge | Critical |
| 11 | Handbrake Drift (`Space`) | `yawOffset` vs `velAngle` mismatch makes slide feel detached; smoke spawns at centerline | Critical |
| 12 | Boost (`X`) | Fires reliably with cyan surge VFX; energy regenerates cleanly | Pass |
| 13 | Off-Road Driving | No forced reset (good), but reaches `353 km/h` on grass and chase camera loses car | High |
| 14 | Cycle 9 Cameras (`C`) | All 9 work; Cockpit view clean (`10-cockpit-cam.png`), but chase camera lacks spring weight & off-road tracking | High |
| 15 | Switch 9 Weathers | Rain/Night switch cleanly (`11-rain-stage.png`, `12-night-stage.png`); rain lacks irregular puddles & spray realism | High |
| 16 | Audio Inspection | 19 assets (`4.31 MB`); raw oscillators drone noticeably; no tunnel reverb or 7-profile sample architecture | High |
| 17 | Complete Race | Results screen & CR/XP rewards functional (`test:e2e`) | Pass |
| 18 | Multiplayer Room | Human-only (`0` bots); live Worker healthy; `3.606 m` P95 error at `150 ms / 5% loss` | High |
| 19 | Mobile Portrait & Landscape | Portrait clips right tabs/buttons; **Landscape dock covers entire car & topbar** | Critical |
| 20 | Controller Support | W3C Gamepad API wired; requires disconnect safety & deadzone verification report | Medium |

## 3. Infrastructure & Engine Inventory Confirmed

- **Rendering Engine:** Three.js `0.187.0` WebGL2 (`ACESFilmicToneMapping`, PCFSoftShadowMap, `PMREMGenerator`). Post-processing (`EffectComposer` / `UnrealBloomPass`) currently absent.
- **Physics & Shared Core:** Authoritative `race.js` (`FIXED_DT = 1/120 s`), shared between browser (`public/race.js`), local dev (`local.js`), and Cloudflare Worker (`worker.js` + `room.js`). Zero-backtick invariant enforced by `test.js`.
- **Cloudflare Production:** Worker `kumori-racing` (`https://kumori-racing.kumori-racing.workers.dev`) using SQLite Durable Object `RaceRoom`; frontend served by Vercel on `https://topracing.cv`. Both remain untouched on `dc0d61e` while `feat/project-hyperreal` is built and previewed.
