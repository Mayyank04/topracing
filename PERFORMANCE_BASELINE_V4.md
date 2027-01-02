# TOP RACING 4.0 — Baseline Performance & Network Measurements (`PERFORMANCE_BASELINE_V4.md`)

Measured on `dc0d61e` (`v2.0-horizon-baseline`) before any 4.0 code edits.

- **Test Host:** macOS (Apple Silicon), Google Chrome (`--headless=new --use-angle=metal --enable-webgl`), Node.js `v22+`
- **Live Target Tested:** `https://topracing.cv` (Vercel edge) & local `local.js` (`scripts/net-bench.mjs`)

## 1. Live Production Rendering & Loading Baseline (`https://topracing.cv`)

| Metric | Live Baseline (`dc0d61e`) | 4.0 Target |
|---|---|---|
| Initial Page Load (`loadEventFired`) | `625 ms` | `< 1,000 ms` |
| Active Race Avg FPS (1440×900) | `60.0 FPS` | `>= 60 FPS` (Desktop High/Ultra) |
| Frame Time Avg / P50 / P95 / P99 | `16.67 / 16.70 / 16.70 / 16.80 ms` | `P95 <= 18.0 ms`, `P99 <= 24.0 ms` |
| Long Frames (`> 33.33 ms`) in 154-frame window | `0` | `0` in steady state |
| JS Heap Used (post-race) | `21.68 MB` | `< 65 MB`, `0` leak over 15 restarts |
| Console / Page / Network Errors | `0 / 0 / 0` | `0 / 0 / 0` |
| Playable Vehicle Models Payload (`5` GLBs) | `41.00 MB` (`7.3–9.2 MB` each) | `< 14 MB` total for **all 10 GLBs** (`~0.5–2.2 MB` each) |
| Audio Payload (`19` MP3s) | `4.31 MB` | `< 6.5 MB` (7 engine architectures + SFX/music) |
| Mode Card Artwork Payload (`0` images) | `0 KB` (text buttons only) | `< 500 KB` (`10 × 800×500` WebP) |

## 2. Authoritative Multiplayer Network Baseline (`npm run test:net` on `dc0d61e`)

Measured `2027-01-02T09:53:05Z` with 4 human clients (`botsInRoom: 0`) across 5 synthetic latency/loss profiles:

| Latency Tier | RTT / Jitter / Loss | Bots | Median Recon Err | **P95 Recon Err** | Avg In / Out BW |
|---|---|---|---|---|---|
| LAN / Fiber | `50 ms / ±8 ms / 0%` | `0` | `0.572 m` | `1.620 m` | `7.46 / 0.31 KB/s` |
| Regional | `100 ms / ±15 ms / 0%` | `0` | `0.522 m` | `1.986 m` | `7.45 / 0.32 KB/s` |
| Cross-Region | `150 ms / ±20 ms / 0%` | `0` | `0.668 m` | `2.673 m` | `7.19 / 0.29 KB/s` |
| Intercontinental | `200 ms / ±20 ms / 0%` | `0` | `0.944 m` | **`3.187 m`** | `7.27 / 0.24 KB/s` |
| Adverse Packet Loss | `150 ms / ±30 ms / 5%` | `0` | `0.852 m` | **`3.606 m`** | `7.40 / 0.25 KB/s` |

- **Concurrency (`3 rooms × 4 players = 12 clients`):** Pass (`minTicksPerClient: 69`).
- **Mid-Race Seat Reconnect:** Pass (`restoredSeatId: 1`, `resumedTicks: 9`).
- **Mixed Desktop + Mobile Matchmaking:** Pass (`77 / 76` ticks).
- **Phase 09 Target:** Reduce `200 ms RTT` & `150 ms / 5% loss` P95 reconciliation error substantially below `1.5 m` (visual snap `< 0.15 m` via damped render offset) and validate with **2 simultaneous real Chrome browser instances**.

## 3. Baseline Test Suite Coverage (`npm test`)

- `14 / 14` unit tests passing (`412 ms`), including zero-backtick check, `30/60/120 Hz` invariance, `W`/`ArrowUp` non-stacking, reverse gear, checkpoints, 7 circuits closure, AI pace, side-swipe takedown, 0-bot room security, and Worker CORS/WS origin validation.
- **Identified Test Gap:** Existing drift unit test did NOT assert that normal gripped steering produces `0` false drift points — to be added in Phase 04.
