/* Secondary nations and world-life pass.
   The overview keeps only strong silhouettes; authored detail and movement appear
   when the camera approaches, so the atlas stays readable and inexpensive. */
import * as THREE from 'three';
import { dayNight } from '../core/day-night.js';

export function buildSecondaryWorld({ stage, terrain }) {
  const {
    camera, controls, scene,
  } = stage;
  const {
    onLand,
  } = terrain;
  const root = new THREE.Group();
  root.name = 'Secondary nations and world life';
  const transitionLayer = new THREE.Group();
  transitionLayer.name = 'Continuous biome transitions';
  const landmarkLayer = new THREE.Group();
  landmarkLayer.name = 'Secondary nation landmarks';
  const detailLayer = new THREE.Group();
  detailLayer.name = 'Secondary landmark close detail';
  const microLayer = new THREE.Group();
  microLayer.name = 'Micro landmarks';
  const lifeLayer = new THREE.Group();
  lifeLayer.name = 'Road traffic and local weather';
  root.add(transitionLayer,landmarkLayer,detailLayer,microLayer,lifeLayer);
  scene.add(root);

  const animatedWater = [];
  const reusable = new THREE.Object3D();
  const tempPoint = new THREE.Vector3();
  const tempTangent = new THREE.Vector3();

  function seeded(index,salt=0){
    const value=Math.sin((index+1)*12.9898+(salt+1)*78.233)*43758.5453;
    return value-Math.floor(value);
  }

  function material(color,options={}){
    return new THREE.MeshStandardMaterial({color,roughness:options.roughness??0.92,
      metalness:options.metalness??0,flatShading:options.flatShading??true,
      emissive:options.emissive??0x000000,emissiveIntensity:options.emissiveIntensity??0,
      transparent:options.transparent??false,opacity:options.opacity??1,
      side:options.side??THREE.FrontSide,depthWrite:options.depthWrite??true});
  }

  function mesh(parent,geometry,mat,position=[0,0,0],rotation=[0,0,0],scale=[1,1,1],name=''){
    const object=new THREE.Mesh(geometry,mat);
    const p=position.length?position:[0,0,0],r=rotation.length?rotation:[0,0,0],s=scale.length?scale:[1,1,1];
    object.position.set(...p); object.rotation.set(...r); object.scale.set(...s);
    if(name) object.name=name;
    parent.add(object);
    return object;
  }

  function beamBetween(parent,a,b,width,mat,name=''){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const delta=end.clone().sub(start),length=delta.length();
    const beam=mesh(parent,new THREE.CylinderGeometry(width,width,length,6),mat,
      start.clone().add(end).multiplyScalar(0.5).toArray(),[],[],name);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    return beam;
  }

  function makeBiomeRibbon(spec){
    const geometries={
      shrub:new THREE.IcosahedronGeometry(0.34,0),
      pine:new THREE.ConeGeometry(0.32,1.15,5),
      rock:new THREE.ConeGeometry(0.38,1.25,5),
      reed:new THREE.CylinderGeometry(0.045,0.07,0.82,5),
    };
    const inst=new THREE.InstancedMesh(geometries[spec.kind],material(0xffffff),spec.count);
    inst.name=`Biome transition - ${spec.name}`;
    const startColor=new THREE.Color(spec.colors[0]),endColor=new THREE.Color(spec.colors[1]);
    const dx=spec.to[0]-spec.from[0],dz=spec.to[1]-spec.from[1];
    const length=Math.hypot(dx,dz)||1,px=-dz/length,pz=dx/length;
    let count=0;
    for(let attempt=0;attempt<spec.count*5&&count<spec.count;attempt++){
      const t=seeded(attempt,spec.seed);
      const lateral=(seeded(attempt,spec.seed+9)-0.5)*spec.width*2;
      const drift=Math.sin(t*Math.PI)*spec.bend;
      const x=THREE.MathUtils.lerp(spec.from[0],spec.to[0],t)+px*(lateral+drift);
      const z=THREE.MathUtils.lerp(spec.from[1],spec.to[1],t)+pz*(lateral+drift);
      if(!onLand(x,z)) continue;
      const size=0.65+seeded(attempt,spec.seed+17)*0.9;
      const height=spec.kind==='pine'||spec.kind==='rock'?size*1.25:size;
      reusable.position.set(x,(spec.baseY??1.35)+height*0.48,-z);
      reusable.rotation.set(0,seeded(attempt,spec.seed+21)*Math.PI*2,0);
      if(spec.kind==='shrub') reusable.scale.set(size*1.5,size*0.55,size);
      else if(spec.kind==='reed') reusable.scale.set(size*0.75,size*1.4,size*0.75);
      else reusable.scale.set(size,height,size);
      reusable.updateMatrix(); inst.setMatrixAt(count,reusable.matrix);
      inst.setColorAt(count,startColor.clone().lerp(endColor,t));
      count++;
    }
    inst.count=count;
    inst.instanceMatrix.needsUpdate=true;
    if(inst.instanceColor) inst.instanceColor.needsUpdate=true;
    inst.computeBoundingSphere();
    transitionLayer.add(inst);
  }

  [
    {name:'Feu vers Vent',from:[-11,-2],to:[-31,-13],width:4.6,bend:1.4,count:72,kind:'shrub',colors:[0x78975a,0xb89563],seed:3},
    {name:'Feu vers Fer',from:[-3,9],to:[-4,23],width:3.2,bend:-0.8,count:64,kind:'pine',colors:[0x426b42,0xd5dfd8],seed:7,baseY:1.6},
    {name:'Terre vers Feu',from:[-37,9],to:[-17,5],width:4.1,bend:1.1,count:58,kind:'rock',colors:[0x887765,0x6d8b51],seed:11},
    {name:'Contreforts de Foudre',from:[19,21],to:[35,19],width:3.8,bend:-1.2,count:56,kind:'rock',colors:[0x667167,0x8d9ca3],seed:15,baseY:1.8},
    {name:'Marais du Pays de l Eau',from:[33,-2],to:[48,-10],width:3.4,bend:1.0,count:74,kind:'reed',colors:[0x567b57,0x65988a],seed:19},
  ].forEach(makeBiomeRibbon);

  const stone=material(0x6b6762),stoneDark=material(0x3d4247),wetMetal=material(0x46515a,{roughness:0.4,metalness:0.55});
  const timber=material(0x63452f),roof=material(0x43362e),waterMatLocal=material(0x58aebe,{roughness:0.24,metalness:0.15,emissive:0x164d58,emissiveIntensity:0.38,transparent:true,opacity:0.82,side:THREE.DoubleSide});
  const leaf=material(0x426942),moss=material(0x5d7d55),sandstone=material(0xa98c69),ice=material(0xaed7e1,{roughness:0.3,metalness:0.14,emissive:0x315b67,emissiveIntensity:0.22,transparent:true,opacity:0.92});
  const seal=material(0xb84a3a,{roughness:0.45,emissive:0x65170f,emissiveIntensity:0.45});
  const purple=material(0x6f4f84,{roughness:0.42,emissive:0x38204d,emissiveIntensity:0.5});

  // Thin coloured signatures keep secondary nations readable from the atlas
  // camera without turning them into UI badges. They sit in the world, inherit
  // perspective and disappear naturally behind mountains and architecture.
  const territorySpecs=[
    [-24,-1,5.9,0x4c91a8],[-19,-8,4.6,0x78a55a],[-15,8,5.2,0x55b6a3],
    [6,-22,4.7,0x84629a],[22,6,5.4,0xc45749],[-4,-24,5.8,0xc9dde2],
    [-15,-40,5.6,0xa8d9e8],[8,-17,4.3,0xd5a45f],
  ];
  const territorySignatures=new THREE.InstancedMesh(
    new THREE.RingGeometry(0.78,1,48),
    new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.22,
      depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}),
    territorySpecs.length,
  );
  territorySignatures.name='Secondary nation territory signatures';
  territorySpecs.forEach(([x,z,r,color],index)=>{
    reusable.position.set(x,1.64,z);
    reusable.rotation.set(-Math.PI/2,0,0);
    reusable.scale.set(r,r,1);
    reusable.updateMatrix();
    territorySignatures.setMatrixAt(index,reusable.matrix);
    territorySignatures.setColorAt(index,new THREE.Color(color));
  });
  territorySignatures.instanceMatrix.needsUpdate=true;
  territorySignatures.instanceColor.needsUpdate=true;
  territorySignatures.renderOrder=2;
  transitionLayer.add(territorySignatures);

  function createAmegakure(){
    const main=new THREE.Group(),detail=new THREE.Group();
    main.name='Amegakure - rain city silhouette'; detail.name='Amegakure - pipes and walkways';
    main.position.set(-24,0,-1); detail.position.copy(main.position);
    mesh(main,new THREE.CylinderGeometry(5.2,5.55,0.34,32),wetMetal,[0,1.35,0],[],[],'Amegakure wet foundation');
    [-2.4,0,2.4].forEach(x=>mesh(main,new THREE.BoxGeometry(0.7,0.08,8.4),waterMatLocal,[x,1.55,0],[],[],'Amegakure canal'));
    const towers=[[-2.8,-2.1,5.8,0.7],[-0.6,-2.7,7.4,0.82],[2.1,-1.9,5.1,0.64],[-3.1,1.4,4.5,0.58],[0,0.3,8.8,1.0],[2.8,1.7,6.5,0.74],[0.7,3.0,4.7,0.56]];
    towers.forEach(([x,z,h,r],index)=>{
      mesh(main,new THREE.CylinderGeometry(r*0.72,r,h,12),index===4?stoneDark:wetMetal,[x,1.52+h/2,z],[],[],`Amegakure tower ${index+1}`);
      mesh(main,new THREE.ConeGeometry(r*0.9,0.58,12),stoneDark,[x,1.8+h,z],[],[]);
      if(index%2===0) mesh(main,new THREE.TorusGeometry(r*0.8,0.08,6,18),wetMetal,[x,1.55+h*0.72,z],[Math.PI/2,0,0]);
    });
    towers.slice(0,-1).forEach((tower,index)=>{
      const next=towers[index+1];
      beamBetween(detail,[tower[0],4.0,tower[1]],[next[0],4.0,next[1]],0.09,wetMetal,'Amegakure elevated pipe');
    });
    for(let i=0;i<5;i++){
      const x=-3.2+i*1.6;
      mesh(detail,new THREE.BoxGeometry(1.1,0.14,0.6),stoneDark,[x,2.45,0.15],[0,i%2?0.25:-0.25,0],[],'Amegakure footbridge');
    }
    beamBetween(main,[0,10.0,0.3],[0,13.0,0.3],0.06,wetMetal,'Amegakure central antenna');
    landmarkLayer.add(main); detailLayer.add(detail);
  }

  function createTaki(){
    const main=new THREE.Group(),detail=new THREE.Group();
    main.name='Takigakure - hidden waterfall'; detail.name='Takigakure - stilt village';
    main.position.set(-15,0,8); detail.position.copy(main.position);
    [-2.15,2.15].forEach((x,index)=>mesh(main,new THREE.DodecahedronGeometry(1.8,1),stone,[x,3.25,-1.7],[0,index?0.3:-0.3,0],[1.15,1.5,1.0],'Taki enclosing cliff'));
    const fall=mesh(main,new THREE.PlaneGeometry(2.45,5.8,1,8),waterMatLocal,[0,4.25,-1.25],[0,0,0],[],'Taki great waterfall');
    animatedWater.push(fall.material);
    mesh(main,new THREE.CircleGeometry(3.2,36),waterMatLocal,[0,1.54,0.25],[-Math.PI/2,0,0],[],'Taki waterfall pool');
    mesh(main,new THREE.CylinderGeometry(0.55,0.82,6.4,10),timber,[0,4.55,-2.4],[],[],'Taki sacred tree trunk');
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2;
      mesh(main,new THREE.IcosahedronGeometry(1.2,1),i%2?leaf:moss,[Math.cos(a)*1.15,7.6+Math.sin(a)*0.25,-2.4+Math.sin(a)*0.9],[],[1.2,0.75,1.0],'Taki sacred canopy');
    }
    const hutBodies=new THREE.InstancedMesh(new THREE.BoxGeometry(0.72,0.65,0.62),timber,10);
    const hutRoofs=new THREE.InstancedMesh(new THREE.ConeGeometry(0.62,0.46,6),roof,10);
    for(let i=0;i<10;i++){
      const a=i/10*Math.PI*2+0.25,rr=2.3+(i%2)*0.7;
      reusable.position.set(Math.cos(a)*rr,2.0,Math.sin(a)*rr+0.5); reusable.rotation.set(0,-a,0); reusable.scale.setScalar(0.8+(i%3)*0.08); reusable.updateMatrix(); hutBodies.setMatrixAt(i,reusable.matrix);
      reusable.position.y=2.58; reusable.updateMatrix(); hutRoofs.setMatrixAt(i,reusable.matrix);
    }
    detail.add(hutBodies,hutRoofs);
    landmarkLayer.add(main); detailLayer.add(detail);
  }

  function createKusa(){
    const main=new THREE.Group(),detail=new THREE.Group();
    main.name='Kusagakure - prairie watch village'; detail.name='Kusagakure - tall grass';
    main.position.set(-19,0,-8); detail.position.copy(main.position);
    mesh(main,new THREE.CylinderGeometry(2.9,3.25,0.28,28),moss,[0,1.35,0]);
    mesh(main,new THREE.CylinderGeometry(0.7,0.9,4.2,8),timber,[0,3.45,0],[],[],'Kusa watch tower');
    mesh(main,new THREE.ConeGeometry(1.45,0.9,8),roof,[0,5.78,0],[],[],'Kusa watch roof');
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2,rr=2.05;
      mesh(main,new THREE.CylinderGeometry(0.22,0.28,1.6,7),timber,[Math.cos(a)*rr,2.2,Math.sin(a)*rr]);
      mesh(main,new THREE.ConeGeometry(0.65,0.45,6),leaf,[Math.cos(a)*rr,3.18,Math.sin(a)*rr]);
    }
    const grass=new THREE.InstancedMesh(new THREE.ConeGeometry(0.08,0.85,3),material(0x6f974f),92);
    for(let i=0;i<92;i++){
      const a=seeded(i,31)*Math.PI*2,rr=2.4+seeded(i,32)*3.0,s=0.7+seeded(i,33)*0.8;
      reusable.position.set(Math.cos(a)*rr,1.45+s*0.38,Math.sin(a)*rr); reusable.rotation.set(0,a,seeded(i,34)*0.18-0.09); reusable.scale.setScalar(s); reusable.updateMatrix(); grass.setMatrixAt(i,reusable.matrix);
    }
    grass.instanceMatrix.needsUpdate=true; detail.add(grass);
    landmarkLayer.add(main); detailLayer.add(detail);
  }

  function createOtogakure(){
    const main=new THREE.Group(),detail=new THREE.Group();
    main.name='Otogakure - underground laboratory gate'; detail.name='Otogakure - laboratory equipment';
    main.position.set(6,0,-22); detail.position.copy(main.position);
    mesh(main,new THREE.DodecahedronGeometry(3.4,1),stoneDark,[0,2.1,0],[],[1.45,0.82,0.72],'Oto cavern ridge');
    mesh(main,new THREE.TorusGeometry(2.05,0.42,10,32),sandstone,[0,2.75,1.05],[],[1,1.12,0.75],'Oto snake arch');
    mesh(main,new THREE.CircleGeometry(1.65,32),new THREE.MeshBasicMaterial({color:0x090710,side:THREE.DoubleSide}),[0,2.65,1.1],[],[],'Oto black entrance');
    [-0.7,0.7].forEach(x=>mesh(main,new THREE.SphereGeometry(0.14,12,8),purple,[x,3.55,1.42],[],[1.4,0.65,0.5],'Oto snake eye'));
    for(let i=0;i<5;i++) mesh(main,new THREE.BoxGeometry(0.68,0.18,0.42),stone,[0,1.48+i*0.16,1.7+i*0.42]);
    for(let i=0;i<5;i++){
      const x=-2.0+i;
      mesh(detail,new THREE.CylinderGeometry(0.24,0.3,1.45,10),wetMetal,[x,2.18,-0.9]);
      mesh(detail,new THREE.SphereGeometry(0.22,12,8),purple,[x,2.85,-0.9]);
    }
    beamBetween(detail,[-2.0,2.65,-0.9],[2.0,2.65,-0.9],0.055,wetMetal,'Oto laboratory conduit');
    landmarkLayer.add(main); detailLayer.add(detail);
  }

  function createUzushio(){
    const main=new THREE.Group(),detail=new THREE.Group();
    main.name='Uzushiogakure - spiral ruins'; detail.name='Uzushiogakure - broken seal stones';
    main.position.set(22,0,6); detail.position.copy(main.position);
    mesh(main,new THREE.CylinderGeometry(4.25,4.7,0.42,32),stone,[0,1.3,0]);
    const spiralPoints=[];
    for(let i=0;i<58;i++){
      const t=i/57,a=t*Math.PI*5.6,r=2.2*(1-t)+0.14;
      spiralPoints.push(new THREE.Vector3(Math.cos(a)*r,3.7+Math.sin(a)*r,0.18));
    }
    mesh(main,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiralPoints),100,0.12,7,false),seal,[],[],[],'Uzushio spiral monument');
    mesh(main,new THREE.RingGeometry(2.7,3.15,48),seal,[0,1.56,0],[-Math.PI/2,0,0],[],'Uzushio ground seal');
    for(let i=0;i<9;i++){
      const a=i/9*Math.PI*2,rr=3.45;
      mesh(main,new THREE.BoxGeometry(1.3,1.2+(i%3)*0.35,0.42),i%2?stone:stoneDark,[Math.cos(a)*rr,2.05,Math.sin(a)*rr],[0,-a,0],[1,1,1],`Uzushio ruined wall ${i+1}`);
    }
    [-1.15,1.15].forEach(x=>mesh(main,new THREE.BoxGeometry(0.28,2.8,0.35),seal,[x,2.95,-3.1]));
    mesh(main,new THREE.BoxGeometry(2.9,0.3,0.45),seal,[0,4.15,-3.1]);
    for(let i=0;i<18;i++){
      const a=seeded(i,44)*Math.PI*2,rr=1.2+seeded(i,45)*3.2;
      mesh(detail,new THREE.DodecahedronGeometry(0.18+seeded(i,46)*0.22,0),i%2?stone:seal,[Math.cos(a)*rr,1.62,Math.sin(a)*rr],[seeded(i,47)*2,seeded(i,48)*2,seeded(i,49)*2]);
    }
    landmarkLayer.add(main); detailLayer.add(detail);
  }

  function createIronSummit(){
    const main=new THREE.Group(),detail=new THREE.Group();
    main.name='Land of Iron - Five Kage summit hall'; detail.name='Land of Iron - samurai fortifications';
    main.position.set(-4,0,-24); detail.position.copy(main.position);
    const hallY=2.05,hallZ=5.0;
    mesh(main,new THREE.BoxGeometry(5.6,2.15,3.8),stone,[0,hallY+1.1,hallZ],[],[],'Five Kage summit hall');
    mesh(main,new THREE.ConeGeometry(4.3,1.45,4),roof,[0,hallY+2.85,hallZ],[0,Math.PI/4,0],[1,0.62,0.78],'Summit hall roof');
    mesh(main,new THREE.ConeGeometry(4.05,0.5,4),ice,[0,hallY+3.25,hallZ],[0,Math.PI/4,0],[1,0.32,0.76],'Summit hall snow cap');
    [-2.6,2.6].forEach(x=>{
      mesh(main,new THREE.CylinderGeometry(0.55,0.72,3.6,8),stoneDark,[x,hallY+1.8,hallZ]);
      mesh(main,new THREE.ConeGeometry(0.9,0.72,8),roof,[x,hallY+4.0,hallZ]);
    });
    for(let i=0;i<5;i++){
      const x=-2+i;
      mesh(detail,new THREE.BoxGeometry(0.16,1.55,0.08),timber,[x,hallY+1.7,hallZ+2.05]);
      mesh(detail,new THREE.PlaneGeometry(0.62,1.05),new THREE.MeshBasicMaterial({color:i===2?0xf1d9a5:0x7e2630,side:THREE.DoubleSide}),[x,hallY+2.15,hallZ+2.12]);
    }
    landmarkLayer.add(main); detailLayer.add(detail);
  }

  function createSnowCitadel(){
    const main=new THREE.Group(),detail=new THREE.Group();
    main.name='Land of Snow - glacier citadel'; detail.name='Land of Snow - ice bridge';
    main.position.set(-15,0,-40); detail.position.copy(main.position);
    const baseY=4.4;
    mesh(main,new THREE.CylinderGeometry(3.8,4.5,0.8,12),stoneDark,[0,baseY,0]);
    mesh(main,new THREE.CylinderGeometry(1.35,1.75,5.8,10),ice,[0,baseY+3.1,0],[],[],'Snow citadel keep');
    mesh(main,new THREE.ConeGeometry(1.7,2.2,10),ice,[0,baseY+7.1,0]);
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2,rr=2.8;
      mesh(main,new THREE.CylinderGeometry(0.48,0.72,3.4,8),ice,[Math.cos(a)*rr,baseY+2.0,Math.sin(a)*rr]);
      mesh(main,new THREE.ConeGeometry(0.8,1.6,8),ice,[Math.cos(a)*rr,baseY+4.45,Math.sin(a)*rr]);
    }
    mesh(detail,new THREE.BoxGeometry(7.5,0.32,1.0),ice,[0,baseY+0.2,4.1],[-0.08,0,0],[],'Snow citadel ice bridge');
    landmarkLayer.add(main); detailLayer.add(detail);
  }

  function createYugaInn(){
    const main=new THREE.Group(); main.name='Yugakure - hot spring inn'; main.position.set(8,0,-17);
    mesh(main,new THREE.BoxGeometry(2.6,1.25,1.9),timber,[0,2.0,1.3]);
    mesh(main,new THREE.ConeGeometry(2.05,0.75,4),roof,[0,3.05,1.3],[0,Math.PI/4,0],[1,0.72,0.72]);
    [-1.2,1.2].forEach(x=>mesh(main,new THREE.CylinderGeometry(0.12,0.15,2.1,7),seal,[x,2.45,-1.2]));
    mesh(main,new THREE.BoxGeometry(2.8,0.22,0.26),seal,[0,3.4,-1.2]);
    landmarkLayer.add(main);
  }

  createAmegakure();
  createKusa();
  createTaki();
  createOtogakure();
  createUzushio();
  createIronSummit();
  createSnowCitadel();
  createYugaInn();

  function makeToriiSite(x,z,scale=1){
    const g=new THREE.Group(); g.position.set(x,0,-z); g.name='Micro landmark - roadside shrine';
    [-0.7,0.7].forEach(px=>mesh(g,new THREE.BoxGeometry(0.18,1.8,0.22),seal,[px,2.2,0]));
    mesh(g,new THREE.BoxGeometry(1.85,0.2,0.28),seal,[0,3.15,0]);
    mesh(g,new THREE.BoxGeometry(2.2,0.16,0.24),roof,[0,3.42,0]);
    g.scale.setScalar(scale); microLayer.add(g);
  }

  function makeWatchSite(x,z,scale=1){
    const g=new THREE.Group(); g.position.set(x,0,-z); g.name='Micro landmark - watch post';
    for(const px of [-0.55,0.55]) for(const pz of [-0.45,0.45]) mesh(g,new THREE.CylinderGeometry(0.08,0.11,2.4,6),timber,[px,2.4,pz]);
    mesh(g,new THREE.BoxGeometry(1.5,0.2,1.25),timber,[0,3.55,0]);
    mesh(g,new THREE.ConeGeometry(1.15,0.75,4),roof,[0,4.02,0],[0,Math.PI/4,0]);
    g.scale.setScalar(scale); microLayer.add(g);
  }

  function makeCampSite(x,z,scale=1){
    const g=new THREE.Group(); g.position.set(x,0,-z); g.name='Micro landmark - ninja camp';
    [-1.0,1.0].forEach(px=>mesh(g,new THREE.ConeGeometry(0.8,1.15,4),material(px<0?0x7d6b4c:0x586a55),[px,1.95,0],[0,Math.PI/4,0]));
    mesh(g,new THREE.CylinderGeometry(0.28,0.35,0.18,12),material(0x40332b),[0,1.48,0.5]);
    mesh(g,new THREE.SphereGeometry(0.2,10,7),material(0xff8a35,{emissive:0xff4a12,emissiveIntensity:1.1}),[0,1.72,0.5]);
    g.scale.setScalar(scale); microLayer.add(g);
  }

  function makeFarmSite(x,z,scale=1){
    const g=new THREE.Group(); g.position.set(x,0,-z); g.name='Micro landmark - rice terraces';
    for(let i=0;i<5;i++) mesh(g,new THREE.BoxGeometry(3.6-i*0.35,0.08,0.46),i%2?moss:waterMatLocal,[0,1.45+i*0.12,(i-2)*0.58]);
    mesh(g,new THREE.BoxGeometry(0.9,0.65,0.8),timber,[2.2,1.8,0]);
    mesh(g,new THREE.ConeGeometry(0.75,0.45,4),roof,[2.2,2.4,0],[0,Math.PI/4,0]);
    g.scale.setScalar(scale); microLayer.add(g);
  }

  [
    ['torii',-15.5,1.5,0.9],['watch',-50,12,0.95],['farm',-10.5,-5.5,0.9],['camp',27,17,0.85],
    ['watch',-39,-5,0.82],['torii',47,-12,0.86],['watch',75,5,1.05],['farm',-9,-40,0.9],
    ['camp',7,-56,0.88],['torii',34,-15,0.78],
  ].forEach(([type,x,z,scale])=>{
    if(!onLand(x,z)) return;
    if(type==='torii') makeToriiSite(x,z,scale);
    else if(type==='watch') makeWatchSite(x,z,scale);
    else if(type==='farm') makeFarmSite(x,z,scale);
    else makeCampSite(x,z,scale);
  });

  const caravanPaths=[
    {speed:0.012,phase:0.08,points:[[-31,2,14],[-23,2,9],[-16,2,1],[-12.9,2,-4]]},
    {speed:0.009,phase:0.46,points:[[-12.9,2,-4],[-15.5,2,-8.5],[-13,2,-14.5],[-7,2,-18.5],[-4,2,-23]]},
    {speed:0.011,phase:0.72,points:[[67,2,-13],[75,2,-11],[83,2,-9],[94,2,-5]]},
  ];
  const caravans=[];
  caravanPaths.forEach((path,index)=>{
    const group=new THREE.Group(); group.name=`Moving trade convoy ${index+1}`;
    mesh(group,new THREE.BoxGeometry(0.72,0.42,1.05),timber,[0,0.45,0]);
    mesh(group,new THREE.ConeGeometry(0.62,0.42,4),material(index===1?0x8b3d36:0xc1a56d),[0,0.88,0],[0,Math.PI/4,0],[1,0.62,1]);
    [-0.42,0.42].forEach(x=>[-0.32,0.32].forEach(z=>mesh(group,new THREE.CylinderGeometry(0.13,0.13,0.08,10),stoneDark,[x,0.25,z],[0,0,Math.PI/2])));
    lifeLayer.add(group);
    caravans.push({group,curve:new THREE.CatmullRomCurve3(path.points.map(p=>new THREE.Vector3(...p))),speed:path.speed,phase:path.phase});
  });

  const rainCount=84;
  const ameRainMat=new THREE.MeshBasicMaterial({color:0x9eb9c8,transparent:true,opacity:0.48,depthWrite:false});
  const ameRain=new THREE.InstancedMesh(new THREE.BoxGeometry(0.025,0.72,0.025),ameRainMat,rainCount);
  ameRain.name='Amegakure local rain'; ameRain.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lifeLayer.add(ameRain);
  const rainState=[];
  for(let i=0;i<rainCount;i++) rainState.push({x:-24+(seeded(i,60)-0.5)*14,z:-1+(seeded(i,61)-0.5)*14,y:1.4+seeded(i,62)*13,speed:5+seeded(i,63)*4});

  const smokeOrigins=[[-24,-1],[-19,-8],[-15,8],[8,-17],[22,6],[-4,-19]];
  const smokeCount=24;
  const smokeMat=new THREE.MeshBasicMaterial({color:0xc8ced0,transparent:true,opacity:0.2,depthWrite:false});
  const smoke=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.26,1),smokeMat,smokeCount);
  smoke.name='Settlement chimney smoke'; smoke.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lifeLayer.add(smoke);

  const snowCount=48;
  const snowMat=new THREE.MeshBasicMaterial({color:0xe8f7fb,transparent:true,opacity:0.76,depthWrite:false});
  const snow=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075,0),snowMat,snowCount);
  snow.name='Land of Snow local flurries'; snow.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lifeLayer.add(snow);
  const snowState=[];
  for(let i=0;i<snowCount;i++) snowState.push({
    x:-15+(seeded(i,91)-0.5)*12,z:-40+(seeded(i,92)-0.5)*10,
    y:4.6+seeded(i,93)*11,speed:0.65+seeded(i,94)*0.8,drift:seeded(i,95)*Math.PI*2,
  });

  const mistOrigins=[[-15,7.0,2.0],[8,-17,2.35]];
  const mistCount=28;
  const mistMat=new THREE.MeshBasicMaterial({color:0xd7f2ee,transparent:true,opacity:0.18,depthWrite:false});
  const localMist=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.32,1),mistMat,mistCount);
  localMist.name='Waterfall mist and hot spring steam'; localMist.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lifeLayer.add(localMist);

  const sealMoteCount=20;
  const sealMoteMat=new THREE.MeshBasicMaterial({color:0xf07a61,transparent:true,opacity:0.72,depthWrite:false});
  const sealMotes=new THREE.InstancedMesh(new THREE.SphereGeometry(0.075,8,6),sealMoteMat,sealMoteCount);
  sealMotes.name='Uzushio floating seal motes'; sealMotes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lifeLayer.add(sealMotes);

  const ameSignalMat=new THREE.MeshBasicMaterial({color:0xbfefff,transparent:true,opacity:0.92,depthWrite:false});
  const ameSignal=mesh(lifeLayer,new THREE.SphereGeometry(0.24,12,8),ameSignalMat,[-24,14.2,-0.7],[],[],'Amegakure storm beacon');
  const amePulseMat=new THREE.MeshBasicMaterial({color:0x85d8ef,transparent:true,opacity:0.34,depthWrite:false,side:THREE.DoubleSide});
  const amePulse=mesh(lifeLayer,new THREE.TorusGeometry(0.38,0.035,6,22),amePulseMat,[-24,14.2,-0.7],[Math.PI/2,0,0],[],'Amegakure beacon pulse');

  let lastParticleTick=-1;
  let previousMid=null,previousClose=null;
  function tick(time,activeCamera=camera){
    const cameraDistance=activeCamera.position.distanceTo(controls.target);
    const mid=activeCamera.position.y<175||cameraDistance<135;
    const close=activeCamera.position.y<105||cameraDistance<78;
    if(mid!==previousMid){ detailLayer.visible=lifeLayer.visible=mid; previousMid=mid; }
    if(close!==previousClose){ microLayer.visible=close; previousClose=close; }
    for(const mat of animatedWater) mat.opacity=0.72+Math.sin(time*1.8)*0.08;
    if(!mid) return;

    caravans.forEach(caravan=>{
      const u=(time*caravan.speed+caravan.phase)%1;
      caravan.curve.getPointAt(u,tempPoint); caravan.curve.getTangentAt(u,tempTangent);
      caravan.group.position.copy(tempPoint);
      caravan.group.rotation.y=Math.atan2(tempTangent.x,tempTangent.z);
    });
    if(time-lastParticleTick<0.045) return;
    const dt=lastParticleTick<0?0.045:Math.min(0.1,time-lastParticleTick); lastParticleTick=time;
    for(let i=0;i<rainCount;i++){
      const drop=rainState[i]; drop.y-=drop.speed*dt; if(drop.y<1.35) drop.y=13.5;
      reusable.position.set(drop.x,drop.y,drop.z); reusable.rotation.set(0,0,0.1); reusable.scale.setScalar(1); reusable.updateMatrix(); ameRain.setMatrixAt(i,reusable.matrix);
    }
    ameRain.instanceMatrix.needsUpdate=true;
    for(let i=0;i<smokeCount;i++){
      const origin=smokeOrigins[i%smokeOrigins.length],phase=(time*0.12+seeded(i,80))%1;
      reusable.position.set(origin[0]+Math.sin(time*0.45+i)*0.24*phase,2.4+phase*4.2,origin[1]+Math.cos(time*0.38+i)*0.18*phase);
      reusable.rotation.set(0,time*0.1+i,0); reusable.scale.setScalar(0.55+phase*1.65); reusable.updateMatrix(); smoke.setMatrixAt(i,reusable.matrix);
    }
    smoke.instanceMatrix.needsUpdate=true;

    for(let i=0;i<snowCount;i++){
      const flake=snowState[i]; flake.y-=flake.speed*dt; if(flake.y<4.5) flake.y=15.4;
      reusable.position.set(flake.x+Math.sin(time*0.7+flake.drift)*0.45,flake.y,flake.z+Math.cos(time*0.52+flake.drift)*0.28);
      reusable.rotation.set(time*0.28+i,flake.drift,0); reusable.scale.setScalar(0.7+seeded(i,96)*0.9); reusable.updateMatrix(); snow.setMatrixAt(i,reusable.matrix);
    }
    snow.instanceMatrix.needsUpdate=true;

    for(let i=0;i<mistCount;i++){
      const origin=mistOrigins[i%mistOrigins.length],phase=(time*(0.07+(i%4)*0.006)+seeded(i,101))%1;
      const angle=seeded(i,102)*Math.PI*2+time*0.08;
      reusable.position.set(origin[0]+Math.cos(angle)*(0.3+phase*1.65),origin[2]+phase*2.8,origin[1]+Math.sin(angle)*(0.25+phase*1.25));
      reusable.rotation.set(0,angle,0); reusable.scale.set(0.7+phase*1.7,0.28+phase*0.5,0.72+phase*1.25); reusable.updateMatrix(); localMist.setMatrixAt(i,reusable.matrix);
    }
    localMist.instanceMatrix.needsUpdate=true;

    for(let i=0;i<sealMoteCount;i++){
      const angle=i/sealMoteCount*Math.PI*2+time*0.22,ring=2.2+(i%4)*0.46;
      reusable.position.set(22+Math.cos(angle)*ring,2.0+(i%5)*0.42+Math.sin(time*1.2+i)*0.18,6+Math.sin(angle)*ring);
      reusable.rotation.set(0,angle,0); reusable.scale.setScalar(0.65+Math.sin(time*1.6+i)*0.16); reusable.updateMatrix(); sealMotes.setMatrixAt(i,reusable.matrix);
    }
    sealMotes.instanceMatrix.needsUpdate=true;

    const signalPulse=0.82+Math.sin(time*2.8)*0.18;
    ameSignal.scale.setScalar(signalPulse);
    ameSignalMat.opacity=0.72+signalPulse*0.2;
    const ringScale=0.8+(time*0.48%1)*1.8;
    amePulse.scale.setScalar(ringScale);
    amePulseMat.opacity=0.42*(1-(time*0.48%1));
    smokeMat.opacity=0.24*(1-dayNight.level*0.25);
  }

  detailLayer.visible=false;
  microLayer.visible=false;
  lifeLayer.visible=false;

  // What the reference design and the render loop read from it.
  return { landmarkLayer, tick };
}
