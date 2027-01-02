# Top Racing — Production Deployment & Operations Guide

## 1. Production Architecture

Top Racing runs on a split static-frontend + stateful-edge-multiplayer architecture with zero paid tier upgrades required:

| Layer | Host / Service | Endpoint | Role |
|---|---|---|---|
| **Frontend Static Hosting & Custom Domain** | Vercel (auto-deploys from GitHub `Mayyank04/topracing` `main`) | `https://topracing.cv` / `https://www.topracing.cv` | Serves `public/` static HTML, CSS, ES modules, self-hosted WOFF2 fonts, GLB models, and MP3 audio via Vercel Edge CDN. |
| **Authoritative Multiplayer & Matchmaking** | Cloudflare Workers + SQLite Durable Object (`RaceRoom`) | `https://kumori-racing.kumori-racing.workers.dev` (`wss://` for rooms) | Runs `worker.js`, `room.js`, `race.js` (zero-backtick ES modules), `/health`, `POST /matchmake` (`__MATCHMAKER__` singleton DO), and per-room `/room/<CODE>` authoritative `120 Hz` physics / `20 Hz` tick WebSockets. |
| **Standalone Offline HTML Bundles** | Git repo root (`npm run offline`) | `Top-Racing.html`, `Kumori-Racing.html` | Self-contained offline single-file builds with inlined CSS, WOFF2 fonts, Three.js core/GLTFLoader, and game modules (multiplayer UI hidden). |

## 2. Cloudflare Worker & Durable Object Configuration (`wrangler.toml`)

- **Cloudflare Account ID:** `62356838a2a1b436949ab9b0e7c4649d`
- **Worker Name:** `kumori-racing`
- **Compatibility Date:** `2026-06-01`
- **Observability:** `observability.enabled = true`, `observability.logs.enabled = true`, `observability.traces.enabled = true` (structured JSON `ws_connect` logs).
- **Durable Object Binding:** `ROOMS` -> `RaceRoom` (SQLite-backed migration already applied at `tag = "v1"` — **never re-send `migrations`** on subsequent Worker API updates).
- **Static Assets Config:** `run_worker_first: ["/health", "/room/*", "/matchmake"]`, ensuring API & WebSocket upgrade paths hit the Worker script before static asset lookup.
- **CORS & Origin Allowlist (`isAllowedOrigin` in `worker.js`):** Permits `https://topracing.cv`, `https://*.topracing.cv`, `https://topracing*.vercel.app`, `https://kumori-racing*.vercel.app`, the Worker's own origin, and `http://localhost` / `http://127.0.0.1` for local dev. Rejects untrusted origins (`403` on `/matchmake`, `400` on `/room/*`).

## 3. Caching, HTTPS & Free-Tier Quotas

- **Vercel (`topracing.cv`):** Automatic TLS/HTTPS, edge caching on immutable static assets (`public/assets/models/*.glb`, `public/fonts/*.woff2`, `public/assets/audio/*.mp3`), automatic preview deployments on every non-`main` GitHub branch (`feat/horizon-evolution`).
- **Cloudflare Free Tier Headroom:**
  - Workers Requests: 100,000 requests/day (matchmaking + health + WS upgrade handshake count once per session; ongoing WebSocket messages inside an established Durable Object room stay well within free limits).
  - Static Asset Max File Size: 25 MB per file (largest GLB is `gt3.glb` at `9.22 MB`).
  - Idle Room Cleanup: Lobby inactivity auto-expires after `300 s`; disconnected mid-race seats hold for `45 s` before purging and clearing timers.

## 4. Preview -> Production Release Workflow

1. **Develop & Verify on Feature Branch (`feat/horizon-evolution`):**
   ```bash
   npm run build && npm run offline
   npm test
   npm run test:net
   npm run test:e2e
   ```
2. **Push Preview Branch (triggers Vercel Preview URL automatically):**
   ```bash
   GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push -u origin feat/horizon-evolution
   ```
3. **Merge to `main` & Push (triggers Vercel Production `topracing.cv`):**
   ```bash
   git checkout main
   git merge --no-ff feat/horizon-evolution -m "release: Top Racing — Project Horizon Evolution (Phases 00-10)"
   GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin main
   ```
4. **Deploy Cloudflare Worker (`kumori-racing`):**
   - Via Wrangler CLI (`npm run deploy`) or Cloudflare REST API (`assets-upload-session` + `PUT /accounts/62356838a2a1b436949ab9b0e7c4649d/workers/scripts/kumori-racing` without `migrations`).
   - Verify `race.js`, `room.js`, and `worker.js` pass the 0-backtick / 0-`${` test before uploading.
5. **Post-Deploy Live Smoke Check:**
   - `GET https://topracing.cv/` and `GET https://www.topracing.cv/` -> `HTTP 200`
   - `GET https://kumori-racing.kumori-racing.workers.dev/health` -> `HTTP 200`, `tracks.length === 7`, `botsInMultiplayer === false`
   - `POST https://kumori-racing.kumori-racing.workers.dev/matchmake` with `Origin: https://www.topracing.cv` -> `HTTP 200`, valid 5-char `code`
   - Live 2-client WebSocket handshake on `wss://kumori-racing.kumori-racing.workers.dev/room/<CODE>?create=1` -> seat `0` & seat `1` assigned with `reconnectToken` and live ticks.

## 5. Verified Rollback Procedure

Baseline commit `0fd3505` is permanently tagged as **`v1.0-baseline`**.

To roll back production immediately if any regression is ever detected:

```bash
# 1. Revert main cleanly back to v1.0-baseline
git checkout main
git reset --hard v1.0-baseline
GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push --force-with-lease origin main

# 2. Rebuild & redeploy Worker from v1.0-baseline
npm run build && npx wrangler@4 deploy
```

Vercel will automatically re-deploy `v1.0-baseline` to `https://topracing.cv` within ~30 seconds, and Cloudflare Worker `kumori-racing` returns to `v1.0-baseline` immediately without touching Durable Object schema `v1`.
