# Top Racing — Licensing & Intellectual Property Ledger

## 1. Runtime & Development Dependencies

| Component | Version | License | Usage | Attribution / Compliance |
|---|---|---|---|---|
| `three` (`three.core.js`, `three.module.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`, `SkeletonUtils.js`) | `0.187.0` | **MIT License** | WebGL2 3D rendering & glTF loading | Full MIT notice bundled in `public/vendor/THREE-LICENSE.txt` and embedded in offline HTML builds. |
| `ws` | `8.23.4` | **MIT License** | Local dev server (`local.js`) & automated CDP/network test scripts (`scripts/*.mjs`) | Dev/runtime Node server dependency only; not shipped to browser clients. |

## 2. Self-Hosted Typography (`public/fonts/`)

| Font Family | Files | License |
|---|---|---|
| Chakra Petch (600, 700) | `chakra-petch-600.woff2`, `chakra-petch-700.woff2` | **SIL Open Font License 1.1 (OFL-1.1)** |
| JetBrains Mono (500, 700) | `jetbrains-mono-500.woff2`, `jetbrains-mono-700.woff2` | **SIL Open Font License 1.1 (OFL-1.1)** |
| Barlow Condensed (600, 700) *(Phase 05)* | `barlow-condensed-600.woff2`, `barlow-condensed-700.woff2` | **SIL Open Font License 1.1 (OFL-1.1)** |
| Space Grotesk (500, 700) *(Phase 05)* | `space-grotesk-500.woff2`, `space-grotesk-700.woff2` | **SIL Open Font License 1.1 (OFL-1.1)** |

## 3. Original Game Code, Procedural Assets & Generated Media

- **Source Code (`race.js`, `room.js`, `worker.js`, `local.js`, `public/world.js`, `public/audio.js`, `public/app.js`, `public/index.html`, `public/style.css`):** Original Top Racing codebase.
- **Procedural 3D Models & Canvas PBR Textures:** Generated procedurally at runtime in `public/world.js` (original geometry, shaders, road/terrain/foliage/carbon/livery textures).
- **3D GLB Models (`public/assets/models/*.glb`, 7 files):** Generated original stylized/motorsport 3D meshes via connected Forge MCP studio account for this project. No Sketchfab CC-BY or third-party proprietary OEM car meshes are bundled in the repository.
- **Audio Loops & SFX (`public/assets/audio/*.mp3`, 14 SFX/music files):** Generated original audio assets via connected Forge MCP studio account, supplemented by WebAudio procedural synthesis & generative radio stations (`public/audio.js`).
- **Race Engineer Voice Cues (`public/assets/audio/voice-*.mp3`, 5 files):** Generated via connected ElevenLabs MCP account for this project.

## 4. Trademark & IP Hygiene Policy (Enforced in Phase 03+)

- **No Commercial OEM Trademarks or Logos:** Baseline vehicle display labels (`765LT Longtail`, `Horizon GT-R`, `Spirit RX-7`, `Valkyrie AMR`) and real-world circuit brand names (`Nürburgring Brünnchen`, `Tokyo C1`, `Frozen Horizon`) are replaced in Phases 02–03 with **100% original Top Racing names** (`Apex GT3 RS`, `Vendetta V8 GT`, `Raijin AWD-R`, `Kitsune Coupe`, `Voltara Hyper-EV`, `Ironclad 427`, `Mistral Rally RS`, `Nomad Trail X`, `Monza 68 Classic`, `Aether Concept X`; and environments `Apex Circuit`, `Sakura Summit`, `Neon District`, `Pacific Run`, `Alpine Rush`, `Emerald Valley`, `Desert Mirage`) while preserving internal track IDs for backwards save compatibility.
- **No Unlicensed Third-Party Models/Maps/Music:** Do not import copyrighted Forza, Sketchfab commercial-restricted, or OEM-trademarked assets without explicit commercial redistribution rights.
