# Top Racing

Browser-playable 3D motorsport racing built on Three.js PBR sculpted heightmap landscapes, Forge MCP 3D vehicles & studio audio, ElevenLabs British Race Director callouts, and Cloudflare Durable Objects multiplayer.

- **Live game:** https://topracing.cv
- **Multiplayer backend:** `wss://kumori-racing.kumori-racing.workers.dev`

## Highlights

- **5 Seasonal Circuits on Sculpted 3D Terrain:**
  - **Hakone Sakura Pass** — Japan Spring touge with Mount Fuji on the horizon, pink cherry blossom trees, drifting petals, vermilion Torii gates, and steel W-beam guardrails (2.15 km/lap)
  - **Frozen Horizon** — Alpine winter snow & ice pass with falling 3D snow, frosted tarmac, alpine chalets, and snow spray (2.05 km/lap)
  - **Derwent Highlands** — British highland valley with granite ridges, slate walls, and stone cottages (2.20 km/lap)
  - **Okinawa Bayside** — Golden-hour tropical coastal bay and harbor sweepers (2.10 km/lap)
  - **Tokyo C1 Loop** — Illuminated Tokyo night expressway featuring a glowing red-and-white lattice Tokyo Tower, Shibuya neon billboards, highway sign gantries, and wet asphalt reflections (1.85 km/lap)
- **Single-Key Full Speed + Dedicated `[X]` Nitro Boost:** Holding `W` or `ArrowUp` alone delivers full supercar acceleration (`342–347 km/h`) with smooth progressive steering. Tap or hold `X` (or `Shift` / `N` / Gamepad `A` or `X`) to ignite twin cyan+amber **Nitro Overdrive** flames up to `394 km/h`, or enable **Auto-Nitro on Full Throttle (`W`)** in Options.
- **3 Playable 3D Garage Cars + Street Traffic:** Customize the **765LT Longtail** (V8 RWD), **Horizon GT-R** (V6 AWD), and **Spirit RX-7** (Twin-Turbo Rotary RWD) across 8 paints, 4 finishes, 5 rims, 5 calipers, 3 aero wings, 3 tunes, and 3 stances, plus toggle live **Street Traffic** cruisers and **Circuit Race / Time Trial** modes.
- **Horizon Wristband Progression, Skill Chains & 4 Cameras:** Advance from `Rookie` to `Horizon Legend` with live `DRIFT`, `SLIPSTREAM`, `CLEAN SPEED`, and `NITRO OVERDRIVE` chains, and switch across `Chase`, `Far`, `Hood`, and `Bumper` cameras (`C`).
- **Studio Audio & 3 Radio Stations:** RPM-tracked V8/V6/Rotary engine harmonics, overrun exhaust crackles, carbon brake squeal, Forge Nitro blast, festival grandstand cheering, 3 radio stations (`Bass Arena`, `Tokyo FM`, `Horizon Pulse`), and 5 British Race Director voice callouts.

## Local Development

```bash
npm install
npm run build
npm test
npm start
```

Open `http://127.0.0.1:8787`, or double-click `Play.command` on macOS. Run `npm run offline` to regenerate the standalone offline HTML bundle (`Top-Racing.html`).
