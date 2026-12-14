import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readUi } from './support/ui-source.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');

test('Chomei is positioned at the Takigakure landmark', async () => {
  const source = await read('src/core/scene-bootstrap.js');
  assert.match(source, /\{x:-15, z:8,\s+c:0x4caf50[^\n]+nm:'Chōmei'/);
});

test('overview Bijuu use lightweight clickable chakra seals', async () => {
  const atlas = await read('src/world/atlas-design.js');
  const scene = await read('src/core/scene-bootstrap.js');
  const ui = await readUi();
  assert.match(atlas, /Bijuu overview chakra core/);
  assert.match(atlas, /Bijuu overview chakra ring/);
  assert.match(atlas, /Bijuu overview tails/);
  assert.match(atlas, /entry\.m\.visible=detailed/);
  assert.match(atlas, /inspectionView&&targetDistance<8\.5/);
  assert.match(scene, /b\.overviewProxy/);
  assert.match(ui, /b\.overviewProxy/);
});

test('Bijuu LOD is updated by the render loop', async () => {
  const loop = await read('src/core/render-loop.js');
  assert.match(loop, /atlas\.tickBijuuLod\(t,camera,controls\.target\)/);
});
