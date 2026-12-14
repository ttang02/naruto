/* The two waterfalls and the small settlements of the forests. */
import * as THREE from 'three';

export function buildTerrainHamlets({ stage, land }) {
const {
  scene,
} = stage;
const {
  mist,
} = land;


const ATLAS_WATERFALL_MATERIALS={
  water:new THREE.MeshStandardMaterial({
    color:0x86bfc3,emissive:0x173f43,emissiveIntensity:0.1,
    transparent:true,opacity:0.82,side:THREE.DoubleSide,roughness:0.48,
    depthWrite:false,vertexColors:true,
  }),
  pool:new THREE.MeshStandardMaterial({color:0x3e8588,transparent:true,opacity:0.7,roughness:0.5,depthWrite:false}),
  foam:new THREE.MeshStandardMaterial({color:0xd8e3d9,transparent:true,opacity:0.76,roughness:0.92,depthWrite:false}),
  mist:new THREE.MeshBasicMaterial({color:0xdce5df,transparent:true,opacity:0.22,depthWrite:false,side:THREE.DoubleSide}),
  mountainRock:new THREE.MeshStandardMaterial({color:0x555c59,roughness:1,flatShading:true}),
  forestRock:new THREE.MeshStandardMaterial({color:0x596052,roughness:1,flatShading:true}),
  moss:new THREE.MeshStandardMaterial({color:0x425f3b,roughness:1,flatShading:true}),
};

function makeAtlasWaterRibbon(width,height,seed=0){
  const geometry=new THREE.PlaneGeometry(width,height,4,12);
  const positions=geometry.getAttribute('position');
  const uvs=geometry.getAttribute('uv');
  const colors=new Float32Array(positions.count*3);
  const pale=new THREE.Color(0xb8d8d3),deep=new THREE.Color(0x4b969d),pigment=new THREE.Color();
  for(let i=0;i<positions.count;i++){
    const u=uvs.getX(i),v=uvs.getY(i);
    const taper=0.74+v*0.26;
    positions.setX(i,positions.getX(i)*taper+Math.sin(v*13+seed)*width*0.045);
    positions.setZ(i,Math.sin(v*18+u*5+seed)*0.045+(Math.abs(u-0.5)*0.035));
    pigment.copy(deep).lerp(pale,0.38+v*0.36+(1-Math.abs(u-0.5)*2)*0.18);
    colors[i*3]=pigment.r; colors[i*3+1]=pigment.g; colors[i*3+2]=pigment.b;
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeAtlasWaterfall(cx, cy, height=4, style='mountain'){
  const group=new THREE.Group();
  const materials=ATLAS_WATERFALL_MATERIALS;
  const isForest=style==='forest';
  const rockMaterial=isForest?materials.forestRock:materials.mountainRock;
  const rockCount=isForest?8:7;

  const rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.68,0),rockMaterial,rockCount);
  const rockDummy=new THREE.Object3D();
  for(let i=0;i<rockCount;i++){
    const side=i%2?-1:1;
    const lane=Math.floor(i/2);
    const rockHeight=height*(0.55+((i*17)%5)*0.075);
    rockDummy.scale.set(1+lane*0.1,rockHeight,0.78+((i*3)%4)*0.08);
    rockDummy.position.set(side*(0.68+lane*0.34),1.5+rockHeight*0.49,-0.2-lane*0.08);
    rockDummy.rotation.set(0.08*side,0.22*i,0.05*side);
    rockDummy.updateMatrix(); rocks.setMatrixAt(i,rockDummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate=true; rocks.name='Waterfall rock escarpment';
  rocks.castShadow=true; rocks.receiveShadow=true; group.add(rocks);

  const ribbons=isForest
    ? [{x:-0.2,y:1.74,w:0.78,h:height,seed:1.6},{x:0.58,y:1.74,w:0.3,h:height*0.72,seed:4.1}]
    : [{x:-0.42,y:1.74,w:0.34,h:height*0.9,seed:0.7},{x:0,y:1.74,w:0.48,h:height,seed:2.4},{x:0.46,y:1.74,w:0.25,h:height*0.78,seed:5.2}];
  ribbons.forEach((r,index)=>{
    const ribbon=new THREE.Mesh(makeAtlasWaterRibbon(r.w,r.h,r.seed),materials.water);
    ribbon.name='Layered waterfall ribbon';
    ribbon.position.set(r.x,r.y+r.h/2,0.1+index*0.025);
    ribbon.renderOrder=3; group.add(ribbon);
  });

  if(isForest){
    for(const [x,y,w] of [[-0.25,1.72+height*0.64,1.25],[0.5,1.72+height*0.37,0.72]]){
      const ledge=new THREE.Mesh(new THREE.BoxGeometry(w,0.18,0.72),materials.moss);
      ledge.name='Forest waterfall moss ledge'; ledge.position.set(x,y,-0.02);
      ledge.rotation.z=x*0.08; ledge.castShadow=true; group.add(ledge);
    }
  }

  const pool=new THREE.Mesh(new THREE.CircleGeometry(isForest?1.55:1.35,32),materials.pool);
  pool.name='Waterfall shaded plunge pool'; pool.rotation.x=-Math.PI/2; pool.position.set(0,1.66,0.42);
  pool.renderOrder=2; group.add(pool);
  for(const radius of [0.54,0.96]){
    const foam=new THREE.Mesh(new THREE.TorusGeometry(radius,0.035,6,28),materials.foam);
    foam.name='Waterfall plunge foam'; foam.rotation.x=Math.PI/2; foam.position.set(0,1.69,0.38);
    foam.renderOrder=4; group.add(foam);
  }

  const mistCount=isForest?10:8;
  const mist=new THREE.InstancedMesh(new THREE.CircleGeometry(0.24,10),materials.mist,mistCount);
  const dummy=new THREE.Object3D();
  for(let i=0;i<mistCount;i++){
    const angle=(i/mistCount)*Math.PI*2;
    const radius=0.25+(i%4)*0.18;
    dummy.position.set(Math.cos(angle)*radius,1.86+(i%3)*0.12,0.24+Math.sin(angle)*0.28);
    dummy.rotation.set(0,0,angle*0.23);
    dummy.scale.setScalar(0.72+(i%5)*0.13); dummy.updateMatrix(); mist.setMatrixAt(i,dummy.matrix);
  }
  mist.instanceMatrix.needsUpdate=true; mist.name='Instanced waterfall mist'; mist.renderOrder=5; group.add(mist);

  group.name=`Atlas waterfall - ${style}`;
  group.userData.waterfallStyle=style;
  group.position.set(cx,0,-cy);
  return group;
}

function makeAtlasSettlement(cx,cy,opts={}){
  const count=opts.count ?? 18;
  const scale=opts.scale ?? 1;
  const group=new THREE.Group();
  group.position.set(cx,0,-cy);
  const bodyMat=new THREE.MeshStandardMaterial({color:opts.wall ?? 0xbda777,roughness:0.95});
  const roofMat=new THREE.MeshStandardMaterial({color:opts.roof ?? 0x744a32,roughness:0.9,flatShading:true});
  const bodies=new THREE.InstancedMesh(new THREE.BoxGeometry(0.58,0.5,0.52),bodyMat,count);
  const roofs=new THREE.InstancedMesh(new THREE.ConeGeometry(0.48,0.5,4),roofMat,count);
  const d=new THREE.Object3D();
  const baseY=opts.height ?? 2.25;
  for(let i=0;i<count;i++){
    const a=(i/count)*Math.PI*2+(i%3)*0.23;
    const ring=0.8+Math.floor(i/6)*0.78+(i%2)*0.18;
    const x=Math.cos(a)*ring, z=Math.sin(a)*ring*0.72;
    const s=(0.7+((i*37)%10)/22)*scale;
    d.position.set(x,baseY,z); d.rotation.set(0,a+Math.PI/4,0); d.scale.setScalar(s); d.updateMatrix();
    bodies.setMatrixAt(i,d.matrix);
    d.position.y=baseY+0.48*s; d.rotation.y=a+Math.PI/4; d.updateMatrix();
    roofs.setMatrixAt(i,d.matrix);
  }
  bodies.instanceMatrix.needsUpdate=true;
  roofs.instanceMatrix.needsUpdate=true;
  bodies.castShadow=roofs.castShadow=true;
  bodies.receiveShadow=true;
  group.add(bodies,roofs);
  return group;
}
scene.add(makeAtlasWaterfall(19, 37, 5.2, 'mountain'));
scene.add(makeAtlasWaterfall(32, -39, 4.2, 'forest'));
scene.add(makeAtlasSettlement(20,3,{count:12,scale:0.72,height:2.45,roof:0x3f5034}));
scene.add(makeAtlasSettlement(74,8,{count:20,scale:0.78,height:2.8,roof:0x48602d}));
scene.add(makeAtlasSettlement(92,4,{count:14,scale:0.72,height:2.45,roof:0x5d3e2b}));
scene.add(makeAtlasSettlement(-7,-38,{count:14,scale:0.7,height:2.35,roof:0x70452d}));
scene.add(makeAtlasSettlement(8,-56,{count:16,scale:0.74,height:2.35,roof:0x6a412c}));
scene.add(makeAtlasSettlement(31,-48,{count:10,scale:0.68,height:2.7,roof:0x4c4240,wall:0xc9c3ae}));
}
