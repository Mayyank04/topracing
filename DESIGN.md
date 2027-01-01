# Kumori Racing — Design System ("Shuto Night Telemetry")

## 1. Product & Domain Identity

Kumori Racing is a browser-playable 3D arcade street racing game built around nocturnal Tokyo metropolitan expressways and technical night mountain circuits. Players race solo against AI rivals or host 4-driver real-time multiplayer rooms over Cloudflare Durable Objects.

- **Visual Direction:** Shuto Night Telemetry. Dark wet asphalt grounds, sodium-vapor highway amber, brake crimson, and instrument-cluster typography inspired by late-night Wangan pit telemetry.
- **Surface Mode:** Experience + Operate. The full-bleed 3D WebGL track and hero car carry the viewport while an asymmetric left pit-wall control rail keeps race setup, car specs, and room controls scannable and direct.

## 2. Color Tokens

Zero violet, purple, or lavender anywhere in CSS or 3D scene shaders.

| Token | Value | Role |
|---|---|---|
| `--bg-asphalt` | `#0b0e13` | Canvas backdrop, wet night ground |
| `--surface-pit` | `#121720eb` | Pit-wall control rail & lobby overlay |
| `--surface-raised` | `#1a212d` | Interactive buttons, inputs, car spec tiles |
| `--surface-active` | `#232d3d` | Selected circuit/car and hover elevation |
| `--border-line` | `#2a3444` | Single 1px hairline separation (never paired with soft shadows) |
| `--border-strong` | `#44536b` | Focused/hovered non-primary controls |
| `--ink-primary` | `#f3f1ec` | Headlight warm white (contrast >= 14:1 on `#0b0e13`) |
| `--ink-muted` | `#a5b0c0` | Tinted cool-slate secondary copy (contrast >= 6.5:1) |
| `--accent-amber` | `#ff9e2c` | Sodium-vapor primary CTA, focus ring, selected highlights |
| `--accent-amber-ink` | `#0b0e13` | Ink on amber CTA (>= 9.5:1 contrast) |
| `--accent-crimson` | `#ff3b30` | Warnings, brake lamps, off-track alerts, Driver 1 livery |
| `--accent-teal` | `#2ce6c8` | Boost / ERS gauge, EV indicator, Driver 3 livery |
| `--accent-lime` | `#c8f53b` | GO start light & fastest split |

### Driver Livery Palette
1. Driver 1: `#ff3b30` (Crimson)
2. Driver 2: `#ff9e2c` (Sodium Amber)
3. Driver 3: `#2ce6c8` (Signal Teal)
4. Driver 4: `#f3f1ec` (Championship Ivory)

## 3. Typography

Self-hosted WOFF2 typefaces in `public/fonts/` with zero external runtime dependency:

- **Display & UI Sans (`Chakra Petch`, weights 600, 700):** Geometric motorsport silhouette for main title, section headings, controls, and HUD speedometer.
  - Display tracking floor: `-0.025em` (never tighter than `-0.04em`).
  - Minimum readable UI font size: `12px` (never `< 12px`).
- **Telemetry Monospace (`JetBrains Mono`, weights 500, 700):** Exclusively for numeric measurements, speeds, lap timers, gear indicators, room codes, and keyboard legends.
  - Always uses `font-variant-numeric: tabular-nums`.

## 4. Layout & Responsive Grid

- **Desktop (`1440×900`, `1280×800`):** Full-viewport 3D WebGL scene with left-anchored pit-wall rail (`width: min(396px, 90vw)`), balanced vertical spacing, top bar with crisp geometric SVG mark + Sound toggle, and bottom telemetry control legend.
- **Tablet (`768×1024`):** Left-anchored rail with generous viewport breathing room for the 3D hero car on the right/center.
- **Mobile (`390×844`, `360×800`):** Bottom-anchored scrollable pit-wall dock over the upper 3D preview viewport; compact single-column actions with full-width tap targets (`>= 44px`).
- **In-Race HUD:** Clear corner anchors — Position & Lap top-left, tabular race clock top-center, Exit top-right, countdown/status center, Speed/Gear/RPM/Boost bottom-right, and touch controls on coarse pointers.

## 5. Component & Interaction Rules

- **Interactive States:** Every button, selector, checkbox toggle, and input defines explicit `:hover`, `:active`, `:focus-visible` (`outline: 2px solid var(--accent-amber); outline-offset: 2px`), and `:disabled` states.
- **Browser Surfaces:** Custom `::selection` (amber highlight, dark ink), `caret-color: var(--accent-amber)`, and dark asphalt custom scrollbars.
- **Elevation:** Single declaration (`1px solid var(--border-line)`), never combining thin borders with wide blur shadows.
- **Accessibility:** Semantic landmarks (`<header>`, `<main>`, `<section>`, `<footer>`), explicit labels for inputs, `aria-pressed` on selectors/toggles, `role="status"` + `aria-live="polite"` for connection and room errors.

## 6. Anti-Patterns (Strictly Forbidden)

- No purple, violet, or lavender hues anywhere.
- No eyebrow/kicker tags above headings and no decorative `01 / 02` numbering.
- No gradient text, floating glow orbs, or decorative glassmorphism blur halos.
- No emoji or Unicode icons substituting for drawn geometric SVG icons.
- No text smaller than `12px` for meaningful labels or footer hints.
- No fabricated metrics, testimonials, or ungrounded claims.
