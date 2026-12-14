import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { readTerrain } from './support/terrain-source.mjs';

const terrainSource=await readTerrain();

test('forest clusters use fused coloured silhouettes in one instanced draw call',()=>{
  const treeFactory=terrainSource.slice(terrainSource.indexOf('function makeAtlasTreeGeometry'),terrainSource.indexOf('function forestCluster'));
  const forestFactory=terrainSource.slice(terrainSource.indexOf('function forestCluster'),terrainSource.indexOf('// Illustrated cartography details'));
  assert.match(treeFactory,/new THREE\.BufferGeometry\(\)/);
  assert.match(treeFactory,/Float32BufferAttribute\(colors,3\)/);
  assert.match(terrainSource,/ATLAS_TREE_MATERIAL\.name='Shared atlas forest pigment'/);
  assert.match(forestFactory,/new THREE\.InstancedMesh\(geometry,ATLAS_TREE_MATERIAL,n\)/);
  assert.match(forestFactory,/forest\.castShadow=n<=45/);
  assert.doesNotMatch(forestFactory,/Math\.random|ConeGeometry/);
});

test('major forest biomes expose stable distinct tree languages',()=>{
  assert.match(terrainSource,/style==='pine'/);
  assert.match(terrainSource,/style==='cypress'/);
  assert.match(terrainSource,/style==='bamboo'/);
  for(const style of ['broadleaf','pine','cypress','bamboo']){
    assert.match(terrainSource,new RegExp(`forestCluster\\([^;]+?, '${style}'\\)`));
  }
  assert.match(terrainSource,/forest\.userData\.forestStyle=style/);
  assert.match(terrainSource,/Math\.imul\(state,1664525\)\+1013904223/);
});
