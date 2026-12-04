# Grass & Grit development

## v2.9 alpha

The game remains a static GitHub Pages project. Run `python -m http.server 8000` from the repository and open `http://localhost:8000/`. WebGL loads the existing pinned Three.js module. The overhead map and canvas driving view support play if WebGL is unavailable.

### Completed

| v2.8 finding | v2.9 change |
| --- | --- |
| Rendered terrain used a coarser, offset grid and actors sampled a different surface. Long fence rails and creek boxes could cross the ground. | The 3D mesh uses the supplied 10 m LiDAR raster at its original sample spacing and relative height. Objects use the same triangle interpolation. Fence rails follow shorter terrain intervals and the creek uses a subdivided ribbon. Tractor and trailer models account for front-to-back and side-to-side slope. |
| Grass samples outside field boundaries piled up at one point. Timber had uniform profiles. | Grass instances stay inside the field polygon and vary in height. Slope and creek-side shading show the contours. Trees vary by size with shared trunk and canopy geometry. |
| Every gate operation regenerated static terrain and scenery. Herd models and loaded hay sent many individual meshes to the renderer. | Gates animate in place. Static scenery and the moving cow and calf models use instanced meshes. Cargo meshes are reused. The renderer caps pixel density and limits draw frequency on high-density or low-core devices. |
| Camera followed raw heading and could pass through hills. | Steering eases in and out. The camera interpolates the shortest turn across the compass wrap and maintains clearance above the terrain. |
| E could perform unrelated tasks when trying to operate a gate. | E opens or closes the nearby pasture gate. G retains cattle calling and settling. Interact remains available on screen and the controller. |
| Horse condition could force a dismount without putting the rider on foot. | F and the on-screen mount control share the same dismount path as the condition check. The horse and parked tractor remain at their respective locations. |
| Hitching could work from anywhere in the shed area and parking teleported the trailer to its original spot. | H checks rear alignment and offers an approach point. Unhitching beside the shed saves the trailer position and heading. Existing hay returns to storage under the same rules. |
| Hay runs could stay active after stopping, and hay could appear beyond a polygon fence. | U finds an in-pasture route, spreads hay along actual travel, and stops when stalled. Remaining hay stays loaded. Bale placement uses the active implement offset, and ring hay has a visible ring in WebGL. |
| Player feedback posted to a Netlify endpoint and could not award writing progress on GitHub Pages. | Feedback now saves locally after the existing math and writing exercise. Players can copy feedback to share it. Static hosting instructions describe GitHub Pages. |

The existing save key, layout revision, herd management, feeding calculations, and Academy curriculum are retained. Trailer parking and forward hay trails use additive fields. Existing bales, trails, and trailer saves still have display defaults.

### Validation

Chromium with software WebGL passed the desktop regression checks for terrain grounding, a complete turn, E/G, horse controls, trailer alignment and hay accounting. The gate scene reported 61 WebGL draw calls with the tested herd and camera position. This is a scene measurement from the development environment. A Chromium touch viewport at 820 × 1180 passed the canvas fallback check with the CDN blocked. A browser save created from v2.8 reopened in v2.9 with cash, Academy credit, the horse, the hitched trailer, cargo, and legacy hay intact.

Manual release checks follow.

- Run a fresh ranch, verify the starting herd and acres, and open Ranch Academy.
- At an occupied pasture gate, press E and G. Lead the herd into a pasture and press G once the herd is inside. E closes the gate after the herd clears it.
- Call a horse with C, mount and dismount with F, and return to the parked tractor.
- Use H from the shed area to line up behind the trailer, hitch, then press L to load. Park beside the shed and verify the hay returned to storage and the parked trailer location survives a reload.
- Unroll a loaded bale with U inside a pasture. Check the hay trail, bale inventory, and recovery after leaving the pasture mid-run. Check bale ring mode separately.
- In 3D, drive a full turn, switch cameras, and operate a gate. Check that cattle, vehicles, horse, and on-foot player follow ground height.
- Run the canvas fallback by blocking the Three.js CDN. Verify the driving view and touch controls.

### Open issues and roadmap

- Confirm performance and touch ergonomics on physical iPads with Safari and on inexpensive laptops with integrated graphics. Tune draw distance and renderer quality using those measurements.
- The creek, ponds, property layout, and forestry remain illustrative. The LiDAR samples provide elevation only. Terrain outside the raster clamps to its edge. Water, timber, and the trailer do not have full collision or rigid-body physics. The canvas driving fallback remains a simplified flat view.
- Future releases can add grade-aware driving, more realistic stock handling, year-round forage and water lessons, and accessible controller and touch controls. Any future terrain assets need a review for location metadata before publication.
