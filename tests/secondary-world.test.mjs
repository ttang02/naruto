import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');

test('secondary world loads after terrain and before marker generation', async () => {
  const source = await read('src/app.js');
  const terrain = source.indexOf("'./world/terrain.js'");
  const secondary = source.indexOf("'./world/secondary-world.js'");
  const markers = source.indexOf("'./characters/actors-and-markers.js'");
  assert.ok(terrain >= 0 && secondary > terrain && markers > secondary);
});

test('secondary nations are searchable locations with authored close shots', async () => {
  const source = await read('src/data/world.js');
  for (const id of ['ame','kusa','taki','oto','uzushio','yuga','snow-country']) {
    assert.match(source, new RegExp(`id:'${id}'`));
  }
  assert.match(source, /camera:\{distance:/);
  const ui = await read('src/features/routes-and-ui.js');
  assert.match(ui, /const locationShot = villageShot \|\| loc\.camera \|\| null/);
});

test('world pass blends biomes and gives secondary nations distinct silhouettes', async () => {
  const source = await read('src/world/secondary-world.js');
  assert.match(source, /function makeBiomeRibbon\(/);
  for (const transition of ['Feu vers Vent','Feu vers Fer','Terre vers Feu','Contreforts de Foudre','Marais du Pays de l Eau']) {
    assert.match(source, new RegExp(transition));
  }
  for (const builder of ['createAmegakure','createTaki','createKusa','createOtogakure','createUzushio','createIronSummit','createSnowCitadel']) {
    assert.match(source, new RegExp(`function ${builder}\\(`));
  }
});

test('micro landmarks, traffic and local weather are protected by camera LOD', async () => {
  const source = await read('src/world/secondary-world.js');
  assert.match(source, /new THREE\.InstancedMesh/);
  assert.match(source, /Amegakure local rain/);
  assert.match(source, /Secondary nation territory signatures/);
  assert.match(source, /Land of Snow local flurries/);
  assert.match(source, /Waterfall mist and hot spring steam/);
  assert.match(source, /Uzushio floating seal motes/);
  assert.match(source, /Amegakure storm beacon/);
  assert.match(source, /Moving trade convoy/);
  assert.match(source, /microLayer\.visible=close/);
  assert.match(source, /detailLayer\.visible=lifeLayer\.visible=mid/);
  const loop = await read('src/core/render-loop.js');
  assert.match(loop, /globalThis\.SecondaryWorld\?\.tick\(t,camera\)/);
});

test('atlas presentation preserves biome colour at overview altitude', async () => {
  const ui = await read('src/features/routes-and-ui.js');
  assert.match(ui, /const overviewFog = THREE\.MathUtils\.smoothstep\(camera\.position\.y, 82, 205\)/);
  assert.match(ui, /scene\.fog\.near = THREE\.MathUtils\.lerp\(108, 205, overviewFog\)/);
  assert.match(ui, /scene\.fog\.far = THREE\.MathUtils\.lerp\(330, 520, overviewFog\)/);
  const css = await read('styles.css');
  assert.match(css, /filter:saturate\(1\.2\) contrast\(1\.12\) brightness\(\.96\)/);
});
