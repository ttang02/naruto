/* The painted river and road networks. */
import * as THREE from 'three';
import { ATLAS_RIVER_PATHS, ATLAS_ROAD_PATHS, inVillage } from '../../data/atlas-layout.js';
import { NarutoKonohaPlan } from '../../data/konoha-plan.js';
import { ground } from '../environment/ground.js';

export function buildTerrainWaterways({ stage }) {
const {
  scene,
} = stage;
// How high a river, a road or a bridge deck lies: just over the ground, and
// down with Konoha's own level inside its walls.
const lie=(x,z,lift)=>NarutoKonohaPlan.settle(x,z,ground.heightAt(x,z)+lift,lift);


// Illustrated cartography details: rivers and roads read clearly from the
// overview without competing with the village models.
const ATLAS_RIVER_MATERIAL=new THREE.MeshStandardMaterial({
  vertexColors:true,roughness:0.78,metalness:0,side:THREE.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
});
ATLAS_RIVER_MATERIAL.name='Pigment river and bank material';

function makeAtlasRiver(points,opts={}){
  const baseWidth=opts.width??0.42;
  const curve=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,0,-y)),false,'centripetal',0.45);
  const segments=Math.max(48,points.length*18);
  const columns=[-0.64,-0.48,0,0.48,0.64];
  const positions=new Float32Array((segments+1)*columns.length*3);
  const colors=new Float32Array((segments+1)*columns.length*3);
  const indices=[];
  const bankColor=new THREE.Color(opts.bankColor??0xd9c58c);
  const edgeColor=new THREE.Color(opts.edgeColor??0x9fe0e8);
  const deepColor=new THREE.Color(opts.deepColor??0x3a9ec6);
  const glintColor=new THREE.Color(opts.glintColor??0x9adcf0);
  const point=new THREE.Vector3(),tangent=new THREE.Vector3(),side=new THREE.Vector3(),pigment=new THREE.Color();
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    curve.getPoint(t,point); curve.getTangent(t,tangent);
    side.set(-tangent.z,0,tangent.x).normalize();
    const width=baseWidth*(0.76+t*0.5)*(1+Math.sin(t*17+points.length)*0.045);
    columns.forEach((column,columnIndex)=>{
      const index=(i*columns.length+columnIndex)*3;
      positions[index]=point.x+side.x*column*width;
      positions[index+2]=point.z+side.z*column*width;
      positions[index+1]=lie(positions[index],positions[index+2],0.07)+(columnIndex===2?0.025:columnIndex===0||columnIndex===4?-0.012:0.008);
      if(columnIndex===0||columnIndex===4) pigment.copy(bankColor);
      else if(columnIndex===1||columnIndex===3) pigment.copy(edgeColor);
      else pigment.copy(deepColor).lerp(glintColor,0.42+Math.sin(t*29)*0.12);
      colors[index]=pigment.r; colors[index+1]=pigment.g; colors[index+2]=pigment.b;
    });
    if(i<segments&&!inVillage(point.x,point.z)){
      const a=i*columns.length,b=(i+1)*columns.length;
      for(let strip=0;strip<columns.length-1;strip++) indices.push(a+strip,b+strip,a+strip+1,b+strip,b+strip+1,a+strip+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  const river=new THREE.Mesh(geometry,ATLAS_RIVER_MATERIAL);
  river.name='Painterly continental river'; river.receiveShadow=true; river.renderOrder=1;
  river.userData.curve=curve; river.userData.width=baseWidth;
  return river;
}

function makeRiverSandbars(rivers){
  const transforms=[];
  rivers.forEach((river,riverIndex)=>{
    const {curve,width}=river.userData;
    const count=Math.max(1,Math.floor(curve.getLength()/14));
    for(let i=1;i<=count;i++){
      if((i+riverIndex)%3===0) continue;
      const t=i/(count+1);
      const point=curve.getPointAt(t),tangent=curve.getTangentAt(t);
      transforms.push({point,tangent,width:width*(0.65+t*0.35),variant:(i*5+riverIndex*3)%5});
    }
  });
  const material=new THREE.MeshStandardMaterial({color:0xb6a476,roughness:1,flatShading:true});
  material.name='River sandbar sediment';
  const sandbars=new THREE.InstancedMesh(new THREE.CircleGeometry(0.24,12),material,transforms.length);
  const dummy=new THREE.Object3D();
  transforms.forEach((item,index)=>{
    dummy.position.copy(item.point); dummy.position.y=lie(item.point.x,item.point.z,0.07)+0.035;
    dummy.rotation.set(-Math.PI/2,0,-Math.atan2(item.tangent.z,item.tangent.x));
    dummy.scale.set(item.width*(0.9+item.variant*0.08),0.26+item.variant*0.035,1);
    if(inVillage(item.point.x,item.point.z)) dummy.scale.setScalar(0);
    dummy.updateMatrix(); sandbars.setMatrixAt(index,dummy.matrix);
  });
  sandbars.instanceMatrix.needsUpdate=true;
  sandbars.name='Instanced river sandbars'; sandbars.receiveShadow=true; sandbars.renderOrder=2;
  return sandbars;
}

function makeAtlasRoad(points,opts={}){
  const width=opts.width??0.34;
  const curve=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,0,-y)));
  const segments=Math.max(36,points.length*18);
  const positions=new Float32Array((segments+1)*9);
  const colors=new Float32Array((segments+1)*9);
  const indices=[];
  const centerColor=new THREE.Color(opts.color??0xefd69a);
  const edgeColor=new THREE.Color(opts.edgeColor??0xc29a62);
  const point=new THREE.Vector3(),tangent=new THREE.Vector3(),side=new THREE.Vector3();
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    curve.getPoint(t,point); curve.getTangent(t,tangent);
    side.set(-tangent.z,0,tangent.x).normalize();
    for(let column=0;column<3;column++){
      const offset=(column-1)*width*0.5;
      const index=(i*3+column)*3;
      positions[index]=point.x+side.x*offset;
      positions[index+2]=point.z+side.z*offset;
      positions[index+1]=lie(positions[index],positions[index+2],0.11)+(column===1?0.022:0);
      const pigment=column===1?centerColor:edgeColor;
      colors[index]=pigment.r; colors[index+1]=pigment.g; colors[index+2]=pigment.b;
    }
    if(i<segments&&!inVillage(point.x,point.z)){
      const a=i*3,b=(i+1)*3;
      indices.push(a,b,a+1,b,b+1,a+1,a+1,b+1,a+2,b+1,b+2,a+2);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:1,metalness:0,transparent:true,opacity:opts.opacity??0.9,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide,
  });
  material.name='Pigment road material';
  const ribbon=new THREE.Mesh(geometry,material);
  ribbon.name='Painterly trade road ribbon'; ribbon.receiveShadow=true; ribbon.renderOrder=1;
  const group=new THREE.Group(); group.name='Cartographic trade road'; group.add(ribbon);
  group.userData.curve=curve; return group;
}

