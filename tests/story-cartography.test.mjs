import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readUi } from './support/ui-source.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');

test('story cartography loads after route events and before world effects', async () => {
  const source = await read('src/core/build-world.js');
  const routes = source.indexOf('buildRoutesAndUi({');
  const story = source.indexOf('buildStoryCartography({');
  const effects = source.indexOf('buildWorldEffects({');
  assert.ok(routes >= 0 && story > routes && effects > story);
});

test('the three eras receive distinct narrative traces and pulses', async () => {
  const source = await read('src/world/story-cartography.js');
  for (const phase of ['p1','p2','p3']) assert.match(source, new RegExp(`${phase}:\\{color:`));
  assert.match(source, /new THREE\.LineDashedMaterial/);
  assert.match(source, /new THREE\.InstancedMesh\(new THREE\.RingGeometry/);
  assert.match(source, /Narrative chakra pulse/);
  assert.match(source, /Selected story location beacon/);
});

test('story layer follows phase and location selection with close-view LOD', async () => {
  const story = await read('src/world/story-cartography.js');
  const ui = await readUi();
  const loop = await read('src/core/render-loop.js');
  assert.match(ui, /naruto:phase-selected/);
  assert.match(story, /naruto:phase-selected/);
  assert.match(story, /naruto:location-selected/);
  assert.match(story, /activeCamera\.position\.y>78\|\|cameraDistance>72/);
  assert.match(loop, /story\.tick\(t,camera,controls\.target\)/);
});
