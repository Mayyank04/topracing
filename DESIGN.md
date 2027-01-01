# Kumori Racing — Design System ("Bayside Motorsport Broadcast & Shuto Night")

## 1. Product & Visual Direction

Kumori Racing is a realistic browser-playable 3D street-circuit racing game centered on a 6-car (Player + 5 AI opponents, or up to 6-driver Cloudflare multiplayer) 3-lap Grand Prix format featuring a 2022 McLaren 765LT-class supercar across 6 metallic liveries.

- **Visual Direction:** Real-footage broadcast motorsport telemetry layered cleanly over a PBR 3D golden-hour harbor street circuit (`Bayside Street Circuit`) and night expressway (`Tokyo Expressway`). No cartoon neon blobs, zero purple/violet hues, zero eyebrow kickers, zero debug overlays.
- **Lighting & Materials:** Filmic ACES color grading (`ACESFilmicToneMapping`), custom `PMREMGenerator` HDR sky reflections, metallic clear-coat `MeshPhysicalMaterial` car paint, real directional sun shadows (`PCFSoftShadowMap`), weathered damp-sheen PBR asphalt, and restrained `UnrealBloomPass` strictly on HDR headlights, brake strips, and sun glints.

## 2. Color Tokens

| Token | Value | Role |
|---|---|---|
| `--bg-asphalt` | `#0b0e13` | Canvas ground, dark broadcast backdrop |
| `--surface-pit` | `#10151de6` | Pit-wall menu rail & classification table |
| `--surface-raised` | `#18202c` | Buttons, inputs, livery swatches |
| `--surface-active` | `#232e3f` | Hover elevation |
| `--border-line` | `#2b3647` | Single 1px hairline separation |
| `--border-strong` | `#4d5e78` | Focused/hovered controls |
| `--ink-primary` | `#f4f1ea` | Warm white telemetry text (contrast >= 14:1) |
| `--ink-muted` | `#a9b4c4` | Tinted cool-slate secondary labels (contrast >= 6.8:1) |
| `--accent-amber` | `#ff8c1a` | Papaya/sodium primary CTA, active focus ring |
| `--accent-amber-ink` | `#0b0e13` | Dark ink on amber primary CTA |
| `--accent-crimson` | `#e63329` | Redline RPM flash, off-track warning, brake indicator |
| `--accent-teal` | `#14d8b4` | Best lap delta, DRS/boost charge |
| `--accent-lime` | `#b8f230` | Start light GO & green RPM band |

## 3. Typography

Self-hosted Latin WOFF2 files in `public/fonts/`:
- **`Chakra Petch` (600, 700):** Broadcast headings, circuit titles, buttons, speed & gear numbers (`tracking >= -0.025em`).
- **`JetBrains Mono` (500, 700):** Lap times, best lap, gap deltas, room codes, RPM readouts, keyboard hints (`font-variant-numeric: tabular-nums`).
- Minimum UI text size: `12px` everywhere.

## 4. HUD & Layout Discipline

- **Main Menu:** Left-anchored pit-wall rail over full-bleed 3D starting grid showing the rigged hero supercar. Includes Circuit selector, 6-Livery metallic paint picker, `Start 3-Lap Race`, `Create Multiplayer Room`, and `Room Code + Join`.
- **In-Race Broadcast HUD:**
  - Top-left: Position (`P1 / 6`), Lap (`LAP 1 / 3`), Circuit name.
  - Top-center: Current Lap, Best Lap, and Total Race Time (`tabular-nums`).
  - Top-right: `Cam: Chase` / `Hood` toggle (`C`), Sound toggle, Music toggle, `Exit`.
  - Bottom-right: Speed (`KM/H`), large Gear badge (`1`–`7`), 16-LED RPM rev-strip, Boost bar.
- **Results Screen:** Full 6-driver race classification with Finish Time / Gap, Best Lap, **`Restart Race`**, and **`Main Menu`**.

## 5. Forbidden Anti-Patterns

- Zero purple, violet, or lavender hues.
- Zero eyebrow kickers above headings or arbitrary `01 / 02` numbering.
- Zero placeholder art, zero debug text, zero broken buttons, zero `< 12px` labels.
