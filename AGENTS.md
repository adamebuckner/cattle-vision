# Grass & Grit development

- Ease of use comes before graphics. Before adding visual detail, verify that a seven-year-old can start moving, look around, and find the next action without scrolling or opening the ranch ledger.
- Grass & Grit is a family-friendly ranch simulator. Keep the ranch routines and Ranch Academy grounded in agriculture and clearly label illustrative geography and gameplay assumptions.
- Keep the game deployable as static files at a GitHub Pages project path. Use relative asset paths, retain a playable canvas fallback, and avoid paid services, credentials, and server requirements.
- Base maintenance releases on the approved release branch and open a review PR. Ask for approval before merging or deploying. Record completed changes, validation, and known issues in `DEVELOPMENT.md`.
- Protect the farm's location. Do not publish latitude or longitude, survey references, georeferencing transforms, original source imagery, or identifying file metadata. Work in local game coordinates.
- Preserve the `grass-grit-v1` storage key and existing ranch progress. Use additive save fields where possible and test with a save from the previous release. Keep Academy content and access available alongside ranch work.
- Keep play in the visible viewport. Test phone portrait and landscape with safe areas, simultaneous movement and camera drag, and no page scroll. Keep buttons short and contextual, keep management collapsible, and preserve keyboard and standard gamepad controls.
- Check WebGL and the canvas fallback. Capture actual phone-sized play and overhead screenshots when changing the play interface. Distinguish emulated checks from physical hardware tests. For terrain changes, check that actors follow the interpolated surface on slopes.
- Gate controls must work independently of herd commands. Run every directed starting-pasture transfer when changing fences, gate actions, livestock movement, or navigation. Include a manually steered trip and check the trailer clearance separately.
- Prefer shared geometry, instancing, and cached static data. Record the browser and hardware used when reporting performance.
