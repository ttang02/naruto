import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { readTerrain } from './support/terrain-source.mjs';

const terrainSource=await readTerrain();

test('atlas bridges expose six region-specific architectural silhouettes',()=>{
  assert.match(terrainSource,/function makeAtlasBridge\(cx, cy, rotation=0, scale=1, style='timber'\)/);
  for(const landmark of [
    'Earth stone arch',
    'Fire torii beam',
    'Wind bridge banner',
    'Lightning conductor',
    'Bamboo covered roof',
    'Rope suspension cable',
  ]) assert.match(terrainSource,new RegExp(`['\\\"]${landmark}['\\\"]`));
  assert.match(terrainSource,/group\.userData\.bridgeStyle=style/);
});

test('world crossings use every regional bridge language',()=>{
  const bridgeCalls=[...terrainSource.matchAll(/makeAtlasBridge\([^;]+?,\s*'(earth|fire|wind|lightning|bamboo|rope)'\)/g)];
  assert.deepEqual(new Set(bridgeCalls.map(([,style])=>style)),new Set(['earth','fire','wind','lightning','bamboo','rope']));
  assert.equal(bridgeCalls.length,6);
});
