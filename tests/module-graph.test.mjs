import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));

/* The builders pass what they share through `src/core/build-world.js`: each is
   given the results of the ones before it and returns what the ones after it
   read. The graph tool reads that wiring and each builder's own signature,
   destructuring and return, and these tests fail when any of them disagree. */
const graph = JSON.parse(execFileSync(
  process.execPath,
  ['scripts/module-graph.mjs', '--json'],
  { cwd: root, encoding: 'utf8' },
));

/* Measured as the migration advances. Only ever lower these.
   opened at 26 chunks / 701 shared names / 234 cross-chunk uses. */
const BUDGET = { builders: 14, files: 29, crossBuilderUses: 234, crossPartUses: 63 };

test('a builder only asks for what the one before it returns', () => {
  // Destructuring a missing name gives `undefined`, not an error: the line that
  // uses it fails later, on the first click that reaches it.
  assert.deepEqual(graph.missing, []);
});

test('nothing is given to a builder before it has been built', () => {
  assert.deepEqual(graph.forward, []);
  assert.deepEqual(graph.mismatched, []);
});

test('nothing is returned that no builder reads', () => {
  // A surface nobody reads is a surface somebody will start to rely on.
  assert.deepEqual(graph.unused, []);
});

test('a builder takes nothing it does not use', () => {
  // A name destructured and never read is a dependency on paper: the graph
  // counts it, the next reader looks for where it goes, and it goes nowhere.
  assert.deepEqual(graph.idle, []);
});

test('the shared surface does not grow', () => {
  assert.equal(graph.builders.length, BUDGET.builders);
  // The fourteen builders and the nine parts of the terrain.
  assert.equal(graph.files.length, BUDGET.files);
  assert.ok(graph.crossPartUses <= BUDGET.crossPartUses, `names read across parts: ${graph.crossPartUses} > ${BUDGET.crossPartUses}`);
  assert.ok(graph.crossBuilderUses > 0, 'the graph should not be empty');
  assert.ok(
    graph.crossBuilderUses <= BUDGET.crossBuilderUses,
    `names read across builders: ${graph.crossBuilderUses} > ${BUDGET.crossBuilderUses}`,
  );
});

test('the seams that broke the cycle are still seams', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (path) => readFile(new URL(path, new URL('../', import.meta.url)), 'utf8');
  const markers = await read('src/characters/actors-and-markers.js');
  const { readUi } = await import('./support/ui-source.mjs');
  const ui = await readUi();
  const effects = await read('src/features/world-effects.js');
  const loop = await read('src/core/render-loop.js');

  /* Three calls became three announcements. Calling straight through again
     would put the cycle back without any test noticing otherwise. */
  for (const name of ['naruto:place-activated', 'naruto:place-entered', 'naruto:place-left']) {
    assert.ok(markers.includes(name), `the markers must announce ${name}`);
    assert.ok(ui.includes(name), `the dossier must listen for ${name}`);
  }
  assert.ok(!/selectLocation\(/.test(markers), 'the markers must not call into the dossier');
  assert.ok(!/showTip\(|hideTip\(/.test(markers), 'the markers must not drive the tooltip');

  assert.ok(ui.includes('naruto:bijuu-struck'), 'the interface must announce the hit');
  assert.ok(effects.includes('naruto:bijuu-struck'), 'the blast must answer it');
  assert.ok(!/fireBijudama\(hit\)/.test(ui), 'the interface must not fire the blast itself');

  // The frame clock belongs to the loop that reads it.
  assert.match(loop, /const clock = new THREE\.Clock\(\)/);
  assert.ok(!effects.includes('const clock = new THREE.Clock()'), 'the clock must have left the effects');
});

/* Step 5b: importing a builder builds nothing. Everything before the build
   function is an import or a comment, so loading the modules in any order, or
   not at all, cannot change the world. */
test('a builder module has nothing to run until it is called', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const file of graph.files) {
    const source = (await readFile(new URL(`../${file}`, import.meta.url), 'utf8')).replace(/^﻿/, '');
    const fn = source.match(/^export (?:async )?function (build\w+)\(/m)?.[1];
    assert.ok(fn, `${file} must export a build function`);
    const at = source.search(new RegExp(`^export (?:async )?function ${fn}\\(`, 'm'));
    assert.ok(at > 0, `${file} must export ${fn}`);
    const before = source.slice(0, at)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^import[\s\S]*?from\s+'[^']+';/gm, '')
      .replace(/^\s*\/\/.*$/gm, '')
      .trim();
    assert.equal(before, '', `${file} runs code outside ${fn}: ${before.slice(0, 80)}`);
    assert.equal((source.match(/^export /gm) || []).length, 1, `${file} exports more than its builder`);
  }
});

test('the builders are modules, called in one place', async () => {
  const { readFile } = await import('node:fs/promises');
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /await import\('\.\/core\/build-world\.js'\)/);
  assert.ok(!app.includes('loadClassicScript'), 'no builder is a classic script any more');
  assert.ok(!app.includes('const chunks'), 'the chunk list was replaced by build-world.js');
});
