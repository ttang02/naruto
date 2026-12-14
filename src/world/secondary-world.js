/* Secondary nations and world-life pass.
   The overview keeps only strong silhouettes; authored detail and movement appear
   when the camera approaches, so the atlas stays readable and inexpensive. */
import { ground } from './environment/ground.js';
import { repaint } from './environment/shapes.js';
import * as THREE from 'three';
import { place } from './places/kit.js';
import { buildAme } from './places/rain.js';
import { buildTaki, buildKusa, buildOto } from './places/hidden.js';
import { buildIronHall, buildSnowCitadel } from './places/north.js';
import { buildUzushio } from './places/seaside.js';
import { buildYuga } from './places/sanctuaries.js';
import { buildTanzaku, buildTenchiBridge, buildUchihaHideout } from './places/story.js';
import { buildShrine, buildWatchPost, buildCamp, buildFarm, buildCart } from './places/wayside.js';
import { dayNight } from '../core/day-night.js';
import { NarutoKonohaPlan } from '../data/konoha-plan.js';
import { inClearing } from '../data/atlas-layout.js';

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

  function makeBiomeRibbon(spec){
    const geometries={
      shrub:new THREE.IcosahedronGeometry(0.34,1),
      pine:new THREE.ConeGeometry(0.32,1.15,5),
      rock:new THREE.DodecahedronGeometry(0.46,0),
      reed:new THREE.CylinderGeometry(0.045,0.07,0.82,5),
    };
    const inst=new THREE.InstancedMesh(geometries[spec.kind],material(0xffffff),spec.count);
    inst.name=`Biome transition - ${spec.name}`;
    const startColor=new THREE.Color(spec.colors[0]),endColor=new THREE.Color(spec.colors[1]);
    const dx=spec.to[0]-spec.from[0],dz=spec.to[1]-spec.from[1];
    const length=Math.hypot(dx,dz)||1,px=-dz/length,pz=dx/length;
    let count=0,cleared=0;
    for(let attempt=0;attempt<spec.count*5&&count+cleared<spec.count;attempt++){
      const t=seeded(attempt,spec.seed);
      const lateral=(seeded(attempt,spec.seed+9)-0.5)*spec.width*2;
      const drift=Math.sin(t*Math.PI)*spec.bend;
      const x=THREE.MathUtils.lerp(spec.from[0],spec.to[0],t)+px*(lateral+drift);
      const z=THREE.MathUtils.lerp(spec.from[1],spec.to[1],t)+pz*(lateral+drift);
      if(!onLand(x,z)) continue;
      if(NarutoKonohaPlan.inForest(x,-z)||inClearing(x,-z)){ cleared++; continue; }
      const size=0.65+seeded(attempt,spec.seed+17)*0.9;
      const height=spec.kind==='pine'||spec.kind==='rock'?size*1.25:size;
      reusable.position.set(x,ground.heightAt(x,-z)+height*(spec.kind==='shrub'?0.16:0.42),-z);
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
    {name:'Feu vers Vent',from:[-11,-2],to:[-31,-13],width:4.6,bend:1.4,count:72,kind:'shrub',colors:[0x72b048,0xd8b06a],seed:3},
    {name:'Feu vers Fer',from:[-3,9],to:[-4,23],width:3.2,bend:-0.8,count:64,kind:'pine',colors:[0x3f8c52,0xe8f4f2],seed:7},
    {name:'Terre vers Feu',from:[-37,9],to:[-17,5],width:4.1,bend:1.1,count:58,kind:'rock',colors:[0xb89c7c,0x7cb04e],seed:11},
    {name:'Contreforts de Foudre',from:[19,21],to:[35,19],width:3.8,bend:-1.2,count:56,kind:'rock',colors:[0x90a07c,0xa8bccc],seed:15},
    {name:'Marais du Pays de l Eau',from:[33,-2],to:[48,-10],width:3.4,bend:1.0,count:74,kind:'reed',colors:[0x6aa860,0x6cc0a8],seed:19},
  ].forEach(makeBiomeRibbon);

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
    reusable.position.set(x,ground.heightAt(x,z)+0.16,z);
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

  // A locality: its silhouette, and the detail that shows once the camera nears.
  function locality(name,detailName,x,z){
    return [place(landmarkLayer,name,x,z),place(detailLayer,detailName,x,z)];
  }
  function createAmegakure(){
    buildAme(...locality('Amegakure - rain city silhouette','Amegakure - pipes and walkways',-24,-1));
  }
  function createTaki(){
    animatedWater.push(buildTaki(...locality('Takigakure - hidden waterfall','Takigakure - stilt village',-15,8)));
  }
  function createKusa(){
    buildKusa(...locality('Kusagakure - prairie watch village','Kusagakure - tall grass',-19,-8));
  }
  function createOtogakure(){
    // Oto and Yugakure are close neighbours on the map: both are drawn smaller, side by side.
    const [gate,equipment]=locality('Otogakure - underground laboratory gate','Otogakure - laboratory equipment',4.2,-21.2);
    gate.scale.setScalar(0.8); equipment.scale.setScalar(0.8);
    buildOto(gate,equipment);
  }
  function createUzushio(){
    buildUzushio(...locality('Uzushiogakure - spiral ruins','Uzushiogakure - broken seal stones',22,6));
  }
  function createIronSummit(){
    buildIronHall(...locality('Land of Iron - Five Kage summit hall','Land of Iron - samurai fortifications',-4,-19));
  }
  function createSnowCitadel(){
    buildSnowCitadel(...locality('Land of Snow - glacier citadel','Land of Snow - ice bridge',-15,-40));
  }
  function createYuga(){
    const inn=place(landmarkLayer,'Yugakure - hot spring inn',9.4,-16);
    inn.scale.setScalar(0.8);
    buildYuga(inn);
  }

  function createStoryPlaces(){
    buildTanzaku(...locality('Tanzaku - pleasure town and castle','Tanzaku - lanterns and signs',-1,9.8));
    buildTenchiBridge(...locality('Tenchi bridge - ravine crossing','Tenchi bridge - ravine growth',-23.5,-16));
    buildUchihaHideout(...locality('Uchiha hideout - ruined hall','Uchiha hideout - black flames',6,14.5));
  }

  createAmegakure();
  createKusa();
  createTaki();
  createOtogakure();
  createUzushio();
  createIronSummit();
  createSnowCitadel();
  createYuga();
  createStoryPlaces();

  const MICRO={torii:buildShrine,watch:buildWatchPost,farm:buildFarm,camp:buildCamp};
  [
    ['torii',-15.5,1.5,0.9],['watch',-50,12,0.95],['farm',-10.5,-5.5,0.9],['camp',27,17,0.85],
    ['watch',-39,-5,0.82],['torii',47,-12,0.86],['watch',79,3,1.05],['farm',-11.5,-41.5,0.9],
    ['camp',13,-57,0.88],['torii',34,-15,0.78],
  ].forEach(([type,x,z,scale])=>{
    if(!onLand(x,z)) return;
    const site=place(microLayer,`Micro landmark ${type}`,x,-z);
    site.scale.setScalar(scale);
    MICRO[type](site);
  });

  const caravanPaths=[
    {speed:0.012,phase:0.08,points:[[-31,2,14],[-23,2,9],[-16,2,1],[-12.9,2,-4]]},
    {speed:0.009,phase:0.46,points:[[-12.9,2,-4],[-15.5,2,-8.5],[-13,2,-14.5],[-7,2,-18.5],[-4,2,-23]]},
    {speed:0.011,phase:0.72,points:[[67,2,-13],[75,2,-11],[83,2,-9],[94,2,-5]]},
  ];
  const caravans=[];
  caravanPaths.forEach((path,index)=>{
    const group=new THREE.Group(); group.name=`Moving trade convoy ${index+1}`;
    buildCart(group,index===1?0xc8604a:0xf0dcae);
    lifeLayer.add(group);
    caravans.push({group,curve:new THREE.CatmullRomCurve3(path.points.map(p=>new THREE.Vector3(...p))),speed:path.speed,phase:path.phase});
  });

  const rainCount=84;
  const ameRainMat=new THREE.MeshBasicMaterial({color:0x9eb9c8,transparent:true,opacity:0.48,depthWrite:false});
  const ameRain=new THREE.InstancedMesh(new THREE.BoxGeometry(0.025,0.72,0.025),ameRainMat,rainCount);
  ameRain.name='Amegakure local rain'; ameRain.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lifeLayer.add(ameRain);
  const rainState=[];
  for(let i=0;i<rainCount;i++) rainState.push({x:-24+(seeded(i,60)-0.5)*14,z:-1+(seeded(i,61)-0.5)*14,y:1.4+seeded(i,62)*13,speed:5+seeded(i,63)*4});

  const smokeOrigins=[[-24,-1],[-19,-8],[-15,8],[8,-17],[22,6],[-4,-19]].map(([x,z])=>[x,z,ground.heightAt(x,z)]);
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
      tempPoint.y=NarutoKonohaPlan.settle(tempPoint.x,tempPoint.z,ground.heightAt(tempPoint.x,tempPoint.z)+0.05,0.1);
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
      reusable.position.set(origin[0]+Math.sin(time*0.45+i)*0.24*phase,origin[2]+1.4+phase*4.2,origin[1]+Math.cos(time*0.38+i)*0.18*phase);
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

  repaint([root]);

  detailLayer.visible=false;
  microLayer.visible=false;
  lifeLayer.visible=false;

  // What the render loop reads from it.
  return { tick };
}
