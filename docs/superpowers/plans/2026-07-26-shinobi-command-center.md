# Shinobi Command Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Consolidate secondary tools into one responsive Command Center, add persistent narrative missions, complete capture fallbacks, and gate cinematic work behind one lifecycle controller.

**Architecture:** Two dependency-free global modules provide the action registry and mission reducer so Node can test their behavior without a browser. A DOM-focused Center module consumes those APIs after existing feature scripts have exposed their commands. Existing cinematic groups remain compatible while a controller guarantees that only one scene is active and only initialized scenes are updated.

**Tech Stack:** Vanilla JavaScript, Three.js r160, CSS, CSS2DRenderer, Node.js built-in test runner, browser `localStorage`, MediaRecorder, GLTFExporter.

## Global Constraints

- Keep route play, recenter, follow Naruto, phase navigation, and one Command Center trigger visible in the primary HUD.
- Move labels, sound, route speed, quality, day/night, tours, encyclopedia, geopolitics, quests, scenes, capture, recording, and GLB export into the Center.
- Add zero permanent `requestAnimationFrame` callbacks, particle systems, clouds, weather fields, wildlife, or ocean actors.
- Animate Center UI with `transform` and `opacity` only: 220ms enter, 160ms exit.
- Mobile Center is a bottom sheet capped at `78dvh`; desktop Center is a 360px right drawer.
- Use plain French labels and local inline SVG icons; do not add emoji to new markup or action copy.
- Preserve `naruto.quest`, `naruto.discovered`, and `naruto.quality`; store mission state under `naruto.missions.v1`.
- Only one mission and one cinematic may be active.
- All storage, media, export, and action errors must remain nonfatal and appear in the Center status region.
- Existing quality, discovery, Bijuu, bootstrap, and performance tests must remain green.

---

### Task 1: Dependency-Free Action Registry

**Files:**
- Create: `src/features/action-registry.js`
- Create: `tests/action-registry.test.mjs`

**Interfaces:**
- Consumes: action objects `{ id, group, label, description, icon, run, isActive?, isSupported? }`.
- Produces: `globalThis.NarutoActionRegistry.create(actions, options)` returning `{ all, list, get, execute }`.
- `execute(id)` resolves to `{ ok, id, value?, error?, unsupported? }` and calls `options.emit('naruto:action-triggered', { id })` only after success.

- [ ] **Step 1: Write failing registry behavior tests**

```js
import assert from 'node:assert/strict';
import test from 'node:test';

await import('../src/features/action-registry.js');
const { create } = globalThis.NarutoActionRegistry;

test('lists actions by group and executes a supported action', async () => {
  const events = [];
  const registry = create([{
    id: 'tour', group: 'explorer', label: 'Tour guide', description: 'Visit villages', icon: 'route',
    run: () => 7, isSupported: () => true,
  }], { emit: (name, detail) => events.push({ name, detail }) });
  assert.equal(registry.list('explorer').length, 1);
  assert.deepEqual(await registry.execute('tour'), { ok: true, id: 'tour', value: 7 });
  assert.deepEqual(events, [{ name: 'naruto:action-triggered', detail: { id: 'tour' } }]);
});

test('does not emit for unsupported or failed actions', async () => {
  const events = [];
  const registry = create([
    { id: 'video', group: 'create', label: 'Video', description: '', icon: 'record', run() {}, isSupported: () => false },
    { id: 'broken', group: 'create', label: 'Broken', description: '', icon: 'alert', run: () => { throw new Error('boom'); } },
  ], { emit: (...args) => events.push(args) });
  assert.equal((await registry.execute('video')).unsupported, true);
  assert.equal((await registry.execute('broken')).error.message, 'boom');
  assert.equal(events.length, 0);
});
```

- [ ] **Step 2: Run the focused test and verify the missing-module failure**

