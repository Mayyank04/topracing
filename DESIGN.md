# Top Racing 4.0 — Design System ("Atelier Chronograph")

See [DESIGN_SYSTEM_V4.md](./DESIGN_SYSTEM_V4.md) for the full 3-direction artistic evaluation across all 7 product surfaces.

## 1. Visual Direction & Craft Discipline

Top Racing 4.0 adopts the **Atelier Chronograph** visual language: a restrained Gran Turismo-inspired automotive presentation anchored around an unobstructed full-bleed 3D stage, bespoke in-engine photographic game mode cards (`public/assets/cards/*.webp`), an architectural dark showroom studio garage with linear softbox clearcoat lighting, and a peripheral motorsport chronograph HUD.

- **No Generic AI Decoration:** Zero purple/violet hues, zero floating blur orbs, zero artificial glassmorphism blobs, zero gradient text, zero eyebrow kickers, zero decorative icon spam, zero fake metrics, and zero AI-generated text inside card imagery.
- **Tactile Hierarchy:** Single `1px` architectural hairlines (`#292e3a`), explicit `2px` card hover lift and `1.03×` internal image zoom, high-contrast `2px` Electric Cyan (`#52dcff`) `focus-visible` outlines, and Vermilion (`#ff4733`) active rules with dark obsidian (`#0b0c0f`) button ink (`5.8:1` WCAG AA contrast).

## 2. Color Tokens

| Token | Value | Role |
|---|---|---|
| `--bg-obsidian` | `#0b0c0f` | Viewport vignette, studio canvas ground, dark ink on vermilion buttons |
| `--surface-dock` | `rgba(12, 13, 17, 0.94)` | Perimeter dock, top telemetry rail, compact HUD modules |
| `--surface-raised` | `#161820` | Interactive triggers, cards, inputs, drawers |
| `--surface-active` | `#212531` | Hover / active control surface |
| `--border-line` | `#292e3a` | `1px` architectural divider |
| `--border-strong` | `#464f63` | Active frames, form inputs, touch buttons |
| `--ink-porcelain` | `#f3f2ee` | Primary headlines, speed/gear telemetry (`17.2:1`) |
| `--ink-titanium` | `#a9aeb8` | Secondary specs & metadata (`8.1:1`) |
| `--accent-champagne` | `#d2be96` | Automotive trim highlights, PI class metadata, records (`10.8:1`) |
| `--accent-vermilion` | `#ff4733` | Primary CTA fill, active indicator rule, shift redline |
| `--accent-vermilion-ink` | `#0b0c0f` | High-contrast ink on Vermilion CTA (`5.8:1`) |
| `--accent-cyan` | `#52dcff` | `focus-visible` outline, EV/boost/ghost indicators |
| `--signal-green` | `#2ee59d` | Positive split deltas, Ready indicators |
| `--signal-amber` | `#ffb020` | Drift angle & chain telemetry, mid-RPM band |

## 3. Typography & Responsive Surfaces

Self-hosted SIL OFL-1.1 WOFF2 fonts (`public/fonts/`): `Barlow Condensed` (display/HUD), `Space Grotesk` (UI/descriptions), `JetBrains Mono` (`tabular-nums` clocks/splits/PI). Minimum meaningful copy `>= 12px`. Intentional layouts tested across `1440×900`, `1280×800`, `768×1024`, `390×844` (portrait), and `844×390` (mobile landscape with low-profile dock preserving both top bar and 3D stage).
