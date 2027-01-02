# Top Racing — Design System ("Horizon Motorsport Editorial")

## 1. Visual Direction & Craft Discipline

Top Racing uses an intentional motorsport-editorial interface built around an unobstructed full-bleed 3D stage. Rather than stacking generic rounded SaaS cards or translucent glass panels over the vehicle, the interface anchors a crisp top telemetry bar (`#topbar`) and a sharp architectural pit-wall dock (`#menu`) at the viewport perimeter so the 3D vehicle, dynamic inspection cameras, and 7 original worlds carry the screen.

- **No Generic AI Decoration:** Zero purple/violet hues, zero floating blur orbs, zero nested cards, zero gradient text, zero eyebrow kickers above headings, zero decorative icon spam, zero fake user metrics.
- **Tactile Hierarchy:** Single `1px` architectural hairlines separate pit-wall ledger columns (`#2D323E`). Interactive states use explicit hover lift, `2px` focus-visible outlines in Electric Cyan (`#55DFFF`), and Vermilion (`#FF4938`) active rules.

## 2. Color Tokens

| Token | Value | Role |
|---|---|---|
| `--bg-obsidian` | `#101114` | Primary canvas base, viewport edge vignette, dark ink on bright buttons |
| `--surface-dock` | `#101114ee` | Bottom pit-wall dock, top utility strip, compact HUD readouts |
| `--surface-raised` | `#17191f` | Interactive triggers, inputs, swatches, modals |
| `--surface-active` | `#222630` | Tactile hover / pressed control surface |
| `--border-line` | `#2d323e` | Single `1px` architectural divider |
| `--border-strong` | `#4a5264` | Input borders, active borders, touch controls |
| `--ink-porcelain` | `#f4f4f2` | Primary titles, speed/gear telemetry (>= 16:1 on Obsidian) |
| `--ink-titanium` | `#a7abb3` | Secondary specs & metadata (>= 7.5:1 on Obsidian) |
| `--accent-vermilion` | `#ff4938` | Primary CTA, dock accent rule, active tab underline, redline & records |
| `--accent-cyan` | `#55dfff` | Focus-visible ring, EV/boost/ghost telemetry, checkpoint gates, gamepad pill |
| `--signal-green` | `#2ee59d` | Positive delta splits, Ready badges, green RPM band |
| `--signal-amber` | `#ffb020` | Mid RPM shift band, drift score & rally warnings |

## 3. Typography

Self-hosted SIL OFL-1.1 WOFF2 typefaces bundled in `public/fonts/`:
- **`Barlow Condensed` (600, 700):** Editorial car/circuit headlines, speed and gear readouts, section titles, primary CTAs.
- **`Space Grotesk` (500, 700):** Navigation tabs, settings labels, mode descriptions, readable UI copy.
- **`JetBrains Mono` (500, 700):** Tabular lap timers, checkpoint splits, PI ratings, race numbers, room codes.
- Adjustable UI scale via `--ui-scale` (`0.92`, `1.0`, `1.14`) in Accessibility settings; minimum meaningful text `12px` across all viewports (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`).

## 4. Architecture & Accessibility

- **Main Menu & Dock:** Top rail (Brand, validated Driver License `#num` + `name`, Level/Credits/Wristband badge, 1-click Free Roam, Radio, Sound, Photo Mode, Settings) + Bottom Pit-Wall Dock (`Play`, `Career`, `Garage`, `Maps`, `Online`, `Profile`) + Primary Launch CTA.
- **Interactive 3D Garage:** Live 360° orbit + automatic detail camera focus, preview-before-apply with live stat delta bars (`Speed`, `Accel`, `Grip`, `Off-Road`, `Braking`, `PI`), Apply/Revert controls, and 3 named saved build slots (`A / B / C`).
- **Minimal Racing HUD:** Corner-anchored telemetry keeping >75% of the central road clear, plus optional reduced motion, camera shake slider, HUD toggles, color-independent shape/text indicators, remappable bindings, mobile multi-mode touch controls with safe-area insets, and W3C Gamepad menu navigation.
