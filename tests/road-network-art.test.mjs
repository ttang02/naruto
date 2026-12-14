import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readTerrain } from './support/terrain-source.mjs';

const root=new URL('../',import.meta.url);

test('permanent roads are terrain ribbons with an instanced milestone layer',async()=>{
  const source=await readTerrain();
  assert.match(source,/function makeAtlasRoad\(points,opts=\{\}\)/);
  assert.match(source,/Painterly trade road ribbon/);
  assert.match(source,/Pigment road material/);
  assert.match(source,/vertexColors:true,roughness:1,metalness:0/);
  assert.match(source,/function makeRoadMilestones\(roads\)/);
  assert.match(source,/Instanced roadside milestones/);
  assert.match(source,/Atlas road and pilgrimage network/);
  assert.match(source,/globalThis\.AtlasRoadNetwork=Object\.freeze/);
  assert.doesNotMatch(source,/radius:0\.075,height:1\.88/);
});
