# Three.js Modularization Design

## Goal

Replace the single `main.js` application file with native ES modules while preserving the existing visual experience, interactions, keyboard shortcuts, data, and CDN dependency model.

## Scope

- Keep `index.html`, its import map, and the existing Three.js and GSAP versions.
- Replace the `main.js` script entry point with `src/app.js`.
- Move code into modules with one clear responsibility.
- Preserve the current styles and all user-facing behaviour.
- Keep the refactor dependency-free: no bundler, package manager, framework, or asset pipeline is introduced in this change.

## Target Structure

```
src/
  app.js                         Application composition and startup
  core/
    scene.js                     Renderer, scene, camera, lights, controls, resize
    loop.js                      Animation-loop task registry and rendering
  data/
    locations.js                 Locations, routes, territory and world constants
  world/
    terrain.js                   Land, shore, terrain and geographic decoration
    landmarks.js                 Villages, monuments and other static landmarks
    atmosphere.js                Water, sky, clouds, ambient particle systems
  characters/
    naruto.js                    Naruto model and animation state
    sasuke.js                    Sasuke model and animation state
    bijuu.js                     Bijuu creation, interaction and animation
  features/
    routes.js                    Route creation, progress and character travel
    weather.js                   Rain, mist, lightning and local climate effects
    cinematics.js                Optional scenes and transient visual effects
    world-effects.js             Day/night, ocean, war, and geopolitical effects
  ui/
    hud.js                       HUD state and phase controls
    dossier.js                   Location selection and dossier rendering
    interactions.js              Raycasting, hover labels and keyboard shortcuts
    overlays.js                  Search, minimap, onboarding and utility overlays
  utils/
    dom.js                       DOM lookup and small DOM helpers
    geometry.js                  Polygon and geometry helper functions
```

## Architecture

`app.js` imports the external ES modules and builds a shared browser context. During this compatibility pass, it then loads ordered classic-script chunks so the existing top-level lexical state remains intact while the monolith is separated safely. Each chunk has a focused responsibility and can be migrated to explicit ES-module APIs independently.

Feature modules receive only the context they need and return a small API. They do not reach into the DOM or another feature module's private state. UI modules render data and invoke public feature APIs.

The render loop owns `requestAnimationFrame`, render calls, and task scheduling. Feature tasks can be enabled or disabled so inactive cinematic systems do not perform unnecessary frame work.

## Behavioural Compatibility

- Preserve all current locations, routes, terrain, effects, scenes and labels.
- Preserve controls: orbit, zoom, click selection, search and keyboard shortcuts.
- Preserve responsive CSS and the reduced-motion rule.
- Preserve the CDN failure message for unavailable Three.js modules.
- Do not alter Naruto content, copy, visual direction, or interaction semantics.

## Verification

- Load the project from a local static server and confirm that the modular entry point is served.
- Run `node --test tests/bootstrap.test.mjs` to assert that `index.html` starts `src/app.js` rather than `main.js`.
- Run `node --check` on every file under `src/` to validate JavaScript syntax.
- Confirm the initial scene renders and that resize, orbit and click selection work.
- Confirm phase switching, route playback, search and key shortcuts retain their behavior.
- Use the existing performance HUD to compare frame rate and draw-call data before and after the refactor.
- Add lightweight pure-function tests only where extraction creates deterministic utilities; browser behavior remains manually smoke-tested because the project has no current test runner.

## Deferred Work

- Vite or another build tool.
- Downloadable/local copies of CDN dependencies.
- A comprehensive automated browser test suite.
- Visual redesign or feature changes.
