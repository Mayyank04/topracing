# Top Racing — Design System ("Horizon Motorsport & Broadcast Telemetry")

## 1. Product & Visual Direction

Top Racing is a browser-playable 3D motorsport game inspired by Forza Horizon 6 (Japan) and Forza Horizon 4 (Britain). It ships with 3 Forge 3D playable vehicles (`765LT Longtail` V8 RWD, `Horizon GT-R` V6 AWD, and `Spirit RX-7` Twin-Turbo Rotary RWD), a Forge 3D street traffic commuter sedan (`traffic-sedan.glb`), 5 global seasonal circuits (`Hakone Sakura Pass`, `Frozen Horizon`, `Derwent Highlands`, `Okinawa Bayside`, and `Tokyo C1 Loop`), 4 progressive AI difficulty levels (`Clubman` to `Unbeatable`), Circuit Race & Time Trial modes, live 3D garage customization, Horizon Wristband career progression, live Skill Streaks, `[X]` Nitro Overdrive boost, and 6-driver Cloudflare multiplayer rooms.

- **Visual Direction:** Crisp motorsport command hub over sculpted 3D heightmap terrain (ridged FBM mountain peaks, slope-based granite cliffs, snow-capped Mount Fuji on Hakone, falling 3D snow on Frozen Horizon, glowing lattice Tokyo Tower and Shibuya skyline on Tokyo C1 Loop). Zero purple/violet hues, zero eyebrow kickers, zero debug overlays, zero placeholder art.
- **Lighting & Clarity:** Filmic ACES color grading (`ACESFilmicToneMapping`), seasonal `PMREMGenerator` HDR reflections, micro-aggregate normal-mapped asphalt, corrugated steel W-beam guardrails, clear corner sightlines, glowing carbon-ceramic brake discs, twin cyan+amber `[X]` Nitro afterburner flames, optional dynamic asphalt braking line, and a live 2D GPS circuit minimap.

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
| `--accent-amber` | `#ff8c1a` | Primary CTA, active tab/focus ring, Skill Chain |
| `--accent-amber-ink` | `#0b0e13` | Dark ink on amber primary CTA & active tab |
| `--accent-sky` | `#38bdf8` | Active `[X]` Nitro gauge, winter badge, slipstream |
| `--accent-crimson` | `#e63329` | Redline RPM flash, heavy braking, off-track alert |
| `--accent-teal` | `#14d8b4` | Best lap delta, standby Nitro reserve, straight line |
| `--accent-lime` | `#b8f230` | Start light GO and green RPM band |

## 3. Typography

Self-hosted Latin WOFF2 files in `public/fonts/`:
- **`Chakra Petch` (600, 700):** Headings, circuit titles, navigation tabs, buttons, speed and gear readouts (`tracking >= -0.025em`).
- **`JetBrains Mono` (500, 700):** Lap times, best laps, room codes, Wristband XP counters, Skill Chain scores, RPM/volume metrics (`font-variant-numeric: tabular-nums`).
- Minimum UI text size: `12px` everywhere.

## 4. Layout & HUD Architecture

- **Front Page Hub:** Left-anchored Horizon command panel with 4 tabs (`Race`, `Maps`, `Garage`, `Multiplayer`) over an interactive 360-degree 3D showroom of the customized car on the selected circuit. Top bar houses the `TOP RACING` brand mark, persistent Horizon Wristband badge (`Rookie` -> `Horizon Legend`), and quick `Radio`, `Sound`, and `Options` controls.
- **Options Drawer:** Dedicated panel accessible on the front page and during races for Master/Music/SFX volume sliders, 3-station Radio switcher (`Bass Arena`, `Tokyo FM`, `Pulse`, `Off`), Race Director voice toggle, Graphics Quality preset, Dynamic Braking Line, `Auto-Nitro on Full Throttle (W)`, Traction Assist, Transmission (`Auto`/`Manual`), and Speed Units (`KM/H`/`MPH`).
- **In-Race Broadcast HUD:**
  - Top-left: Position (`P1 / 6` or `TT SOLO`), Lap (`LAP 1 / 3`), Circuit and Difficulty/Mode label.
  - Top-center: Current Lap, Best Lap, Total Race Time, plus live Horizon Skill Chain pill (`CLEAN SPEED`, `DRIFT`, `SLIPSTREAM`, `NITRO OVERDRIVE`).
  - Top-right: 4-Camera switcher (`Chase` / `Far` / `Hood` / `Bumper`), Radio, Sound, Options, Exit.
  - Bottom-left: Live 176×176 GPS Circuit Minimap showing track loop, start line, street traffic markers, all rivals, and player arrow.
  - Bottom-right: 16-LED RPM rev-strip, Gear badge, Speed, Slipstream/Off-Track tags, and `[X] NITRO` bar.
