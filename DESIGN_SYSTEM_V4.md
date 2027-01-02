# TOP RACING 4.0 — PROJECT HYPERREAL Design System (`DESIGN_SYSTEM_V4.md`)

## 1. Why the Previous Interface Needed an Artistic Reset

In `dc0d61e`, the interface suffered from three clear flaws observed on live `https://topracing.cv`:
1. All 10 game modes rendered as identical monochrome grey text rectangles (`0` artwork, `0` description, `0` mode hierarchy).
2. The Garage opened over the noisy daytime racetrack instead of a controlled automotive studio showroom with overhead specular reflections.
3. Mobile portrait clipped top-bar buttons and the `Multiplayer` tab; mobile landscape expanded the bottom dock over both the top bar and the entire 3D vehicle.

TOP RACING 4.0 replaces that layout with a coherent automotive visual identity grounded in Gran Turismo showroom restraint and motorsport chronograph typography.

---

## 2. Exploration of Three Original Automotive Design Directions

Before committing to implementation, three distinct original visual directions were evaluated across all seven product surfaces.

### Direction A — *Atelier Chronograph* (SELECTED)
- **Visual Reference Mood:** Porsche Weissach engineering atelier meets Gran Turismo 7 café/showroom restraint. Architectural obsidian slate, warm porcelain ink, brushed champagne-titanium accents, championship vermilion used strictly as an active mechanical indicator, and genuine in-engine automotive photography for every game mode card.
- **Dashboard:** Unobstructed live 3D car stage with borderless editorial vehicle title at upper left, clean perimeter top rail, and a low-profile bottom showroom strip featuring a horizontal scrollable showcase of photographic `16:10` mode cards (`public/assets/cards/<mode>.webp`) with crisp lower scrims, concise descriptions, and mode-rule tags.
- **Game Cards:** Photographic key-art cards rendered directly from the 4.0 engine (`800×500` WebP), sharp `2px` architectural corners, `1px` graphite hairline frame, subtle `2px` vertical lift and `1.03×` internal image zoom on hover/focus, vermilion active hairline, and one clear gameplay descriptor line.
- **Garage:** Dedicated dark honed-concrete 3D architectural studio stage (`studioMode = true`) with overhead linear softbox light bars casting long clean clearcoat reflections along fenders and glass, damped 360° orbit + sub-tab focus framing (Front 3/4, Side Paint, Wheel/Caliper Close-Up, Rear Aero), and a slim bottom drawer keeping `>= 70%` of the viewport open for the car.
- **Race HUD:** Peripheral chronograph instruments keeping the center `78%` of the windscreen completely open — bottom-right curved SVG tachometer arc with redline shift flash, large condensed gear block, tabular `KM/H` readout, slim boost bar; top-left position/lap/sector ledger; top-right clean track radar; contextual drift angle/multiplier toast visible strictly during genuine slides.
- **Map Selection:** Horizontal/grid visual circuit cards showing real world character (altitude, surface, distance, best lap, and silhouette map) with immediate live 3D world stage transition behind the UI.
- **Results Screen:** Editorial motorsport timing sheet with podium standings, sector/best-lap telemetry, drift/overtake breakdowns, CR/XP progression bar, and immediate Rematch / Next Event / Studio Garage actions.
- **Mobile Layout (`390×844` Portrait & `844×390` Landscape):** Dedicated compact header (scrollable utility strip with zero clipping), swipeable mode cards in portrait, ultra-slim right-hand or low-height collapsible dock in `844×390` landscape so the 3D car and topbar are never occluded, and ergonomic `>= 48×48 px` thumb touch pedals/steering with `env(safe-area-inset-*)` padding.

### Direction B — *Shuto Telemetry Nocturne* (Evaluated, Not Selected)
- **Visual Character:** High-density Japanese expressway telemetry terminal inspired by 1990s digital dashes (`#080a0f` carbon black, amber-amber `#ff9e2c` + phosphor cyan `#35d0ff`, monospaced tables everywhere).
- **Surface Mapping:** Dashboard uses split telemetry columns; Game Cards use dark wireframes + monochrome route maps; Garage uses a neon parking-deck bay; Race HUD uses horizontal stacked bar gauges; Map Selection uses highway toll-sign plates; Results use timing-tower printer columns; Mobile uses stacked numeric drawers.
- **Why Rejected:** Fits *Neon District* well, but clashes visually with daytime natural worlds (*Sakura Summit*, *Pacific Run*, *Emerald Valley*, *Alpine Rush*) and risks feeling cold or overly technical to casual players.

