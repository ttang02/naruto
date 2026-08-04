# Naruto Map Performance Foundation Design

## Goal

Stabilize the interactive Naruto world map before adding more visual realism or gameplay features. The optimized scene must preserve the villages, terrain relief, forests, territory borders, Naruto routes, labels, dossier, timeline, and existing navigation while reducing continuous GPU and CPU work.

## Delivery Order

1. Performance foundation
2. Geographic realism and map readability
3. Naruto missions, codex, and interactive events

Only the first item is implemented by this specification.

## Performance Targets

- Desktop target: 50-60 FPS during normal orbit and route playback.
- Mobile target: 30-45 FPS on a modern mid-range device.
- ECO mode target: no bloom pass, device pixel ratio capped at 1, reduced water mesh, reduced atmospheric systems.
- HD mode target: device pixel ratio capped at 1.5, optional subtle bloom, full water detail within the approved geometry budget.
- AUTO mode target: start from device capability, sample sustained frame time, and downgrade or upgrade conservatively without oscillation.
- No permanent animated effect may run when hidden, disabled, or outside its relevant quality mode.

## Quality Modes

### AUTO

- Default mode for new and returning users unless a saved explicit choice exists.
- Select an initial tier from viewport size, device pixel ratio, and coarse-pointer/mobile signals.
- Measure a rolling frame-time average after startup and during route playback.
- Downgrade after a sustained low-FPS window; upgrade only after a longer stable high-FPS window.
- Use cooldown and hysteresis so the mode does not switch repeatedly.

### HD

- Pixel ratio capped at 1.5.
- Subtle bloom available.
- Full approved water grid and reflection highlights.
- Static clouds and localized mist may remain if they do not animate continuously.
- No global decorative particle fields.

### ECO

- Pixel ratio capped at 1.
- Bloom disabled and direct renderer used.
- Lower water grid resolution and reduced shader work.
- Static atmospheric decorations reduced or hidden.
- Shadow map remains frozen after the static scene is prepared.
- CSS2D labels update at a capped cadence when the camera is idle.

## Scene Budget

- Water geometry: one mesh, maximum 80 x 80 subdivisions in HD and 48 x 48 in ECO.
- Post-processing: zero passes in ECO; one render pass plus one subtle bloom pass at most in HD.
- Permanent animated particle fields: none.
- Decorative repeated geometry: InstancedMesh or merged geometry.
- Static shadow map: rendered once unless a feature explicitly changes shadow-casting geometry.
- Render loop: all optional systems registered with enabled predicates and skipped when inactive.

## Effects Policy

### Preserve

- Water motion, Fresnel reflection, restrained sun highlight, and day/night color response.
- Naruto route movement, transformations, checkpoint pulse, and short-lived route feedback.
- Territory relief, buildings, villages, forest clusters, snow regions, mountains, and borders.
- Local mist when visually necessary for Kirigakure, preferably static or low-frequency.
- User-triggered cinematics and photo mode.

### Disable By Default Or Remove

- Drifting global clouds.
- Sakura petals, leaves, sand, snow, rain, birds, fireflies, and similar permanent ambient fields.
- Decorative cloud shadows moving over the map.
- Continuous effects that duplicate a biome already communicated through geometry and color.

### Allowed Transient Effects

- Short checkpoint burst and pulse.
- User-triggered transformation aura.
- Brief cinematic effects that fully stop and release or reuse their resources afterward.

## Water Optimization

- Keep the existing sea below land level.
- Preserve the large fog-covered plane so its outer edge is never visible.
- Reduce vertex subdivisions and expensive fragment operations before changing appearance.
- Use a small fixed set of directional wave octaves.
- Keep one Fresnel term, one broad specular term, and one restrained crest-foam term.
- Remove full-surface caustic, glitter, and cloud-reflection calculations when they do not materially improve the map-scale view.
- Update camera and time uniforms only; avoid allocations in the frame loop.

## Render Loop Architecture

- Centralize optional frame tasks in the render-loop module.
- Each task declares whether it is enabled in AUTO, HD, ECO, or only while a feature is active.
- Avoid per-frame array creation, DOM querying, geometry creation, material creation, and object cloning.
- Cap expensive HUD updates to a lower frequency than WebGL rendering.
- Pause or heavily throttle rendering when the document is hidden.
- Continue rendering while controls damp, routes play, water animates, or a cinematic is active.

## User Interface

- Replace the binary quality control with a compact `AUTO / HD / ECO` segmented control or menu.
- Persist explicit user choices in local storage.
- Display FPS and draw calls only when the performance HUD is intentionally enabled.
- Do not add another explanatory panel; quality state remains a compact utility control.

## Compatibility And Failure Handling

- If EffectComposer or UnrealBloomPass fails, use the direct renderer without blocking startup.
- If local storage is unavailable, use AUTO for the current session.
- If WebGL reports a lost context, show a concise recovery message and attempt the browser-supported restoration path.
- Respect `prefers-reduced-motion` by disabling route-adjacent decorative motion and cinematic camera drift.

## Verification

- Run all Node tests.
- Run `node --check` on every JavaScript file under `src/`.
- Load the application through the local HTTP server with no console errors.
- Verify AUTO, HD, and ECO visibly change the intended renderer settings.
- Confirm villages, buildings, terrain, forests, labels, routes, dossier, timeline, minimap, and Naruto remain functional.
- Measure FPS and renderer draw-call counts in idle orbit and route playback for each quality mode.
- Verify the document-hidden path stops unnecessary frame work.
- Verify reduced-motion mode suppresses optional motion.

## Out Of Scope

- New missions, combat systems, codex content, or achievements.
- Redrawing country polygons or changing canon geography.
- Replacing the CDN/import-map architecture with a bundler.
- Rebuilding village models.
- Introducing new textures, audio, or downloaded assets.

## Follow-Up Lots

After this specification passes its budgets:

1. Geographic realism: coastline shaping, biome transitions, terrain materials, border readability, and water-land integration.
2. Naruto features: mission objectives, codex entries, timeline events, and optional encounter scenes.
