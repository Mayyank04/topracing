# TOP RACING 5.0 — Individual Garage Vehicle Quality Audit (`VEHICLE_QUALITY_AUDIT.md`)

**Status:** `VERIFIED TECHNICALLY` (Honest Pre-Rebuild Audit of All 10 Selectable Vehicles)

---

## 1. Per-Vehicle Honest Visual Audit (`9de43b0` Baseline)

| Slot | Vehicle Name | Class | Source in V4 (`9de43b0`) | Honest Critique | V5 Action (Phase 05 — Local Blender 5.2.3 LTS) |
|---:|---|---|---|---|---|
| 0 | **Apex GT3 RS** | GT3 Race Car | `.raw-glb-backup/gt3.glb` + Python cleanup | Strong silhouette, clean arches, crisp taillights/DRLs, textured vents | Refine normals, flush wheel-well fit & material separation in Blender 5.2.3; 8-angle studio sheet |
| 1 | **Vendetta V8 GT** | European Supercar | `.raw-glb-backup/supercar.glb` + Python cleanup | Good sculpted mid-engine silhouette & glasshouse | Refine front diffuser/headlamp polish & normals in Blender 5.2.3; 8-angle sheet |
| 2 | **Raijin AWD-R** | Japanese Tuner | `.raw-glb-backup/gtr.glb` + Python cleanup | Recognizable coupe proportions; rear fascia clean | Refine normals, wheel-arch fit & diffuser detail in Blender 5.2.3; 8-angle sheet |
| 3 | **Kitsune Coupe** | Lightweight Sports | `.raw-glb-backup/jdm.glb` + Python cleanup | Clean curved coupe silhouette & pop-up/integrated lamp line | Refine normals & material separation in Blender 5.2.3; 8-angle sheet |
| 4 | **Voltara Hyper-EV** | Electric Hypercar | `.raw-glb-backup/hypercar.glb` + Python cleanup | Dramatic aero sidepods & greenhouse | Refine aero tunnel shading & crisp LED blade detail in Blender 5.2.3; 8-angle sheet |
| 5 | **Ironclad 427** | American Muscle | Python uniform tube loft (`build-automotive-dna.py`) | **REJECTED FOR V5:** Slab-sided longitudinal profile, blocky front grille/bumper box, flat greenhouse crease compared to `0–4` | **Full Blender 5.2.3 LTS rebuild:** Catmull-Clark SubSurf (`levels=2`), flared sculpted haunches, recessed honeycomb grille + twin quad-round headlamps, hood power-dome blower intake, recessed door/hood shutlines, 3D interior & 1024px baked AO/grille PBR texture |
| 6 | **Mistral Rally RS** | Rally Hatchback | Python uniform tube loft | **REJECTED FOR V5:** Overly boxy hatch block, crude rally light bar, lacks widebody box-fender sculpting | **Full Blender 5.2.3 LTS rebuild:** Widebody WRC box-arch flares, sculpted roof scoop, recessed multi-lens rally pod, rear hatch wing, mudflap skirts, 3D roll-caged interior & 1024px PBR texture |
| 7 | **Nomad Trail X** | Off-Road Raid SUV | Python uniform tube loft | **REJECTED FOR V5:** Flat upright prism sides, overly simple bumper & roof rack | **Full Blender 5.2.3 LTS rebuild:** Sculpted beveled off-road hood & flared composite wheel arches, skid-plate front bullbar, recessed LED light bar, spare-tyre rear mount, 3D interior & 1024px PBR texture |
| 8 | **Monza 68 Classic** | Classic V12 GT | Python uniform tube loft | **REJECTED FOR V5:** Flat-edged nose/tail lacking sensual 1960s Italian coke-bottle fender curves | **Full Blender 5.2.3 LTS rebuild:** Sculpted double-bubble roof & sweeping curved front/rear fenders (Catmull-Clark SubSurf), recessed oval chrome-rimmed intake, round classic headlamps, quad chrome exhausts, 3D leather/wood-rim cockpit & 1024px PBR texture |
| 9 | **Aether Concept X** | Experimental Concept | Python uniform tube loft | **REJECTED FOR V5:** Overly flat rectangular rear flanks and simple light strip despite improved dorsal buttresses | **Full Blender 5.2.3 LTS rebuild:** Tear-drop fighter-jet canopy, sculpted floating aero buttresses, sculpted venturi side tunnels, razor LED light signatures, multi-blade diffuser, 3D cockpit & 1024px PBR texture |

---

## 2. Fail-Closed Asset Loading Policy (Criterion #11)

In V4 `public/world.js`, `mountBodyMesh()` fell back silently to `buildArchetypeBody()` (`BoxGeometry` cars) whenever a `.glb` had not yet loaded or failed to fetch. In V5:
- **Zero silent primitive car substitution:** `mountBodyMesh()` shows a clean loading badge while streaming a `.glb` and surfaces an explicit error banner if any vehicle asset fails to load.
- **Every single one of the 10 cars** receives an individual 8-angle studio sheet + cockpit + in-race verification documented in `VEHICLE_ACCEPTANCE_MATRIX.md`.
