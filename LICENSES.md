# Top Racing — Licensing & Intellectual Property Ledger

## 1. Runtime & Development Dependencies

| Component | Version | License | Usage | Attribution / Compliance |
|---|---|---|---|---|
| `three` (`three.core.js`, `three.module.js`, `loaders/GLTFLoader.js`, `utils/BufferGeometryUtils.js`, `utils/SkeletonUtils.js`) | `0.187.0` | **MIT License** | WebGL2 3D rendering & glTF loading | Full MIT notice bundled in `public/vendor/THREE-LICENSE.txt` and embedded in offline HTML builds (`Top-Racing.html`, `Kumori-Racing.html`). |
| `ws` | `8.23.4` | **MIT License** | Local dev server (`local.js`) & automated CDP/network test scripts (`scripts/*.mjs`) | Dev/runtime Node server dependency only; never shipped to browser clients. |

## 2. Self-Hosted Typography (`public/fonts/`)

| Font Family | Files | Size (Bytes) | License |
|---|---|---:|---|
| Barlow Condensed (600, 700) | `barlow-condensed-600.woff2`, `barlow-condensed-700.woff2` | 44,652 | **SIL Open Font License 1.1 (OFL-1.1)** |
| Space Grotesk (500, 700) | `space-grotesk-500.woff2`, `space-grotesk-700.woff2` | 29,084 | **SIL Open Font License 1.1 (OFL-1.1)** |
| JetBrains Mono (500, 700) | `jetbrains-mono-500.woff2`, `jetbrains-mono-700.woff2` | 43,740 | **SIL Open Font License 1.1 (OFL-1.1)** |

*Removed in Phase 09:* Unused `chakra-petch-600.woff2` and `chakra-petch-700.woff2` removed from `public/fonts/` and `offline.js`.

## 3. Original Game Code, Procedural Assets & Generated Media

- **Source Code (`race.js`, `room.js`, `worker.js`, `local.js`, `public/world.js`, `public/audio.js`, `public/app.js`, `public/index.html`, `public/style.css`):** Original Top Racing codebase.
- **Procedural 3D Models & Canvas PBR Textures:** Generated procedurally at runtime in `public/world.js` (vehicles 5–9, 3D cockpit rig, bridges, tunnels, rocks, road/terrain/foliage/carbon/livery textures).
- **3D GLB Models (`public/assets/models/*.glb`, 7 files):** Original stylized/motorsport 3D meshes generated via connected Forge MCP studio account for this project. No Sketchfab CC-BY or third-party proprietary OEM car meshes are bundled in the repository.
- **Audio Loops & SFX (`public/assets/audio/*.mp3`, 14 SFX/music files):** Original audio assets generated via connected Forge MCP studio account, supplemented by WebAudio RTPC synthesis & 2 generative instrumental radio stations (`Cinematic` and `Chill`) in `public/audio.js`.
- **Race Engineer Voice Cues (`public/assets/audio/voice-*.mp3`, 5 files):** Generated via connected ElevenLabs MCP account for this project.

## 4. Trademark & IP Hygiene Policy (Verified Across Phases 02–10)

- **100% Original Naming:** All 10 playable vehicles (`Apex GT3 RS`, `Vendetta V8 GT`, `Raijin AWD-R`, `Kitsune Coupe`, `Voltara Hyper-EV`, `Ironclad 427`, `Mistral Rally RS`, `Nomad Trail X`, `Monza 68 Classic`, `Aether Concept X`) and all 7 environments (`Apex Circuit`, `Sakura Summit`, `Neon District`, `Pacific Run`, `Alpine Rush`, `Emerald Valley`, `Desert Mirage`) use original Top Racing branding with zero OEM manufacturer trademarks or proprietary Forza assets.
- **External Media Links:** YouTube reference URLs provided in prompts were not scraped, downloaded, or copied; visual and mechanical inspiration was applied strictly through original architecture and design.
