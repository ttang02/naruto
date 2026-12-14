import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('reference art pass loads after canonical villages and before interaction',async()=>{
  const app=await read('src/core/build-world.js');
  const canonical=app.indexOf('buildCanonicalVillageArt({');
  const reference=app.indexOf('buildReferenceWorldDesign({');
  const routes=app.indexOf('buildRoutesAndUi({');
  assert.ok(canonical>=0&&reference>canonical&&routes>reference);
});

test('five great nations expose distinct biome material and architecture grammar',async()=>{
  const source=await read('src/world/reference-world-design.js');
  for(const term of ['Forest kingdom','Desert basin','Stone spires','Cloud peaks','Mist archipelago']) assert.match(source,new RegExp(term));
  // Konoha's landmarks are built with the village itself.
  assert.match(await read('src/world/konoha/village.js'),/Konoha forest temple/);
  for(const [id,landmark] of [['suna','Suna wind seal'],['iwa','Iwa aqueduct channel'],['kumo','Kumo sky bridge'],['kiri','Kiri tidal lighthouse']]){
    assert.ok((await read(`src/world/villages/${id}.js`)).includes(landmark),landmark);
  }
});

test('expanded world regions receive authored silhouettes from the board',async()=>{
  // The small localities are drawn by their own modules, one per family.
  const bible=await read('src/world/reference-world-design.js');
  const secondary=await read('src/world/secondary-world.js');
  const landmarks=await read('src/world/terrain/landmarks.js');
  for(const region of ['Land of Rain','Land of Iron','Land of Waves','Whirlpool Islands','Sound Region','Waterfall Region']) assert.match(bible,new RegExp(region));
  for(const [file,builder,caller] of [
    ['rain','buildAme',secondary],['north','buildIronHall',secondary],['seaside','buildUzushio',secondary],
    ['hidden','buildOto',secondary],['hidden','buildTaki',secondary],['seaside','buildWaveVillage',landmarks],
  ]){
    assert.ok((await read(`src/world/places/${file}.js`)).includes(`export function ${builder}(`),builder);
    assert.ok(caller.includes(`${builder}(`),`${builder} is never called`);
  }
});

test('reference details use camera LOD and update from the main render loop',async()=>{
  const source=await read('src/world/reference-world-design.js');
  const loop=await read('src/core/render-loop.js');
  assert.match(source,/document\.body\.dataset\.referenceLod=lod/);
  assert.match(loop,/reference\.tick\(t,camera,controls\.target\)/);
});

test('five nation climates stay distinct with a five draw-call GPU field',async()=>{
  const source=await read('src/world/reference-world-design.js');
  for(const climate of ['drifting autumn leaves','sculpted dust streamers','mineral rain haze','rolling storm shelf','tidal sea mist']) assert.match(source,new RegExp(climate));
  assert.match(source,/const climateFields=climateSpecs\.map/);
  assert.match(source,/new THREE\.Points\(geometry,shader\)/);
  assert.match(source,/field\.shader\.uniforms\.uTime\.value=reducedMotion\?0:time/);
});
