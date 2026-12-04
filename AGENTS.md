# Grass & Grit development

- Grass & Grit is a family-friendly ranch simulator. Keep the ranch routines and Ranch Academy grounded in agriculture and clearly label illustrative geography and gameplay assumptions.
- Keep the game deployable as static files at a GitHub Pages project path. Use relative asset paths, retain a playable canvas fallback, and avoid paid services, credentials, and server requirements.
- Work on a branch and open a pull request for review before merging into `main`. Record completed changes, validation, and known issues in `DEVELOPMENT.md`.
- Protect the farm's location. Do not publish latitude or longitude, survey references, georeferencing transforms, original source imagery, or identifying file metadata. Work in local game coordinates.
- Preserve the `grass-grit-v1` storage key and existing ranch progress. Use additive save fields where possible and test with a save from the previous release. Keep Academy content and access available alongside ranch work.
- Verify keyboard, touch, and any affected controller actions. Check both WebGL and the canvas fallback. For terrain changes, sample elevation between DEM vertices and test the player, tractor, horse, trailer, and cattle on slopes.
- Prefer shared geometry, instancing, and cached static data. Record the browser and hardware used when reporting performance.
