# Top Racing — Licensing & Intellectual Property Ledger (`LICENSES.md`)

## 1. Runtime & Development Dependencies

| Component | Version | License | Usage | Attribution / Compliance |
|---|---|---|---|---|
| `three` (`three.core.js`, `three.module.js`, `loaders/GLTFLoader.js`, `utils/BufferGeometryUtils.js`, `utils/SkeletonUtils.js`, `postprocessing/{Pass,MaskPass,ShaderPass,EffectComposer,RenderPass,UnrealBloomPass,OutputPass}.js`, `shaders/{CopyShader,LuminosityHighPassShader,OutputShader}.js`) | `0.187.0` | **MIT License** | WebGL2 3D rendering, glTF loading, and selective half-res HDR bloom postprocessing | Full MIT notice bundled in `public/vendor/THREE-LICENSE.txt` and embedded in standalone offline HTML builds (`Top-Racing.html`, `Kumori-Racing.html`). |
| `ws` | `8.23.4` | **MIT License** | Local dev server (`local.js`) and automated CDP/network/dual-Chrome test harnesses (`scripts/*.mjs`) | Node dev/test server dependency only; never shipped to browser clients. |

## 2. Self-Hosted Typography (`public/fonts/`)

| Font Family | Files | Size (Bytes) | License |
|---|---|---:|---|
| Barlow Condensed (600, 700) | `barlow-condensed-600.woff2`, `barlow-condensed-700.woff2` | 44,652 | **SIL Open Font License 1.1 (OFL-1.1)** |
| Space Grotesk (500, 700) | `space-grotesk-500.woff2`, `space-grotesk-700.woff2` | 29,084 | **SIL Open Font License 1.1 (OFL-1.1)** |
| JetBrains Mono (500, 700) | `jetbrains-mono-500.woff2`, `jetbrains-mono-700.woff2` | 43,740 | **SIL Open Font License 1.1 (OFL-1.1)** |

## 3. Original Game Code, Procedural Assets & Rebuilt V4 Media (`$0` Additional Paid Spend)

- **Source Code (`race.js`, `room.js`, `worker.js`, `local.js`, `build.js`, `offline.js`, `public/world.js`, `public/audio.js`, `public/app.js`, `public/index.html`, `public/style.css`, `scripts/*`):** Original Top Racing codebase.
- **Rebuilt 3D GLB Fleet (`public/assets/models/*.glb`, 12 files, `5.25 MB` total):**
  - Vehicles `0–4` (`gt3.glb`, `supercar.glb`, `gtr.glb`, `jdm.glb`, `hypercar.glb`) and traffic (`safety-truck.glb`, `traffic-sedan.glb`): Reprocessed locally via `scripts/build-automotive-dna.py` from the project's pre-existing original Forge-generated GLBs (open wheel arches, 3D inner wheel wells, 5-material PBR split, Taubin smoothing, native meter-space alignment, and optimized textures). Untouched pre-V4 raw masters remain git-ignored in `.raw-glb-backup/`.
  - Vehicles `5–9` (`muscle.glb`, `rally.glb`, `suv.glb`, `classic.glb`, `concept.glb`): 100% original procedural `PchipInterpolator` spline-lofted multi-material PBR `.glb` models generated locally by `scripts/build-automotive-dna.py` with curved glass, visible interiors, and open wheel arches.
  - Zero Sketchfab CC-BY or proprietary OEM car meshes are bundled in the repository.
- **Photographic Mode Cards (`public/assets/cards/*.webp`, 10 files, `265 KB` total):** 100% original `800×500` in-engine photographs captured directly from the Top Racing 4.0 WebGL2 renderer by `scripts/render-mode-cards.mjs` and encoded via `cwebp`.
- **Procedural 3D World & Canvas PBR Textures (`public/world.js`):** Original `1024×1024` asphalt/wear/petal maps, `512×512` terrain/bark/rock/species-foliage textures, 3D branching trees/bushes, watertight embankments, landmarks (Pagoda, Mt. Fuji, Lighthouse, Tokyo Tower, bridges, tunnels), and circular Gaussian smoke/dust/spray sprites.
- **Audio Engine & Loops (`public/audio.js`, `public/assets/audio/*.mp3`):**
  - 8 original multi-band additive/nonlinear PCM powertrain loop architectures (`flat6_gt3`, `tt_v8`, `tt_i6`, `rotary_jdm`, `sc_v8_muscle`, `rally_als`, `v12_classic`, `hyper_ev`), stereo synthetic-impulse `ConvolverNode` tunnel reverb, biome ambient beds, dual-stage tyre scrub/squeal, and generative `Cinematic`/`Chill` radio stations synthesized locally in Web Audio API.
  - Pre-existing SFX/music loops (`14` MP3s) and Race Engineer voice cues (`5` MP3s) retained from the project's prior assets with zero additional credit spend during Top Racing 4.0.

## 4. Trademark & IP Hygiene Policy

- **100% Original Naming:** All 10 playable vehicles (`Apex GT3 RS`, `Vendetta V8 GT`, `Raijin AWD-R`, `Kitsune Coupe`, `Voltara Hyper-EV`, `Ironclad 427`, `Mistral Rally RS`, `Nomad Trail X`, `Monza 68 Classic`, `Aether Concept X`) and all 8 environments (`Apex Circuit`, `Sakura Summit`, `Neon District`, `Pacific Run`, `Alpine Rush`, `Emerald Valley`, `Desert Mirage`, `Apex Drift Arena`) use original Top Racing branding with zero OEM trademarks or proprietary Forza/Gran Turismo assets.
- **External Reference Media:** Referenced YouTube/Forza URLs were used purely for visual/design analysis and were never copied, re-hosted, or redistributed.