function makeRoadMilestones(roads){
  const transforms=[];
  roads.forEach((road,roadIndex)=>{
    const curve=road.userData.curve;
    const count=Math.max(3,Math.floor(curve.getLength()/4.4));
    for(let i=1;i<count;i++){
      const t=i/count;
      const point=curve.getPointAt(t),tangent=curve.getTangentAt(t);
      const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
      const direction=(i+roadIndex)%2?1:-1;
      transforms.push({
        position:point.clone().addScaledVector(side,direction*0.29),
        rotation:-Math.atan2(tangent.z,tangent.x),
        scale:0.72+((i*7+roadIndex*3)%5)*0.07,
      });
    }
  });
  const material=new THREE.MeshStandardMaterial({color:0x6b604d,roughness:1,flatShading:true});
  material.name='Roadside milestone stone';
  const milestones=new THREE.InstancedMesh(new THREE.BoxGeometry(0.32,0.12,0.16),material,transforms.length);
  const dummy=new THREE.Object3D();
  transforms.forEach((item,index)=>{
    dummy.position.copy(item.position);
    dummy.position.y=lie(dummy.position.x,dummy.position.z,0.11)+0.06;
    dummy.rotation.set(0,item.rotation,0); dummy.scale.setScalar(inVillage(dummy.position.x,dummy.position.z)?0:item.scale); dummy.updateMatrix();
    milestones.setMatrixAt(index,dummy.matrix);
  });
  milestones.instanceMatrix.needsUpdate=true;
  milestones.name='Instanced roadside milestones'; milestones.receiveShadow=true; milestones.castShadow=true;
  return milestones;
}

