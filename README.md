# Top Racing

Realistic browser-playable 3D motorsport racing built on Three.js PBR rendering, Forge MCP 3D & audio assets, ElevenLabs British Race Director voice callouts, and Cloudflare Durable Objects multiplayer.

- **Live game:** https://topracing.cv
- **Multiplayer backend:** `wss://kumori-racing.kumori-racing.workers.dev`

## Highlights

- **4 Seasonal Circuits with Live GPS Minimap:**
  - **Derwent Highlands** — Bright British daylight autumn valley (6.6 km / 3 laps)
  - **Frozen Horizon** — Alpine winter snow & ice pass with snow-plowed tarmac and snow spray (6.2 km / 3 laps)
  - **Bayside Coast** — Golden-hour harbor avenue (6.3 km / 3 laps)
  - **Tokyo Expressway** — Illuminated Wangan night highway with glowing corner reflectors (5.6 km / 3 laps)
- **Live 3D Garage Customization:** Switch between the **765LT Longtail** (V8 RWD) and **Horizon GT-R** (V6 AWD), customize 8 paint colors, 4 clearcoat/satin/matte/chrome finishes, 5 wheel rim finishes, 5 brake caliper colors, 3 rear aero packages, 3 performance tunes, and 3 ride-height stances with interactive 360-degree showroom inspection.
- **4 Progressive Difficulty Levels & Career XP:** `Clubman`, `Pro`, `Expert`, and `Unbeatable` AI tiers with corner-braking lookahead, slipstream drafting, clean overtaking, and stuck recovery.
- **Studio Audio & Options:** Auto-unlocked RPM-tracked V8/V6 engine audio, DCT upshift crackle, turbo boost whistle, FIA curb rumble, surface-specific gravel/snow audio, 2 selectable radio stations (`Bass Arena` & `Horizon Pulse`), British Race Director voice callouts, plus dedicated volume sliders, Graphics Quality presets, Dynamic Braking Line, Traction Control (`On`/`Sport`/`Sim Off`), and `Auto`/`Manual` 7-speed shifting.

## Local Development

```bash
npm install
npm run build
npm test
npm start
```

Open `http://127.0.0.1:8787`, or double-click `Play.command` on macOS. Run `npm run offline` to regenerate the standalone offline HTML bundle (`Top-Racing.html`).
