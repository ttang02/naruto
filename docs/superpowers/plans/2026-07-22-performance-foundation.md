# Performance Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stabilize the Naruto map at a smooth frame rate before adding more realism and interactive Naruto features.

**Architecture:** Introduce a small framework-independent quality policy loaded before Three.js scene creation. Scene setup consumes a resolved `HD` or `ECO` profile, while the UI exposes `AUTO / HD / ECO`; `AUTO` uses conservative capability detection plus rolling frame-time hysteresis. Permanent ambient particle fields are removed, the sea shader is simplified, and expensive rendering work is gated by quality and visibility.

**Tech Stack:** Vanilla JavaScript, Three.js r160, CSS2DRenderer, EffectComposer/UnrealBloomPass, Node.js built-in test runner.

## Global Constraints

- Preserve terrain, territory borders, villages, forests, snow, mountains, routes, Naruto transformations, checkpoint effects, minimap, and day/night coloring.
- Do not reintroduce moving global clouds, cloud shadows, sakura, leaves, sand, snow, rain, birds, fireflies, or other permanent decorative particle fields.
- Short user-triggered effects remain allowed: checkpoint bursts, transformations, route pulses, combat cinematics.
- `HD`: device pixel ratio capped at `1.5`, bloom optional, water grid at most `80 x 80`.
- `ECO`: device pixel ratio capped at `1`, direct renderer without bloom, water grid at most `48 x 48`.
- Avoid allocations, DOM queries, and scene traversal inside the hot frame path.
- Because this workspace currently has no `.git` repository, each commit checkpoint below is conditional. If Git remains unavailable, preserve the exact test output as the checkpoint instead.

---

## Task 1: Add A Testable Quality Policy

**Files:**
- Create: `src/core/quality-policy.js`
- Create: `tests/quality-policy.test.mjs`

- [ ] **Step 1: Write failing tests for mode normalization and initial tier selection**

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import '../src/core/quality-policy.js';

const policy = globalThis.NarutoQualityPolicy;

test('normalizes persisted quality values', () => {
  assert.equal(policy.normalizeMode('hd'), 'hd');
  assert.equal(policy.normalizeMode('eco'), 'eco');
  assert.equal(policy.normalizeMode('auto'), 'auto');
  assert.equal(policy.normalizeMode('invalid'), 'auto');
});