const ATLAS_BRIDGE_MATERIALS={
  timber:new THREE.MeshStandardMaterial({color:0x8a5f3b,roughness:0.96}),
  darkTimber:new THREE.MeshStandardMaterial({color:0x3e2a22,roughness:1}),
  vermilion:new THREE.MeshStandardMaterial({color:0x9e3024,roughness:0.82}),
  stone:new THREE.MeshStandardMaterial({color:0x837c6d,roughness:1,flatShading:true}),
  stoneDark:new THREE.MeshStandardMaterial({color:0x4b4b46,roughness:1,flatShading:true}),
  sandstone:new THREE.MeshStandardMaterial({color:0xc39b62,roughness:1,flatShading:true}),
  copper:new THREE.MeshStandardMaterial({color:0x76543c,roughness:0.72,metalness:0.18}),
  stormBlue:new THREE.MeshStandardMaterial({color:0x405f70,roughness:0.78,metalness:0.12}),
  gold:new THREE.MeshStandardMaterial({color:0xb68a3f,roughness:0.62,metalness:0.28}),
  bamboo:new THREE.MeshStandardMaterial({color:0x66734b,roughness:1}),
  rope:new THREE.MeshStandardMaterial({color:0x5a4531,roughness:1}),
  windCloth:new THREE.MeshStandardMaterial({color:0x8e5431,roughness:1,side:THREE.DoubleSide}),
};

function makeAtlasBridge(cx, cy, rotation=0, scale=1, style='timber'){
  const group=new THREE.Group();
  const materials=ATLAS_BRIDGE_MATERIALS;
  const addPart=(name,geometry,material,x,y,z,rx=0,ry=0,rz=0)=>{
    const part=new THREE.Mesh(geometry,material);
    part.name=name;
    part.position.set(x,y,z);
    part.rotation.set(rx,ry,rz);
    part.castShadow=true;
    part.receiveShadow=true;
    group.add(part);
    return part;
  };
  const addRail=(material,height=2.38)=>{
    for(const z of [-0.34,0.34]){
      addPart('Bridge parapet',new THREE.BoxGeometry(2.9*scale,0.12,0.08),material,0,height,z*scale);
    }
  };

  if(style==='earth'){
    addPart('Earth bridge deck',new THREE.BoxGeometry(3*scale,0.24,0.78*scale),materials.stone,0,2.04,0);
    addRail(materials.stoneDark,2.34);
    for(const z of [-0.3,0.3]){
      addPart('Earth stone arch',new THREE.TorusGeometry(0.62*scale,0.13,7,18,Math.PI),materials.stoneDark,0,1.46,z*scale);
    }
    for(const x of [-1.08,1.08]){
      addPart('Earth bridge pier',new THREE.BoxGeometry(0.32*scale,0.74,0.68*scale),materials.stone,x*scale,1.68,0);
    }
  }else if(style==='fire'){
    addPart('Fire lacquered deck',new THREE.BoxGeometry(2.9*scale,0.18,0.66*scale),materials.darkTimber,0,2.05,0);
    addRail(materials.vermilion,2.4);
    for(const x of [-1.16,1.16]){
      for(const z of [-0.43,0.43]) addPart('Fire torii post',new THREE.CylinderGeometry(0.07,0.09,1.1,8),materials.vermilion,x*scale,2.62,z*scale);
      addPart('Fire torii beam',new THREE.BoxGeometry(0.16,0.13,1.18*scale),materials.vermilion,x*scale,3.12,0);
      addPart('Fire torii cap',new THREE.BoxGeometry(0.12,0.08,1.36*scale),materials.darkTimber,x*scale,3.23,0);
    }
  }else if(style==='wind'){
    addPart('Wind sandstone deck',new THREE.BoxGeometry(2.9*scale,0.22,0.72*scale),materials.sandstone,0,2.04,0);
    addRail(materials.copper,2.35);
    for(const x of [-1.08,1.08]){
      for(const z of [-0.41,0.41]){
        addPart('Wind bridge mast',new THREE.CylinderGeometry(0.035,0.05,0.92,6),materials.copper,x*scale,2.66,z*scale);
        addPart('Wind bridge banner',new THREE.PlaneGeometry(0.34*scale,0.24),materials.windCloth,x*scale,2.88,z*scale,0,0,z<0?0.16:-0.16);
      }
    }
  }else if(style==='lightning'){
    addPart('Lightning bridge deck',new THREE.BoxGeometry(2.9*scale,0.2,0.68*scale),materials.stormBlue,0,2.05,0);
    for(const x of [-1.18,1.18]){
      for(const z of [-0.38,0.38]) addPart('Lightning conductor',new THREE.CylinderGeometry(0.045,0.065,1.1,7),materials.gold,x*scale,2.65,z*scale);
    }
    for(const z of [-0.38,0.38]){
      addPart('Lightning catenary rail',new THREE.TorusGeometry(1.18*scale,0.035,6,24,Math.PI),materials.gold,0,2.18,z*scale);
    }
  }else if(style==='bamboo'){
    addPart('Bamboo bridge deck',new THREE.BoxGeometry(2.9*scale,0.17,0.68*scale),materials.timber,0,2.05,0);
    for(const x of [-1.16,1.16]){
      for(const z of [-0.4,0.4]) addPart('Bamboo covered post',new THREE.CylinderGeometry(0.055,0.07,0.92,7),materials.bamboo,x*scale,2.56,z*scale);
    }
    addPart('Bamboo covered roof',new THREE.BoxGeometry(2.98*scale,0.09,0.68*scale),materials.bamboo,0,3.06,-0.25*scale,-0.48);
    addPart('Bamboo covered roof',new THREE.BoxGeometry(2.98*scale,0.09,0.68*scale),materials.bamboo,0,3.06,0.25*scale,0.48);
  }else if(style==='rope'){
    addPart('Rope bridge plank deck',new THREE.BoxGeometry(2.9*scale,0.16,0.62*scale),materials.timber,0,2.03,0);
    for(const x of [-1.18,1.18]){
      for(const z of [-0.38,0.38]) addPart('Rope bridge post',new THREE.CylinderGeometry(0.045,0.06,0.94,7),materials.darkTimber,x*scale,2.55,z*scale);
    }
    for(const z of [-0.38,0.38]){
      addPart('Rope suspension cable',new THREE.TorusGeometry(1.18*scale,0.025,5,22,Math.PI),materials.rope,0,2.2,z*scale);
      for(const x of [-0.72,-0.24,0.24,0.72]) addPart('Rope vertical tie',new THREE.CylinderGeometry(0.012,0.012,0.42,5),materials.rope,x*scale,2.39,z*scale);
    }
  }else{
    addPart('Timber bridge deck',new THREE.BoxGeometry(2.8*scale,0.18,0.6*scale),materials.timber,0,2.05,0);
    addRail(materials.darkTimber);
  }

  group.name=`Atlas bridge - ${style}`;
  group.userData.bridgeStyle=style;
  // Decks are modelled at 2.05 and stand a little over the ground there.
  group.position.set(cx,lie(cx,-cy,0.34)-2.05,-cy);
  group.rotation.y=rotation;
  return group;
}

