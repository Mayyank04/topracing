# Top Racing — Asset Inventory

Audit timestamp: 2027-01-02 (Baseline commit `0fd3505`, branch `feat/horizon-evolution`).

## 1. 3D Vehicle Models (`public/assets/models/`)

All GLB models are loaded lazily on demand by `public/world.js` with canvas texture downsampling (`1024px` albedo / `512px` PBR auxiliary maps on playable cars; `512px` / `256px` on paddock/traffic vehicles) to reduce GPU VRAM usage.

| File | Size (Bytes) | Size (MB) | Role | Origin |
|---|---:|---:|---|---|
| `public/assets/models/gt3.glb` | 9,664,492 | 9.22 | Vehicle slot 0 (GT3 race car) | Forge MCP generated |
| `public/assets/models/supercar.glb` | 7,637,764 | 7.28 | Vehicle slot 1 (European supercar) | Forge MCP generated |
| `public/assets/models/gtr.glb` | 8,042,276 | 7.67 | Vehicle slot 2 (Japanese AWD tuner) | Forge MCP generated |
| `public/assets/models/jdm.glb` | 8,906,364 | 8.49 | Vehicle slot 3 (Lightweight sports coupe) | Forge MCP generated |
| `public/assets/models/hypercar.glb` | 8,739,448 | 8.33 | Vehicle slot 4 (Hypercar / Hyper-EV base) | Forge MCP generated |
| `public/assets/models/safety-truck.glb` | 6,303,916 | 6.01 | Paddock safety truck prop (lazy +2s) | Forge MCP generated |
| `public/assets/models/traffic-sedan.glb` | 7,456,928 | 7.11 | Optional street traffic / paddock prop | Forge MCP generated |
| **Total 3D Models** | **56,751,188** | **54.12** | 7 GLB binaries (max single file 9.22 MB < 25 MB Cloudflare asset cap) | |

*Phase 03 expansion:* Vehicles 5–9 (Muscle, Rally Hatchback, Off-Road SUV, Classic Coupe, Experimental Concept) will use original procedural multi-material Three.js automotive bodies with separated wheels/rotors/calipers/glass/interiors so runtime download footprint stays flat.

## 2. Audio Assets (`public/assets/audio/`)

| File | Size (Bytes) | Role | Origin |
|---|---:|---|---|
| `boost.mp3` | 75,567 | Continuous booster turbine loop | Forge MCP generated |
| `crash.mp3` | 24,702 | Collision impact SFX | Forge MCP generated |
| `drift-screech.mp3` | 84,121 | Sustained drift tyre squeal loop | Forge MCP generated |
| `engine-gt3.mp3` | 129,192 | High-revving race engine loop | Forge MCP generated |
| `engine.mp3` | 102,835 | Mid/low-register engine loop | Forge MCP generated |
| `festival-crowd.mp3` | 121,065 | Start/finish grandstand crowd ambience | Forge MCP generated |
| `music-festival.mp3` | 1,080,620 | Electronic radio station loop | Forge MCP generated |
| `music-tokyo.mp3` | 1,080,044 | Synthwave radio station loop | Forge MCP generated |
| `music.mp3` | 1,080,620 | Racing Pulse radio station loop | Forge MCP generated |
| `nitro-blast.mp3` | 34,678 | Booster ignition burst SFX | Forge MCP generated |
| `shift.mp3` | 11,270 | Gearbox upshift snap SFX | Forge MCP generated |
| `takedown.mp3` | 30,722 | Impact takedown crunch SFX | Forge MCP generated |
| `tyre.mp3` | 65,244 | General tyre slip loop | Forge MCP generated |
| `voice-finallap.mp3` | 76,937 | Race engineer "Final lap" cue | ElevenLabs MCP generated |
| `voice-grid.mp3` | 86,132 | Race engineer grid intro cue | ElevenLabs MCP generated |
| `voice-overtake.mp3` | 84,878 | Race engineer lead overtake cue | ElevenLabs MCP generated |
| `voice-record.mp3` | 81,116 | Race engineer personal-best lap cue | ElevenLabs MCP generated |
| `voice-win.mp3` | 94,909 | Race engineer race win cue | ElevenLabs MCP generated |
| `wet-spray.mp3` | 176,898 | Wet road water spray loop | Forge MCP generated |
| **Total Audio** | **4,496,250** | **19 MP3 files (4.29 MB)** | |

## 3. Fonts (`public/fonts/`)

| File | Size (Bytes) | Family & Weight | License |
|---|---:|---|---|
| `chakra-petch-600.woff2` | 10,040 | Chakra Petch 600 (baseline) | SIL OFL 1.1 |
| `chakra-petch-700.woff2` | 9,896 | Chakra Petch 700 (baseline) | SIL OFL 1.1 |
| `jetbrains-mono-500.woff2` | 21,832 | JetBrains Mono 500 | SIL OFL 1.1 |
| `jetbrains-mono-700.woff2` | 21,908 | JetBrains Mono 700 | SIL OFL 1.1 |

*Phase 05 addition:* Self-hosted `Barlow Condensed` (600, 700) and `Space Grotesk` (500, 700) WOFF2 files (SIL OFL 1.1) will be added to `public/fonts/` and wired into `offline.js`.

## 4. Vendor JavaScript (`public/vendor/`)

| File | Size (Bytes) | Status in Baseline |
|---|---:|---|
| `three.core.js` | 1,474,799 | **Required** (imported by `three.module.js`) |
| `three.module.js` | 658,900 | **Required** (Three.js 0.187.0 ES module) |
| `loaders/GLTFLoader.js` | 119,874 | **Required** (GLB loading) |
| `utils/BufferGeometryUtils.js` | 39,166 | **Required** (imported by `GLTFLoader.js`) |
| `utils/SkeletonUtils.js` | 11,548 | **Required** (imported by `GLTFLoader.js`) |
| `THREE-LICENSE.txt` | 1,081 | **Required** (MIT license notice) |
| `postprocessing/*` (7 files) | 44,580 | **UNUSED deadweight** — prune in Phase 09 (`build.js` + `offline.js`) |
| `shaders/*` (3 files) | 3,909 | **UNUSED deadweight** — prune in Phase 09 (`build.js` + `offline.js`) |

## 5. Procedural Runtime Textures (`public/world.js`)

Generated cleanly at startup via HTML5 `<canvas>` with zero network overhead:
- Micro-aggregate dry, wet puddle-masked, and winter-frosted asphalt albedo + roughness + normal maps (`512×512`, upgraded in Phase 02)
- Terrain detail albedo (`256×256`)
- Building facade albedo + night emissive (`256×512`)
- Mixed tree foliage alpha cards (Eifel, Sakura, Autumn, Winter, Coastal) and grass tuft cards
- Corner chevron signs, 150/100/50m braking distance boards, circuit timing gantry banners
- Contact shadow decal, 4 booster plasma flame textures, dynamic rear driver number/name plate (`512×128`)
