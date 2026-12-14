import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { readTerrain } from './support/terrain-source.mjs';

const terrainSource=await readTerrain();

test('atlas waterfalls use sculpted landscape layers instead of emissive rectangles',()=>{
  assert.match(terrainSource,/function makeAtlasWaterRibbon\(width,height,seed=0\)/);
  assert.match(terrainSource,/function makeAtlasWaterfall\(cx, cy, height=4, style='mountain'\)/);
  for(const layer of [
    'Waterfall rock escarpment',
    'Layered waterfall ribbon',
    'Waterfall shaded plunge pool',
    'Waterfall plunge foam',
    'Instanced waterfall mist',
  ]) assert.match(terrainSource,new RegExp(`['\\\"]${layer}['\\\"]`));
  assert.doesNotMatch(terrainSource,/emissiveIntensity:0\.65/);
  assert.match(terrainSource,/group\.userData\.waterfallStyle=style/);
});

test('atlas places distinct mountain and forest waterfall silhouettes',()=>{
  const waterfallCalls=[...terrainSource.matchAll(/makeAtlasWaterfall\([^;]+?,\s*'(mountain|forest)'\)/g)];
  assert.deepEqual(waterfallCalls.map(([,style])=>style),['mountain','forest']);
  assert.match(terrainSource,/style==='forest'/);
  assert.match(terrainSource,/Forest waterfall moss ledge/);
});
