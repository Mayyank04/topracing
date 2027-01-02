# TOP RACING 4.0 — Baseline Asset Quality Report (`ASSET_QUALITY_REPORT.md`)

Audit of all 3D models, procedural geometry, textures, and audio assets present at baseline `dc0d61e` (`v2.0-horizon-baseline`).

## 1. 3D Vehicle Models Inventory (10 Playable + 2 Traffic/Safety)

| Slot | Vehicle Name | Baseline Asset (`dc0d61e`) | File Size | Nodes / Meshes / Prims | Verts / Tris | Materials | Critical Defects Identified |
|---|---|---|---|---|---|---|---|
| 0 | **Apex GT3 RS** | `public/assets/models/gt3.glb` | `9.22 MB` | `1 / 1 / 1` | `12,730 / 14,979` | `1` (`<unnamed>`) | Fused black wheels colliding with procedural wheel hubs; uniform clearcoat over windows/vents; jagged pixel halo around side glass on paint tinting; floating red strip taillights; oversized 9.22 MB payload |
| 1 | **Vendetta V8 GT** | `public/assets/models/supercar.glb` | `7.28 MB` | `1 / 1 / 1` | `12,346 / 13,170` | `1` (`<unnamed>`) | Fused static wheels visible behind spokes; single-material glare on windshield and grille; oversized 7.28 MB payload |
| 2 | **Raijin AWD-R** | `public/assets/models/gtr.glb` | `7.67 MB` | `1 / 1 / 1` | `13,246 / 15,828` | `1` (`<unnamed>`) | Fused static wheels; lumpy AI surface shading on hood/doors; unseparated dark glass & rear lamps |
| 3 | **Kitsune Coupe** | `public/assets/models/jdm.glb` | `8.49 MB` | `1 / 1 / 1` | `11,830 / 14,231` | `1` (`<unnamed>`) | Fused static wheels; unseparated glass/carbon/lamps; oversized 8.49 MB payload |
| 4 | **Voltara Hyper-EV** | `public/assets/models/hypercar.glb` | `8.33 MB` | `1 / 1 / 1` | `11,994 / 13,224` | `1` (`<unnamed>`) | Fused static wheels; single uniform clearcoat over canopy & vents; oversized 8.33 MB payload |
| 5 | **Ironclad 427** | Procedural `BoxGeometry` | `0 KB` | Procedural | ~320 tris | Flat basic | **CRITICAL:** Literal boxy Lego blocks with floating curved tube above flat roof (`03-garage-car5-muscle.png`) |
| 6 | **Mistral Rally RS** | Procedural `BoxGeometry` | `0 KB` | Procedural | ~320 tris | Flat basic | **CRITICAL:** Primitive box car silhouette completely out of place next to GT3/Supercar |
| 7 | **Nomad Trail X** | Procedural `BoxGeometry` | `0 KB` | Procedural | ~320 tris | Flat basic | **CRITICAL:** Primitive stacked boxes instead of sculpted raid SUV |
| 8 | **Monza 68 Classic** | Procedural `BoxGeometry` | `0 KB` | Procedural | ~320 tris | Flat basic | **CRITICAL:** Boxy silhouette lacks classic Le Mans sweeping fenders & canopy |
| 9 | **Aether Concept X** | Procedural `BoxGeometry` | `0 KB` | Procedural | ~340 tris | Flat basic | **CRITICAL:** Grey rectangular block with slab fin (`04-garage-car9-concept.png`) |
| Traffic | Safety Truck | `safety-truck.glb` | `6.01 MB` | `1 / 1 / 1` | `4,474 / 4,590` | `1` (`<unnamed>`) | Heavy 6 MB embedded textures for low-poly background vehicle |
| Traffic | Traffic Sedan | `traffic-sedan.glb` | `7.11 MB` | `1 / 1 / 1` | `4,764 / 5,203` | `1` (`<unnamed>`) | Heavy 7.1 MB embedded textures for background traffic |

**Total baseline `public/assets/models/` footprint:** `54.11 MB` across 7 files (only 5 playable cars modeled, 5 playable cars left as `BoxGeometry`).

## 2. Environment & Foliage Assets (`public/world.js`)

- **Trees:** Conifers use 3 stacked dark `ConeGeometry` primitives (`08-normal-steer.png`); deciduous trees use sparse spheres/quads atop plain cylinders. Zero 3D limb branching, zero species-authentic crowns, zero hemisphere-bent canopy normals.
- **Road & Embankments:** `512×512` procedural asphalt shows repeating linear tone; `brakingLine` defaults to `true`, stamping large orange/red chevron arrows across the road; kerbs sit cleanly near center but off-road terrain lacks drainage verges and rock-cut walls.
- **Buildings & Props:** Flat untextured grey boxes with pyramid roofs (`08-normal-steer.png`) and bare rock icosahedrons (`baseline-live.mp4 00:06`).

## 3. UI Artwork & Mode Cards

- **Game Mode Cards:** `0` visual assets (`public/assets/cards/` does not exist). All 10 modes are plain monochrome text buttons.
- **Map Selector:** Text-only tiles with small canvas line silhouette; zero environment preview imagery.

## 4. Audio Assets (`public/assets/audio/`, 19 files, `4.31 MB`)

- **Music (3 files, `3.09 MB`):** `music.mp3`, `music-festival.mp3`, `music-tokyo.mp3` (all ~1.05 MB each).
- **Engine Loops (2 files, `226 KB`):** `engine.mp3`, `engine-gt3.mp3`. All 10 vehicles pitch-shift these two loops plus raw WebAudio sawtooth/triangle oscillators — causing distinct synthetic buzz and lacking 7 architecture-accurate engine profiles (Flat-6, TT-V8, TT-I6, Rotary, Supercharged V8, Rally ALS, V12, Hyper-EV).
- **SFX (9 files, `592 KB`):** `boost.mp3`, `crash.mp3`, `drift-screech.mp3`, `festival-crowd.mp3`, `nitro-blast.mp3`, `shift.mp3`, `takedown.mp3`, `tyre.mp3`, `wet-spray.mp3`. Missing real tunnel impulse reverb, biome ambient beds, speed-synced kerb thumps, and gravel stone chatter.
- **Voice Announcements (5 files, `407 KB`):** `voice-grid.mp3`, `voice-finallap.mp3`, `voice-overtake.mp3`, `voice-record.mp3`, `voice-win.mp3` (clean, preserved for 4.0 with `-9 dB` music ducking).