Run: `node --test tests/action-registry.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement strict action normalization and execution**

Use an IIFE attached to `globalThis`, reject duplicate IDs during `create()`, freeze normalized action metadata, default `isSupported` to true and `isActive` to false, and wrap both synchronous throws and rejected promises in result objects. Do not mutate the input action array.

- [ ] **Step 4: Add duplicate-ID and unknown-action tests**

Assert duplicate IDs throw `Duplicate action id: <id>` and `execute('missing')` returns `{ ok:false, id:'missing', error: Error('Unknown action: missing') }`.

- [ ] **Step 5: Run the focused test**

Run: `node --test tests/action-registry.test.mjs`

Expected: all action registry tests pass.

- [ ] **Step 6: Checkpoint**

If Git is available, commit `feat: add shinobi action registry`; otherwise preserve the test output in the task report.

---

### Task 2: Pure Mission State Machine

**Files:**
- Create: `src/features/mission-policy.js`
- Create: `tests/mission-policy.test.mjs`

**Interfaces:**
- Consumes: location/action events and serialized storage data.
- Produces: `NarutoMissionPolicy.MISSIONS`, `initialState()`, `sanitize(value)`, `start(state,id)`, `visit(state,locationId)`, `trigger(state,actionId)`.
- State shape: `{ activeId:string|null, completedSteps:string[], completedMissions:string[] }`.

- [ ] **Step 1: Write failing mission progression tests**

```js
import assert from 'node:assert/strict';
import test from 'node:test';

await import('../src/features/mission-policy.js');
const policy = globalThis.NarutoMissionPolicy;

test('completes the Wave escort in stop order', () => {
  let state = policy.start(policy.initialState(), 'waves-escort');
  state = policy.visit(state, 'wave');
  assert.deepEqual(state.completedSteps, []);
  state = policy.visit(state, 'konoha');
  state = policy.visit(state, 'wave');
  assert.equal(state.activeId, null);
  assert.deepEqual(state.completedMissions, ['waves-escort']);
});

test('war mission requires location stops and scene action', () => {
  let state = policy.start(policy.initialState(), 'shinobi-war');
  state = policy.visit(state, 'turtle');
  state = policy.visit(state, 'battlefield');
  assert.equal(state.activeId, 'shinobi-war');
  state = policy.trigger(state, 'scene-war');
  assert.equal(state.activeId, null);
});
```

- [ ] **Step 2: Run the focused test and verify failure**

Run: `node --test tests/mission-policy.test.mjs`

Expected: FAIL because the module is missing.

- [ ] **Step 3: Implement five immutable mission definitions**

Use IDs `waves-escort`, `kazekage-rescue`, `sage-training`, `kage-summit`, and `shinobi-war`. Each definition contains ordered `steps`, where each step is `{ type:'location'|'action', id }`. Return new state objects from every transition and ignore out-of-order events.

- [ ] **Step 4: Implement storage sanitization**

`sanitize(value)` accepts only known mission IDs, unique string step IDs, and arrays of known completed mission IDs. Invalid input returns `initialState()`.

- [ ] **Step 5: Add tests for stale data and mission switching**

Assert corrupt values reset safely. Assert `start(state, nextId)` replaces the active mission and clears `completedSteps` without deleting `completedMissions`.

- [ ] **Step 6: Run mission tests**

Run: `node --test tests/mission-policy.test.mjs`

Expected: all mission tests pass.

- [ ] **Step 7: Checkpoint**

Commit when available with message `feat: add narrative mission policy`; otherwise preserve output.

---

### Task 3: Bootstrap Order And Center Shell

**Files:**
- Modify: `src/app.js`
- Modify: `index.html`
- Create: `src/features/shinobi-center.js`
- Modify: `styles.css`
- Create: `tests/shinobi-center-contract.test.mjs`
- Modify: `tests/bootstrap.test.mjs`

**Interfaces:**
- Consumes: `NarutoActionRegistry`, `NarutoMissionPolicy`, `window.shinobiActions`.
- Produces: `openShinobiCenter(view?)`, `closeShinobiCenter()`, `refreshShinobiCenter()`.

- [ ] **Step 1: Add failing bootstrap and DOM contract tests**

Assert `action-registry.js` and `mission-policy.js` load before `shinobi-center.js`, and all three load after `world-effects.js` but before `render-loop.js`. Assert HTML contains one `#shinobi-center-trigger`, one `#shinobi-center`, a scrim, tablist, status region, and panels for `explorer`, `missions`, `scenes`, `create`, and `world`.

- [ ] **Step 2: Add semantic Center markup**

