import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');

test('story cartography loads after route events and before world effects', async () => {
  const source = await read('src/app.js');
  const routes = source.indexOf("'./features/routes-and-ui.js'");
  const story = source.indexOf("'./world/story-cartography.js'");
  const effects = source.indexOf("'./features/world-effects.js'");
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
  const ui = await read('src/features/routes-and-ui.js');
  const loop = await read('src/core/render-loop.js');
  assert.match(ui, /naruto:phase-selected/);
  assert.match(story, /naruto:phase-selected/);
  assert.match(story, /naruto:location-selected/);
  assert.match(story, /activeCamera\.position\.y>78\|\|cameraDistance>72/);
  assert.match(loop, /globalThis\.StoryCartography\?\.tick\(t,camera,controls\.target\)/);
});
