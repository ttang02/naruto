import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { NarutoBeastManifest as manifest } from '../src/data/beast-manifest.js';

const at = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(at(path), 'utf8');

test('a disabled beast is only given in preview', () => {
  const source = { assets: [{ tails: 9, file: 'fox.glb', enabled: false }, { tails: 1, file: 'tanuki.glb' }] };
  assert.deepEqual(manifest.resolve(source).models, [{ tails: 1, file: 'tanuki.glb' }]);
  assert.deepEqual(manifest.resolve(source, { preview: true }).models.map((m) => m.tails), [9, 1]);
});

test('only ?sculpt=1 asks for the preview', () => {
  assert.equal(manifest.wantsPreview('?phase=all&sculpt=1'), true);
  for (const search of ['', '?sculpt=0', '?sculpt']) assert.equal(manifest.wantsPreview(search), false);
});

test('malformed entries are dropped with a reason', () => {
  const { models, rejected } = manifest.resolve({ assets: [
    null, { tails: 10, file: 'a.glb' }, { tails: 2, file: '../secret.glb' }, { tails: 3, file: 'a.glb' }, { tails: 3, file: 'b.glb' },
  ] });
  assert.deepEqual(models, [{ tails: 3, file: 'a.glb' }]);
  assert.equal(rejected.length, 4);
  assert.deepEqual(manifest.resolve(null), { models: [], rejected: [] });
});

test('the shipped manifest is valid and its files exist', () => {
  const { models, rejected } = manifest.resolve(JSON.parse(read('assets/beasts/beasts.json')), { preview: true });
  assert.deepEqual(rejected, []);
  for (const { file } of models) assert.ok(existsSync(at(`assets/beasts/${file}`)), file);
});

test('sculpted beasts load after the world, which does not wait for them', () => {
  const app = read('src/app.js');
  const call = app.indexOf('loadBeastAssets(stage._bijuu');
  assert.ok(call > app.indexOf('await buildWorld('));
  assert.doesNotMatch(app.slice(app.lastIndexOf('\n', call), call), /await/);
});
