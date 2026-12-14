import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readUi } from './support/ui-source.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('major villages expose close oblique cinematic shots and presentation copy', async () => {
  const source = await read('src/world/canonical-village-art.js');

  for (const id of ['konoha', 'suna', 'iwa', 'kumo', 'kiri']) {
    assert.match(source, new RegExp(`${id}:\\{[^\\n]+distance:[45][0-9]`));
  }
  assert.match(source, /elevation:0\.[5-7]/);
  assert.match(source, /presentation:\{eyebrow:/);
  assert.match(await read('src/world/konoha/village.js'), /Konoha landmark - Main Gate/);
  for (const [id, name] of [['suna', 'Suna landmark - Canyon Gate'], ['iwa', 'Iwa landmark - Suspended Bridge'],
    ['kumo', 'Kumo landmark - Storm Towers'], ['kiri', 'Kiri landmark - Mist Port']]) {
    const village = await read(`src/world/villages/${id}.js`);
    assert.ok(village.includes(name), `${id} carries ${name}`);
    // The camera shots look where the village is built.
    const [, x, z] = village.match(/const CX = (-?[0-9]+), CZ = (-?[0-9]+)/);
    assert.ok(source.includes(`${id}:{group:${id}Village,center:new THREE.Vector3(${x},1.25,${z})`), `${id} is centred on its camera`);
  }
  assert.equal((source.match(/description:'/g) || []).length, 15);
  assert.equal((source.match(/target:\[/g) || []).length, 15);
  assert.match(source, /function focusLandmark\(id,index\)/);
  assert.match(source, /Active landmark beacon/);
});

test('village focus lowers the orbit limit and sequences camera and UI with GSAP', async () => {
  const source = await readUi();

  assert.match(source, /controls\.minDistance=28/);
  assert.match(source, /controls\.minDistance=92/);
  assert.match(source, /gsap\.timeline/);
  assert.match(source, /enterVillageFocus\(loc,villageShot\)/);
  assert.match(source, /village-cinematic__exit/);
  assert.match(source, /aria-hidden/);
  assert.match(source, /Number\.isFinite\(options\?\.elevation\)/);
  assert.match(source, /focusVillageLandmark\(index\)/);
  assert.match(source, /focusVillageOverview\(\)/);
  assert.match(source, /ArrowRight/);
  assert.match(source, /ArrowLeft/);
});

test('village focus removes map label clutter and preserves a responsive title card', async () => {
  const css = await read('styles.css');

  assert.match(css, /body\.village-focus #labels \.wlabel/);
  assert.match(css, /body\.village-focus #labels \.wmark/);
  assert.match(css, /\.village-cinematic__card/);
  assert.match(css, /\.village-cinematic__description/);
  assert.match(css, /\.village-cinematic__stepper/);
  assert.match(css, /button\.is-active/);
  assert.match(css, /@media \(max-width:760px\)[\s\S]+\.village-cinematic__exit/);
});
