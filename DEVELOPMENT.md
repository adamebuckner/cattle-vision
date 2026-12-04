# Grass & Grit development

## v3.0.2 alpha

Based on the merged v3.0.1 release. This update addresses #13, #14, #16, #17, and #19.

- The chase camera checks terrain, buildings, fences, timber, and parked or hitched equipment along its path. It pulls in when blocked, lifts above the cab when pulling in would hide the vehicle, and eases out when clear. Existing camera controls and Center view still work.
- Nearby 3D signs, building colors, and door widths distinguish existing facilities. The HUD identifies nearby facilities and named destinations. Route preview still marks the actual arrival point outside the footprint.
- Ranch actions run without quiz gates. Balanced learning offers at most two optional prompts per ranch day, only while safely idle. Intensive offers up to five with a shorter cooldown. Minimal hides offers. Ranch Academy practice, scoring, explanations, and saved progress remain available.
- Menu → Tractor, horse and tools → Get unstuck finds a nearby clear pose on the same side of closed fences. It keeps the mount, cargo, and following cattle. If there is no safe local move, the game leaves the player where they are and explains why.
- Equipment, livestock, and bales use smaller proportions against the unchanged LiDAR raster. Tractor and trailer widths, hitch geometry, camera framing, and collision clearances use the same model dimensions. Map-assisted herd travel keeps a larger safety buffer. Saved positions, trailer cargo, and grazing balances stay in the same coordinate system.
- Scale audit: the elevation grid is spaced at 10 m. Treating a horizontal map unit as a meter gives the four illustrated field polygons areas of about 7.1, 9.3, 6.4, and 6.7 acres. The existing 60-acre ledger values are gameplay acreage. The update keeps those values and the field outlines. Vehicle proportions were reduced by 40% within the existing map to leave usable turning room.

### Verification

- Phone-sized Chromium WebGL at 390 × 844 and 844 × 390 showed the camera clearing a shed-side obstruction and restoring its chase distance. Tablet-sized Chromium at 820 × 1180 exercised the canvas fallback.
- Verified repeated gate and feed actions without modal interruptions, the Balanced daily cap, Minimal mode, voluntary Academy credit, nearby recovery in all four travel modes, and the recovery control through the menu.
- Passed 36 directed pasture transfers across walking, horseback, and tractor modes, a manual transfer, and a 24-group transfer. A loaded trailer entered an open gate, made a full turn, and exited with its cargo intact.
- Loaded a save created by v3.0.1 with its position, cash, horse condition, Academy progress, trailer angle, and hay intact.

Physical Safari checks remain open. Issue #18 stays in the backlog because it adds new horse-care gameplay beyond these playtest fixes.


## v3.0.1 alpha

Issues #9 and #10 are addressed together on the merged v3.0 baseline.

- Gate reach follows the entire opening, including both yellow posts and both sides. Gate and herd actions remain separate while cattle follow. An opening can always be operated when in reach, and closing waits for the player and cattle to clear it.
- The four starting gates are 60 game units wide. Main equipment roads are 44–46 units wide, and access lanes are 34. The internal and northern lanes keep clearance between fences, with room around the East ridge pond. These widths fit the existing vehicle models and local map scale. The layout remains illustrative.
- Map travel plans a route around pasture and pen fences, buildings, parked equipment, timber, ponds, and steep vehicle grades. Tap a destination to see the path and arrival point, then tap **Go**. Reopen the map to see the remaining route or stop it. Buildings and equipment have approach points outside their footprints.
- Walking, horseback, tractors, and hitched tractors use different widths and turning rates. A hitched trailer follows its own heading. Open turning areas beside trailer parking and the southeast equipment-road junction add room to maneuver. Gate and obstacle changes trigger replanning. Prolonged stalls trigger a detour attempt, and manual input clears the route immediately. Gates only open on player input.
- Herd groups form two lanes at open gates and spread inside the destination. Settling waits for all groups to clear the fence line. A save made while leading restores the herd's positions. Saved feed quantities stay intact, and hay affected by the two adjusted field edges moves inside its assigned pasture.
- LiDAR data and GitHub Pages hosting are unchanged.

### Validation

Run `python tests/herd_transfers.py` with Python Playwright and Chromium installed. Set `CHROMIUM_PATH` to use a system browser. This optional regression test drives the game through all directed starting-pasture routes in walking, riding, and tractor modes, plus a manual route and a 24-group transfer. No test dependency is needed for hosting.

- Chromium passed all 36 combinations of directed routes and travel modes, a manually steered transfer with source and destination gate closure, and a 24-group transfer. At settlement the closest groups were at least 18.9 game units apart. Tests also reopened the destination gates from inside while leading.
- Phone-sized Chromium at 390 × 844 and 844 × 390 passed touch gate and herd actions, keyboard and simulated controller input, and tap-to-drive building approaches. Tested closed and open gates, pond rejection, a hitched turn, and manual route cancellation in WebGL and the canvas fallback.
- Completed a transfer after reloading mid-drive. A save produced by v3.0 kept its position, cash, Academy credit, trailer, cargo and hay quantity. The hay affected by a widened lane remained inside its assigned pasture.
- `python tests/navigation.py` passed in portrait and landscape touch viewports. It checks the route preview, the equipment-area approach beside the feed shed, the map stop button, recovery from a stale route blocked by the shed, and manual override. Additional phone-sized WebGL and canvas checks passed for arrivals beside parked equipment, closed gates, trailer turns, and a v3.0 save.
- Physical iPhone Safari and hardware controller checks remain open. Trailer articulation and cattle spacing are game-scale motion models. Map travel reports no reachable route when the current vehicle cannot clear the available path.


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
