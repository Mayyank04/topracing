# Top Racing 5.0 (Project Apex Dynamics) — Preview & Production Deployment Guide (`DEPLOYMENT.md`)

## 1. Current Release State & Production Gate

- **Production Domain (`https://topracing.cv`):** **PROTECTED & UNTOUCHED** — currently serving verified baseline `v2.0-horizon-baseline` (`dc0d61e`) from branch `main`.
- **Live Cloudflare Worker (`https://kumori-racing.kumori-racing.workers.dev`):** **PROTECTED & UNTOUCHED** — serving existing `v2.0` Worker (`race.js`, `room.js`, `worker.js`). The Top Racing 5.0 client gracefully handles both legacy 15-field ticks and V5 21-field world-space ticks (`wx, wz, psi, vx, vz, yawRate`) while displaying `Build 5.0.0-apex-dynamics · Physics v5-pacejka-world · netProtocol: 5` diagnostics in Settings (`#build-diag-meta`).
- **Top Racing 5.0 Preview Branch:** **`feat/apex-dynamics`** — pushed **exclusively** to `origin/feat/apex-dynamics` for isolated preview review and explicit human sign-off on driving feel (Criterion #23) and visual realism (Criterion #24) before merging to `main` or deploying the V5 Cloudflare Worker.
- **Preserved Rollback Tags:**
  - `v4.0-hyperreal-preview` (`9de43b0`) — Top Racing 4.0 preview baseline
  - `v2.0-horizon-baseline` (`dc0d61e`) — Current live `main` production baseline
  - `v1.0-baseline` (`0fd3505`) — Legacy baseline

---

## 2. Production Architecture (Zero Paid Upgrades Required)

| Layer | Host / Service | Endpoint | Role |
|---|---|---|---|
| **Frontend Static Hosting & Custom Domain** | Vercel (auto-deploys `main` → production, `feat/apex-dynamics` → Preview URL) | `https://topracing.cv` (prod) / Vercel branch preview URL | Serves `public/` HTML, CSS, ES modules, self-hosted WOFF2 fonts, 12 Blender-verified GLBs (`~5.4 MB`), 10 V5 WebP mode cards, and MP3 audio. |
| **Authoritative Multiplayer & Matchmaking** | Cloudflare Workers + SQLite Durable Object (`RaceRoom`) | `https://kumori-racing.kumori-racing.workers.dev` (`wss://` for rooms) | Runs zero-backtick ES modules `worker.js`, `room.js`, `race.js` (`v5-pacejka-world`, `netProtocol: 5`), `/health` (`8` tracks + build metadata), `POST /matchmake`, and `/room/<CODE>` `120 Hz` Pacejka physics / `20 Hz` 21-field world-space WebSockets + Convoy Free-Roam (`0` AI bots). |
| **Standalone Offline HTML Bundles** | Git repo root (`npm run offline`) | `Top-Racing.html`, `Kumori-Racing.html` | Self-contained offline single-file builds with inlined CSS, WOFF2 fonts, 10 WebP mode cards, Three.js core/GLTFLoader/postprocessing, and V5 game modules. |

---

## 3. Cloudflare Worker & Durable Object Configuration (`wrangler.toml`)

- **Cloudflare Account ID:** `62356838a2a1b436949ab9b0e7c4649d`
- **Worker Name:** `kumori-racing`
- **Compatibility Date:** `2026-06-01`
- **Zero-Backtick Worker Invariant:** Verified by `npm test` (`0` `` ` `` and `0` `${` in `race.js`, `room.js`, `worker.js`).
- **Durable Object Binding:** `ROOMS` → `RaceRoom` (SQLite migration `tag = "v1"` already applied — **never re-send `migrations`** on Worker updates).
- **Static Assets Config:** `run_worker_first: ["/health", "/room/*", "/matchmake"]`.

---

## 4. Promotion Procedure (RUN ONLY AFTER EXPLICIT HUMAN APPROVAL OF CRITERIA #23 & #24)

```bash
# 1. Verify full local gate on feat/apex-dynamics
npm run build && npm run offline
npm test
npm run test:net
npm run test:e2e

# 2. Merge feat/apex-dynamics into main (triggers Vercel production deploy to https://topracing.cv)
git checkout main
git merge --no-ff feat/apex-dynamics -m "release: TOP RACING 5.0 — Project Apex Dynamics"
GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin main

# 3. Deploy updated V5 Cloudflare Worker (enables netProtocol: 5 world-space ticks, Pacejka physics & 8 tracks live)
npm run deploy
```

Post-promotion smoke checks:
- `GET https://topracing.cv/` → `HTTP 200` (Settings footer reports `5.0.0-apex-dynamics`, `Compat OK`)
- `GET https://kumori-racing.kumori-racing.workers.dev/health` → `HTTP 200`, `build.version === "5.0.0-apex-dynamics"`, `build.netProtocol === 5`, `tracks.length === 8`, `botsInMultiplayer === false`
- `POST https://kumori-racing.kumori-racing.workers.dev/matchmake` (`Origin: https://topracing.cv`) → `HTTP 200`, valid 5-char room code

---

## 5. Honest Limitations & Disclosures

1. **Web Audio Runtime vs. FMOD:** No FMOD browser WASM/MCP runtime is installed in this workspace; [audio.js](file:///Users/mayankgautam/Desktop/game/kumori-racing/public/audio.js) implements hybrid sampled `.mp3` + 8 multi-band PCM powertrain architectures, stereo `ConvolverNode` tunnel acoustics, and live `MediaStreamDestination` capture natively in Web Audio API.
2. **Emulated Mobile / W3C Gamepad vs. Physical Handhelds / Console SDKs:** `0` physical USB/Bluetooth controllers and `0` iOS Simulators were attached to the macOS build host; mobile multi-touch (`4×` CPU throttle) and Xbox Wireless / Sony DualSense profiles were verified live in Chrome CDP/W3C Gamepad API.
3. **Preview vs. Live Worker Parity:** Until the V5 Worker is deployed post-approval, the Vercel preview falls back safely to legacy 15-field server ticks on the live `v2.0` Worker, whereas local `node local.js` (and post-promotion live Cloudflare Worker) runs full `netProtocol: 5` 21-field world-space multiplayer sync.

---

## 6. Verified Rollback Procedure

```bash
# Roll back main to v2.0-horizon-baseline (dc0d61e)
git checkout main
git reset --hard v2.0-horizon-baseline
GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push --force-with-lease origin main
npm run build && npx wrangler@4 deploy
```
