# TOP RACING 5.0 — PROJECT APEX DYNAMICS: Phase 00 Reopened Quality Audit (`APEX_DYNAMICS_AUDIT.md`)

**Status:** `VERIFIED TECHNICALLY` (Baseline Audit & Reopened Gates)  
**New Development Branch:** `feat/apex-dynamics` (branched from `9de43b0`, rollback tag `v4.0-hyperreal-preview`)  
**Production Branch (`main`):** `dc0d61e` (rollback tag `v2.0-horizon-baseline` — **UNTOUCHED**)

---

## 1. Production vs. Preview Version Verification

Direct live HTTP inspection at the start of Phase 00 confirmed a **major version split** between what is publicly reachable on `https://topracing.cv` and what existed on the isolated preview branch:

| Component | Live Production (`https://topracing.cv`) | V4 Preview (`feat/project-hyperreal`) | V5 Target (`feat/apex-dynamics`) |
|---|---|---|---|
| **Git Commit** | `dc0d61e` (`main`) | `9de43b0` (behind Vercel Login) | Incremental commits on `feat/apex-dynamics` |
| **Meta Description / Worlds** | `"7 original circuits"` (`drift_arena` absent) | `8 original circuits` | `8 reconstructed 2D-spline worlds + open drift plazas` |
| **Cloudflare Worker `/health`** | `tracks: 7`, no `version` / `netProtocol` field | Untouched (`v2.0` live) | `version: "5.0.0-apex-dynamics"`, `physicsVersion: "v5-pacejka-world"`, `netProtocol: 5` |
| **Service Worker / Cache** | No service worker registered (HTTP cache-control `max-age=0, must-revalidate`) | No service worker | Build diagnostic footer `#build-diag-meta` added in Settings + protocol compatibility check |
| **Physics Engine** | 1D Frenet `(d, x)` track-bound ribbon + false `DRIFT 28°` | 1D Frenet `(d, x)` track-bound ribbon + 1D `slipBeta` oscillator | **Reconstructed True World-Space `(wx, wz, psi, vx, vz, yawRate)` 4-Wheel Combined-Slip Pacejka Rigid-Body Engine** |
| **Garage Vehicles (5–9)** | Procedural `BoxGeometry` placeholders | Procedural Python tube lofts (slab-sided vs `0–4`) | **Rebuilt in local Blender 5.2.3 LTS (`bmesh` Catmull-Clark SubSurf + Weighted Normals + 1024px PBR)** |

**Conclusion:** Anyone visiting `https://topracing.cv` was still experiencing the old `v2.0` (`dc0d61e`) release, AND even on the `9de43b0` preview branch, **four foundational engineering defects** directly explained every single complaint in the owner's feedback.

---

## 2. Owner Feedback Mapped Directly to Code-Level Root Causes

1. **"The physics are still bad / Driving feels artificially track-bound":**
   - `race.js` simulated vehicles in 1D Frenet track-ribbon coordinates `(d, x)` rather than world-space rigid-body coordinates `(wx, wz, psi, vx, vz, yawRate)`. Releasing steering auto-straightened cars parallel to the road; 90°/180°/360° turns and open-pad donuts were mathematically impossible.
2. **"Drifting is not working properly":**
   - `race.js` simulated drift as an artificial 1D angular offset `slipBeta` added to `atan2(dx, v)` while the car continued moving straight down `d += v * dt` with cross-track strafing `desiredDx`. There was no true combined-slip friction circle coupling longitudinal rear torque/handbrake to lateral tire saturation.
3. **"The maps do not provide suitable areas where I can enjoy drifting / Roads are not designed properly":**
   - All 8 tracks in `race.js` used `bend(d) = 1 + A*sin(k*a) + B*cos(m*a)` (`|A| < 1`), generating single-direction wobbling ovals with almost no negative curvature, no real straights, no left-right S-bend switchbacks, uniform narrow `13.6–14.8 m` width, and zero connected open asphalt drift plazas.
4. **"Not every vehicle in the garage has a sufficiently refined model":**
   - Cars `0–4` used sculpted `.raw-glb-backup/*.glb` automotive meshes, whereas cars `5–9` used uniform cross-section Python tube lofts lacking compound hood/fender curvature, recessed grilles, crisp lighting housings, and convincing automotive proportions.
5. **"Environments, lighting, camera, audio proof":**
   - Previous V4 chase camera (`FOV 62°`, high elevation) made cars look narrow/light compared to Forza Horizon 6 / GT7 low-wide framing (`~1.38 m` height, `FOV 50°`); V4 showcase video used offline synthesized WAV muxing rather than direct live browser Web Audio capture.

---

## 3. Reopened 24 Non-Negotiable Acceptance Criteria (Baseline Reset)

All previous V4 artistic sign-off claims are formally **revoked and reopened**. Every criterion below begins Phase 01 at `IN PROGRESS` / `IMPLEMENTED BUT NOT VERIFIED` and will only advance with genuine gameplay evidence and explicit owner approval for Criteria #23 and #24.
