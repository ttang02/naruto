import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

/* What the web quality audit found and the fixes for it. Each test names the
   thing a reader or the browser would lose if it were quietly removed. */

test('the page has a main landmark, one h1 and a way past the toolbar', async () => {
  const html = await read('index.html');
  assert.match(html, /<a class="skip-link" href="#main">/);
  const main = html.match(/<main id="main"[^>]*>([\s\S]*?)<\/main>/);
  assert.ok(main, 'the map must sit in <main id="main">');
  assert.match(main[0], /tabindex="-1"/, 'the skip link needs a focusable target');
  assert.match(main[1], /<canvas id="scene"/);
  assert.match(main[1], /<div id="labels"/);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, 'exactly one h1');
  assert.match(await read('styles.css'), /\.skip-link:focus\{/);
});

test('the map and the controls have names a screen reader can speak', async () => {
  const html = await read('index.html');
  assert.match(html, /<canvas id="scene" role="img" aria-label="[^"]{20,}"/);
  assert.match(html, /<canvas id="minimap-canvas"[^>]*aria-hidden="true"/);
  assert.match(html, /<input type="range" id="speed-slider" aria-label="[^"]+"/);
  const effects = await read('src/features/world-effects.js');
  assert.match(effects, /<input id="scrub" type="range" aria-label="[^"]+"/);
  assert.match(effects, /_scrub\.setAttribute\('aria-valuetext', label\)/);
});

test('the English line of the loader is marked as English', async () => {
  assert.match(await read('index.html'), /<span lang="en">Calibrating shinobi world<\/span>/);
});

test('build-world, every builder it imports and every part of the terrain and the interface are preloaded, and nothing else is', async () => {
  // The graph tool already walks build-world.js and the composers below it.
  const { execFileSync } = await import('node:child_process');
  const graph = JSON.parse(execFileSync(process.execPath, ['scripts/module-graph.mjs', '--json'], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8',
  }));
  const builders = graph.files;
  assert.equal(builders.length, 29);
  const html = await read('index.html');
  const preloaded = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual([...preloaded].sort(), ['src/core/build-world.js', ...builders].sort());
  // Preloads only count for the importmap if they come after it.
  assert.ok(html.indexOf('type="importmap"') < html.indexOf('rel="modulepreload"'));
});

test('the builders yield between them so the loader can animate', async () => {
  const app = await read('src/app.js');
  const world = await read('src/core/build-world.js');
  assert.match(app, /const breathe = \(\) => Promise\.race\(/);
  assert.match(app, /buildWorld\(\{ breathe \}\)/);
  // Every builder but the loop is followed by a pause, and so is the welding:
  // the loop's setup and shader compilation start in a task of their own.
  const pauses = (world.match(/await breathe\(\)/g) || []).length;
  assert.equal(pauses, 14);
  assert.match(world, /runStaticBatch\([^\n]*\);\s*await breathe\(\);\s*await buildRenderLoop\(/);
  // A hidden tab throttles frames, so the wait must also end on a timer.
  assert.match(app, /setTimeout\(resolve, \d+\)/);
});

test('the terrain gives the page a turn between its parts and inside the heaviest one', async () => {
  const terrain = await read('src/world/terrain.js');
  assert.equal((terrain.match(/await breathe\(\)/g) || []).length, 8, 'one pause between each of the nine parts');
  // Laying down the landmasses and giving each its relief was one 0.8 s task.
  const land = await read('src/world/terrain/land.js');
  assert.match(land, /export async function buildTerrainLand\(\{ stage, breathe \}\)/);
  assert.match(land, /for\(const \{poly,color\} of ATLAS_LAND_SPECS\)\{[\s\S]*?await breathe\(\);[\s\S]*?\n\}/);
  assert.match(land, /for\(const mesh of \[\.\.\.landGroup\.children\]\)\{[\s\S]*?await breathe\(\);[\s\S]*?\n\}/);
});

test('shaders are compiled before the first frame instead of during it', async () => {
  const loop = await read('src/core/render-loop.js');
  const compile = loop.indexOf('await renderer.compileAsync(scene, camera)');
  const first = loop.lastIndexOf('\ntick();');
  assert.ok(compile > 0, 'the loop must compile the shaders first');
  assert.ok(compile < first, 'and only then start ticking');
});

test('the first frame is drawn in slices before the loop starts, and the scene is put back', async () => {
  const loop = await read('src/core/render-loop.js');
  const build = await read('src/core/build-world.js');
  const warm = loop.indexOf('async function warmUpFirstFrame()');
  const call = loop.indexOf('await warmUpFirstFrame()');
  const first = loop.lastIndexOf('\ntick();');
  const compile = loop.indexOf('await renderer.compileAsync(scene, camera)');
  assert.ok(compile < warm && warm < call && call < first, 'compile, then the warm-up, then the first tick');
  const body = loop.slice(warm, call);
  assert.match(body, /renderer\.render\(scene, camera\);\s*await breathe\(\);/, 'each slice is followed by a pause');
  assert.match(body, /isLight/, 'whatever holds a light stays visible, or the lit programs change');
  assert.match(body, /finally \{[\s\S]*?object\.visible = true;[\s\S]*?shadowMap\.needsUpdate = true;/, 'visibility and the shadow map are restored even on failure');
  assert.match(build, /buildRenderLoop\(\{[^}]*\bbreathe\b[^}]*\}\)/, 'the loop is given the pause');
});
