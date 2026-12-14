/* The shared tree pigment and the forest clusters around the villages. */
import * as THREE from 'three';
import { NarutoKonohaPlan } from '../../data/konoha-plan.js';
import { inClearing } from '../../data/atlas-layout.js';
import { painted } from '../konoha/paint.js';
import { ground } from '../environment/ground.js';

export function buildTerrainForests({ stage, land }) {
const {
  scene,
} = stage;
const {
  onLand,
} = land;


// Biome-specific tree silhouettes are fused into one coloured geometry, so a
// forest remains one instanced draw call while trunks and crowns stay readable.
const ATLAS_TREE_MATERIAL=painted({brush:0.2,scale:6,boost:1.38,side:THREE.DoubleSide});
ATLAS_TREE_MATERIAL.name='Shared atlas forest pigment';

function makeAtlasTreeGeometry(style,foliageColor){
  const positions=[],colors=[],normals=[];
  const trunk=new THREE.Color(0x7a5236);
  const leaf=new THREE.Color(foliageColor);
  const shade=leaf.clone().lerp(new THREE.Color(0x1d4a4a),0.55);
  const light=leaf.clone().lerp(new THREE.Color(0xeaf27a),0.42);
  const push=(point,normal,color)=>{
    positions.push(point.x,point.y,point.z);
    normals.push(normal.x,normal.y,normal.z);
    colors.push(color.r,color.g,color.b);
  };
  // Foliage is painted dark below and sunlit on top, whatever its shape.
  const pigment=(t)=>t<0.38?shade:t<0.72?leaf:light;
  const addPrism=(x,z,radius,height,sides=5,color=trunk)=>{
    for(let i=0;i<sides;i++){
      const a=(i/sides)*Math.PI*2,b=((i+1)/sides)*Math.PI*2;
      const p0=new THREE.Vector3(x+Math.cos(a)*radius,0,z+Math.sin(a)*radius);
      const p1=new THREE.Vector3(x+Math.cos(b)*radius,0,z+Math.sin(b)*radius);
      const t0=p0.clone().setY(height),t1=p1.clone().setY(height);
      const n=new THREE.Vector3(Math.cos((a+b)/2),0,Math.sin((a+b)/2));
      for(const p of [p0,t1,p1,p0,t0,t1]) push(p,n,color);
    }
  };
  // A round clump of leaves, its silhouette bumped.
  const addClump=(x,y,z,radius,squash=1)=>{
    // The small clumps, bamboo tufts above all, need no more than twenty faces.
    const source=new THREE.IcosahedronGeometry(radius,radius>0.2?1:0);
    const at=source.attributes.position;
    const v=new THREE.Vector3(),n=new THREE.Vector3();
    for(let i=0;i<at.count;i++){
      v.fromBufferAttribute(at,i);
      const bump=1+Math.sin(v.x*41+x*7)*Math.sin(v.y*37)*Math.sin(v.z*43+z*5)*0.3;
      n.copy(v).normalize(); n.y+=0.25; n.normalize();
      v.multiplyScalar(bump); v.y*=squash;
      const t=v.y/(radius*squash*2)+0.5;
      push(v.add(new THREE.Vector3(x,y,z)),n,pigment(t));
    }
  };
  // A skirt of needles with a scalloped hem.
  const addTier=(baseY,topY,radius,color,sides=11)=>{
    const rim=(i)=>{
      const a=(i/sides)*Math.PI*2,r=radius*(i%2?0.74:1);
      return new THREE.Vector3(Math.cos(a)*r,baseY+(i%2?0.07:0),Math.sin(a)*r);
    };
    const tip=new THREE.Vector3(0,topY,0),under=new THREE.Vector3(0,baseY+0.1,0);
    for(let i=0;i<sides;i++){
      const a=rim(i),b=rim(i+1);
      const n=a.clone().add(b).setY(0).normalize(); n.y=0.7; n.normalize();
      push(a,n,color); push(tip,n,color); push(b,n,color);
      push(a,n,shade); push(b,n,shade); push(under,n,shade);
    }
  };

  if(style==='pine'){
    addPrism(0,0,0.07,0.5,6);
    addTier(0.3,0.95,0.48,shade);
    addTier(0.6,1.25,0.38,leaf);
    addTier(0.9,1.62,0.28,light);
  }else if(style==='cypress'){
    addPrism(0,0,0.06,0.5,6);
    addClump(0,0.72,0,0.27,1.2);
    addClump(0,1.08,0,0.22,1.25);
    addClump(0,1.4,0,0.14,1.4);
  }else if(style==='bamboo'){
    for(const [x,z,h] of [[0,0,1.42],[-0.15,0.09,1.16],[0.16,0.04,1.28]]){
      addPrism(x,z,0.032,h,6,leaf);
      addClump(x,h,z,0.17,0.72);
      addClump(x+0.07,h*0.76,z,0.11,0.6);
    }
  }else{
    addPrism(0,0,0.085,0.62,6);
    addClump(0,0.98,0,0.46,0.92);
    addClump(-0.32,0.74,0.05,0.3);
    addClump(0.33,0.78,0.06,0.31);
    addClump(0.04,1.32,-0.04,0.28);
    addClump(0.02,0.76,-0.3,0.27);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(positions.length/3*2),2));
  geometry.computeBoundingSphere();
  geometry.name=`Atlas ${style} tree silhouette`;
  return geometry;
}