// Continental rivers — flat pigment ribbons with widening mouths and muddy
// banks, integrated into the terrain instead of hovering as emissive tubes.
const atlasRiverNetwork=new THREE.Group(); atlasRiverNetwork.name='Atlas painterly river network';
const atlasRivers=ATLAS_RIVER_PATHS.map((points,index)=>makeAtlasRiver(points,{
  width:index<2?0.48:0.42,
  bankColor:index===2||index===3?0xcbc690:0xd9c58c,
  edgeColor:index>=4?0xb4eaf0:0x9fe0e8,
}));
atlasRiverNetwork.add(...atlasRivers,makeRiverSandbars(atlasRivers)); scene.add(atlasRiverNetwork);
globalThis.AtlasRiverNetwork=Object.freeze({group:atlasRiverNetwork,rivers:atlasRivers,sandbars:atlasRiverNetwork.getObjectByName('Instanced river sandbars')});

// Ochre trade roads and pilgrimage paths. These are flat illustrated ribbons,
// not glowing tubes, so the road network reads as part of the terrain.
const atlasRoadNetwork=new THREE.Group(); atlasRoadNetwork.name='Atlas road and pilgrimage network';
const atlasRoads=ATLAS_ROAD_PATHS.map((points,index)=>makeAtlasRoad(points,{
  width:index===5?0.42:0.34,color:index===6?0xe2d3ae:0xefd69a,edgeColor:index===6?0xa8a290:0xc29a62,opacity:0.95,
}));
atlasRoadNetwork.add(...atlasRoads,makeRoadMilestones(atlasRoads)); scene.add(atlasRoadNetwork);
globalThis.AtlasRoadNetwork=Object.freeze({group:atlasRoadNetwork,roads:atlasRoads,milestones:atlasRoadNetwork.getObjectByName('Instanced roadside milestones')});

  scene.add(makeAtlasBridge(-39, 6, -0.55, 0.85, 'earth'));
  scene.add(makeAtlasBridge(-13, 7, 0.12, 0.8, 'fire'));
  scene.add(makeAtlasBridge(-24, -16, -0.42, 0.82, 'wind'));
  scene.add(makeAtlasBridge(26.5, 23, -1.85, 0.78, 'lightning'));
  scene.add(makeAtlasBridge(82, 10, -0.52, 0.84, 'bamboo'));
  scene.add(makeAtlasBridge(-7.5, -41, 0.1, 0.72, 'rope'));
}
