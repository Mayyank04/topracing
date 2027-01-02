# TOP RACING 5.2 — PROJECT PRECISION: Complete Project Audit

- **Audit Date:** 2027-01-02
- **Repository:** `/Users/mayankgautam/Desktop/game/kumori-racing`
- **Development Branch:** `feat/project-precision` (branched from `feat/v5-acceptance-polish` @ `ea6914c`)
- **Rollback Tag:** `v5.1.0-precision-baseline` (`ea6914c`)
- **Live Production Baseline (UNMODIFIED during preview development):**
  - Production Frontend: `https://topracing.cv` -> `https://www.topracing.cv/` (`HTTP/2 200`, Vercel, commit `94cc215`, tag `v5.0.0-apex-dynamics`)
  - Production Cloudflare Worker: `https://kumori-racing.kumori-racing.workers.dev/health` (`ok: true`, `version: "5.0.0-apex-dynamics"`, `physicsVersion: "v5-pacejka-world"`, `netProtocol: 5`, `botsInMultiplayer: false`)
- **Status:** `VERIFIED TECHNICALLY` (Baseline reproduced and documented prior to edits)

---

## 1. Audited Codebase Inventory

| Subsystem | Files Inspected | Current V5.1 State | Release-Blocking Findings |
|---|---|---|---|
| Physics, Collisions & AI | `race.js` (2,847 lines) | 4-wheel Pacejka rigid-body dynamics (`FIXED_DT = 1/120 s`), 8 worlds, 10 vehicles, 16 curved drift zones, Open Drift Plazas. | **0 static obstacle colliders** (`colliderCount: 0`); discrete 1D `wallLimit` spline clamp only; asymmetric car-A-frame car-to-car check; only 4 AI `LEVELS`; stateless lane-offset AI with `2.0 s` stuck teleport. |
| 3D Renderer & World | `public/world.js` (6,181 lines) | Three.js `0.187.0` PBR + HDR bloom + `CAR_FITMENT_SPECS[0..9]` + Ackermann steering + double-wishbone suspension + 8-chunk progressive scenery. | Solid buildings, pit garages, grandstands, bridges, tunnels, gantries, Torii gates, plaza tire walls/masts/pavilions, mesas, rocks, tree trunks, snow berms, stone walls, and parked paddock cars are **visual meshes only** driven by local PRNGs absent from `race.js`. |
| UI, Controls & Networking Client | `public/app.js` (3,983 lines), `public/index.html` (1,062 lines), `public/style.css` (2,476 lines) | Atelier Chronograph dark showroom UI, 10 `.webp` mode cards, 3D garage, 9 cameras, client prediction + server reconciliation. | **0 Fullscreen API controls**; no in-race Pause modal (`Esc` dumps straight to paddock); HUD covers **51.4%** of `568x320` and **41.5%** of `640x360` with overlap on `844x390`; `Solo`/`Pure` truncate to `S...`/`P...` at `390x844`; Garage dock covers car wheels (`44%` height); `touch-action: none` on `html, body`. |
| Audio Engine | `public/audio.js` (1,470 lines) | 7-bus Web Audio RTPC synthesis (7 ICE + 1 Hyper-EV PCM architectures, tunnel ConvolverNode reverb, 5 radio stations). | Functional; needs material-aware static obstacle impact feedback synchronized with `c.lastContact`. |
| Multiplayer Server & Edge | `room.js` (541 lines), `worker.js` (258 lines), `local.js` | Cloudflare Durable Object `RaceRoom` (`v1` SQLite), 21-field compact tick (`netProtocol: 5`), human-only (`0` bots), 0 backticks & 0 `${`. | Shares `race.js` directly — adding deterministic `compileTrackNetwork().colliders` in `race.js` immediately guarantees client-server collision parity. |
| PWA & Offline | `public/manifest.webmanifest` (17 lines) | Basic manifest (`#0b0e13` orange SVG icon, outdated 6-track description), no versioned Service Worker. | Needs updated V5.2 metadata, `#0b0c0f` tokens, PNG/SVG icons, and network-first safe versioned SW (`public/sw.js`). |
| Automated Tests & Tooling | `test.js` (691 lines, 17 tests), `scripts/*` (20 harnesses) | Unit tests, `net-bench.mjs`, 4-browser MP test, mobile/controller test, 30-min soak harness. | Zero tests for static obstacle collisions, CCD anti-tunnelling, 5-level intelligent AI recovery, Fullscreen API, or 8-viewport compact mobile HUD. |

