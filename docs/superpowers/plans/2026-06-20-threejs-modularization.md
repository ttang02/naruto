# Three.js Modularization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split the Three.js Naruto map into native ES modules without changing its visible behaviour.

**Architecture:** `src/app.js` composes modules and starts one render loop. Each module receives explicit dependencies, returns a small public API, and registers its own active animation callback; no feature module imports another feature module's private state.

**Tech Stack:** Browser-native ES modules, Three.js r160, CSS2DRenderer, OrbitControls, GSAP 3.13, existing CSS.

## Global Constraints

- Keep the CDN import map and library versions in `index.html`.
- Preserve all current text, controls, shortcuts, effects and responsive CSS.
- Add no framework, bundler or package manager.
- Keep `main.js` only as a removed legacy entry point; `index.html` must load `src/app.js`.
- Do not use Git commit commands because this workspace is not a Git repository.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `src/app.js` | Composition root, dependency wiring and startup |
| `src/core/scene.js` | Renderer, scene, camera, controls, lights and resize |
| `src/core/loop.js` | Render loop and named animation-task scheduler |
| `src/data/world.js` | Palette, location, route and polygon data |
| `src/utils/geometry.js` | Polygon transformation and containment helpers |
| `src/world/terrain.js` | Land, shore, terrain, forests and static geographic features |
| `src/world/atmosphere.js` | Water, sky, clouds, ambient particles and day/night visuals |
| `src/world/landmarks.js` | Villages, monuments, bridges and static landmarks |
| `src/characters/naruto.js` | Naruto model and its animation API |
| `src/characters/sasuke.js` | Sasuke model and its animation API |
| `src/characters/bijuu.js` | Bijuu models, interaction targets and animation API |
| `src/features/routes.js` | Route meshes, route playback and character movement |
| `src/features/weather.js` | Local climate effects and weather animation API |
| `src/features/cinematics.js` | Transient scenes, clashes, attacks and effect toggles |
| `src/features/world-effects.js` | Ocean, war, geo mode and persistent world effects |
| `src/ui/dossier.js` | Location selection and dossier panel |
| `src/ui/hud.js` | Phase navigation, route HUD and button bindings |
| `src/ui/interactions.js` | Raycasting, labels, hover state and keyboard shortcuts |
| `src/ui/overlays.js` | Search, minimap, onboarding, performance and utility panels |

### Task 1: Establish the module runtime and deterministic helpers

**Files:**
- Create: `src/utils/geometry.js`
- Create: `src/core/loop.js`
- Modify: `index.html:20-31,156`
- Test: `tests/geometry.test.mjs`

**Interfaces:**
- Produces `expandPoly(poly, factor)`, `smoothPoly(poly, iterations)`, `naturalizePoly(poly, jitter)`, `coast(poly, jitter, iterations)`, `pointInPolygon(x, y, polygon)`.
- Produces `createLoop({ renderer, labelRenderer, scene, camera })` with `add(name, callback, { enabled })`, `setEnabled(name, enabled)`, `start()` and `stop()`.

- [ ] Write a failing `node --test` test for `expandPoly`, `smoothPoly` and `pointInPolygon`.
- [ ] Run `node --test tests/geometry.test.mjs`; expected result: import failure before the utility module exists.
- [ ] Implement the pure geometry exports in `src/utils/geometry.js`, moving the existing algorithms without changing their numeric constants.
- [ ] Implement `src/core/loop.js` so it calls enabled tasks with `{ time, delta }`, then renders with both renderers once per frame.
- [ ] Change the module entry in `index.html` from `main.js` to `src/app.js`; do not change the import map.
- [ ] Run `node --test tests/geometry.test.mjs`; expected result: all geometry tests pass.

### Task 2: Extract world data and scene bootstrap

**Files:**
- Create: `src/data/world.js`
- Create: `src/core/scene.js`
- Create: `src/app.js`
- Modify: `main.js`

**Interfaces:**
- `createScene(canvas)` returns `{ renderer, labelRenderer, scene, camera, controls, resize, dispose }`.
- `world.js` exports `PALETTE`, `LOCATIONS`, `ROUTES`, `SASUKE_ROUTES`, `POLY_MAIN`, `POLY_KUMO`, `POLY_MIZU`, `POLY_KIRI_ISLANDS`, `POLY_S_ISLAND` and territory constants.
- `app.js` calls `createScene`, creates the loop, initializes the remaining modules and starts the loop.

- [ ] Move only immutable constants and arrays from `main.js` into `src/data/world.js`; preserve export names and object shapes.
- [ ] Move renderer configuration, CSS2D renderer setup, camera, OrbitControls, lights and resize handling into `src/core/scene.js`.
- [ ] Create `src/app.js` that imports Three.js dependencies, obtains `#scene`, calls `createScene(canvas)`, and starts `createLoop`.
- [ ] Keep unextracted code in `main.js` until its corresponding module has been created; do not load it from HTML.
- [ ] Serve the root with a static server and verify browser developer tools report no module resolution error and that a blank initialized scene renders.