Place the trigger in `.hud-tools`. Add the drawer after the main HUDs with `role="dialog"`, `aria-modal="true"`, `aria-hidden="true"`, an accessible heading, tab buttons, empty panel containers, and a `role="status"` error/status line. Use local inline SVG symbols rather than emoji.

- [ ] **Step 3: Add responsive transform-only CSS**

Desktop: fixed right drawer, 360px, translated `100%` when closed. Mobile below 700px: bottom sheet, width 100%, max-height `78dvh`, translated on Y. Scrim changes opacity only. Use 44px minimum rows, 6px radii, dividers, and the existing parchment palette.

- [ ] **Step 4: Implement open/close, focus, tabs, and Escape**

Cache all DOM nodes once. Opening sets `aria-expanded`, `aria-hidden`, saves the previous focus, disables OrbitControls, focuses the active tab, and applies `.is-open`. Closing reverses state and restores focus. ArrowLeft/ArrowRight change tabs without spatial animation. Pointer interaction inside the drawer never reaches the canvas.

- [ ] **Step 5: Render action rows from registry metadata**

Each row contains icon, label, description, optional state text, and one command button. Unsupported actions render disabled with `Indisponible sur ce navigateur`. `execute()` results update the status region and refresh active states.

- [ ] **Step 6: Run contracts and syntax checks**

Run:

```powershell
node --test tests/bootstrap.test.mjs tests/shinobi-center-contract.test.mjs
node --check src/features/shinobi-center.js
```

- [ ] **Step 7: Checkpoint**

Commit when available with message `feat: add responsive shinobi command center`; otherwise preserve output.

---

### Task 4: Register And Migrate Existing Tools

**Files:**
- Create: `src/features/shinobi-actions.js`
- Modify: `src/app.js`
- Modify: `src/features/routes-and-ui.js`
- Modify: `src/features/world-effects.js`
- Modify: `styles.css`
- Modify: `tests/shinobi-center-contract.test.mjs`

**Interfaces:**
- Consumes: existing functions such as `startTour`, `togglePhoto`, `capturePhoto`, `startRecording`, `stopRecording`, `startPain`, `startWar`, `startClash`, and existing state variables.
- Produces: `window.shinobiActions` and registry instance `window.shinobiActionRegistry`.

- [ ] **Step 1: Add failing action inventory tests**

Assert registry source contains stable IDs for explorer (`tour`, `geopolitics`, `encyclopedia`, `bijuu-quest`), scenes (`scene-war`, `scene-pain`, `scene-clash`, `scene-kurama`, `scene-madara`), create (`photo-mode`, `screenshot`, `video`, `export-glb`), and world (`labels`, `sound`, `day-night`, `quality-auto`, `quality-hd`, `quality-eco`). Assert migrated IDs no longer create fixed buttons.

- [ ] **Step 2: Build the action inventory**

Define actions after existing functions are loaded. Use support checks:

```js
const supportsVideo = () => Boolean(window.MediaRecorder && renderer.domElement.captureStream);
const supportsDownload = () => Boolean(renderer.domElement.toDataURL && window.URL && Blob);
```

Action `run()` functions call existing commands; toggle actions expose `isActive()`.

- [ ] **Step 3: Remove migrated button creation**

Delete DOM creation for `tour-btn`, `rec-btn`, `daynight-btn`, `quest-btn`, `war-btn`, `pain-btn`, `clash-btn`, `wars-btn`, `geo-btn`, `kurama-btn`, `madara-btn`, `glb-btn`, `enc-btn`, `kbd-toggle`, and `scenes-toggle`. Keep their command functions and panels until Tasks 5-7 migrate panel content.

- [ ] **Step 4: Simplify primary HUD**

Move labels, sound, speed, and quality controls into Center renderers. Keep play, recenter, follow, phase navigation, and Center trigger in `index.html`. Remove obsolete fixed-position override selectors from CSS.

- [ ] **Step 5: Verify inventory and regressions**

Run:

```powershell
node --test tests/shinobi-center-contract.test.mjs tests/performance-contract.test.mjs tests/bootstrap.test.mjs
node --check src/features/shinobi-actions.js
node --check src/features/routes-and-ui.js
node --check src/features/world-effects.js
```

- [ ] **Step 6: Checkpoint**

Commit when available with message `refactor: migrate floating tools into command center`; otherwise preserve output.

