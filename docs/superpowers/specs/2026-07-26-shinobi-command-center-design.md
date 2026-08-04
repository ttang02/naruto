# Shinobi Command Center And Missions Design

**Date:** 2026-07-26
**Status:** Approved

## Context

The map already contains route playback, Naruto and Sasuke actors, village dossiers, quality profiles, a Bijuu quest, an encyclopedia, geopolitical overlays, guided tours, capture tools, and several cinematic scenes. The next constraint is not missing capability but fragmented access: the current source creates 33 actions or buttons, many with absolute fixed positions. These controls compete with the phase navigation, village dossier, journey panel, minimap, and mobile viewport.

The current feature files are also broad: `routes-and-ui.js` owns route controls, audio, capture, search, onboarding, weather UI, tours, recording, quests, and quality; `world-effects.js` owns cinematic scenes, tools, encyclopedia, landmarks, and ocean extras. Several expensive scene resources are constructed during startup even when their controls are never used.

## Goals

1. Replace secondary floating controls with one responsive Shinobi Command Center.
2. Preserve every useful existing feature while making support and active state explicit.
3. Add persistent narrative missions that reuse existing locations, routes, and cinematics.
4. Construct heavy cinematic resources only when the user requests them.
5. Keep the optimized render loop free of new permanent particles or animation tasks.
6. Make the interface usable at desktop and mobile sizes without overlapping controls.

## Non-Goals

- Rebuilding villages, terrain, Naruto, Sasuke, or territory geometry.
- Adding network accounts, cloud saves, multiplayer, or external APIs.
- Adding new perpetual weather, clouds, particles, wildlife, or ocean actors.
- Replacing Three.js or introducing a frontend framework.
- Adding copyrighted episode screenshots or audio assets.

## Information Architecture

The top HUD keeps only primary map controls:

- Route play/replay.
- Recenter.
- Follow Naruto.
- Command Center trigger.
- Phase navigation.

Labels, sound, route speed, quality, and day/night move into the Command Center because they are configuration rather than primary navigation.

The Command Center has five views:

1. **Explorer**: guided tour, geopolitical overlay, encyclopedia, labels, and discovery progress.
2. **Missions**: available, active, and completed narrative missions.
3. **Scenes**: Shinobi War, Pain assault, final clash, Kurama, and Madara cinematics.
4. **Create**: screenshot, video recording, photo mode, and GLB export.
5. **World**: sound, day/night, route speed, and AUTO/HD/ECO quality.

Only one Center view is rendered at a time. Content uses dividers and unframed rows rather than nested cards.

## Responsive Interaction

### Desktop

- A 360px drawer enters from the right and temporarily covers the journey panel.
- A translucent scrim separates the drawer from the map.
- OrbitControls are disabled while the pointer is inside the drawer or while a modal tool is open.
- Escape closes the drawer and restores focus to its trigger.

### Mobile

- The same Center becomes a bottom sheet capped at `78dvh` with safe-area padding.
- Tabs remain horizontally scrollable and all rows retain a 44px minimum touch target.
- The sheet never changes the WebGL canvas dimensions while opening or closing.

### Motion

- Entry: `transform` and `opacity`, 220ms, `cubic-bezier(0.22, 1, 0.36, 1)`.
- Exit: 160ms using the same properties.
- No width, height, top, left, blur, or shadow animation.
- Reduced motion removes spatial movement and retains a short opacity transition.

## Action Registry

Secondary tools are represented by a single registry instead of creating independent fixed buttons:

```js
{
  id: 'scene-pain',
  group: 'scenes',
  label: 'Assaut de Pain',
  description: 'Rejouer la destruction et la reconstruction de Konoha.',
  icon: 'burst',
  run: startPain,
  isActive: () => painActive,
  isSupported: () => true,
}
```

Registry requirements:

- Stable IDs and groups.
- Plain labels without emoji.
- Familiar inline SVG icons from one local sprite with a consistent stroke width.
- `isSupported()` for browser-dependent capture and export actions.
- `isActive()` for toggles and running scenes.
- One `run()` boundary that catches errors and reports them inline in the Center.
- Optional keyboard shortcut shown only when a shortcut already exists.

Legacy controls call the same functions during migration, then their DOM creation code is removed.

## Mission System

Missions are data, not additional 3D scenes:

```js
{
  id: 'waves-escort',
  rank: 'C',
  title: 'Escorte au Pays des Vagues',
  stops: ['konoha', 'wave'],
  sceneAction: null,
  reward: 'Dossier du Grand Pont Naruto',
}
```

Initial mission set:

1. **Rank C - Escort to the Land of Waves**: visit Konoha and the Land of Waves.
2. **Rank B - Rescue the Kazekage**: visit Konoha, Suna, and an Akatsuki battle site.
3. **Rank A - Sage Training**: visit Konoha and Mount Myoboku, then activate Sage transformation.
4. **Rank S - Five Kage Summit**: visit a major village and the Land of Iron.
5. **Rank S - Fourth Shinobi War**: visit Turtle Island and the battlefield, then trigger the war scene.

