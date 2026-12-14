import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readTerrain } from './support/terrain-source.mjs';

const root=new URL('../',import.meta.url);
const read=(path)=>readFile(new URL(path,root),'utf8');

test('coasts are cliffs that reach the sea, with a sandy lip and an ink line',async()=>{
  const coast=await read('src/world/environment/coast.js');
  const terrain=await readTerrain();
  assert.match(coast,/Atlas coast cliffs/);
  assert.match(coast,/Atlas coast ink/);
  assert.match(terrain,/raiseShores\(shoreGroup, shores\)/);
  // The sea lies at -2.5: the foot of the cliff has to go under it.
  const depths=[...coast.slice(coast.indexOf('const PROFILE'),coast.indexOf('const SHORES')).matchAll(/\[(-?[\d.]+),/g)].map(([,y])=>Number(y));
  assert.ok(Math.min(...depths)<-2.5,'the cliff stops above the water');
});

test('the shore follows the coastline instead of the grid it is cut from',async()=>{
  const terrain=await readTerrain();
  assert.match(terrain,/nearestOnEdge\(arr\[v\*3\], -arr\[v\*3\+2\], pts\)/);
});

test('foam is drawn by the ocean from the coast distance, not by floating strips',async()=>{
  const terrain=await readTerrain();
  const sea=await read('src/core/scene-bootstrap.js');
  assert.match(terrain,/const COAST_REACH = 7;/);
  assert.match(sea,/float away = \(1\.0 - coast\) \* 7\.0;/);
  assert.doesNotMatch(terrain,/painterly surf breaks|AdditiveBlending, ?depthWrite:false,\s*\}\);\s*const line/);
});
