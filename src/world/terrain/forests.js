/* The shared tree pigment and the forest clusters around the villages. */
import * as THREE from 'three';

export function buildTerrainForests({ stage, land }) {
const {
  scene,
} = stage;
const {
  onLand,
} = land;


// Biome-specific tree silhouettes are fused into one coloured geometry, so a
// forest remains one instanced draw call while trunks and crowns stay readable.
const ATLAS_TREE_MATERIAL=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.96,flatShading:true});
ATLAS_TREE_MATERIAL.name='Shared atlas forest pigment';

function makeAtlasTreeGeometry(style,foliageColor){
  const positions=[],colors=[];
  const trunk=new THREE.Color(0x4b3829);
  const leaf=new THREE.Color(foliageColor);
  const shade=leaf.clone().multiplyScalar(0.66);
  const light=leaf.clone().lerp(new THREE.Color(0xb9b27a),0.16);
  const addTriangle=(a,b,c,color)=>{
    positions.push(...a,...b,...c);
    for(let i=0;i<3;i++) colors.push(color.r,color.g,color.b);
  };
  const addPrism=(x,z,radius,height,sides=5)=>{
    for(let i=0;i<sides;i++){
      const a=(i/sides)*Math.PI*2,b=((i+1)/sides)*Math.PI*2;
      const p0=[x+Math.cos(a)*radius,0,z+Math.sin(a)*radius];
      const p1=[x+Math.cos(b)*radius,0,z+Math.sin(b)*radius];
      const t0=[p0[0],height,p0[2]],t1=[p1[0],height,p1[2]];
      addTriangle(p0,p1,t1,trunk); addTriangle(p0,t1,t0,trunk);
      addTriangle([x,height,z],t0,t1,trunk);
    }
  };
  const addCrown=(x,z,rings,sides=7)=>{
    for(let ring=0;ring<rings.length-1;ring++){
      const [y0,r0]=rings[ring],[y1,r1]=rings[ring+1];
      const pigment=ring%2?light:shade;
      for(let i=0;i<sides;i++){
        const a=(i/sides)*Math.PI*2,b=((i+1)/sides)*Math.PI*2;
        const p0=[x+Math.cos(a)*r0,y0,z+Math.sin(a)*r0];
        const p1=[x+Math.cos(b)*r0,y0,z+Math.sin(b)*r0];
        const t0=[x+Math.cos(a)*r1,y1,z+Math.sin(a)*r1];
        const t1=[x+Math.cos(b)*r1,y1,z+Math.sin(b)*r1];
        addTriangle(p0,p1,t1,pigment); addTriangle(p0,t1,t0,pigment);
      }
    }
  };
  const addConeTier=(baseY,topY,radius,sides,pigment)=>{
    for(let i=0;i<sides;i++){
      const a=(i/sides)*Math.PI*2,b=((i+1)/sides)*Math.PI*2;
      addTriangle([Math.cos(a)*radius,baseY,Math.sin(a)*radius],[Math.cos(b)*radius,baseY,Math.sin(b)*radius],[0,topY,0],pigment);
    }
  };

  if(style==='pine'){
    addPrism(0,0,0.065,0.62,5);
    addConeTier(0.34,0.98,0.43,6,shade);
    addConeTier(0.58,1.28,0.34,6,leaf);
    addConeTier(0.82,1.56,0.25,6,light);
  }else if(style==='cypress'){
    addPrism(0,0,0.055,0.68,5);
    addCrown(0,0,[[0.34,0.12],[0.62,0.32],[1.18,0.27],[1.58,0.035]],7);
    addCrown(-0.14,0.04,[[0.48,0.05],[0.72,0.19],[1.08,0.13],[1.3,0.02]],6);
  }else if(style==='bamboo'){
    for(const [x,z,h] of [[0,0,1.32],[-0.14,0.08,1.12],[0.15,0.04,1.2]]){
      addPrism(x,z,0.035,h,6);
      addCrown(x,z,[[h*0.68,0.04],[h*0.82,0.2],[h,0.13],[h+0.13,0.015]],6);
    }
  }else{
    addPrism(0,0,0.075,0.72,5);
    addCrown(0,0,[[0.5,0.18],[0.7,0.5],[1.02,0.56],[1.36,0.08]],8);
    addCrown(-0.25,0.02,[[0.54,0.08],[0.72,0.32],[0.96,0.35],[1.15,0.04]],7);
    addCrown(0.24,0.06,[[0.58,0.07],[0.77,0.3],[1.01,0.32],[1.2,0.04]],7);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  geometry.name=`Atlas ${style} tree silhouette`;
  return geometry;
}

function forestCluster(cx, cy, n, spread, color=0x4a6b3d, scaleBoost=1, style='broadleaf'){
  const geometry=makeAtlasTreeGeometry(style,color);
  const forest=new THREE.InstancedMesh(geometry,ATLAS_TREE_MATERIAL,n);
  const dummy=new THREE.Object3D();
  let state=(Math.imul(Math.round((cx+160)*100),73856093)^Math.imul(Math.round((cy+160)*100),19349663)^n)>>>0;
  const random=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
  let count=0,guard=0;
  while(count<n&&guard<n*8){
    guard++;
    const x=cx+(random()-0.5)*spread*2;
    const y=cy+(random()-0.5)*spread*1.4;
    if(!onLand(x,y)) continue;
    const scale=(0.56+random()*0.68)*scaleBoost;
    dummy.position.set(x,1.2,-y);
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
scene.add(forestCluster(12, 12, 35, 7, 0x6f9054, 1, 'broadleaf'));     // NE of Konoha
scene.add(forestCluster(-18, -2, 45, 10, 0x7d9c5e, 1, 'broadleaf'));  // W of Konoha
scene.add(forestCluster(12, -4, 30, 7, 0x83a25e, 1, 'broadleaf'));    // SE of Konoha
scene.add(forestCluster(-8, -12, 35, 8, 0x76995a, 1, 'broadleaf'));   // S of Konoha
// scattered groves in Earth / Wind borders
scene.add(forestCluster(-22, 6, 22, 8, 0x8aa66a, 0.9, 'pine'));
scene.add(forestCluster(-18, -10, 18, 6, 0x95ad78, 0.86, 'broadleaf'));
// Lightning country pine forests
scene.add(forestCluster(36, 18, 26, 8, 0x6d8c52, 1.05, 'pine'));
// Water country damp groves
scene.add(forestCluster(43, -10, 20, 6, 0x6b9558, 1, 'cypress'));
// Peripheral atlas biomes
scene.add(forestCluster(20, 3, 30, 4, 0x28543a, 1, 'pine'));
scene.add(forestCluster(82, 9, 300, 15, 0x24592c, 1.3, 'bamboo'));
scene.add(forestCluster(-8, -42, 110, 7, 0x315c2c, 1.05, 'broadleaf'));
scene.add(forestCluster(31, -41, 84, 6, 0x2f5238, 1.08, 'cypress'));
scene.add(forestCluster(9, -57, 96, 7, 0x376531, 1.02, 'broadleaf'));
}
