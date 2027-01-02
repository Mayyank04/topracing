# TOP RACING 4.0 — Cross-Platform Input & Controller Compatibility Report (`CONTROLLER_REPORT.md`)

**Branch:** `feat/project-hyperreal`  
**Verification Method:** Automated W3C Gamepad API emulation + Chrome CDP touch/keyboard testing (`scripts/bench-endurance.mjs`, `test.js`)

---

## 1. Supported Input Modalities

### A. Keyboard Controls (Desktop macOS / Windows / Linux)
- **Throttle:** `W` or `ArrowUp` (strictly aliased to bit `1`; pressing both simultaneously NEVER double-accelerates — verified by unit test in `test.js`).
- **Brake / Reverse:** `S` or `ArrowDown` (bit `2`; engages Reverse cleanly at rest and shifts back to Gear 1 on throttle).
- **Steering:** `A`/`D` or `ArrowLeft`/`ArrowRight` (speed-sensitive steering response).
- **Handbrake / Drift Initiation:** `Space` (bit `32`; initiates progressive rear-wheel slip `slipBeta`).
- **Boost:** `X`, `ShiftLeft`, or `ShiftRight` (bit `16`; disabled automatically in Pure Time Trial or when Boost rule is toggled Off).
- **Camera Cycle:** `C` or `V` (cycles 7 driving cameras: Chase, Close, Far, Hood, Bumper, Cockpit, Cinematic).
- **Manual Shifting:** `E` (Shift Up) / `Q` (Shift Down) when Manual transmission is enabled.
- **Manual Recovery:** `R` (bit `64`; recovers car to road center cleanly without forced off-road auto-reset).
- **Solo Reflex Slow-Mo:** `F` (solo modes only; strictly disabled in online multiplayer).
- **Photo Mode:** `P` (solo only; locked in active multiplayer).
- **Skip Race Intro:** `Space` or `Enter` (or on-screen `Skip Intro` button during countdown).
- **Focus & Tab-Switch Safety:** `window.onblur` and `document.visibilitychange` immediately clear all held inputs (`clearAllInputs()`) to eliminate stuck throttle/steering.
- **Full Remapping:** All primary driving actions can be rebound in Settings (`topracing_binds_v1`) with one-click reset to defaults.

### B. W3C Standard Gamepad API (Xbox / DualSense / DualShock / Generic USB & Bluetooth)
Tested via live W3C Gamepad emulation inside `scripts/bench-endurance.mjs`:

| Capability | Binding | Verification Result |
|---|---|---|
| Controller detection & badge | `gamepadconnected` + `pad.id` match | **PASS** — Displays `XBOX PAD`, `DUALSENSE`, or `GAMEPAD` pill (`pillConnected: "XBOX PAD"`) |
| Analogue steering deadzone & curve | Left Stick `axes[0]`, configurable deadzone `0.02–0.25` (default `0.07`), `^1.35` progressive response curve | **PASS** — Sub-deadzone stick `0.03` filtered cleanly; `0.45` steers smoothly |
| Analogue throttle & brake | `RT` (`buttons[7].value`) / `LT` (`buttons[6].value`) | **PASS** — Accelerated cleanly to `116 km/h` on `RT = 0.92` |
| Boost & Handbrake | `A`/`X` (`buttons[0]`/`[2]`) Boost; `B` (`buttons[1]`) Handbrake | **PASS** |
| Camera cycle | `Y` / Triangle (`buttons[3]`) | **PASS** — Cycled `Cam: Chase` → `Cam: Close` |
| Manual paddle shifts | `RB`/`R1` (`buttons[5]`) Up, `LB`/`L1` (`buttons[4]`) Down | **PASS** — Shifted cleanly to Gear `3` |
| Menu D-pad / Stick navigation | D-pad (`buttons[12..15]`) + Left Stick, `A` confirm, `B` back | **PASS** — Focused interactive `BUTTON` cleanly |
| Dual-rumble haptics | `pad.vibrationActuator.playEffect("dual-rumble", ...)` gated by Settings toggle | **PASS** — Guarded safely with `try/catch` and `90 ms` cooldown |
| Mid-race disconnect safety | `gamepaddisconnected` during active solo race | **PASS** — Automatically opens Pause/Settings (`autoPausedOnDisconnect: true`) |

### C. Mobile & Tablet Touch Controls (`390×844` Portrait & `844×390` Landscape)
- **4 Touch Steering Modes** selectable in Settings:
  1. **Analog Slide Pad** (`#touch-steer-pad` with pointer capture and deadzone centering)
  2. **Left/Right Directional Buttons** (`#touch-steer-btns`, `68×68 px`)
  3. **Virtual Steering Wheel** (`#touch-steer-wheel`, rotational touch tracking)
  4. **Device Tilt (Gyroscope)** (`deviceorientation` with iOS `requestPermission()` prompt)
- **Ergonomics & Safe-Area Support:**
  - All primary touch buttons meet `>= 44×44 px` touch targets (`52–78 px × 46–68 px` on gas/brake/drift/boost/cam/menu).
  - Respects `env(safe-area-inset-top/right/bottom/left)` and user-adjustable `Touch Offset` (`0–40 px`).
  - Landscape `844×390` verified with zero top-bar collision, zero horizontal scroll overflow, and `60.0 FPS` under `4×` CPU throttling.

---

## 2. Explicit Platform Scope & Honesty Note

- **Browser-Native Cross-Platform Delivery:** Top Racing 4.0 runs directly in standards-compliant WebGL2 browsers across **macOS, Windows, Linux, iOS, Android, and Xbox/PlayStation Chromium-based web browsers** via the W3C Gamepad API and Pointer Events API.
- **What was NOT tested or built:** This project does NOT compile native console SDK binaries (Xbox GDK / PlayStation PS5 SDK) or native App Store / Play Store wrappers, and physical Bluetooth Xbox Series / DualSense hardware controllers and physical iPhone/Android devices were not connected to this headless macOS test host. All gamepad behavior above was verified using real browser W3C Gamepad API object injection (`navigator.getGamepads` + DOM events) in headless Chrome.
