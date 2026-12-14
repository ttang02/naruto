import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readTerrain } from './support/terrain-source.mjs';

const root=new URL('../',import.meta.url);

test('coastline uses layered ink and instanced surf instead of a neon additive rim',async()=>{
  const source=await readTerrain();
  assert.match(source,/Cartographic coast/);
  assert.match(source,/color:0x123d3e/);
  assert.match(source,/color:0x72c5bb/);
  assert.match(source,/function makeAtlasSurfStrokes\(specs\)/);
  assert.match(source,/Instanced painterly surf breaks/);
  assert.match(source,/blending:THREE\.NormalBlending/);
  assert.doesNotMatch(source,/color:0x45e2d5/);
  assert.doesNotMatch(source,/color:0x19c8c6/);
});
