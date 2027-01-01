# Kumori Racing (`topracing.cv`)

Browser-playable 3D street-circuit racing game featuring a 2022 McLaren 765LT-class supercar across 6 metallic clear-coat liveries, a 3-lap Grand Prix race against 5 AI opponents, real-time 6-car Cloudflare multiplayer rooms, Chase and Hood cameras, keyboard and Gamepad controls, and Forge-generated 3D assets and audio.

- **Frontend Hosting:** Deploy this repository on **Vercel** (`topracing.cv`). `vercel.json` runs `npm run build` and serves `public/` automatically.
- **Multiplayer Backend:** Cloudflare Workers + SQLite Durable Objects (`wss://kumori-racing.kumori-racing.workers.dev`) accepting rooms directly from `https://topracing.cv`, `https://www.topracing.cv`, and `https://topracing*.vercel.app`.

## Play on Mac

**Local server with full Forge 3D GLB models, Forge SFX/Music, and multiplayer:** double-click [Play.command](./Play.command) or run:

```bash
npm install
npm start
```

Open `http://127.0.0.1:8787` in Chrome, Safari, or Edge.

**Instant offline solo file:** open [Kumori-Racing.html](./Kumori-Racing.html) directly in a browser (uses the bundled sculpted fallback body and WebAudio synthesis without a server).

## Controls (Keyboard & Gamepad)

- `W` / `A` / `S` / `D` or Arrow keys (or Gamepad `RT` / `LT` + Left Stick): accelerate, brake, steer
- `Space` (or Gamepad `B`): handbrake / drift slip
- `Shift` (or Gamepad `A`): DRS / boost
- `C` (or Gamepad `Y`): switch between **Chase** and **Hood** cameras
- `R` (or Gamepad `Back`/`Select`): recover car to track centerline
- `Esc`: return to main menu

## Visuals, Physics & Audio

- **Circuits:** **Bayside Street Circuit** (6.3 km, 3 laps, golden-hour waterfront avenue with weathered damp-sheen PBR asphalt, 3D FIA curbs, corner `150/100/50m` brake boards, catch fencing, layered trees, city buildings, and Forge trackside safety trucks) and **Tokyo Expressway** (5.4 km, 3 laps, night viaduct).
- **Vehicle Dynamics:** Real weight transfer (braking nose dive, throttle squat, cornering body roll), friction-circle grip loss, off-track gravel drag & grip drop, 7-speed dual-clutch shifting, persistent rubber skid marks, tyre smoke & dust particles, and 5 AI opponents that brake for corners, overtake cleanly, and auto-recover if stuck.
- **Audio:** RPM-tracked twin-turbo V8 engine loop, slip-driven tyre squeal, speed-scaled wind rush, collision impacts, and toggleable racing soundtrack generated via Forge MCP.

## Development

- `npm test`: runs deterministic physics, weight-transfer, 5-AI race completion, 6-car room sync, and cross-origin Worker tests.
- `npm run build`: vendors Three.js, `GLTFLoader`, `EffectComposer` / `UnrealBloomPass`, and `race.js` into `public/`.
- `npm run offline`: regenerates standalone `Kumori-Racing.html`.
