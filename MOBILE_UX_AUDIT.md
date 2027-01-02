# TOP RACING 5.2 — Mobile UX, Fullscreen & Viewport Audit (`MOBILE_UX_AUDIT.md`)

- **Status:** `VERIFIED TECHNICALLY` (Measured via Chrome CDP Mobile Viewport + Touch Emulation on `ea6914c` — emulation measurements, NOT physical hardware claims)
- **Primary Files Audited:** `public/index.html`, `public/style.css`, `public/app.js`, `public/manifest.webmanifest`
- **Baseline Screenshots:** `media/v52/baseline/baseline-mobile-hud-568x320.png`, `baseline-mobile-hud-844x390.png`, `baseline-mobile-garage-844x390.png`, `baseline-mobile-menu-390x844.png`

---

## 1. Quantitative Baseline Viewport Measurements (`ea6914c`)

| Viewport (Emulated Touch) | Fullscreen Buttons | Opaque HUD Coverage % | Central Sightline Blocked % | HUD Overlaps / Clipping Defects | Menu / Garage Dock Height % |
|---|---:|---:|---:|---|---:|
| `568×320` Landscape | **0** | **51.4%** | **17.8%** | `.hud-telemetry` (`174×175 px`) occupies >54% of viewport height; 7 bottom buttons crowd across `428 px`; `.cine-bar-top` clips `#hud-driver-tag` & top-right buttons | Menu `44.0%`, Topbar `14.9%` |
| `640×360` Landscape | **0** | **41.5%** | **8.0%** | `.hud-telemetry` (`174×175 px`) & `.hud-minimap-wrap` (`88×108 px`) sit mid-screen above touch strip | Menu `44.0%`, Topbar `13.2%` |
| `844×390` Landscape | **0** | **34.8%** | `0.0%` | **`.hud-top-left` overlaps `.hud-timing` by `27×62 px`**; `SLO-MO` label clips; Garage dock cuts across car wheels | Menu `44.0%`, Garage `44.0%` |
| `390×844` Portrait | **0** | **35.5%** | **22.4%** | `.hud-telemetry` & `.hud-minimap-wrap` float in lower-mid gameplay view; `#rivals-picker` truncates `Solo`->`S...`, `Pure`->`P...` | Menu `48.0%`, Topbar `8.3%` |

---

## 2. Specific UX & Technical Root Causes Found

1. **Missing Fullscreen & Orientation Lifecycle (Bug #3):**
   - `requestFullscreen()`, `exitFullscreen()`, `fullscreenchange`, `fullscreenerror`, and `screen.orientation.lock("landscape")` are completely absent from `public/app.js`.
   - Pressing `Esc` or tapping `Menu` (`#touch-pause`) currently exits immediately to the Main Menu (`goHome()`) instead of opening an in-race Pause Menu with Resume / Fullscreen / HUD Mode / Settings.
2. **Oversized Desktop HUD Scaled Down Onto Phones (Bugs #4 & #5):**
   - No `Minimal` / `Compact` / `Standard` HUD architecture exists (`hasCompactHudMode: false`).
   - `.hud-top-left` stacks 5 vertical rows (`113 px` tall), `.hud-telemetry` stacks an SVG tach + 16 LEDs + Speed/Gear + 2 boost bars (`175 px` tall), and `.touch-group` packs 7 buttons (`CAM`, `MENU`, `SLO-MO`, `DRIFT`, `BOOST`, `BRAKE`, `GAS`) onto one crowded row.
   - During intro countdown, `.cine-bars.active` adds a `22 px` opaque black bar directly over the top HUD controls.
3. **Viewport Height, Touch Scrolling & Customization Gaps (Bug #6):**
   - `html, body` uses `height: 100%; touch-action: none;` instead of `100dvh` (`--vvh` synced with `visualViewport`) and scoped `touch-action: none` strictly on `<canvas>`, `#hud`, and `#touch-controls`.
   - Touch buttons lack `pointercancel` cleanup, `contextmenu` long-press suppression (`-webkit-touch-callout: none`), control size/opacity sliders, HUD scale slider, steering sensitivity slider, left-handed mirror mode, and a live layout preview.
   - Settings modal (`#options-modal`) packs everything into 3 long scrolling columns rather than the 7 organized categories (`Graphics`, `Controls`, `HUD`, `Audio`, `Gameplay`, `Fullscreen`, `Accessibility`).
   - Mobile Garage dock cannot collapse into a slim handle to inspect and rotate the full 3D vehicle unobstructed.
   - `public/manifest.webmanifest` uses stale `#0b0e13` / 6-track copy and lacks PNG icons and a safe network-first versioned service worker (`public/sw.js`).

---

## 3. Target Phase 03–05 Mobile Metrics

- **Fullscreen Controls:** Visible & functional in Main Menu, Pause Menu, Settings (`Fullscreen` tab), and Compact Race HUD (with honest fallback message when unsupported, e.g. iPhone Safari).
- **Compact Mobile HUD (`default` on small mobile):** Reduce opaque HUD viewport coverage from **`51.4%` (`568×320`) / `41.5%` (`640×360`)** down to **`< 14–18%` total including touch controls (`< 9–11%` HUD telemetry alone)** with **`0%` central sightline obstruction** and **`0` overlaps** across all 8 required viewport sizes (`568×320`..`932×430` landscape & portrait).
- **Mobile Garage:** Collapsible bottom-sheet (`<= 34vh` open, `<= 42 px` collapsed) exposing **`65–88%` of the 3D Showroom vehicle**.
