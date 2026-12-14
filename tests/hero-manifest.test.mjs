import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { NarutoHeroManifest: manifest } = await import('../src/data/hero-manifest.js');
const { NarutoKonohaPlan: plan } = await import('../src/data/konoha-plan.js');
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('a Konoha placement lands on the plan, on the ground', () => {
  const { placements, rejected } = manifest.resolve({ assets: [
    { id: 'gate', file: 'gate.glb', konoha: [0, 6.75], height: 3.2, rotationY: 90, replaces: ['Konoha landmark - Main Gate'] },
  ] }, plan);
  assert.deepEqual(rejected, []);
  const [gate] = placements;
  assert.deepEqual(gate.position, [plan.CENTER.x, plan.GROUND_Y, plan.CENTER.z + 6.75]);
  assert.equal(gate.scale, 3.2);
  assert.equal(gate.rotationY, Math.PI / 2);
  assert.deepEqual(gate.replaces, ['Konoha landmark - Main Gate']);
  assert.equal(gate.tint, null);
});

test('a world placement is taken as given', () => {
  const { placements } = manifest.resolve({ assets: [{ id: 'statue', file: 'statue.glb', world: [40, -18], y: 3, height: 5, tint: '#b04a30' }] }, plan);
  assert.deepEqual(placements[0].position, [40, 3, -18]);
  assert.equal(placements[0].tint, '#b04a30');
});

test('malformed entries are refused with a reason, not half-placed', () => {
  const { placements, rejected } = manifest.resolve({ assets: [
    { id: '../escape', file: 'a.glb', world: [0, 0], height: 1 },
    { id: 'path', file: '../../secret.glb', world: [0, 0], height: 1 },
    { id: 'nowhere', file: 'a.glb', height: 1 },
    { id: 'huge', file: 'a.glb', world: [0, 0], height: 900 },
    { id: 'paint', file: 'a.glb', world: [0, 0], height: 1, tint: 'red' },
    { id: 'twice', file: 'a.glb', world: [0, 0], height: 1 },
    { id: 'twice', file: 'b.glb', world: [0, 0], height: 1 },
    { id: 'off', file: 'a.glb', world: [0, 0], height: 1, enabled: false },
  ] }, plan);
  assert.deepEqual(placements.map((p) => p.id), ['twice']);
  assert.deepEqual(rejected.map((r) => r.id), ['../escape', 'path', 'nowhere', 'huge', 'paint', 'twice']);
  for (const { reason } of rejected) assert.ok(reason.length > 5);
});

test('no manifest, or an empty one, places nothing', () => {
  assert.deepEqual(manifest.resolve(null, plan), { placements: [], rejected: [] });
  assert.deepEqual(manifest.resolve({ assets: [] }, plan), { placements: [], rejected: [] });
});

test('the shipped manifest is valid', () => {
  const shipped = JSON.parse(read('assets/heroes/heroes.json'));
  assert.deepEqual(manifest.resolve(shipped, plan).rejected, []);
});

test('hero assets load after the world, from local files only', () => {
  const app = read('src/app.js');
  const loop = app.indexOf('await loadClassicScript(chunk);');
  const call = app.indexOf('loadHeroAssets(globalThis.narutoScene');
  assert.ok(loop > 0 && call > loop, 'heroes must load after the last chunk');
  assert.doesNotMatch(app.slice(call, app.indexOf('\n', call)), /await/, 'the world must not wait for heroes');
  const loader = read('src/world/hero-assets.js');
  assert.match(loader, /new URL\('\.\.\/\.\.\/assets\/heroes\/', import\.meta\.url\)/);
  assert.doesNotMatch(loader, /https?:\/\//);
  assert.match(read('scripts/vendor-libs.mjs'), /'loaders\/GLTFLoader\.js'/);
  assert.ok(readFileSync(new URL('../vendor/three/addons/loaders/GLTFLoader.js', import.meta.url)).length > 1000);
});