### Direction C — *Paddock Concours Editorial* (Evaluated, Not Selected)
- **Visual Character:** Bright warm paper-white motorsport magazine aesthetic (`#f4f1ea` newsprint cards, deep charcoal ink `#141518`, forest racing green `#1b4d3e` primary accent, serif display headings).
- **Surface Mapping:** Dashboard uses a light floating left editorial sidebar; Game Cards use framed magazine photo plates; Garage uses a white infinity cyclorama studio; Race HUD uses high-contrast frosted light pills; Map Selection uses topographic contour sheets; Results use podium press sheets; Mobile uses bottom sheets.
- **Why Rejected:** Bright white UI chrome glares aggressively over night races, tunnels, and rainstorms, reducing on-track readability during high-speed driving.

---

## 3. Winning System Specification — *Atelier Chronograph*

### 3.1 Color Tokens (WCAG 2.1 AA Verified `>= 4.5:1`)

| Token | Hex / Value | Role & Contrast |
|---|---|---|
| `--bg-obsidian` | `#0b0c0f` | Viewport vignette, deep studio ground, high-contrast ink |
| `--surface-dock` | `rgba(12, 13, 17, 0.94)` | Primary perimeter dock & top rail |
| `--surface-raised` | `#161820` | Interactive controls, inputs, drawers |
| `--surface-active` | `#212531` | Hover / active tactile fill |
| `--border-line` | `#292e3a` | `1px` architectural grid hairlines |
| `--border-strong` | `#464f63` | Active borders, form inputs, touch buttons |
| `--ink-porcelain` | `#f3f2ee` | Primary headlines, speed/gear telemetry (`17.2:1` on Obsidian) |
| `--ink-titanium` | `#a9aeb8` | Secondary labels & telemetry units (`8.1:1` on Obsidian) |
| `--accent-champagne` | `#d2be96` | Subtle automotive trim accent, class badges, unlocked records (`10.8:1` on Obsidian) |
| `--accent-vermilion` | `#ff4733` | Primary CTA background, active indicator rule, shift redline |
| `--accent-vermilion-ink` | `#0b0c0f` | Ink on Vermilion buttons (`5.8:1` WCAG AA pass) |
| `--accent-cyan` | `#52dcff` | `focus-visible` outline (`2px`), boost/EV/ghost indicators (`11.6:1`) |
| `--signal-green` | `#2ee59d` | Positive delta splits, Ready status |
| `--signal-amber` | `#ffb020` | Drift angle counter, mid-RPM warning band |

### 3.2 Typography Scale

Self-hosted SIL OFL-1.1 WOFF2 fonts in `public/fonts/`:
- **Display (`Barlow Condensed`, 600 / 700):** Hero vehicle name (`clamp(2.1rem, 4.2vw, 3.6rem)`), race gear (`2.8rem`), speed (`3.4rem` `tabular-nums`), card titles (`1.05rem`), primary launch CTA.
- **UI Body (`Space Grotesk`, 500 / 700):** Navigation tabs (`13px`), card descriptions (`12.5px`), form controls (`13px`), settings copy (`13px`). Zero meaningful UI copy below `12px`.
- **Telemetry (`JetBrains Mono`, 500 / 700):** Lap clocks, split deltas, PI class badges (`S1 845`), race number plates, room codes, `font-variant-numeric: tabular-nums`.

### 3.3 Motion & Composition Discipline

- **GPU-Only Transforms:** All card hover/selection lifts (`translateY(-2px)`), internal image zooms (`scale(1.03)`), tab transitions, and HUD drift callouts animate strictly `transform` and `opacity` (honoring `prefers-reduced-motion` and in-game `Reduced Motion` toggle).
- **Timeline Cleanup:** View transitions use managed animation controllers cancelled on tab change so zero animations run off-screen during gameplay.
- **Strict Anti-Slop Bans:** No violet/purple gradients, no floating radial glow orbs, no heavy glassmorphic frosted blobs, no fake player counts or fabricated security badges, no AI-generated text baked into card images, and no identical unillustrated text grids.