test('AUTO starts conservatively on constrained displays', () => {
  assert.equal(policy.selectInitialTier({
    mode: 'auto', width: 390, coarsePointer: true, devicePixelRatio: 3,
  }), 'eco');
  assert.equal(policy.selectInitialTier({
    mode: 'auto', width: 1440, coarsePointer: false, devicePixelRatio: 1.25,
  }), 'hd');
});
```

- [ ] **Step 2: Run the focused test and confirm it fails**

Run: `node --test tests/quality-policy.test.mjs`

Expected: FAIL because `src/core/quality-policy.js` does not exist.

- [ ] **Step 3: Implement the policy as a browser/Node compatible global module**

Expose only deterministic logic:

```js
(function attachQualityPolicy(root) {
  const PROFILES = Object.freeze({
    hd: Object.freeze({
      tier: 'hd', pixelRatioCap: 1.5, bloom: true,
      waterSegments: 80, labelStride: 1,
    }),
    eco: Object.freeze({
      tier: 'eco', pixelRatioCap: 1, bloom: false,
      waterSegments: 48, labelStride: 3,
    }),
  });

  function normalizeMode(value) {
    return value === 'hd' || value === 'eco' ? value : 'auto';
  }

  function selectInitialTier(input) {
    const mode = normalizeMode(input.mode);
    if (mode !== 'auto') return mode;
    const constrained = input.coarsePointer || input.width < 760 || input.devicePixelRatio > 2;
    return constrained ? 'eco' : 'hd';
  }

  root.NarutoQualityPolicy = { PROFILES, normalizeMode, selectInitialTier, createAdaptiveState };
})(globalThis);
```

Implement `createAdaptiveState()` with a fixed-size sample accumulator, no per-frame arrays, these defaults:

- Downgrade after 120 sampled frames averaging below 42 FPS.
- Upgrade after 240 sampled frames averaging above 56 FPS.
- Wait 600 frames after a tier change before another change.
- Return the new tier only when a transition occurs; otherwise return `null`.

- [ ] **Step 4: Add hysteresis tests**

Feed deterministic `dtMs` samples:

- 120 frames at `30ms` must change `hd` to `eco`.
- A short 60-frame recovery must not immediately upgrade.
- After cooldown, 240 frames at `16ms` must change `eco` to `hd`.
- Explicit `hd` and `eco` modes must never auto-switch.

- [ ] **Step 5: Run tests**

Run: `node --test tests/quality-policy.test.mjs`

Expected: all quality policy tests pass.

- [ ] **Step 6: Checkpoint**

If Git is initialized:

```powershell
git add src/core/quality-policy.js tests/quality-policy.test.mjs
git commit -m "feat: add adaptive quality policy"
```

Otherwise record the passing test count in the implementation notes.

---

## Task 2: Wire Quality Into Bootstrap And Scene Resources

**Files:**
- Modify: `src/app.js`
- Modify: `src/core/scene-bootstrap.js`
- Modify: `tests/bootstrap.test.mjs`
- Create: `tests/performance-contract.test.mjs`

- [ ] **Step 1: Add a failing bootstrap-order assertion**

Assert that `./core/quality-policy.js` appears after world data and before scene bootstrap in the chunk list.

- [ ] **Step 2: Add failing static performance contracts**

Read `scene-bootstrap.js` as text and assert:

- No water grid literal exceeds `80 x 80`.
- Both `80 x 80` and `48 x 48` water geometries exist.
- Global animated field constructors are absent from bootstrap calls.
- `applySceneQuality` is defined.
- ECO can bypass bloom.

- [ ] **Step 3: Load the quality policy before scene creation**

Insert `./core/quality-policy.js` into `src/app.js` immediately before `./core/scene-bootstrap.js`.

- [ ] **Step 4: Resolve initial quality before renderer construction**

In `scene-bootstrap.js`:

1. Read `naruto.quality` inside `try/catch`; use `auto` when storage is unavailable.
2. Detect coarse pointer with `matchMedia('(pointer: coarse)')` when available.
3. Resolve `activeQualityTier` and `activeQualityProfile` through `NarutoQualityPolicy`.
4. Set renderer pixel ratio from `activeQualityProfile.pixelRatioCap`.
5. Cache all quality-related resources; do not query the DOM from `applySceneQuality()`.

- [ ] **Step 5: Create bounded water geometry resources**

Create one reusable geometry per tier:

```js
const waterGeometries = {
  hd: new THREE.PlaneGeometry(960, 960, 80, 80),
  eco: new THREE.PlaneGeometry(960, 960, 48, 48),
};
```

Assign the active geometry at startup and swap references on tier changes. Do not recreate geometries during a frame.

- [ ] **Step 6: Implement `applySceneQuality(tier)`**

It must:

- Normalize the tier to `hd` or `eco`.
- Update renderer and composer size after pixel-ratio changes.
- Swap water geometry.
- Set `bloomEnabled` only in HD.
- Freeze shadow updates outside explicit cinematic or character-motion requests.
- Expose `getSceneQualityTier()` for UI and render-loop use.

- [ ] **Step 7: Remove permanent animated atmosphere creation**

Delete or stop invoking scene creation for:

- Drifting global cloud layers and moving cloud shadows.
- Sakura petals and regional leaf fields.
- Sand and snow particle fields.
- Birds and fireflies.
- Always-on regional rain streaks.

Keep fixed white cloud meshes only when they have no tick function and do not obscure territory borders. Preserve low-opacity Kiri mist as static or update it at most four times per second.

- [ ] **Step 8: Run focused contracts and syntax checks**

Run:

```powershell
node --test tests/bootstrap.test.mjs tests/performance-contract.test.mjs
Get-ChildItem src -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
```

Expected: all tests pass and every source file reports valid syntax.

- [ ] **Step 9: Checkpoint**

Commit when Git is available with message `perf: bound scene resources by quality tier`; otherwise record test output.

---

## Task 3: Replace The Binary Quality Toggle With AUTO / HD / ECO

**Files:**
- Modify: `src/features/routes-and-ui.js`
- Modify: `styles.css`
- Modify: `tests/performance-contract.test.mjs`

- [ ] **Step 1: Add failing UI contract tests**

Assert that source contains:

- Three mode values: `auto`, `hd`, `eco`.
- `aria-pressed` synchronization.
- Persistence to `naruto.quality` only after explicit user selection.
- A call to `applySceneQuality()`.

- [ ] **Step 2: Replace the generated binary button with a compact segmented control**

Create a `role="group"` control with three icon-light labels: `AUTO`, `HD`, `ECO`. Keep its footprint under 150 px wide on desktop and use a menu-style compact fallback below 600 px.

- [ ] **Step 3: Implement mode application**

`setQualityMode(mode, { persist = true } = {})` must:

1. Normalize the requested mode.
2. Persist only explicit choices.
3. Resolve a concrete tier through the policy.
4. Reset adaptive sampling when entering AUTO.
5. Call `applySceneQuality(tier)`.
6. Synchronize button state and an accessible status label.

- [ ] **Step 4: Respect reduced motion**

When `prefers-reduced-motion: reduce` is active:

- Do not auto-rotate the camera.
- Disable nonessential CSS transitions.
- Keep route progress functional without camera shake.

- [ ] **Step 5: Verify UI tests and syntax**

Run:

```powershell
node --test tests/performance-contract.test.mjs
node --check src/features/routes-and-ui.js
```

- [ ] **Step 6: Checkpoint**

Commit when available with message `feat: add auto hd eco quality control`; otherwise record passing checks.

---

## Task 4: Simplify The Sea Without Making It Flat

**Files:**
- Modify: `src/core/scene-bootstrap.js`
- Modify: `src/core/render-loop.js`
- Modify: `tests/performance-contract.test.mjs`

- [ ] **Step 1: Add shader budget tests**

Assert that the water shader no longer contains identifiers or comments for `caustic`, `glitter`, or drifting cloud reflection. Assert that it still includes wave displacement, Fresnel, one specular response, foam, and day/night uniforms.

- [ ] **Step 2: Reduce vertex wave work**

Use three directional sine waves plus one low-frequency swell. Reuse the same wave function for displacement and finite-difference normals. Keep total vertical amplitude restrained so the sea remains visibly below the land.

- [ ] **Step 3: Reduce fragment shader work**

Keep:

- Shallow/deep color interpolation.
- One Fresnel term.
- One broad sun highlight.
- A restrained crest-foam threshold.
- Distance haze and day/night tint.

Remove:

- Dual caustic calculations.
- Glitter road noise.
- Full-surface fake cloud reflection.
- Duplicate specular lobes.
- Shore-distance calculations that do not use a coast distance texture.

- [ ] **Step 4: Avoid hot-loop allocations**

Cache camera position, water sun direction, color scratch values, and resize dimensions. Update uniforms in place. Do not instantiate `THREE.Color`, `THREE.Vector3`, arrays, or objects in `tick()`.

- [ ] **Step 5: Run contracts and syntax checks**

Run:

```powershell
node --test tests/performance-contract.test.mjs
node --check src/core/scene-bootstrap.js
node --check src/core/render-loop.js
```

- [ ] **Step 6: Checkpoint**

Commit when available with message `perf: simplify ocean shader`; otherwise record passing checks.

---

## Task 5: Gate Frame Work And Adapt AUTO Quality

**Files:**
- Modify: `src/core/render-loop.js`
- Modify: `src/features/routes-and-ui.js`
- Modify: `tests/performance-contract.test.mjs`

- [ ] **Step 1: Add failing render-loop contracts**

Assert that the loop includes:

- `document.hidden` handling.
- An adaptive quality sample update.
- Separate critical, medium-frequency, and low-frequency task paths.
- Conditional composer use based on `bloomEnabled`.
- CSS2D label throttling through profile `labelStride`.

- [ ] **Step 2: Split work by cadence**

Keep every frame:

- Controls while moving.
- Water time uniform.
- Active route and character motion.
- Active transformation/combat cinematic effects.
- Final WebGL render.

Run around 15 FPS:

- Minimap redraw.
- Proximity checks.
- distance HUD and progress labels.
- Kiri mist offset when enabled.

Run around 4 FPS:

- Clock text.
- passive marker state reconciliation.
- noncritical lore state polling.

Use numeric next-run timestamps; do not allocate task arrays each frame.

- [ ] **Step 3: Pause expensive work when the page is hidden**

Continue scheduling `requestAnimationFrame`, but return before simulation and rendering while `document.hidden`. Reset the frame timestamp on visibility restoration so AUTO does not interpret the pause as a slow frame.

- [ ] **Step 4: Integrate adaptive AUTO mode**

Only feed frame duration into the adaptive state when mode is `auto`, the document is visible, and no first-load compilation spike is in progress. On transition:

- Apply the new tier once.
- Update the segmented control's resolved-tier hint.
- Show a short nonblocking toast.
- Reset the sample accumulator and cooldown.

- [ ] **Step 5: Gate post-processing and labels**

- HD + bloom enabled: use composer.
- ECO or bloom unavailable: render directly.
- Render CSS2D every frame in HD and every third frame in ECO, but force an immediate label render after camera, selection, or resize changes.

- [ ] **Step 6: Remove obsolete calls**

Delete tick calls whose backing systems were removed in Task 2. Ensure there are no undefined references left behind.

- [ ] **Step 7: Run tests and full syntax validation**

Run:

```powershell
node --test tests/bootstrap.test.mjs tests/bijuu-factory.test.mjs tests/quality-policy.test.mjs tests/performance-contract.test.mjs
Get-ChildItem src -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
```

- [ ] **Step 8: Checkpoint**

Commit when available with message `perf: gate frame tasks and adapt quality`; otherwise record full verification output.

---

## Task 6: Add WebGL Recovery And Complete Verification

**Files:**
- Modify: `src/core/scene-bootstrap.js`
- Modify: `src/core/render-loop.js`
- Modify: `styles.css`
- Modify: `tests/performance-contract.test.mjs`

- [ ] **Step 1: Add failing context recovery contracts**

Assert listeners exist for `webglcontextlost` and `webglcontextrestored` and that the lost handler calls `preventDefault()`.

- [ ] **Step 2: Add a compact context-lost notice**

On loss:

- Stop simulation/render work.
- Display a small notice over the canvas without replacing the application UI.

On restoration:

- Reapply current renderer size, pixel ratio, water geometry, and bloom mode.
- Mark labels and shadows dirty once.
- Hide the notice and resume.

- [ ] **Step 3: Run automated verification**

Run:

```powershell
node --test tests/bootstrap.test.mjs tests/bijuu-factory.test.mjs tests/quality-policy.test.mjs tests/performance-contract.test.mjs
Get-ChildItem src -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }
```

Expected: zero failures and valid syntax for every source file.

- [ ] **Step 4: Start the project and verify manually**

Run: `python -m http.server 8081`

Open: `http://localhost:8081`