### Task 3: Extract static world construction

**Files:**
- Create: `src/world/terrain.js`
- Create: `src/world/landmarks.js`
- Create: `src/world/atmosphere.js`
- Modify: `src/app.js`

**Interfaces:**
- `createTerrain({ THREE, scene, palette, world })` returns `{ landGroup, isOnLand }`.
- `createLandmarks({ THREE, scene, world })` returns `{ landmarkGroup }`.
- `createAtmosphere({ THREE, scene, camera, palette })` returns `{ tick, waterMaterial }`.

- [ ] Move all terrain generation helpers and calls from `main.js` into `terrain.js`, keeping coordinates and material values identical.
- [ ] Move village, bridge, peak, landmark and showcase constructors into `landmarks.js`.
- [ ] Move water shader, sky shader, cloud, boat, bird and ambient particle constructors into `atmosphere.js`.
- [ ] Register `atmosphere.tick` through `loop.add('atmosphere', atmosphere.tick)` in `app.js`.
- [ ] Verify the initial scene contains land, water, sky, landmarks and labels at the same locations.

### Task 4: Extract characters and travel

**Files:**
- Create: `src/characters/naruto.js`
- Create: `src/characters/sasuke.js`
- Create: `src/characters/bijuu.js`
- Create: `src/features/routes.js`
- Modify: `src/app.js`

**Interfaces:**
- Character factories return `{ group, tick, setWalking, setVisible }`.
- `createRoutes({ THREE, scene, world, naruto, sasuke, onCheckpoint })` returns `{ applyPhase, play, selectRoute, tick, isAnimating }`.

- [ ] Move the Naruto construction and transformation logic into `naruto.js`; expose the group and animation methods rather than globals.
- [ ] Move Sasuke construction and the Bijuu models into their respective modules; preserve click target references.
- [ ] Move route curve creation, line/tube creation, progress calculation and traveler movement into `routes.js`.
- [ ] Wire `routes.tick`, `naruto.tick`, `sasuke.tick` and `bijuu.tick` into the loop.
- [ ] Verify phase switching redraws identical routes and route playback moves both characters as before.

### Task 5: Extract interactive effects and UI services

**Files:**
- Create: `src/features/weather.js`
- Create: `src/features/cinematics.js`
- Create: `src/features/world-effects.js`
- Create: `src/ui/dossier.js`
- Create: `src/ui/hud.js`
- Create: `src/ui/interactions.js`
- Create: `src/ui/overlays.js`
- Modify: `src/app.js`

**Interfaces:**
- `createDossier({ locations, onFlyTo })` returns `{ selectLocation, selectedId }`.
- `createHud({ routes, dossier })` returns `{ applyPhase }`.
- `createInteractions({ renderer, camera, markerTargets, selectLocation })` returns `{ tick, dispose }`.
- Every feature factory returns `{ tick, setEnabled?, dispose? }`.

- [ ] Move weather-specific meshes and ticks to `weather.js`, and register its tick only while weather is enabled.
- [ ] Move transient effects, cinematic button state and GSAP timelines to `cinematics.js`.
- [ ] Move day/night, ocean, wars, geopolitical mode and world-only tick functions to `world-effects.js`.
- [ ] Move DOM dossier rendering into `dossier.js`; UI modules must call its public `selectLocation` API.
- [ ] Move phase controls, search, minimap, labels, raycasting, buttons and shortcuts to `ui/` modules.
- [ ] Verify click selection, hover, search, keyboard controls, photo mode, minimap and all scene toggles.

### Task 6: Remove legacy coupling and verify the delivered application

**Files:**
- Delete: `main.js`
- Modify: `src/app.js`
- Modify: `index.html`
- Modify: `docs/superpowers/specs/2026-06-20-threejs-modularization-design.md`

**Interfaces:**
- `src/app.js` is the only application entry point.
- Each runtime concern is initialized through a factory and attached to the loop by name.

- [ ] Remove remaining `main.js` references and delete the file only after all its symbols have been moved.
- [ ] Ensure `app.js` contains composition only: imports, factory calls, cross-module callbacks and `loop.start()`.
- [ ] Confirm no source file imports from `main.js` and no source module uses undeclared global application state.
- [ ] Run `node --test tests/geometry.test.mjs`; expected result: pass.
- [ ] Run a static server, load the project, test core controls and check the performance HUD for rendering and draw-call output.
- [ ] Update the design document's verification section with the commands and observed browser smoke-test outcome.
