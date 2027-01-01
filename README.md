# Kumori Racing

Browser-playable 3D arcade street racer with two Tokyo night circuits, four distinct car classes, solo AI grids, and 4-driver real-time multiplayer powered by Cloudflare Workers and Durable Objects.

All 3D track geometry, procedural vehicles, and synthesized WebAudio engine notes are original code. Three.js is bundled under the MIT license.

## Play on Mac

**Instant solo offline play:** open [Kumori-Racing.html](./Kumori-Racing.html) directly in Chrome, Safari, or Edge. No server or internet connection is required.

**Local solo + multiplayer room testing:** double-click [Play.command](./Play.command), or run:

```bash
npm install
npm start
```

Then open `http://127.0.0.1:8787` in one to four browser tabs.

## Controls

- `W` / `A` / `S` / `D` or Arrow keys: drive and steer (trail-braking sharpens corner turn-in)
- `Shift` or `Space`: N2O / ERS boost (recharges automatically when released)
- `Esc`: return to the main menu
- Touch buttons appear automatically on phones and tablets

## Circuits & Cars

- **Tokyo Expressway** (3.6 km, 2 laps): elevated night highway viaduct with sodium-vapor lamps, expressway gantries, and skyline towers.
- **Night Circuit** (4.5 km, 3 laps): technical 3-sector mountain loop with FIA curbs, floodlights, and apex chevrons.
- **Four selectable vehicles:** `KMR-34 GT` (6-speed AWD turbo), `V10 Huracan Spec` (7-speed RWD high top speed), `Taycan EV-S` (direct-drive electric launch torque and EV inverter audio), and `AE-205 Rallye` (lightweight 5-speed hot hatch with highest corner grip).

## Deploy Free on Cloudflare Workers + Custom Domain (`topracing.cv`)

This project runs on the Cloudflare Workers Free plan with zero external database. Each multiplayer room lives in its own SQLite-backed Durable Object (`RaceRoom`), expires after 5 minutes of lobby/results inactivity, and caps races at 3 minutes.

```bash
npm test
npm run build
npm run deploy
```

To connect `topracing.cv` (or any domain):
1. Add the domain to your Cloudflare account on the Free plan and update your registrar nameservers to the two Cloudflare nameservers assigned to the zone.
2. Attach `topracing.cv` and `www.topracing.cv` to the `kumori-racing` Worker under **Workers & Pages -> kumori-racing -> Settings -> Domains & Routes** (or via Worker Routes + proxied DNS records).

## Development

- `npm test`: runs deterministic physics, AI completion, multiplayer room lifecycle, and Worker routing tests.
- `npm run build`: copies `race.js` and Three.js browser modules into `public/`.
- `npm run offline`: regenerates the standalone single-file `Kumori-Racing.html`.
