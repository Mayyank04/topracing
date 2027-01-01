# Kumori Racing (`topracing.cv`)

Browser-playable 3D arcade street racer with two Tokyo night circuits, four selectable vehicles, solo AI grids, and 4-driver real-time multiplayer.

- **Frontend Hosting:** Deploy this repository on **Vercel** and connect your custom domain (`topracing.cv`). `vercel.json` runs `npm run build` and publishes `public/` automatically.
- **Multiplayer Backend:** Powered by **Cloudflare Workers + SQLite Durable Objects** (`wss://kumori-racing.kumori-racing.workers.dev`), accepting WebSocket room connections directly from `https://topracing.cv`, `https://www.topracing.cv`, and `https://topracing*.vercel.app`.

All 3D track geometry, procedural vehicles, and synthesized WebAudio engine notes are original code. Three.js is bundled under the MIT license.

## Play on Mac

**Instant offline solo play:** open [Kumori-Racing.html](./Kumori-Racing.html) directly in Chrome, Safari, or Edge. No server or internet connection is required.

**Local solo + multiplayer server:** double-click [Play.command](./Play.command), or run:

```bash
npm install
npm start
```

Open `http://127.0.0.1:8787` in one to four browser tabs.

## Deploy Frontend on Vercel & Connect `topracing.cv`

1. In **Vercel**, click **Add New -> Project** and import `Mayyank04/topracing`.
2. Leave the defaults (`vercel.json` already sets `buildCommand: "npm run build"` and `outputDirectory: "public"`) and click **Deploy**.
3. Open **Project Settings -> Domains**, add `topracing.cv` (and `www.topracing.cv`), and enter the DNS records Vercel displays in your domain registrar (**ola.cv**).
4. Multiplayer works immediately with zero extra backend setup: invite links use your live `https://topracing.cv/?room=XXXXX` URL and connect over WebSockets to the Cloudflare Durable Objects room server.

## Controls

- `W` / `A` / `S` / `D` or Arrow keys: drive and steer (trail-braking sharpens corner turn-in)
- `Shift` or `Space`: N2O / ERS boost (recharges automatically when released)
- `Esc`: return to the main menu
- Touch controls appear automatically on phones and tablets

## Circuits & Cars

- **Tokyo Expressway** (3.6 km, 2 laps): elevated night highway viaduct with sodium-vapor lamps, expressway gantries, and skyline towers.
- **Night Circuit** (4.5 km, 3 laps): technical 3-sector mountain loop with FIA curbs, floodlights, and apex chevrons.
- **Four selectable vehicles:** `KMR-34 GT` (6-speed AWD turbo), `V10 Huracan Spec` (7-speed RWD high top speed), `Taycan EV-S` (direct-drive electric launch torque and EV synth audio), and `AE-205 Rallye` (lightweight 5-speed hot hatch with highest corner grip).

## Development & Cloudflare Backend Updates

- `npm test`: runs deterministic physics, AI completion, multiplayer room lifecycle, and cross-origin Worker tests.
- `npm run build`: copies `race.js` and Three.js browser modules into `public/`.
- `npm run offline`: regenerates the standalone single-file `Kumori-Racing.html`.
- `npm run deploy`: deploys updates to the Cloudflare Workers + Durable Objects multiplayer backend (`wrangler.toml`).