---

### Task 5: Mission Persistence And Center View

**Files:**
- Create: `src/features/missions.js`
- Modify: `src/features/routes-and-ui.js`
- Modify: `src/features/shinobi-center.js`
- Modify: `styles.css`
- Create: `tests/missions-integration.test.mjs`

**Interfaces:**
- Consumes: `NarutoMissionPolicy`, `naruto:location-selected`, `naruto:action-triggered`.
- Produces: `window.narutoMissions` with `{ getState, start, cancel, subscribe }`.

- [ ] **Step 1: Add failing integration contracts**

Assert `selectLocation()` dispatches `new CustomEvent('naruto:location-selected', { detail:{ id } })`. Assert missions read/write `naruto.missions.v1`, subscribe to both event names, and expose the required API.

- [ ] **Step 2: Implement the mission store**

Read storage through `sanitize()`, persist after transitions, emit subscriber callbacks only when state changes, and catch storage errors. `start(id)` returns `{ ok:false, requiresConfirmation:true }` when a different mission is active unless called with `{ replace:true }`.

- [ ] **Step 3: Emit validated location events**

Dispatch the location event in `selectLocation()` after confirming the location exists and after discovery persistence succeeds. Do not dispatch on invalid IDs.

- [ ] **Step 4: Render mission rows**

Show rank, title, ordered steps, current state, and one contextual command: Start, Continue, Replace, or Completed. The active mission leads the list. Empty or corrupt state shows all missions available without a separate card.

- [ ] **Step 5: Add completion feedback**

Use one DOM toast entering via opacity and a maximum 8px translate. Do not call `emitBurst`, `triggerShake`, or any Three.js effect. Update the dossier discovery rank after completion.

- [ ] **Step 6: Run policy, integration, and discovery tests**

Run:

```powershell
node --test tests/mission-policy.test.mjs tests/missions-integration.test.mjs tests/discovery.test.mjs
node --check src/features/missions.js
```

- [ ] **Step 7: Checkpoint**

Commit when available with message `feat: add persistent shinobi missions`; otherwise preserve output.

---

### Task 6: Complete Capture And Export States

**Files:**
- Modify: `src/features/routes-and-ui.js`
- Modify: `src/features/world-effects.js`
- Modify: `src/features/shinobi-actions.js`
- Modify: `src/features/shinobi-center.js`
- Create: `tests/capture-contract.test.mjs`

**Interfaces:**
- Produces command results `{ ok, message, downloadName? }` for screenshot, recording, and GLB export.

- [ ] **Step 1: Add failing capability and cleanup contracts**

Assert video support checks `MediaRecorder` and `captureStream`; recording stop calls `stream.getTracks().forEach(track => track.stop())`; object URLs are revoked asynchronously after anchor activation; screenshot catches `toDataURL` failures; GLB export excludes hidden cinematic groups and reports errors through rejected promises.

- [ ] **Step 2: Refactor screenshot into a result-returning command**

Render one frame using composer only when bloom is enabled, create `odyssee-uzumaki.png`, and return an error result instead of swallowing exceptions. Skip the full-screen flash under reduced motion.

- [ ] **Step 3: Harden recording lifecycle**

Store stream and object URL references, stop tracks on stop/error, reject duplicate starts, expose elapsed seconds, and return a structured result from start/stop commands. Use VP9 only when supported, otherwise `video/webm`.

- [ ] **Step 4: Filter GLB export ownership**

Clone or temporarily compose an export root containing land, villages, landmarks, routes, and actors. Exclude CSS2D objects, UI hit meshes, transient groups, hidden cinematics, sky dome, water, and helpers. Restore all source state after export.

- [ ] **Step 5: Bind live recording state to Center**

Refresh the create view once per second only while recording. The Video row changes from Start to Stop and displays elapsed time. It must not introduce another animation frame loop.

- [ ] **Step 6: Run capture contracts and syntax checks**

Run:

```powershell
node --test tests/capture-contract.test.mjs tests/shinobi-center-contract.test.mjs
node --check src/features/routes-and-ui.js
node --check src/features/world-effects.js
```

- [ ] **Step 7: Checkpoint**

Commit when available with message `fix: complete capture and export lifecycles`; otherwise preserve output.

---

