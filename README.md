# Top Racing

High-FPS browser 3D motorsport racing across 6 banked, elevation-sculpted circuits with 5 Forge 3D cars, specific 3D wheel & booster customization, wet after-rain reflections, rotating player-up GPS radar, universal Xbox/PlayStation/touch controls, and lag-free Cloudflare Durable Objects multiplayer.

- **Live game:** https://topracing.cv
- **Multiplayer backend:** `wss://kumori-racing.kumori-racing.workers.dev`

## Key Features

- **Zero Off-Track Penalties:** Drive freely across kerbs, grass, gravel, and snow verges at full speed with zero speed scrub, zero grip penalty, and zero off-track warning popups.
- **6 Banked & Elevated 3D Circuits:**
  - **Nürburgring Brünnchen** — Eifel forest circuit with +38 m elevation changes, 9° banked bends, staggered red-and-white endurance tire walls, dense mixed forest, and verge grass.
  - **Hakone Sakura Pass** — Japan Spring touge with Mount Fuji vista, cherry blossoms, drifting petals, and vermilion Torii gates.
  - **Tokyo C1 Loop** — Illuminated Shuto Night expressway featuring Tokyo Tower, Shibuya neon billboards, and overhead C1 highway gantries.
  - **Frozen Horizon** — Alpine winter pass with falling 3D snow and chalets.
  - **Derwent Highlands** — British autumn valley with stone cottages and granite ridges.
  - **Okinawa Bayside** — Golden-hour coastal harbor sweepers.
- **Wet After-Rain Weather Mode:** Toggle `Dry`, `After Rain`, or `Overcast` — wet tracks render irregular puddle reflections under soft overcast light with 4-wheel water mist spray and hydroplane audio.
- **5 Playable 3D Cars & Specific Garage:** Customize the **Eifel GT3 RS**, **765LT Longtail**, **Horizon GT-R**, **Spirit RX-7**, and **Valkyrie AMR** across **5 real 3D wheel designs** (`Center-Lock GT3`, `Volk 6-Spoke`, `Aero Turbofan`, `Twin-5 Forged`, `Rally 16-Fin`), **4 Booster systems** (`Twin-N2O`, `Hybrid ERS-K`, `Anti-Lag Turbo`, `Mach Overdrive`), aero wings, paints, finishes, stances, and a live 3D **Driver Name & Race Number Plate**.
- **Lag-Free Multiplayer & 60–120 FPS Optimization:** Client-side physics prediction (0 ms local input response), smooth remote velocity interpolation, >80% smaller 20 Hz delta packets, human-only multiplayer rooms by default (optional AI rivals toggle), and direct hardware MSAA rendering.
- **Universal Platform Support:** Keyboard (`W` full speed, `X`/`Shift` Booster, `Space` Drift, `C` 4 Cameras), Xbox & PlayStation DualSense analog controllers with dual-rumble haptics, mobile/tablet analog touch steer pad + gyro tilt, and installable PWA manifest.

## Local Development

```bash
npm install
npm run build
npm test
npm start
```
