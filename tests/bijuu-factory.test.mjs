import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../src/core/scene-bootstrap.js', import.meta.url), 'utf8');
const miniFactories = [
  'createSolarFox', 'createDuneTanuki', 'createAzureCat',
  'createShellGuardian', 'createVolcanoApe', 'createIvoryStag',
  'createMoonSlug', 'createSkyBeetle', 'createAbyssBull',
];

test('renders all bijuu from spiritsMini factories at scale 1.6', () => {
  for (const factory of miniFactories) {
    assert.match(source, new RegExp(`function ${factory}\\(`));
  }
  assert.match(source, /m\.scale\.setScalar\(1\.6\)/);
  assert.match(source, /baseScale:1\.6/);
  assert.match(source, /const BIJUU_FACTORIES = \[/);
});

test('uses the material factory without shadowing it in addSpirit', () => {
  assert.match(source, /const mesh = new THREE\.Mesh\(geo, spiritMaterial\(color\)\);/);
  assert.doesNotMatch(source, /const spiritMaterial = new THREE\.Mesh\(geo, spiritMaterial\(color\)\);/);
});
