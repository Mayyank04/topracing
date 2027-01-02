# Top Racing — Phase 00 Performance Baseline

**Measured At:** `2027-01-02T08:38:25Z`  
**Commit:** `0fd3505` (`v1.0-baseline`)  
**Harness:** `node scripts/bench-e2e.mjs --mode=baseline` (Headless Chrome CDP against local Node server)  
**Test Hardware & GPU:** Apple Silicon macOS — `ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)`  
**Viewport:** `1440×900` (desktop) & `390×844` (mobile)

---

## 1. Frame Pacing & Render Timing (Active Race, Chase Camera, Apex/Nürburgring)

| Metric | Baseline Value | Target (60 FPS Desktop) | Notes |
|---|---:|---:|---|
| Frame Samples | 180 frames | — | Warmup first 10 frames excluded |
| Average Frame Time | **16.76 ms** | ~16.7 ms | Vsync-capped 60 Hz display refresh |
| **Median (P50) Frame Time** | **16.70 ms** | <= 16.7 ms | Locked 60.0 FPS pacing |
| **P95 Frame Time** | **16.70 ms** | <= 18.0 ms | Stable steady-state pacing |
| **P99 Frame Time** | **16.80 ms** | <= 22.0 ms | Tight tail latency |
| Max Spike Observed | **33.30 ms** | <= 33.3 ms | Single 1-frame drop during initial lazy safety-truck load |

*Note:* Baseline `world.js` does not yet expose `window.__TOPRACING_STATS__` (draw calls / triangles / texture counts). That instrumentation is added in Phase 02 and reported in `PERFORMANCE_REPORT.md`.

## 2. Loading & Memory Profile

| Metric | Baseline Value |
|---|---:|
| Cold Page Load (`Page.loadEventFired`, localhost) | **178 ms** |
| Initial JS Heap (Menu) | **12.74 MB** |
| JS Heap After Race 1 | **15.25 MB** |
| JS Heap After Race 2 | **22.05 MB** |
| JS Heap After Race 3 (post-GC) | **16.33 MB** |
| Net JS Heap Growth (Race 1 -> Race 3) | **+1.08 MB** |
| Browser Console Errors | **0** |
| Network Request Failures | **0** |
| Mobile `390×844` Horizontal Overflow | **None (`scrollWidth <= innerWidth`)** |

## 3. Payload & Network Baseline

| Category | Measured Size / Rate |
|---|---:|
| Initial HTML (`public/index.html`) | 33.5 KB |
| Initial CSS (`public/style.css`) | 29.6 KB |
| Core JS (`app.js` + `world.js` + `race.js` + `audio.js`) | 258.1 KB |
| Three.js Required Vendor (`three.core`, `three.module`, `GLTFLoader`, `utils`) | 2,304.3 KB |
| Unused Vendor Deadweight (`postprocessing/*` + `shaders/*`) | **48.5 KB (to be pruned in Phase 09)** |
| Offline Standalone HTML Bundle (`Top-Racing.html`) | 3,608.0 KB |
| On-Demand GLB Models (7 total; only active car loaded at start) | 56,751.2 KB total (~7.6–9.7 MB per car) |
| On-Demand Audio Loops & Cues (19 MP3s) | 4,496.3 KB total |
| Multiplayer Server Broadcast Rate | 20 Hz compact array ticks (`p: "t"`) |
| Multiplayer Client Input Rate | <= 30 Hz throttled analog packets |
| Live Cloudflare `/health` RTT (measured via curl) | **240 ms** (`HTTP 200`) |
| Live Vercel `https://www.topracing.cv/` (`x-vercel-cache: HIT`) | `HTTP/2 200` (`33,493 B`) |

## 4. Baseline Screenshots Captured
Saved for before/after visual comparison in Phase 10:
- `01-menu-1440x900.png` — Baseline open-stage Paddock menu
- `02-garage-1440x900.png` — Baseline Garage tab
- `03-race-chase-1440x900.png` — Baseline Chase cam race on Nürburgring Brünnchen
- `04-menu-mobile-390x844.png` — Baseline mobile `390×844` menu
