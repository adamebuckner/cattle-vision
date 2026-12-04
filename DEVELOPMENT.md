# Grass & Grit development

## v3.0 alpha

Development starts with ease of use, following issue #7 and the v2.9 baseline from PR #6. The release review targets the v2.9 branch. The v2.9 head, `main`, and Pages publishing settings are separate from this work.

### Completed

- Play opens in a viewport-sized 3D driving view. Portrait is usable, landscape offers a wider view, and the page stays fixed while the management drawer can scroll on its own.
- The left touch stick moves in screen directions. The right side drags the camera independently through a full turn. Holding the joystick locks its movement directions until release, so a second thumb can rotate the view without steering the tractor. Center view returns to chase mode.
- Short nearby action buttons use the existing gate, cattle, horse, feeding, and trailer routines. Gates and cattle have separate buttons, and the Academy still introduces actions where its lessons applied in v2.9.
- The minimap shows the player's position and heading. It opens into a zoomable overhead ranch map with tap-to-drive destinations. Menu sections keep management, Academy, services, tools, customization, the journal, and writing and math feedback reachable.
- The optional Morning chores introduction teaches driving and looking, then takes the player to the shed to load hay. It can be skipped or replayed. Completion is an additive field in the existing browser save.
- Keyboard movement and ranch action keys are retained. Q and R orbit the camera, V centers it, T opens the map, and Esc opens or backs out of the menu. On a standard gamepad, the left stick drives, the right stick looks, and Start/Options opens the ranch menu. The D-pad and A/✕ select and use visible buttons. Advance a week is in Manage ranch.
- The LiDAR raster, pasture collision geometry, ranch economy, and lesson content remain the v2.9 baseline. Portrait WebGL uses a wider field of view to keep the driving area readable. No new location data, third-party services, or hosting dependencies were added.

### Validation and remaining work

| Playtest | Result |
| --- | --- |
| Chromium touch emulation at 390 × 844 and 844 × 390 with software WebGL | Passed viewport sizing, no page scroll, portrait rotate hint, safe-area insets, and resizing between orientations. The joystick and camera worked together, dragging the camera repeatedly completed a 360-degree turn without turning the tractor, and releasing or canceling input stopped the assigned control. |
| Phone gameplay | Passed Morning chores through loading hay, opening the ranch menu and Academy, setting a destination from the overhead map, and using the contextual gate, cattle, horse, hitch, load, park, and unroll actions. |
| Chromium touch emulation at 820 × 1180 and 1180 × 820 | Passed tablet layout and touch movement with the canvas fallback. |
| Chromium desktop keyboard and simulated Gamepad API input | Passed movement, camera, map, menu, and fallback checks with the CDN blocked. The grazing lesson opened from the gate action and awarded progress before opening the gate. Standard gamepad axes and menu buttons passed simulation. |
| Browser save created with v2.9 | v3.0 restored cash, ranch position and heading, tractor cargo, delivered hay, horse, trailer parking, and Academy progress using the same storage key. |

Captured three screenshots from the running game for review. They show portrait Morning chores, landscape gate and cattle controls, and the expanded overhead map. For a repeat test, serve the static files locally and block the Three.js CDN to check the canvas fallback.

The v2.9 ranch map still uses locally positioned, approximate fields, roads, creeks, ponds, and timber. No approved replacement geometry was supplied for this pass. Review future geometry from approved, sanitized references after the play controls have passed family testing. Keep physical iPhone and iPad Safari, physical controller compatibility, and performance on low-cost laptops on the playtest list.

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
