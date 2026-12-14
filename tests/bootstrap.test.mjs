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

test('the policies are modules and the Center still loads after the world', async () => {
  const app = await readFile(new URL('src/app.js', root), 'utf8');
  const chunks = app.slice(app.indexOf('const chunks = ['), app.indexOf('];', app.indexOf('const chunks = [')));

  /* The policy modules no longer sit in the chunk list: `app.js` imports them,
     so they evaluate before its body and therefore before any classic chunk.
     What still needs ordering is what still shares a lexical scope. */
  for (const module of [
    './features/action-registry.js', './features/mission-policy.js', './features/media-policy.js',
    './features/missions.js', './features/journal-policy.js', './core/quality-policy.js',
  ]) {
    assert.ok(app.includes(`import '${module}'`), `${module} must be imported, not loaded as a chunk`);
    assert.ok(!chunks.includes(module), `${module} must have left the chunk list`);
  }

  const at = (path) => chunks.indexOf(path);
  assert.ok(at('./features/world-effects.js') > -1 && at('./core/render-loop.js') > -1);
  assert.ok(at('./features/world-effects.js') < at('./features/cinematic-controller.js'));
  assert.ok(at('./features/cinematic-controller.js') < at('./features/shinobi-actions.js'));
  assert.ok(at('./features/shinobi-actions.js') < at('./features/shinobi-center.js'));
  assert.ok(at('./features/shinobi-center.js') < at('./core/render-loop.js'));
});