---

## 2. Measured Vehicle GLB Bounds (For Exact Dynamic OBB Colliders)

Direct accessor min/max inspection of all 12 GLB models in `public/assets/models/`:

| Index | Model File | Visual Width (X) | Visual Height (Y) | Visual Length (Z) | Planned OBB `hullHalfW` | Planned OBB `hullHalfL` |
|---:|---|---:|---:|---:|---:|---:|
| 0 | `gt3.glb` | 1.906 m | 1.391 m | 4.500 m | 0.91 m | 2.20 m |
| 1 | `supercar.glb` | 2.040 m | 1.060 m | 4.480 m | 0.98 m | 2.19 m |
| 2 | `gtr.glb` | 1.858 m | 1.261 m | 4.460 m | 0.89 m | 2.18 m |
| 3 | `hypercar.glb` | 1.988 m | 1.104 m | 4.540 m | 0.95 m | 2.22 m |
| 4 | `jdm.glb` | 1.953 m | 1.134 m | 4.380 m | 0.94 m | 2.14 m |
| 5 | `muscle.glb` | 2.005 m | 1.376 m | 4.719 m | 0.96 m | 2.31 m |
| 6 | `rally.glb` | 1.965 m | 1.536 m | 4.189 m | 0.94 m | 2.05 m |
| 7 | `suv.glb` | 2.085 m | 1.819 m | 4.759 m | 1.00 m | 2.33 m |
| 8 | `classic.glb` | 1.925 m | 1.323 m | 4.523 m | 0.92 m | 2.21 m |
| 9 | `concept.glb` | 2.025 m | 1.262 m | 4.669 m | 0.97 m | 2.28 m |
| — | `safety-truck.glb` (scaled in world) | ~2.44 m | ~2.15 m | ~6.10 m | 1.22 m | 3.05 m |
| — | `traffic-sedan.glb` (scaled in world) | ~2.00 m | ~1.48 m | ~4.64 m | 1.00 m | 2.32 m |

---

## 3. Baseline Evidence Summary

All 6 owner-reported bugs were reproducibly confirmed via `scripts/reproduce-v52-baseline.mjs` (artifacts saved under `media/v52/baseline/`):
1. **Obstacle Pass-Through:** Confirmed `maxCollided: 0` when driving directly through start gantry pillars (`nurburgring`), Torii gate pillars (`hakone`), `184 m` of off-road trees/buildings, and clipping straight into visual structures (`baseline-obstacle-passthrough.png`).
2. **Bot AI Limitations:** Confirmed `levelCount: 4` (`Clubman, Pro, Expert, Legend`), `colliderCount: 0`, stateless lane offset, and instantaneous `2.0 s` teleport (`teleportTriggeredAt2s: true`, `postTeleportV: 16.4 m/s`).
3. **Missing Android Fullscreen:** Confirmed `fullscreenButtonsFound: 0` across all viewports.
4. **Excessive Mobile HUD Space:** Confirmed `51.4%` screen coverage on `568x320` landscape, `41.5%` on `640x360`, `34.8%` on `844x390` (plus a `27x62 px` overlap between `.hud-top-left` and `.hud-timing`), and `35.5%` on `390x844` portrait (`22.4%` central sightline blocked).
5. **Obstructed Mobile Garage & Menu:** Confirmed Garage dock occupies `44%` of `844x390` landscape, cutting directly across the vehicle doors and wheels (`baseline-mobile-garage-844x390.png`), and `390x844` portrait truncates `Solo`/`Pure` to `S...`/`P...` (`baseline-mobile-menu-390x844.png`).