### Task 7: Single-Active Cinematic Controller

**Files:**
- Create: `src/features/cinematics.js`
- Modify: `src/features/world-effects.js`
- Modify: `src/core/render-loop.js`
- Modify: `src/features/shinobi-actions.js`
- Create: `tests/cinematics.test.mjs`

**Interfaces:**
- Produces: `window.narutoCinematics` with `{ register, ensure, start, stop, dispose, tick, activeId }`.
- Scene adapter: `{ ensure():void, start():void, stop():void, dispose?():void, tick(t,dt):void }`.

- [ ] **Step 1: Write failing controller tests with fake adapters**

Test that `ensure(id)` runs once, starting B stops A, `tick()` calls only the active adapter, stopping clears `activeId`, and disposing an active adapter stops it first.

- [ ] **Step 2: Implement dependency-free lifecycle controller**

Attach `NarutoCinematics.createController()` to `globalThis`. Reject duplicate IDs and unknown IDs with clear errors. Do not import Three.js.

- [ ] **Step 3: Wrap five existing scenes**

Register war, Pain, clash, Kurama, and Madara adapters. Move each scene's expensive geometry construction behind its adapter `ensure()` boundary. Preserve existing start/stop behavior and make inactive tick methods return immediately.

- [ ] **Step 4: Replace render-loop scene calls**

Replace individual `tickWar`, `tickPain`, `tickClash`, `tickKurama`, and `tickMadara` calls with one `narutoCinematics.tick(t, dt)`. Keep Bijudama as an explicit transient effect owned by the active scene or actor interaction.

- [ ] **Step 5: Route scene actions through controller**

Action IDs call `narutoCinematics.start(id)`. Active scene rows expose Stop. Starting a scene closes incompatible existing panels but keeps the Command Center available.

- [ ] **Step 6: Verify controller and performance contracts**

Run:

```powershell
node --test tests/cinematics.test.mjs tests/performance-contract.test.mjs tests/shinobi-center-contract.test.mjs
node --check src/features/cinematics.js
node --check src/core/render-loop.js
```

- [ ] **Step 7: Checkpoint**

Commit when available with message `perf: lazy load cinematic scenes`; otherwise preserve output.

---

### Task 8: Full Verification And Local Launch

**Files:**
- Modify: `tests/performance-contract.test.mjs`
- Modify: `docs/superpowers/specs/2026-07-26-shinobi-command-center-design.md`

**Interfaces:**
- Verifies all previous tasks as one release.

- [ ] **Step 1: Add final anti-regression contracts**

Assert no migrated fixed button IDs are created, Center CSS has no layout-property transitions, no new `requestAnimationFrame` exists outside the main render loop and transient existing functions, and old per-scene tick calls are absent from `render-loop.js`.

- [ ] **Step 2: Run every automated test**

Run:

```powershell
node --test tests/bootstrap.test.mjs tests/bijuu-factory.test.mjs tests/quality-policy.test.mjs tests/performance-contract.test.mjs tests/discovery.test.mjs tests/action-registry.test.mjs tests/mission-policy.test.mjs tests/shinobi-center-contract.test.mjs tests/missions-integration.test.mjs tests/capture-contract.test.mjs tests/cinematics.test.mjs
```

Expected: zero failures.

- [ ] **Step 3: Validate syntax for every source file**

Run:

```powershell
$failed=$false
Get-ChildItem src -Recurse -Filter *.js | ForEach-Object {
  node --check $_.FullName
  if($LASTEXITCODE -ne 0){ $failed=$true }
}
if($failed){ exit 1 }
```

- [ ] **Step 4: Start or reuse the local server**

Run: `node server.cjs`

Open: `http://127.0.0.1:8081`

- [ ] **Step 5: Perform browser checks**

At `1440 x 900` and `390 x 844`, verify drawer/sheet layout, focus restoration, keyboard tabs, no HUD overlap, route playback behind the Center, quality switching, one active mission, mission persistence after reload, unsupported media states, recording cleanup, GLB download, one active cinematic, and no reappearance of moving ambient particles.

- [ ] **Step 6: Record the final result**

Update the spec status to `Implemented` and record automated test count plus any browser limitation. If Git is available, commit with message `feat: complete shinobi command center`; otherwise report that commits were unavailable.
