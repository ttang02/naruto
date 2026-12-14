import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('the HTML entry point starts the modular bootstrap instead of main.js', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  const app = await readFile(new URL('src/app.js', root), 'utf8');

  assert.match(html, /src="src\/app\.js(\?v=[\w.-]+)?"/);
  assert.doesNotMatch(html, /src="main\.js"/);
  // The world is built by one function, imported where a failure reaches the boot catch.
  assert.match(app, /await import\('\.\/core\/build-world\.js'\)/);
  const world = await readFile(new URL('src/core/build-world.js', root), 'utf8');
  assert.match(world, /\.\/scene-bootstrap\.js/);
  assert.match(world, /\.\/render-loop\.js/);
});

test('quality policy loads before scene bootstrap', async () => {
  const app = await readFile(new URL('src/app.js', root), 'utf8');
  const policyIndex = app.indexOf("import './core/quality-policy.js'");
  const worldIndex = app.indexOf("import('./core/build-world.js')");

  // A static import evaluates before app.js runs, so before anything is built.
  assert.notEqual(policyIndex, -1);
  assert.ok(worldIndex > policyIndex);
});

test('the entry points are versioned and the development server disables stale responses', async () => {
  const app = await readFile(new URL('src/app.js', root), 'utf8');
  const server = await readFile(new URL('server.cjs', root), 'utf8');
  assert.match(app, /const BUILD_VERSION = 'atlas-[^']+'/);
  // The builders are imported by their bare path: a module is identified by its
  // URL, so a versioned import beside an unversioned one would build twice.
  assert.match(app, /await import\('\.\/core\/build-world\.js'\)/);
  assert.doesNotMatch(app, /searchParams\.set\('v'/);
  assert.match(app, /document\.documentElement\.dataset\.build = BUILD_VERSION/);
  assert.match(server, /'Cache-Control': 'no-store'/);
});

test('the policies are modules and the Center still loads after the world', async () => {
  const app = await readFile(new URL('src/app.js', root), 'utf8');
  const world = await readFile(new URL('src/core/build-world.js', root), 'utf8');

  /* The policy modules are imported by `app.js`, so they evaluate before its
     body and therefore before any builder runs. */
  for (const module of [
    './features/action-registry.js', './features/mission-policy.js', './features/media-policy.js',
    './features/missions.js', './features/journal-policy.js', './core/quality-policy.js',
  ]) {
    assert.ok(app.includes(`import '${module}'`), `${module} must be imported by app.js`);
    assert.ok(!world.includes(module), `${module} is not a builder`);
  }

  const at = (call) => world.indexOf(`${call}({`);
  assert.ok(at('buildWorldEffects') > -1 && at('buildRenderLoop') > -1);
  assert.ok(at('buildWorldEffects') < at('buildCinematics'));
  assert.ok(at('buildCinematics') < at('buildShinobiActions'));
  assert.ok(at('buildShinobiActions') < at('buildShinobiCenter'));
  assert.ok(at('buildShinobiCenter') < at('buildRenderLoop'));
});
