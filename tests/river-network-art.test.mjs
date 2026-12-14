import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { readTerrain } from './support/terrain-source.mjs';

const terrainSource=await readTerrain();

test('continental rivers are painterly terrain ribbons rather than emissive tubes',()=>{
  const riverFactory=terrainSource.slice(terrainSource.indexOf('function makeAtlasRiver'),terrainSource.indexOf('function makeRiverSandbars'));
  assert.match(riverFactory,/new THREE\.BufferGeometry\(\)/);
  assert.match(riverFactory,/columns=\[-0\.64,-0\.48,0,0\.48,0\.64\]/);
  assert.match(terrainSource,/ATLAS_RIVER_MATERIAL\.name='Pigment river and bank material'/);
  assert.match(riverFactory,/new THREE\.Mesh\(geometry,ATLAS_RIVER_MATERIAL\)/);
  assert.match(riverFactory,/Painterly continental river/);
  assert.doesNotMatch(riverFactory,/TubeGeometry|emissive|AdditiveBlending/);
});

test('river network widens downstream and batches sediment details',()=>{
  assert.match(terrainSource,/baseWidth\*\(0\.76\+t\*0\.5\)/);
  assert.match(terrainSource,/function makeRiverSandbars\(rivers\)/);
  assert.match(terrainSource,/new THREE\.InstancedMesh\(new THREE\.CircleGeometry\(0\.24,12\)/);
  assert.match(terrainSource,/Instanced river sandbars/);
  assert.match(terrainSource,/Atlas painterly river network/);
  assert.match(terrainSource,/globalThis\.AtlasRiverNetwork=Object\.freeze/);
  assert.doesNotMatch(terrainSource,/makeAtlasLine\(/);
});
