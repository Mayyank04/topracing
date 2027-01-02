# Top Racing — Asset Inventory (Final Release)

Updated: 2027-01-02 (Project Horizon Evolution, Phases 00–10).

## 1. 3D Vehicle Models (`public/assets/models/`)

All GLB models are loaded lazily on demand by `public/world.js` with canvas texture downsampling (`1024px` albedo / `512px` PBR auxiliary maps on playable cars; `512px` / `256px` on paddock/traffic props) and 2-tier distance wheel LODs (`> 44 m`).

| File | Size (Bytes) | Size (MB) | Role | Origin |
|---|---:|---:|---|---|
| `public/assets/models/gt3.glb` | 9,664,492 | 9.22 | Vehicle 0 — Apex GT3 RS | Forge MCP generated |
| `public/assets/models/supercar.glb` | 7,637,764 | 7.28 | Vehicle 1 — Vendetta V8 GT | Forge MCP generated |
| `public/assets/models/gtr.glb` | 8,042,276 | 7.67 | Vehicle 2 — Raijin AWD-R | Forge MCP generated |
| `public/assets/models/jdm.glb` | 8,906,364 | 8.49 | Vehicle 3 — Kitsune Coupe | Forge MCP generated |
| `public/assets/models/hypercar.glb` | 8,739,448 | 8.33 | Vehicle 4 — Voltara Hyper-EV | Forge MCP generated |
| `public/assets/models/safety-truck.glb` | 6,303,916 | 6.01 | Paddock safety truck prop (lazy +2s) | Forge MCP generated |
| `public/assets/models/traffic-sedan.glb` | 7,456,928 | 7.11 | Optional street traffic / paddock prop | Forge MCP generated |
| **Total GLB Models** | **56,751,188** | **54.12** | 7 GLB files (max 9.22 MB < 25 MB Cloudflare cap) | |

**Procedural Sculpted Archetypes (0 KB network overhead, built in `public/world.js`):**
- Vehicle 5 — `Ironclad 427` (muscle fastback + twin-intake supercharger blower)
- Vehicle 6 — `Mistral Rally RS` (wide-arch rally hatchback + 4-lamp rally pod)
- Vehicle 7 — `Nomad Trail X` (off-road raid SUV + roof rack + skid plates)
- Vehicle 8 — `Monza 68 Classic` (vintage V12 teardrop coupe)
- Vehicle 9 — `Aether Concept X` (wedge carbon prototype + aero fins)
- Dedicated 3D First-Person Cockpit Rig (carbon dash binnacle, live digital telemetry canvas, 540° rotating Alcantara/carbon GT3 steering wheel, A-pillars, top rollbar, sweeping wet wiper)
- Translucent Electric Cyan 3D Ghost Car

## 2. Audio Assets (`public/assets/audio/`)

- **19 MP3 files (4.29 MB total, 4,496,250 bytes):** `boost.mp3`, `crash.mp3`, `drift-screech.mp3`, `engine-gt3.mp3`, `engine.mp3`, `festival-crowd.mp3`, `music-festival.mp3`, `music-tokyo.mp3`, `music.mp3`, `nitro-blast.mp3`, `shift.mp3`, `takedown.mp3`, `tyre.mp3`, `wet-spray.mp3`, plus 5 ElevenLabs race-engineer voice cues (`voice-finallap.mp3`, `voice-grid.mp3`, `voice-overtake.mp3`, `voice-record.mp3`, `voice-win.mp3`).
- **Procedural WebAudio Synthesis (`public/audio.js`):** 7 independent RTPC volume buses (`master`, `engine`, `music`, `env`, `ui`, `effects`, `voice`), 10 distinct vehicle harmonic/EV inverter profiles, off-road surface scrub, rain & garage ambience, real-time tunnel acoustics slapback reverb, and 2 generative radio stations (`Cinematic` & `Chill`).

## 3. Self-Hosted Fonts (`public/fonts/` — 128 KB total)

| File | Size (Bytes) | Family & Weight | License |
|---|---:|---|---|
| `barlow-condensed-600.woff2` | 22,264 | Barlow Condensed 600 | SIL OFL 1.1 |
| `barlow-condensed-700.woff2` | 22,388 | Barlow Condensed 700 | SIL OFL 1.1 |
| `space-grotesk-500.woff2` | 14,812 | Space Grotesk 500 | SIL OFL 1.1 |
| `space-grotesk-700.woff2` | 14,272 | Space Grotesk 700 | SIL OFL 1.1 |
| `jetbrains-mono-500.woff2` | 21,832 | JetBrains Mono 500 | SIL OFL 1.1 |
| `jetbrains-mono-700.woff2` | 21,908 | JetBrains Mono 700 | SIL OFL 1.1 |

## 4. Vendor JavaScript (`public/vendor/` — 2.9 MB total after Phase 09 pruning)

| File | Size (Bytes) | Status |
|---|---:|---|
| `three.core.js` | 1,474,799 | Required (Three.js 0.187.0 core) |
| `three.module.js` | 658,900 | Required (Three.js 0.187.0 ES module) |
| `loaders/GLTFLoader.js` | 119,874 | Required (GLB asset loader) |
| `utils/BufferGeometryUtils.js` | 39,166 | Required (imported by `GLTFLoader.js`) |
| `utils/SkeletonUtils.js` | 11,548 | Required (imported by `GLTFLoader.js`) |
| `THREE-LICENSE.txt` | 1,081 | Required (MIT license notice) |

*Pruned in Phase 09:* All 10 unused files under `public/vendor/postprocessing/*` (7 files, 44.6 KB) and `public/vendor/shaders/*` (3 files, 3.9 KB) were removed from `build.js`, `offline.js`, and `public/vendor/`.