function forestCluster(cx, cy, n, spread, color=0x4a6b3d, scaleBoost=1, style='broadleaf'){
  const geometry=makeAtlasTreeGeometry(style,color);
  const forest=new THREE.InstancedMesh(geometry,ATLAS_TREE_MATERIAL,n);
  const dummy=new THREE.Object3D();
  let state=(Math.imul(Math.round((cx+160)*100),73856093)^Math.imul(Math.round((cy+160)*100),19349663)^n)>>>0;
  const random=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
  let count=0,guard=0,cleared=0;
  while(count+cleared<n&&guard<n*8){
    guard++;
    const x=cx+(random()-0.5)*spread*2;
    const y=cy+(random()-0.5)*spread*1.4;
    if(!onLand(x,y)) continue;
    // Konoha has its own painted forest (src/world/konoha/forest.js).
    if(NarutoKonohaPlan.inForest(x,-y)||inClearing(x,-y)){ cleared++; continue; }
    const scale=(0.56+random()*0.68)*scaleBoost;
    dummy.position.set(x,ground.heightAt(x,-y)-0.06,-y);
    dummy.rotation.set(0,random()*Math.PI*2,0);
    dummy.scale.set(scale*(0.9+random()*0.16),scale,scale*(0.9+random()*0.16));
    dummy.updateMatrix(); forest.setMatrixAt(count++,dummy.matrix);
  }
  forest.count=count; forest.instanceMatrix.needsUpdate=true;
  forest.name=`Atlas ${style} forest cluster`; forest.castShadow=n<=45; forest.receiveShadow=true;
  forest.userData.forestStyle=style;
  return forest;
}

// Pays du Feu — forests AROUND Konoha (city occupies center)
scene.add(forestCluster(12, 12, 35, 7, 0x63a844, 1, 'broadleaf'));     // NE of Konoha
scene.add(forestCluster(-18, -2, 45, 10, 0x6db048, 1, 'broadleaf'));  // W of Konoha
scene.add(forestCluster(12, -4, 30, 7, 0x74b44a, 1, 'broadleaf'));    // SE of Konoha
scene.add(forestCluster(-8, -12, 35, 8, 0x62a548, 1, 'broadleaf'));   // S of Konoha
// scattered groves in Earth / Wind borders
scene.add(forestCluster(-22, 6, 22, 8, 0x5c9c52, 0.9, 'pine'));
scene.add(forestCluster(-18, -10, 18, 6, 0x86b24e, 0.86, 'broadleaf'));
// Lightning country pine forests
scene.add(forestCluster(36, 18, 26, 8, 0x3f8c54, 1.05, 'pine'));
// Water country damp groves
scene.add(forestCluster(43, -10, 20, 6, 0x3f9068, 1, 'cypress'));
// Peripheral atlas biomes
scene.add(forestCluster(20, 3, 30, 4, 0x2f7a48, 1, 'pine'));
scene.add(forestCluster(82, 9, 300, 15, 0x5aa83a, 1.3, 'bamboo'));
scene.add(forestCluster(-8, -42, 110, 7, 0x559c3c, 1.05, 'broadleaf'));
scene.add(forestCluster(31, -41, 84, 6, 0x3d825a, 1.08, 'cypress'));
scene.add(forestCluster(9, -57, 96, 7, 0x5ea63e, 1.02, 'broadleaf'));
}
