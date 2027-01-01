# Top Racing — Design System ("Horizon Motorsport & Broadcast Telemetry")

## 1. Product & Visual Direction

Top Racing is a realistic browser-playable 3D racing game featuring 2 Forge 3D vehicles (`765LT Longtail` V8 RWD and `Horizon GT-R` V6 AWD), 4 seasonal circuits (`Derwent Highlands` daylight, `Frozen Horizon` winter snow/ice, `Bayside Coast` golden sunset, and `Tokyo Expressway` night), 4 progressive AI difficulty levels (`Clubman` to `Unbeatable`), live 3D garage customization, and 6-driver Cloudflare multiplayer rooms.

- **Visual Direction:** Crisp Horizon Festival motorsport hub layered over sunlit daylight, alpine winter, golden-hour coastal, and night expressway PBR 3D circuits. Zero purple/violet hues, zero eyebrow kickers, zero debug overlays, zero placeholder art.
- **Lighting & Clarity:** Filmic ACES color grading (`ACESFilmicToneMapping`), seasonal `PMREMGenerator` HDR reflections, procedural sunlit sky clouds, ultra-low haze for 800 m+ corner sightlines, continuous biome terrain, corner chevron boards, optional dynamic asphalt braking line, and a real-time 2D GPS circuit minimap.

## 2. Color Tokens

| Token | Value | Role |
|---|---|---|
| `--bg-asphalt` | `#0b0e13` | Canvas base, dark broadcast backdrop |
| `--surface-pit` | `#0d131ce8` | Command hub, options drawer, minimap backing |
| `--surface-raised` | `#16202e` | Interactive buttons, tabs, inputs, swatches |
| `--surface-active` | `#223044` | Hover elevation |
| `--border-line` | `#2a374b` | Single 1px hairline separation |
| `--border-strong` | `#526684` | Focused or hovered controls |
| `--ink-primary` | `#f4f1ea` | High-contrast telemetry text (>= 14:1) |
| `--ink-muted` | `#b2bece` | Cool-slate secondary labels (>= 7.5:1) |
| `--accent-amber` | `#ff8c1a` | Primary CTA, active tab/focus ring |
| `--accent-amber-ink` | `#0b0e13` | Dark ink on amber primary CTA |
| `--accent-sky` | `#38bdf8` | Winter map / slipstream highlight |
| `--accent-crimson` | `#e63329` | Redline RPM flash, heavy braking, off-track alert |
| `--accent-teal` | `#14d8b4` | Best lap delta, DRS boost, straight braking line |
| `--accent-lime` | `#b8f230` | Start light GO and green RPM band |

## 3. Typography

Self-hosted Latin WOFF2 files in `public/fonts/`:
- **`Chakra Petch` (600, 700):** Headings, circuit titles, navigation tabs, buttons, speed and gear readouts (`tracking >= -0.025em`).
- **`JetBrains Mono` (500, 700):** Lap times, best laps, room codes, XP counters, RPM/volume metrics (`font-variant-numeric: tabular-nums`).
- Minimum UI text size: `12px` everywhere.

## 4. Layout & HUD Architecture

- **Front Page Hub:** Left-anchored Horizon command panel with 4 focused tabs (`Race`, `Maps`, `Garage`, `Multiplayer`) over a live 360-degree interactive 3D showroom of the customized car on the selected circuit. Top bar houses the `TOP RACING` brand mark, persistent Career Driver Level badge, and quick `Radio`, `Sound`, and `Options` controls.
- **Options Drawer:** Dedicated panel accessible on the front page and during races for Master/Music/SFX volume sliders, Radio station switcher, Race Engineer voice toggle, Graphics quality preset, Dynamic Braking Line, Traction Assist, Transmission (`Auto`/`Manual`), and Speed Units (`KM/H`/`MPH`).
- **In-Race Broadcast HUD:**
  - Top-left: Position (`P1 / 6`), Lap (`LAP 1 / 3`), Circuit and Difficulty Level badge.
  - Top-center: Current Lap, Best Lap, and Total Race Time.
  - Top-right: Camera switcher (`Chase` / `Far` / `Hood`), Radio, Sound, Options, Exit.
  - Bottom-left: Live 176x176 GPS Circuit Minimap showing track loop, start line, all rivals, and player arrow.
  - Bottom-right: 16-LED RPM rev-strip, Gear badge, Speed, Slipstream indicator, and Boost bar.
