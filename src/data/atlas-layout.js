/* The atlas layout tables: where the land sits, where it rises, where the
   rivers and roads run, and the two curves that shape the height field.

   Pure data and pure arithmetic — no scene, no renderer, nothing from the
   shared scope. They came out of terrain.js first because that is what
   step 2 of docs/modules-es.md is for: the file shrinks by what leaves, and
   the land specifications finally sit next to the polygons they are built
   from instead of a thousand lines away. */

import {
  POLY_MAIN, POLY_KUMO, POLY_MIZU, POLY_S_ISLAND, POLY_KIRI_ISLANDS,
  POLY_GLACIER_W, POLY_GLACIER_E, POLY_WATER_SPINE, POLY_BAMBOO_EAST,
  POLY_TEA_PENINSULA, POLY_FROST_FANG, POLY_SEA_COUNTRY, POLY_MOON_COUNTRY,
  POLY_ATLAS_ISLANDS,
} from './world.js';
const ATLAS_LAND_SPECS = [
  {poly:POLY_MAIN},
  {poly:POLY_KUMO, color:0x4a7a55},
  {poly:POLY_MIZU, color:0x5a9a7a},
  {poly:POLY_S_ISLAND, color:0x88a868},
  ...POLY_KIRI_ISLANDS.map(poly=>({poly, color:0x5a9a7a})),
  {poly:POLY_GLACIER_W, color:0xc8e1df},
  {poly:POLY_GLACIER_E, color:0xd4e9e6},
  {poly:POLY_WATER_SPINE, color:0x3e704c},
  {poly:POLY_BAMBOO_EAST, color:0x6f963f},
  {poly:POLY_TEA_PENINSULA, color:0x6f8145},
  {poly:POLY_FROST_FANG, color:0x526744},
  {poly:POLY_SEA_COUNTRY, color:0x7d9850},
  {poly:POLY_MOON_COUNTRY, color:0x75894a},
  ...POLY_ATLAS_ISLANDS.map((poly,index)=>({poly, color:index < 8 ? 0x5d804c : 0x789451})),
];

function terrainNoise(x, z){
  const n1 = Math.sin(x*0.15 + z*0.12) * Math.cos(z*0.18 - x*0.08);
  const n2 = Math.sin(x*0.32 - z*0.25) * 0.5;
  const n3 = Math.sin(x*0.55 + z*0.48) * 0.25;
  return (n1 + n2 + n3) * 0.5 + 0.5;
}

const HEIGHT_HOTSPOTS = [
  {x:-36, z:-14, r:18, h:3.5},   // Iwa mountains
  {x:-42, z:-10, r:14, h:2.8},   // Iwa west ridge
  {x:-50, z:4,   r:16, h:2.5},   // far west cliffs
  {x:35,  z:-19, r:16, h:3.0},   // Kumo peaks
  {x:42,  z:-22, r:10, h:2.5},   // Kumo east
  {x:-4,  z:-24, r:12, h:3.0},   // Iron country peaks
  {x:-8,  z:-22, r:8,  h:2.2},   // Iron west
  {x:42,  z:7,   r:12, h:2.0},   // Water hills
  {x:-20, z:-22, r:12, h:2.5},   // Mountain graveyard
  {x:11,  z:-11, r:8,  h:2.0},   // Valley of End
  {x:-12, z:17,  r:10, h:1.8},   // Myoboku
  {x:-3,  z:-5,  r:14, h:1.2},   // Konoha hills
  {x:5,   z:-2,  r:10, h:0.8},   // east Fire
  {x:-15, z:0,   r:12, h:0.7},   // central plains
  {x:-28, z:15,  r:10, h:0.5},   // Wind dunes (low)
  {x:50,  z:-15, r:8,  h:1.5},   // Water peninsula
  {x:10,  z:29,  r:5,  h:0.9},   // Wave island — central hill (vz=+29 ≈ poly y -29)
  {x:-21, z:-41, r:15, h:3.7},   // Western glacier crown
  {x:20,  z:-41, r:15, h:4.0},   // Eastern glacier crown
  {x:20,  z:0,   r:8,  h:2.0},   // Central water spine
  {x:77,  z:-10, r:18, h:2.6},   // Eastern bamboo highlands
  {x:-7,  z:43,  r:10, h:1.9},   // Tea peninsula ridge
  {x:32,  z:42,  r:11, h:3.0},   // Frost Fang range
  {x:9,   z:57,  r:9,  h:1.6},   // Sea country highlands
];

const VILLAGE_SITES = [
  {x:-3,  z:-4,  r:12.5, level:0.55},  // Konoha
  {x:-32, z:15,  r:9.5,  level:0.55},  // Suna
  {x:-36, z:-14, r:7.5,  level:0.55},  // Iwa
  {x:35,  z:-19, r:7.5,  level:0.55},  // Kumo
  {x:42,  z:7,   r:7.0,  level:0.55},  // Kiri
  {x:-2,  z:19,  r:6.0,  level:0.55},  // Wave town
];

function smoothstep(e0, e1, x){
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const ATLAS_RIVER_PATHS=[
  [[-52,20],[-46,15],[-40,8],[-38,1],[-33,-7],[-27,-14],[-20,-22]],
  [[-18,22],[-16,16],[-13,10],[-13,4],[-9,-2],[-3,-8]],
  [[23,24],[30,22],[37,19],[45,18],[50,20]],
  [[68,16],[75,13],[82,10],[90,7],[97,5]],
  [[-8,-31],[-7,-37],[-8,-43],[-6,-50]],
  [[30,-31],[32,-36],[31,-42],[33,-48]],
];

/* The three roads out of Konoha start at its gates. They used to meet at the
   Hokage tower, which drew two roads diagonally across the village and a third
   straight through the Hokage rock. The northern road now leaves by the west
   gate and rounds the rock. */
const ATLAS_ROAD_PATHS=[
  [[-32,-15],[-25,-10],[-18,-3],[-14,2.4],[-12.6,4]],
  [[-12.6,4],[-15.5,8.5],[-13,14.5],[-7,18.5],[-4,20]],
  [[-3,-3.6],[2,-4.6],[7,-7],[10,-14],[2,-21]],
  [[18,10],[24,14],[30,17],[35,19]],
  [[34,-3],[42,-7],[50,-10]],
  [[66,13],[73,12],[81,10],[89,7],[96,4]],
  [[-8,-33],[-9,-40],[-7,-48]],
];
/* Read as bare names by the classic chunks until the loader goes
   (docs/modules-es.md). */
export {
  ATLAS_LAND_SPECS, HEIGHT_HOTSPOTS, VILLAGE_SITES,
  ATLAS_RIVER_PATHS, ATLAS_ROAD_PATHS, terrainNoise, smoothstep,
};

Object.assign(globalThis, {
  ATLAS_LAND_SPECS, HEIGHT_HOTSPOTS, VILLAGE_SITES,
  ATLAS_RIVER_PATHS, ATLAS_ROAD_PATHS, terrainNoise, smoothstep,
});
