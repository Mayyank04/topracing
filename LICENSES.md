# Top Racing — Licensing & Intellectual Property Ledger (`LICENSES.md`)

## 1. Runtime & Development Dependencies

| Component | Version | License | Usage | Attribution / Compliance |
|---|---|---|---|---|
| `three` (`three.core.js`, `three.module.js`, `loaders/GLTFLoader.js`, `utils/BufferGeometryUtils.js`, `utils/SkeletonUtils.js`, `postprocessing/{Pass,MaskPass,ShaderPass,EffectComposer,RenderPass,UnrealBloomPass,OutputPass}.js`, `shaders/{CopyShader,LuminosityHighPassShader,OutputShader}.js`) | `0.187.0` | **MIT License** | WebGL2 3D rendering, glTF loading, and selective half-res HDR bloom postprocessing | Full MIT notice bundled in `public/vendor/THREE-LICENSE.txt` and embedded in standalone offline HTML builds (`Top-Racing.html`, `Kumori-Racing.html`). |
| `ws` | `8.23.4` | **MIT License** | Local dev server (`local.js`) and automated CDP/network/4-browser test harnesses (`scripts/*.mjs`) | Node dev/test server dependency only; never shipped to browser clients. |

## 2. Self-Hosted Typography (`public/fonts/`)

| Font Family | Files | Size (Bytes) | License |
|---|---|---:|---|
| Barlow Condensed (600, 700) | `barlow-condensed-600.woff2`, `barlow-condensed-700.woff2` | 44,652 | **SIL Open Font License 1.1 (OFL-1.1)** |
| Space Grotesk (500, 700) | `space-grotesk-500.woff2`, `space-grotesk-700.woff2` | 29,084 | **SIL Open Font License 1.1 (OFL-1.1)** |
| JetBrains Mono (500, 700) | `jetbrains-mono-500.woff2`, `jetbrains-mono-700.woff2` | 43,740 | **SIL Open Font License 1.1 (OFL-1.1)** |

## 3. Original Game Code, Local Blender 5.2.3 LTS Models & V5 Media (`\$0.00` Paid Credit Spend)

- **Source Code (`race.js`, `room.js`, `worker.js`, `local.js`, `build.js`, `offline.js`, `public/world.js`, `public/audio.js`, `public/app.js`, `public/index.html`, `public/style.css`, `scripts/*`):** 100% original Top Racing codebase.
- **Blender 5.2.3 LTS Verified 3D GLB Fleet (`public/assets/models/*.glb`, 12 files):**
  - Vehicles `0–4` (`gt3.glb`, `supercar.glb`, `gtr.glb`, `jdm.glb`, `hypercar.glb`) and traffic (`safety-truck.glb`, `traffic-sedan.glb`): Audited and verified in local Blender `5.2.3 LTS` (pre-existing original Forge-generated project GLBs refined with open wheel arches, fitted matte-black `WheelWell` occlusion tubs, clean multi-material PBR split, and native meter-space alignment).
  - Vehicles `5–9` (`muscle.glb`, `rally.glb`, `suv.glb`, `classic.glb`, `concept.glb`): 100% original multi-part hard-surface automotive `.glb` models authored locally in **Blender `5.2.3 LTS`** via [build-vehicles-blender.py](file:///Users/mayankgautam/Desktop/game/kumori-racing/scripts/build-vehicles-blender.py) (`bmesh` + Mirror + Catmull-Clark `SUBSURF L2` + selective `crease_edge` + `WEIGHTED_NORMAL` + cut window openings + transparent `CabinGlass` + `CarbonTrim` A/B/C pillars + 3D `Interior`/`RollCage` + hollowed thin-wall exhaust pipes + embedded `1024×1024` metallic flake textures).
  - Zero Sketchfab CC-BY or proprietary OEM car meshes are bundled in the repository.
- **Photographic Mode Cards (`public/assets/cards/*.webp`, 10 files):** 100% original `800×500` in-engine photographs captured directly from the Top Racing 5.0 WebGL2 renderer by [render-mode-cards.mjs](file:///Users/mayankgautam/Desktop/game/kumori-racing/scripts/render-mode-cards.mjs) and encoded via `cwebp`.
- **Procedural 3D World & Canvas PBR Textures (`public/world.js`):** Original `1024×1024` dual-frequency asphalt/wear/petal/plaza aggregate textures, `512×512` terrain/bark/rock/species-foliage textures, 3D branching trees/bushes, watertight embankments, landmarks (Pagoda, Mt. Fuji, Lighthouse, Tokyo Tower, bridges, tunnels), and circular Gaussian smoke/dust/spray sprites.
- **Hybrid Sampled + Multi-Band PCM Audio Engine (`public/audio.js`, `public/assets/audio/*.mp3`):**
  - 8 original multi-band PCM powertrain architectures (`flat6_gt3`, `tt_v8`, `tt_i6`, `rotary_jdm`, `sc_v8_muscle`, `rally_als`, `v12_classic`, `hyper_ev`), stereo synthetic-impulse `ConvolverNode` tunnel reverb, biome ambient beds, dual-stage tyre scrub/squeal, live `MediaStreamDestination` capture hook, and generative `Cinematic`/`Chill` radio stations synthesized locally in Web Audio API, layered with the project's pre-existing `19` `.mp3` SFX/music/voice files (`\$0.00` additional credit spend).

## 4. Trademark & IP Hygiene Policy

- **100% Original Naming:** All 10 playable vehicles and all 8 worlds use original Top Racing branding with zero OEM trademarks or proprietary Forza/Gran Turismo assets.
- **External Reference Media:** Referenced YouTube/Forza URLs were used purely for engineering/design reference analysis and were never copied, re-hosted, or redistributed.
