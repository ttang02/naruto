import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('the HTML entry point starts the modular bootstrap instead of main.js', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  const app = await readFile(new URL('src/app.js', root), 'utf8');

  assert.match(html, /src="src\/app\.js(\?v=[\w.-]+)?"/);
  assert.doesNotMatch(html, /src="main\.js"/);
  assert.match(app, /core\/scene-bootstrap\.js/);
  assert.match(app, /core\/render-loop\.js/);
});

test('quality policy loads before scene bootstrap', async () => {
  const app = await readFile(new URL('src/app.js', root), 'utf8');
  const policyIndex = app.indexOf('./core/quality-policy.js');
  const sceneIndex = app.indexOf('./core/scene-bootstrap.js');

  assert.notEqual(policyIndex, -1);
  assert.ok(policyIndex < sceneIndex);
});

test('local modules are cache-busted and the development server disables stale responses', async () => {
  const app = await readFile(new URL('src/app.js', root), 'utf8');
  const server = await readFile(new URL('server.cjs', root), 'utf8');
  assert.match(app, /const BUILD_VERSION = 'atlas-[^']+'/);
  assert.match(app, /source\.searchParams\.set\('v', BUILD_VERSION\)/);
  assert.match(app, /document\.documentElement\.dataset\.build = BUILD_VERSION/);
  assert.match(server, /'Cache-Control': 'no-store'/);
});

test('Shinobi Center modules load after world features and before the render loop', async () => {
  const app = await readFile(new URL('src/app.js', root), 'utf8');
  const worldIndex = app.indexOf('./features/world-effects.js');
  const cinematicIndex = app.indexOf('./features/cinematic-controller.js');
  const actionIndex = app.indexOf('./features/action-registry.js');
  const missionIndex = app.indexOf('./features/mission-policy.js');
  const mediaIndex = app.indexOf('./features/media-policy.js');
  const inventoryIndex = app.indexOf('./features/shinobi-actions.js');
  const missionsIndex = app.indexOf('./features/missions.js');
  const centerIndex = app.indexOf('./features/shinobi-center.js');
  const renderIndex = app.indexOf('./core/render-loop.js');

  for (const index of [worldIndex, cinematicIndex, actionIndex, missionIndex, mediaIndex, inventoryIndex, missionsIndex, centerIndex, renderIndex]) {
    assert.notEqual(index, -1);
  }
  assert.ok(worldIndex < actionIndex);
  assert.ok(worldIndex < cinematicIndex);
  assert.ok(cinematicIndex < actionIndex);
  assert.ok(actionIndex < missionIndex);
  assert.ok(missionIndex < mediaIndex);
  assert.ok(mediaIndex < inventoryIndex);
  assert.ok(inventoryIndex < missionsIndex);
  assert.ok(missionsIndex < centerIndex);
  assert.ok(centerIndex < renderIndex);
});
