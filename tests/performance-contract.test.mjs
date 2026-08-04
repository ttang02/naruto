import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('scene has bounded reusable water geometry and tier application', async () => {
  const source = await read('src/core/scene-bootstrap.js');
  assert.match(source, /PlaneGeometry\(960,\s*960,\s*80,\s*80\)/);
  assert.match(source, /PlaneGeometry\(960,\s*960,\s*48,\s*48\)/);
  assert.match(source, /function applySceneQuality\(/);
  assert.match(source, /bloomEnabled/);
  assert.doesNotMatch(source, /PlaneGeometry\(960,\s*960,\s*1[0-9]{2}/);
});

test('ocean shader keeps core realism without expensive decorative layers', async () => {
  const source = await read('src/core/scene-bootstrap.js');
  assert.match(source, /fresnel/i);
  assert.match(source, /specular/i);
  assert.match(source, /foam/i);
  assert.match(source, /uNight/);
  assert.doesNotMatch(source, /caustic/i);
  assert.doesNotMatch(source, /glitter/i);
  assert.doesNotMatch(source, /cloudR/);
});

test('quality UI exposes AUTO HD ECO and applies scene profiles', async () => {
  const source = await read('src/features/routes-and-ui.js');
  assert.match(source, /\['auto',\s*'hd',\s*'eco'\]/);
  assert.match(source, /aria-pressed/);
  assert.match(source, /applySceneQuality/);
  assert.match(source, /naruto\.quality/);
});

test('render loop gates hidden pages, bloom, labels, and adaptive quality', async () => {
  const source = await read('src/core/render-loop.js');
  assert.match(source, /document\.hidden/);
  assert.match(source, /adaptiveQualityState\.pushFrame/);
  assert.match(source, /bloomEnabled/);
  assert.match(source, /labelStride/);
});