Verify at desktop `1440 x 900` and mobile `390 x 844`:

- Territory borders remain readable and do not overlap.
- Islands have relief but no vertical green walls.
- Sea remains well below land, moves subtly, and has no tsunami-like peaks.
- No permanent moving particle fields or drifting clouds are visible.
- Villages, forests, snow, mountains, Naruto, route controls, and labels remain intact.
- `AUTO`, `HD`, and `ECO` switch without reload.
- ECO disables bloom and visibly lowers resolution without breaking selection.
- FPS HUD updates at a restrained cadence.
- Reduced-motion disables camera auto-rotation and camera shake.

- [ ] **Step 5: Record measured results**

Record average FPS and renderer draw calls for:

- Desktop AUTO idle and route playback.
- Desktop ECO idle and route playback.
- Mobile-sized AUTO idle and route playback.

The acceptance target is 50–60 FPS desktop and 30–45 FPS mobile-sized viewport on the available machine, with no sustained frame-time spikes caused by permanent effects.

- [ ] **Step 6: Final checkpoint**

Commit when available with message `fix: recover cleanly from webgl context loss`; otherwise retain the complete verification output in the task report.

---

## Follow-up Feature Gate

Only after the performance acceptance target is met, proceed in this order:

1. Terrain and sea realism refinements that stay inside the established budgets.
2. Naruto mission system with user-triggered encounters.
3. Village codex and discovery progression.
4. Optional cinematics and transformations that allocate effects only while active.

