import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');

test('reference art pass loads after canonical villages and before interaction',async()=>{
  const app=await read('src/app.js');
  const canonical=app.indexOf("'./world/canonical-village-art.js'");
  const reference=app.indexOf("'./world/reference-world-design.js'");
  const routes=app.indexOf("'./features/routes-and-ui.js'");
  assert.ok(canonical>=0&&reference>canonical&&routes>reference);
});

test('five great nations expose distinct biome material and architecture grammar',async()=>{
  const source=await read('src/world/reference-world-design.js');
  for(const term of ['Forest kingdom','Desert basin','Stone spires','Cloud peaks','Mist archipelago']) assert.match(source,new RegExp(term));
  for(const landmark of ['Konoha forest temple','Suna circular fortress ring','Iwa aqueduct channel','Kumo sky bridge','Kiri tidal lighthouse']) assert.match(source,new RegExp(landmark));
  assert.match(source,/referencePigment/);
  assert.match(source,/villageGroups=\[konohaVillage,sunaVillage,iwaVillage,kumoVillage,kiriVillage\]/);
});

test('expanded world regions receive authored silhouettes from the board',async()=>{
  const source=await read('src/world/reference-world-design.js');
  for(const landmark of ['Amegakure industrial needle','Land of Iron fortified wall','Wave tidal boardwalk','Uzushio broken city ring','Otogakure alchemy dome','Takigakure canopy bridge']) assert.match(source,new RegExp(landmark));
});

test('reference details use camera LOD and update from the main render loop',async()=>{
  const source=await read('src/world/reference-world-design.js');
  const loop=await read('src/core/render-loop.js');
  assert.match(source,/Nation silhouette anchors/);
  assert.match(source,/regionalLayer\.visible=regional/);
  assert.match(source,/detailLayer\.visible=close/);
  assert.match(source,/document\.body\.dataset\.referenceLod=lod/);
  assert.match(loop,/globalThis\.ReferenceWorldDesign\?\.tick\(t,camera,controls\.target\)/);
});

test('five nation climates stay distinct with a five draw-call GPU field',async()=>{
  const source=await read('src/world/reference-world-design.js');
  for(const climate of ['drifting autumn leaves','sculpted dust streamers','mineral rain haze','rolling storm shelf','tidal sea mist']) assert.match(source,new RegExp(climate));
  assert.match(source,/const climateFields=climateSpecs\.map/);
  assert.match(source,/new THREE\.Points\(geometry,shader\)/);
  assert.match(source,/field\.shader\.uniforms\.uTime\.value=reducedMotion\?0:time/);
});
