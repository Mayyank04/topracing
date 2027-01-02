# Top Racing — Design System ("Motorsport Paddock & Pit-Wall Ledger")

## 1. Visual Direction & Anti-Slop Discipline

Top Racing replaces generic card-stack sidebars with an open full-bleed 3D motorsport paddock anchored by a single bottom architectural dock (`#menu`) and a minimal top driver telemetry rail (`#topbar`). Roughly 75% of the desktop viewport remains completely unobstructed so the 3D car, dynamic wheel/booster inspection cameras, and elevated circuits lead the experience.

- **Automotive References:** Informed by European motorsport configurators (`ferrari/DESIGN.md`, `bmw-m/DESIGN.md`) — crisp `4px` chamfered corners, `1px` structural hairline dividers separating horizontal pit-wall ledger columns, zero nested cards, zero atmospheric glow blobs, zero eyebrow kickers, zero purple/violet hues, and authentic motorsport telemetry copy.
- **Dynamic 3D Inspection:** Switching Garage categories automatically swings the 3D camera from the full-car overview to a low front-left wheel & caliper close-up (`Wheels & Brakes`), a rear exhaust & wing close-up firing a live Booster flame preview (`Boosters & Aero`), or an elevated panoramic circuit vista (`Circuits`).

## 2. Color Tokens

| Token | Value | Role |
|---|---|---|
| `--bg-asphalt` | `#0b0e13` | Canvas base, viewport edge vignette |
| `--surface-dock` | `#0b0f16ec` | Bottom paddock dock, top utility strip, HUD modules |
| `--surface-raised` | `#141c28` | Interactive triggers, swatches, inputs |
| `--surface-active` | `#1f2b3d` | Tactile hover state |
| `--border-line` | `#273446` | Single 1px architectural divider |
| `--border-strong` | `#4e637f` | Focused borders, active outlines, touch steer pad |
| `--ink-primary` | `#f4f1ea` | High-contrast telemetry & titles (>= 14:1) |
| `--ink-muted` | `#b2bece` | Secondary specification metadata (>= 7.5:1) |
| `--accent-amber` | `#ff8c1a` | Primary CTA, dock rule, driver number badge, active tab border |
| `--accent-amber-ink` | `#0b0e13` | Dark ink on amber primary CTA & number badge |
| `--accent-sky` | `#38bdf8` | Twin-N2O plasma, slipstream indicator |
| `--accent-teal` | `#14d8b4` | Hybrid ERS-K plasma, best lap delta, connected controller pill |
| `--accent-crimson` | `#e63329` | Redline RPM band, Anti-Lag accent |
| `--accent-lime` | `#b8f230` | Start light GO and green RPM band |

## 3. Typography

Self-hosted Latin WOFF2 files in `public/fonts/`:
- **`Chakra Petch` (600, 700):** Car headlines, dock tabs, button labels, speed and gear readouts.
- **`JetBrains Mono` (500, 700):** Race number plates, lap timers, room codes, tabular telemetry specs.
- Minimum UI text size: `12px` across every viewport (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`).

## 4. Layout & HUD Architecture

- **Top Telemetry Rail (`#topbar`):** Brand mark, inline editable **Driver License** (`#04` race number + custom callsign painted live onto the 3D rear plate), Wristband rank, live Xbox/DualSense controller badge, Radio, Sound, and Options.
- **Open Stage Hero (`#stage-hero`):** Borderless uppercase car headline and live telemetry line floating cleanly over the sunlit 3D scene.
- **Bottom Paddock Dock (`#menu`):** Equal `24px` margins, horizontal underline tabs (`Drive`, `Circuits`, `Garage`, `Online`), primary `Drive Now` trigger, and horizontal hairline-divided pit-wall columns below.
- **In-Race HUD:** Zero off-track warnings or penalties; custom `#Num Name` driver tag top-left, live timing + Skill Chain + pit-wall `TAKEDOWN` toast top-center, GPU-composited Cinema Letterbox bars (`26px`) during Countdown and Slow-Mo, **rotating player-up GPS radar** bottom-left, 16-LED RPM + live `DRIFT` angle tag + `[F] REFLEX` Slow-Mo bar + booster-specific gauge bottom-right, and analog touch steer pad on touch screens.
