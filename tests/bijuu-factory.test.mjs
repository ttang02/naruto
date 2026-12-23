import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// `three` does not resolve under Node, so these tests read the sources.
const scene = await readFile(new URL('../src/core/scene-bootstrap.js', import.meta.url), 'utf8');
const models = await readFile(new URL('../src/characters/bijuu-models.js', import.meta.url), 'utf8');
const design = await readFile(new URL('../src/world/atlas-design.js', import.meta.url), 'utf8');

test('the scene draws each beast with createBijuu at scale 1.6', () => {
  assert.match(scene, /import \{ createBijuu, bijuuColors \} from '\.\.\/characters\/bijuu-models\.js';/);
  assert.match(scene, /const m = createBijuu\(i, b\);/);
  assert.match(scene, /m\.scale\.setScalar\(1\.6\)/);
  assert.match(scene, /baseScale:1\.6/);
});

test('the old toy factories and the sharpen pass are gone', () => {
  for (const name of ['createSolarFox', 'createDuneTanuki', 'createAzureCat', 'createShellGuardian', 'createVolcanoApe',
    'createIvoryStag', 'createMoonSlug', 'createSkyBeetle', 'createAbyssBull', 'BIJUU_FACTORIES', 'spiritMaterial']) {
    assert.doesNotMatch(scene, new RegExp(name), `${name} should be removed from scene-bootstrap.js`);
  }
  assert.doesNotMatch(design, /sharpenBijuu/);
});

test('the nine creatures are listed in the order of their tails', () => {
  const list = models.match(/const CREATURES = \[([^\]]+)\];/);
  assert.ok(list, 'CREATURES list');
  assert.deepEqual(list[1].split(',').map((name) => name.trim()),
    ['tanuki', 'cat', 'turtle', 'ape', 'horse', 'slug', 'beetle', 'ox', 'fox']);
  for (const name of ['tanuki', 'cat', 'turtle', 'ape', 'horse', 'slug', 'beetle', 'ox', 'fox']) {
    assert.match(models, new RegExp(`function ${name}\\(b, data\\)`));
  }
});

test('each beast has as many tails as its number', () => {
  const body = (name) => {
    const start = models.indexOf(`function ${name}(b, data)`);
    const end = models.indexOf('\n}\n', start);
    return models.slice(start, end);
  };
  const expected = { tanuki: 1, cat: 2, turtle: 3, ape: 4, horse: 5, slug: 6, beetle: 7, ox: 8, fox: 9 };
  for (const [name, count] of Object.entries(expected)) {
    const source = body(name);
    const fans = [...source.matchAll(/fan\((\d+),/g)].map((m) => Number(m[1]));
    const singles = [...source.matchAll(/b\.tail\(/g)].length;
    // one call inside `[-1, 1].forEach(...)` draws two mirrored tails
    const mirrored = /\[-1, 1\]\.forEach\(\(sx\) => \{\s*b\.tail\(/.test(source) ? 2 : 1;
    const tails = fans.length ? fans.reduce((a, n) => a + n, 0) : singles * mirrored;
    assert.equal(tails, count, `${name} should have ${count} tail(s)`);
  }
});

test('the render loop can swing the tails and pulse the glow', () => {
  assert.match(models, /this\.group\.userData\.tails = this\.tails;/);
  assert.match(models, /this\.group\.userData\.mats = this\.glowing;/);
  assert.match(scene, /tails:m\.userData\.tails/);
  assert.match(scene, /mats:m\.userData\.mats/);
});

test('meshes are not named, so the static batcher may still weld what it can', () => {
  // only the creature's own group is named; no part inside it is
  assert.doesNotMatch(models.replace(/group\.name = `Bijuu \$\{index \+ 1\}`;/, ''), /\.name\s*=/);
});

test('what surrounds a beast takes the colours of its model', () => {
  assert.match(models, /export function bijuuColors\(index, data\)/);
  assert.match(scene, /import \{ createBijuu, bijuuColors \} from/);
  assert.match(scene, /Object\.assign\(b, bijuuColors\(i, b\)\);/);
  // the model is built first, from the original colours, and only then are they replaced
  assert.ok(scene.indexOf('createBijuu(i, b)') < scene.indexOf('bijuuColors(i, b)'));
});
