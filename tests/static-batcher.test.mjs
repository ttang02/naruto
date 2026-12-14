import assert from 'node:assert/strict';
import test from 'node:test';

await import('../src/core/static-batcher.js');
const { isBatchable, batchKey, planBatches, DEFAULT_SKIP } = globalThis.NarutoStaticBatcher;

const mesh = (overrides = {}) => ({
  isMesh: true,
  visible: true,
  name: '',
  children: [],
  userData: {},
  castShadow: false,
  receiveShadow: false,
  renderOrder: 0,
  frustumCulled: true,
  material: { uuid: 'm1', transparent: false },
  geometry: { attributes: { position: {} }, index: null },
  ...overrides,
});

const descriptor = (overrides = {}) => ({
  id: 0,
  material: 'm1',
  attributes: ['position', 'normal'],
  indexed: true,
  castShadow: false,
  receiveShadow: false,
  renderOrder: 0,
  frustumCulled: true,
  ...overrides,
});

test('only anonymous, opaque, leaf meshes may be welded', () => {
  assert.equal(isBatchable(mesh()), true);

  // Anything that another module can still address must survive as itself.
  assert.equal(isBatchable(mesh({ name: 'Instanced river sandbars' })), false);
  assert.equal(isBatchable(mesh({ userData: { atlasOutline: true } })), false);
  assert.equal(isBatchable(mesh({ children: [{}] })), false);
  assert.equal(isBatchable(mesh({ isInstancedMesh: true })), false);
  assert.equal(isBatchable(mesh({ isSkinnedMesh: true })), false);

  // Hidden meshes cost nothing, and merging them would make them visible.
  assert.equal(isBatchable(mesh({ visible: false })), false);

  // Transparency is sorted per object; a merged buffer freezes that order.
  assert.equal(isBatchable(mesh({ material: { uuid: 'm1', transparent: true } })), false);
  assert.equal(isBatchable(mesh({ material: { uuid: 'm1', depthWrite: false } })), false);

  assert.equal(isBatchable(mesh({ material: [{ uuid: 'm1' }, { uuid: 'm2' }] })), false);
  assert.equal(isBatchable(mesh({ geometry: { attributes: {} } })), false);
  assert.equal(isBatchable(null), false);
});

test('a layer whose names are documentation can opt back in', () => {
  const named = mesh({ name: 'Kiri tidal dock 3' });
  // A name is how other code finds a mesh, so it disqualifies one by default.
  assert.equal(isBatchable(named), false);
  // Unless the layer says its names are for the reader, not for lookup.
  assert.equal(isBatchable(named, true), true);
  // Everything else still applies.
  assert.equal(isBatchable(mesh({ name: 'x', userData: { pinned: 1 } }), true), false);
  assert.equal(isBatchable(mesh({ name: 'x', visible: false }), true), false);
});

test('the batch key separates every piece of draw state', () => {
  const base = batchKey(descriptor());
  assert.equal(batchKey(descriptor({ attributes: ['normal', 'position'] })), base, 'attribute order is not state');

  for (const change of [
    { material: 'm2' },
    { attributes: ['position'] },
    { indexed: false },
    { castShadow: true },
    { receiveShadow: true },
    { renderOrder: 1 },
    { frustumCulled: false },
  ]) {
    assert.notEqual(batchKey(descriptor(change)), base, `${Object.keys(change)[0]} must split the batch`);
  }
});

test('planning groups by draw state and skips lone meshes', () => {
  const batches = planBatches([
    descriptor({ id: 0 }),
    descriptor({ id: 1 }),
    descriptor({ id: 2, material: 'm2' }),
    descriptor({ id: 3, castShadow: true }),
    descriptor({ id: 4, castShadow: true }),
    descriptor({ id: 5, castShadow: true }),
  ]);

  assert.equal(batches.length, 2);
  assert.deepEqual(batches.map((batch) => batch.ids), [[0, 1], [3, 4, 5]]);
});

test('objects a module still holds a reference to are preserved', () => {
  const { collectPreserved } = globalThis.NarutoStaticBatcher;
  // An actor rig: the walk cycle rotates the arms through `userData`.
  const armL = { isObject3D: true, traverse(v) { v(this); } };
  const glove = { isObject3D: true, traverse(v) { v(this); } };
  const armR = { isObject3D: true, traverse(v) { v(this); glove.traverse(v); } };
  const rig = { userData: { armL, armR, mats: { vestM: {} } } };
  const rock = { userData: {} };

  const preserved = collectPreserved({ traverse(v) { [rig, armL, armR, rock].forEach(v); } });

  assert.ok(preserved.has(armL));
  assert.ok(preserved.has(armR));
  // Whatever hangs off a referenced limb moves with it, so it is spared too.
  assert.ok(preserved.has(glove));
  assert.ok(!preserved.has(rock), 'plain scenery must stay eligible');
  assert.equal(preserved.size, 3);
});

test('a list of objects parked in userData is preserved too', () => {
  const { collectPreserved } = globalThis.NarutoStaticBatcher;
  // The truth-seeking orbs are placed one by one every frame. Welded into a
  // single buffer, `children[i]` found one mesh where six orbs used to be and
  // the frame threw on every tick.
  const orbs = Array.from({ length: 6 }, () => ({ isObject3D: true, traverse(v) { v(this); } }));
  const group = { userData: { orbs } };

  const preserved = collectPreserved({ traverse(v) { [group, ...orbs].forEach(v); } });

  assert.equal(preserved.size, 6);
  for (const orb of orbs) assert.ok(preserved.has(orb));
});

test('layers rebuilt at runtime are skipped outright', () => {
  // Welding these would be undone the next time a route redraws them.
  for (const name of ['Atlas painterly river network', 'Atlas trade road network']) {
    assert.ok(DEFAULT_SKIP.has(name), `${name} must not be welded`);
  }
});

test('the batcher stays inert without a scene or a merge helper', () => {
  const { batchScene } = globalThis.NarutoStaticBatcher;
  assert.deepEqual(batchScene(null), { roots: 0, merged: 0, removed: 0 });
  assert.deepEqual(batchScene({ children: [] }, { THREE: {}, BufferGeometryUtils: {} }), { roots: 0, merged: 0, removed: 0 });
});

test('shared geometry is only disposed once nothing else draws it', () => {
  const { countGeometryUse } = globalThis.NarutoStaticBatcher;
  const shared = { uuid: 'g-shared' };
  const own = { uuid: 'g-own' };
  const scene = {
    traverse(visit) {
      // A wall, its ink outline reusing the same buffers, and a lone rock.
      [{ geometry: shared }, { geometry: shared }, { geometry: own }, {}].forEach(visit);
    },
  };

  const usage = countGeometryUse(scene);
  assert.equal(usage.get('g-shared'), 2);
  assert.equal(usage.get('g-own'), 1);
});