Mission progress listens to two application events:

- `naruto:location-selected` with `{ id }`.
- `naruto:action-triggered` with `{ id }`.

`selectLocation()` emits the first event after validation. The action registry emits the second only after successful execution. Progress is stored under `naruto.missions.v1` as active mission ID, completed step IDs, and completed mission IDs. Invalid or stale data falls back to an empty state without breaking startup.

Only one mission can be active. Starting another mission asks for confirmation inside the Center. Completion updates the discovery rank and shows one short transform/opacity toast; it does not emit 3D particles.

## Lazy Cinematic Lifecycle

The cinematic system exposes:

```js
ensureCinematic(id)
startCinematic(id)
stopCinematic(id)
disposeCinematic(id)
```

Each heavy scene factory constructs its group on first use. Inactive groups are hidden and their tick functions return before any traversal. Only the active cinematic receives per-frame updates. Resource disposal is provided for recording sessions and WebGL context recovery.

The first migration targets war, Pain, final clash, Kurama, and Madara. Terrain landmarks, villages, Bijuu map figures, routes, and actors remain eager because they are part of the map's primary first view.

## Feature Completion

### Screenshot

- Render one direct frame at the current quality tier.
- Create the download through a temporary anchor.
- Report canvas security or unsupported download errors inline.
- Avoid a full-screen white flash when reduced motion is enabled.

### Video Recording

- Show disabled state when `captureStream` or `MediaRecorder` is unavailable.
- Display elapsed time and a stop command in the same Center row.
- Revoke object URLs after the browser has consumed the download.
- Stop all tracks after completion or error.

### GLB Export

- Export only map-owned geometry, excluding CSS2D labels, transient effects, UI helpers, and hidden cinematic groups.
- Disable export while a cinematic or recording is active.
- Surface exporter errors in the Center instead of only logging them.

### Encyclopedia And Quest

- Existing content moves into Center views.
- Quest progress remains under `naruto.quest` for compatibility.
- Encyclopedia tabs use real buttons with shared CSS rather than inline styles.
- The discovery progress remains visible in the location dossier.

## Module Boundaries

Create these focused classic-script modules:

- `src/features/action-registry.js`: action definitions, support checks, and execution events.
- `src/features/shinobi-center.js`: responsive UI, focus management, tabs, statuses, and errors.
- `src/features/missions.js`: mission data, state reducer, persistence, and event listeners.
- `src/features/cinematics.js`: lazy scene lifecycle and active cinematic tick.

`app.js` loads them after actors/routes are available and before `render-loop.js`. Existing feature files retain their map-specific concerns during incremental migration.

## Accessibility

- Trigger uses `aria-expanded` and `aria-controls`.
- Drawer uses `role="dialog"`, an accessible title, and focus containment while open.
- Tabs implement `role="tablist"`, `role="tab"`, and arrow-key navigation.
- Action rows expose supported, active, loading, and error states without color-only meaning.
- Escape closes the topmost surface.
- Touch targets are at least 44px.
- No keyboard-triggered action receives an entrance animation.

## Error Handling

- Registry execution wraps synchronous throws and rejected promises.
- One inline status region reports unsupported tools and failures.
- A failed action never marks a mission step complete.
- Storage reads and writes are guarded; the application remains usable without persistence.
- WebGL context restoration rebuilds only resources that had already been initialized.

## Performance Budgets

- One Center root, one scrim, and one active view in the DOM.
- Zero additional permanent `requestAnimationFrame` callbacks.
- Zero new particle systems or animated 3D actors.
- No cinematic geometry created before first invocation.
- Only one cinematic tick path active per frame.
- Center UI animation limited to transform and opacity.
- Existing AUTO/HD/ECO profiles remain authoritative.

## Testing

Automated tests cover:

- Registry IDs, groups, support checks, and error propagation.
- Mission state transitions, persistence validation, and completion.
- Bootstrap module order.
- One Center trigger and absence of migrated fixed buttons.
- Accessible drawer and tab attributes.
- Transform/opacity-only motion contracts.
- Media capability fallbacks.
- Cinematic lazy initialization and single-active-scene behavior.
- Existing quality, discovery, Bijuu, and bootstrap tests remain green.

Manual verification covers desktop `1440 x 900` and mobile `390 x 844`, keyboard navigation, reduced motion, unsupported MediaRecorder, mission completion, and repeated opening/closing during route playback.

## Delivery Order

1. Pure action registry and mission state tests.
2. Center shell and responsive CSS.
3. Migrate secondary controls into registry actions.
4. Complete capture/export status handling.
5. Add mission UI and persistence.
6. Migrate cinematic groups to lazy lifecycle.
7. Run full tests, syntax checks, local server, and browser verification when available.
