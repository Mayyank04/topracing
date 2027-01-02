# Top Racing 4.0 — Preview & Production Deployment Guide (`DEPLOYMENT.md`)

## 1. Current Release State & Production Gate

- **Production Domain (`https://topracing.cv`):** **PROTECTED & UNTOUCHED** — currently serving verified baseline `v2.0-horizon-baseline` (`dc0d61e`) from branch `main`.
- **Live Cloudflare Worker (`https://kumori-racing.kumori-racing.workers.dev`):** **PROTECTED & UNTOUCHED** — serving existing `v2.0` Worker (`race.js`, `room.js`, `worker.js`). The TOP RACING 4.0 frontend preserves the exact 15-element compact tick tuple so the Vercel Preview Build communicates cleanly with the live Worker even before Worker promotion.
- **TOP RACING 4.0 Preview Branch:** **`feat/project-hyperreal`** — pushed to `origin/feat/project-hyperreal` to trigger an isolated Vercel Branch Preview deployment for human artistic and gameplay approval before touching `main` or production.

---

## 2. Production Architecture (Zero Paid Upgrades Required)

| Layer | Host / Service | Endpoint | Role |
|---|---|---|---|
| **Frontend Static Hosting & Custom Domain** | Vercel (auto-deploys `main` → production, `feat/project-hyperreal` → Preview URL) | `https://topracing.cv` (prod) / Vercel branch preview URL | Serves `public/` HTML, CSS, ES modules, self-hosted WOFF2 fonts, 12 rebuilt GLBs (`5.25 MB`), 10 WebP mode cards (`265 KB`), and MP3 audio. |
| **Authoritative Multiplayer & Matchmaking** | Cloudflare Workers + SQLite Durable Object (`RaceRoom`) | `https://kumori-racing.kumori-racing.workers.dev` (`wss://` for rooms) | Runs zero-backtick ES modules `worker.js`, `room.js`, `race.js`, `/health` (8 tracks incl. `drift_arena`), `POST /matchmake`, and `/room/<CODE>` `120 Hz` physics / `20 Hz` `r3` tick WebSockets + Convoy Free-Roam mode. |
| **Standalone Offline HTML Bundles** | Git repo root (`npm run offline`) | `Top-Racing.html`, `Kumori-Racing.html` | Self-contained offline single-file builds with inlined CSS, WOFF2 fonts, 10 WebP mode cards, Three.js core/GLTFLoader/postprocessing, and game modules (multiplayer UI hidden). |

---

## 3. Cloudflare Worker & Durable Object Configuration (`wrangler.toml`)

- **Cloudflare Account ID:** `62356838a2a1b436949ab9b0e7c4649d`
- **Worker Name:** `kumori-racing`
- **Compatibility Date:** `2026-06-01`
- **Observability:** `observability.enabled = true`, `observability.logs.enabled = true`, `observability.traces.enabled = true`.
- **Durable Object Binding:** `ROOMS` → `RaceRoom` (SQLite migration `tag = "v1"` already applied — **never re-send `migrations`** on Worker updates).
- **Static Assets Config:** `run_worker_first: ["/health", "/room/*", "/matchmake"]`.
- **Asset Size Headroom:** Largest GLB reduced from `9.22 MB` down to **`~0.68 MB`** (total 12-GLB fleet `5.25 MB`, far under Cloudflare's `25 MB` single-file limit).

---

## 4. Promotion Procedure (RUN ONLY AFTER EXPLICIT HUMAN APPROVAL)

After reviewing the Vercel Preview URL, gameplay recordings, and `QUALITY_SCORECARD_V4.md`, promote to production with:

```bash
# 1. Verify full local gate on feat/project-hyperreal
npm run build && npm run offline
npm test
npm run test:net
npm run test:e2e

# 2. Merge feat/project-hyperreal into main (triggers Vercel production deploy to https://topracing.cv)
git checkout main
git merge --no-ff feat/project-hyperreal -m "release: TOP RACING 4.0 — Project Hyperreal (Phases 00-11)"
GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin main

# 3. Deploy updated Cloudflare Worker (enables drift_arena + r3 ticks + Convoy Free-Roam in live MP)
npm run deploy
```

Post-promotion smoke checks:
- `GET https://topracing.cv/` → `HTTP 200` (with 10 photographic mode cards & Studio Garage)
- `GET https://kumori-racing.kumori-racing.workers.dev/health` → `HTTP 200`, `tracks.length === 8`, `botsInMultiplayer === false`
- `POST https://kumori-racing.kumori-racing.workers.dev/matchmake` (`Origin: https://topracing.cv`) → `HTTP 200`, valid 5-char room code

---

## 5. Known Limitations (Honest Disclosure)

1. **WebAudio PCM Engine vs. FMOD:** FMOD WASM/MCP is not installed in this workspace; `public/audio.js` implements 8 multi-band synthesized PCM engine architectures, stereo `ConvolverNode` tunnel acoustics, and 5-station radio natively via Web Audio API.
2. **Browser Emulation vs. Physical Handhelds / Native Console SDKs:** Mobile `390×844` / `844×390` (`4×` CPU throttled) and W3C Gamepad API tests ran in Chrome DevTools emulation on macOS; sustained thermal runs on physical smartphones and native Xbox/PlayStation console SDK builds were not executed.
3. **Unavailable External Studio Generators / Zero Paid Spend:** Blender MCP (`127.0.0.1:9876` offline), WorldGPT, TRELLIS, Material Maker, ACE-Step, jsfxr, Kokoro, and Playwright were unavailable/uninstalled; paid credit tools (`meshy_meshy`, `forge-mcp`, `renoise`, `elevenlabs`) were intentionally not billed (`$0` spent).
4. **Live Worker Feature Parity Before Promotion:** While the `feat/project-hyperreal` preview runs against the untouched `v2.0` live Cloudflare Worker (`kumori-racing`), `drift_arena` and `mode:freeroam` online Convoy rooms require either local `node local.js` or promoting the updated Worker after human approval.

---

## 6. Verified Rollback Procedure (`v2.0-horizon-baseline`)

Pre-4.0 production is permanently tagged at **`v2.0-horizon-baseline`** (`dc0d61e`) and legacy baseline remains tagged at **`v1.0-baseline`** (`0fd3505`).

To roll back production immediately if any issue ever arises post-promotion:

```bash
# 1. Revert main cleanly to v2.0-horizon-baseline (dc0d61e)
git checkout main
git reset --hard v2.0-horizon-baseline
GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push --force-with-lease origin main

# 2. Rebuild and redeploy Cloudflare Worker from v2.0-horizon-baseline
npm run build && npx wrangler@4 deploy
```

Vercel redeploys `dc0d61e` to `https://topracing.cv` within ~30 seconds, and Cloudflare Worker `kumori-racing` returns cleanly to `v2.0` without touching Durable Object schema `v1`.
