import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readUi } from './support/ui-source.mjs';
import { readTerrain } from './support/terrain-source.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('scene has bounded reusable water geometry and tier application', async () => {
  const source = await read('src/core/scene-bootstrap.js');
  assert.match(source, /PlaneGeometry\(960,\s*960,\s*80,\s*80\)/);
  assert.match(source, /PlaneGeometry\(960,\s*960,\s*48,\s*48\)/);
  assert.match(source, /function applySceneQuality\(/);
  assert.match(source, /bloomEnabled/);
  assert.match(source, /!document\.body\.classList\.contains\('map-only'\)/);
  assert.doesNotMatch(source, /PlaneGeometry\(960,\s*960,\s*1[0-9]{2}/);
});

test('atlas keeps canonical villages at every zoom level', async () => {
  const atlas = await read('src/world/atlas-design.js');
  const loop = await read('src/core/render-loop.js');
  assert.match(atlas, /const canonicalVillages=\[konohaVillage,sunaVillage,iwaVillage,kumoVillage,kiriVillage\]/);
  assert.match(atlas, /village\.visible=true/);
  assert.match(atlas, /document\.body\.dataset\.atlasLod=lodMode/);
  assert.doesNotMatch(atlas, /const overviewVillages=\[makeAtlasKonoha/);
  assert.doesNotMatch(atlas, /village\.visible=canonicalVisible/);
  assert.match(loop, /atlas\.tickVillageLod\(camera,controls\.target\)/);
});

test('inspection LOD fades remote labels and inactive markers', async () => {
  const css = await read('styles.css');
  assert.match(css, /body\.map-only\[data-atlas-lod="inspection"\] \.wlabel--mega/);
  assert.match(css, /body\.map-only\[data-atlas-lod="inspection"\] \.wmark:not\(\.is-active\)/);
});

test('ocean shader keeps core realism without expensive decorative layers', async () => {
  const source = await read('src/core/scene-bootstrap.js');
  const terrain = await readTerrain();
  assert.match(source, /fresnel/i);
  assert.match(source, /specular/i);
  assert.match(source, /foam/i);
  assert.match(source, /gerstner/i);
  assert.match(source, /uCoastMap/);
  assert.match(source, /skyReflection/);
  assert.match(source, /paintWarp/);
  assert.match(source, /uNight/);
  assert.match(terrain, /buildAtlasCoastDistanceMap/);
  assert.doesNotMatch(source, /caustic/i);
  assert.doesNotMatch(source, /glitter/i);
  assert.doesNotMatch(source, /cloudR/);
});

test('atmospheric sky has procedural clouds and follows the active camera', async () => {
  const scene = await read('src/core/scene-bootstrap.js');
  const loop = await read('src/core/render-loop.js');
  const ui = await readUi();
  assert.match(scene, /uCloudCover/);
  assert.match(scene, /float fbm\(/);
  assert.match(scene, /sunDisc/);
  assert.match(scene, /horizonHaze/);
  assert.match(loop, /skyDome\.position\.copy\(camera\.position\)/);
  assert.match(ui, /uMid\.value\.copy\(SKY_DAY\.mid\)/);
  assert.match(ui, /uSkyHor\.value\.copy/);
});

test('quality UI exposes AUTO HD ECO and applies scene profiles', async () => {
  const source = await readUi();
  assert.match(source, /\['auto',\s*'hd',\s*'eco'\]/);
  assert.match(source, /aria-pressed/);
  assert.match(source, /applySceneQuality/);
  assert.match(source, /naruto\.quality/);
});

test('render loop gates hidden pages, bloom, labels, and adaptive quality', async () => {
  const source = await read('src/core/render-loop.js');
  assert.match(source, /document\.hidden/);
  // The adaptive controller lives in the render-state holder now.
  assert.match(source, /renderState\.adaptive\.pushFrame/);
  assert.match(source, /bloomEnabled/);
  assert.match(source, /labelStride/);
});
