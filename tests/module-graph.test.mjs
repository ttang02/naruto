import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));

/* The chunk loader leaves every dependency implicit, so the only way to know
   whether the tangle is getting better or worse is to measure it. These are
   ratchets: they fail when the graph regresses, and they are meant to be
   tightened as `docs/modules-es.md` advances. */
const graph = JSON.parse(execFileSync(
  process.execPath,
  ['scripts/module-graph.mjs', '--json'],
  { cwd: root, encoding: 'utf8' },
));

/* Measured as the migration advances. Only ever lower these.
   opened at 26 chunks / 701 shared names / 234 cross-chunk uses. */
const BUDGET = { cycles: 0, largestCycle: 0, forward: 0, chunks: 14, crossChunkUses: 225 };

test('no new cycle appears between chunks', () => {
  assert.ok(
    graph.cycles.length <= BUDGET.cycles,
    `cycles: ${graph.cycles.length} > ${BUDGET.cycles}. ${JSON.stringify(graph.cycles)}`,
  );
  const largest = Math.max(0, ...graph.cycles.map((cycle) => cycle.length));
  assert.ok(largest <= BUDGET.largestCycle, `largest cycle is ${largest}, budget ${BUDGET.largestCycle}`);
});

test('nothing new is used before the chunk that declares it runs', () => {
  assert.ok(
    graph.forward.length <= BUDGET.forward,
    `forward references: ${graph.forward.length} > ${BUDGET.forward}\n`
    + graph.forward.map((entry) => `  ${entry.from} → ${entry.to}: ${entry.names.join(', ')}`).join('\n'),
  );
});

test('one name is never declared by two chunks', () => {
  // They share a single lexical scope: a second declaration is a runtime error
  // waiting for the two files to be loaded in the same page.
  assert.deepEqual(graph.duplicated, []);
});

test('the shared surface does not grow', () => {
  const shared = graph.edges.reduce((total, chunk) => (
    total + chunk.to.reduce((count, target) => count + target.names.length, 0)
  ), 0);
  // Not the same figure as the summary's "shared names": this counts the uses
  // that actually cross a boundary, which is what the migration has to shrink.
  assert.ok(shared > 0, 'the graph should not be empty');
  assert.ok(shared <= BUDGET.crossChunkUses, `cross-chunk uses: ${shared} > ${BUDGET.crossChunkUses}`);
});

test('files keep leaving the shared scope', () => {
  // Each step moves chunks out of the loader and into the module graph.
  assert.ok(
    graph.order.length <= BUDGET.chunks,
    `classic chunks: ${graph.order.length} > ${BUDGET.chunks}`,
  );
  assert.ok(graph.modules.length >= 15, `ES modules: ${graph.modules.length}`);
});

test('the seams that broke the cycle are still seams', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (path) => readFile(new URL(path, new URL('../', import.meta.url)), 'utf8');
  const markers = await read('src/characters/actors-and-markers.js');
  const ui = await read('src/features/routes-and-ui.js');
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
