/* Reference-board world pass.
   Translates the supplied art bible into three readable scales:
   nation silhouettes, regional architecture, and close environmental detail. */
import * as THREE from 'three';
import { NarutoKonohaPlan } from '../data/konoha-plan.js';

export function buildReferenceWorldDesign({ stage, terrain, secondary }) {
  const {
    camera, controls, reducedMotion, renderer, scene,
  } = stage;
  const {
    iwaVillage, kiriVillage, konohaVillage, kumoVillage, sunaVillage,
  } = terrain;
  const ART_BIBLE=Object.freeze({
    konoha:{nation:'Land of Fire',biome:'Forest kingdom',climate:'warm rain and autumn leaves',materials:['clay tile','cinnabar wood','aged cedar','moss stone'],architecture:['forest temple','vermilion bridge','tree sanctuary','cliff pavilion'],palette:[0x3f5b3d,0x9c3b2b,0x6d432a,0xc7a46b]},
    suna:{nation:'Land of Wind',biome:'Desert basin',climate:'dust storm and wind erosion',materials:['sandstone','adobe','tanned leather','copper alloy'],architecture:['circular fortress','wind tower','oasis court','trade caravan'],palette:[0xb88952,0xd0a56b,0x875236,0x4b5350]},
    iwa:{nation:'Land of Earth',biome:'Stone spires',climate:'stone dust and mountain rain',materials:['granite','basalt','limestone','iron reinforcement'],architecture:['stone spine city','mountain gate','giant statue','aqueduct'],palette:[0x77786f,0x414742,0xa89f87,0x8a4c3b]},
    kumo:{nation:'Land of Lightning',biome:'Cloud peaks',climate:'thunderstorm and clear skies',materials:['blue tile','hardwood','steel accents','gilded bronze'],architecture:['cloud temple','sky bridge','lightning spire','monastery peak'],palette:[0x456d83,0x223a4c,0xd3a13e,0xe4e5db]},
    kiri:{nation:'Land of Water',biome:'Mist archipelago',climate:'sea mist and monsoon',materials:['wet stone','teak wood','sea glass tile','copper patina'],architecture:['lighthouse city','tidal docks','coral tower','sunken ruins'],palette:[0x456d6d,0x2e4d55,0x76aeb0,0x553e30]},
    ame:{region:'Land of Rain',mood:'oppressive, melancholic, mysterious',architecture:['vertical city','pipe network','industrial towers']},
    iron:{region:'Land of Iron',mood:'stoic, disciplined, harsh',architecture:['snowbound passes','samurai fortress','mountain gate']},
    wave:{region:'Land of Waves',mood:'open, nautical, unpredictable',architecture:['coastal clusters','stilt harbour','rope bridges']},
    uzushio:{region:'Whirlpool Islands',mood:'ancient, mysterious, eerie',architecture:['spiral ruins','seal stones','broken ring city']},
    oto:{region:'Sound Region',mood:'sinister, cavernous, secretive',architecture:['underground laboratories','pipes','glass domes']},
    taki:{region:'Waterfall Region',mood:'serene, hidden, resilient',architecture:['vertical village','waterfall gardens','canopy bridges']},
  });

  const root=new THREE.Group(); root.name='Reference board world design';
  // Every piece here is named for the next reader — 'Kiri tidal dock 3' —
  // and nothing looks one up, so the static batcher may weld them.
  root.userData.namesAreDecorative=true;
  const silhouetteLayer=new THREE.Group(); silhouetteLayer.name='Nation silhouette anchors';
  const regionalLayer=new THREE.Group(); regionalLayer.name='Regional architecture grammar';
  const detailLayer=new THREE.Group(); detailLayer.name='Close environmental storytelling';
  const climateLayer=new THREE.Group(); climateLayer.name='Five nations climate fields';
  root.add(silhouetteLayer,regionalLayer,detailLayer,climateLayer); scene.add(root);

  function seeded(index,salt=0){
    const value=Math.sin((index+1)*127.1+(salt+1)*311.7)*43758.5453;
    return value-Math.floor(value);
  }

  function material(name,color,options={}){
    const value=new THREE.MeshStandardMaterial({
      color,roughness:options.roughness??0.9,metalness:options.metalness??0,
      emissive:options.emissive??0x000000,emissiveIntensity:options.emissiveIntensity??0,
      transparent:options.transparent??false,opacity:options.opacity??1,
      side:options.side??THREE.FrontSide,flatShading:options.flatShading??true,
      depthWrite:options.depthWrite??true,
    });
    value.name=`Art bible - ${name}`; return value;
  }

  const MAT={
    ink:material('charcoal ink',0x25231f),
    timber:material('aged cedar',0x553824),
    vermilion:material('cinnabar wood',0xa33e2f),
    fireRoof:material('fire clay tile',0x713329),
    fireStone:material('moss stone',0x59624e),
    foliage:material('forest canopy',0x365439),
    foliageHi:material('sunlit canopy',0x587349),
    sandstone:material('desert sandstone',0xb88952),
    adobe:material('sun baked adobe',0xd0aa72),
    copper:material('weathered copper',0x7d5b43,{metalness:0.2,roughness:0.72}),
    windCloth:material('wind cloth',0x914b36,{side:THREE.DoubleSide}),
    granite:material('granite',0x73756f),
    basalt:material('basalt',0x3f4541),
    limestone:material('limestone',0xa79f89),
    iron:material('iron reinforcement',0x343b3c,{metalness:0.32,roughness:0.68}),
    cloudBlue:material('cloud blue tile',0x3e6f8b,{roughness:0.64}),
    stormBlue:material('storm steel',0x203847,{metalness:0.22,roughness:0.58}),
    gold:material('gilded bronze',0xc89b3d,{metalness:0.42,roughness:0.46,emissive:0x4e3510,emissiveIntensity:0.18}),
    ivory:material('cloud plaster',0xd9ddd4),
    wetStone:material('wet stone',0x415c5e,{roughness:0.48,metalness:0.08}),
    seaGlass:material('sea glass tile',0x57909a,{roughness:0.42,metalness:0.1}),
    patina:material('copper patina',0x3f706c,{roughness:0.64,metalness:0.18}),
    waterWood:material('wet teak',0x49372b,{roughness:0.76}),
    rainMetal:material('rain city metal',0x35454e,{roughness:0.4,metalness:0.56}),
    rainGlow:material('rain city lamp',0xd47d45,{emissive:0x8b351d,emissiveIntensity:0.75,roughness:0.52}),
    seal:material('Uzumaki seal lacquer',0xb4483a,{emissive:0x571811,emissiveIntensity:0.28}),
    otoGlass:material('Oto alchemy glass',0x70517e,{emissive:0x34203f,emissiveIntensity:0.4,metalness:0.08,roughness:0.34}),
  };

  function mesh(parent,geometry,mat,position=[0,0,0],rotation=[0,0,0],scale=[1,1,1],name=''){
    const value=new THREE.Mesh(geometry,mat);
    // Callers pass [] for "leave it alone", but a default parameter only fills
    // in `undefined`: spreading an empty array called set() with no arguments
    // and wrote NaN, which left the mesh with no usable bounding sphere.
    const p=position?.length===3?position:[0,0,0];
    const r=rotation?.length===3?rotation:[0,0,0];
    const sc=scale?.length===3?scale:[1,1,1];
    value.position.set(...p); value.rotation.set(...r); value.scale.set(...sc);
    value.castShadow=true; value.receiveShadow=true; value.name=name; parent.add(value); return value;
  }

  function groupAt(parent,name,position=[0,0,0]){
    const value=new THREE.Group(); value.name=name;
    const p=position?.length===3?position:[0,0,0];
    value.position.set(...p); parent.add(value); return value;
  }

  function deckBetween(parent,a,b,width,mat,name){
    const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
    return mesh(parent,new THREE.BoxGeometry(length,0.14,width),mat,
      [(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[0,-Math.atan2(dz,dx),0],[1,1,1],name);
  }

  function beamBetween(parent,a,b,radius,mat,name){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const delta=end.clone().sub(start),length=delta.length();
    const value=mesh(parent,new THREE.CylinderGeometry(radius,radius,length,6),mat,start.clone().add(end).multiplyScalar(0.5).toArray(),[],[],name);
    value.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()); return value;
  }

  function pagoda(parent,{name,position,levels=3,scale=1,body=MAT.timber,roof=MAT.fireRoof,accent=MAT.vermilion}){
    const tower=groupAt(parent,name,position);
    mesh(tower,new THREE.CylinderGeometry(0.68*scale,0.82*scale,0.28*scale,8),body,[0,0.14*scale,0],[],[],`${name} stone foot`);
    for(let level=0;level<levels;level++){
      const width=scale*(1-level*0.1),base=scale*(0.35+level*0.92);
      mesh(tower,new THREE.BoxGeometry(width*0.88,scale*0.7,width*0.88),body,[0,base+scale*0.35,0],[],[],`${name} level ${level+1}`);
      mesh(tower,new THREE.ConeGeometry(width*0.78,scale*0.34,4),roof,[0,base+scale*0.82,0],[0,Math.PI/4,0],[1,0.72,1],`${name} roof ${level+1}`);
      mesh(tower,new THREE.BoxGeometry(width*1.22,scale*0.08,width*0.1),accent,[0,base+scale*0.66,width*0.48],[],[],`${name} balcony ${level+1}`);
    }
    const top=scale*(0.35+levels*0.92);
    mesh(tower,new THREE.CylinderGeometry(0.04*scale,0.055*scale,0.65*scale,6),accent,[0,top+0.12*scale,0],[],[],`${name} finial`);
    return tower;
  }

  function torii(parent,position,scale=1,name='Torii'){
    const gate=groupAt(parent,name,position);
    [-0.58,0.58].forEach(x=>mesh(gate,new THREE.BoxGeometry(0.13*scale,1.5*scale,0.16*scale),MAT.vermilion,[x*scale,0.75*scale,0],[],[],`${name} pillar`));
    mesh(gate,new THREE.BoxGeometry(1.65*scale,0.17*scale,0.2*scale),MAT.vermilion,[0,1.4*scale,0],[],[],`${name} lintel`);
    mesh(gate,new THREE.BoxGeometry(1.95*scale,0.12*scale,0.24*scale),MAT.fireRoof,[0,1.62*scale,0],[],[],`${name} crown`);
  }

  function lanternLine(parent,from,to,count,colorMat,name){
    for(let i=0;i<count;i++){
      const t=count===1?0.5:i/(count-1),x=THREE.MathUtils.lerp(from[0],to[0],t),z=THREE.MathUtils.lerp(from[2],to[2],t),y=THREE.MathUtils.lerp(from[1],to[1],t);
      mesh(parent,new THREE.CylinderGeometry(0.025,0.035,0.58,5),MAT.timber,[x,y,z],[],[],`${name} post`);
      mesh(parent,new THREE.SphereGeometry(0.07,7,5),colorMat,[x,y+0.31,z],[],[],`${name} light`);
    }
  }

  // LAND OF FIRE: pagoda, sacred grove and vermilion traversal language.
  // Village-local positions come from the shared plan (src/data/konoha-plan.js),
  // whose origin is the Hokage tower — the same point these groups sit on.
  const konohaPlan=NarutoKonohaPlan;
  const konohaOrigin=[konohaPlan.CENTER.x,0,konohaPlan.CENTER.z];
  const konoha=groupAt(silhouetteLayer,'Land of Fire - forest temple silhouette',konohaOrigin);
  const temple=konohaPlan.landmark('forest-temple');
  pagoda(konoha,{name:'Konoha forest temple',position:[temple.x,1.28,temple.z],levels:4,scale:0.78});
  // The sacred cedar stands in the forest outside the south-west wall: inside,
  // its canopy covered a block of houses.
  const sacredTree=groupAt(konoha,'Konoha tree sanctuary',[-8.5,1.25,6.2]);
  mesh(sacredTree,new THREE.CylinderGeometry(0.42,0.62,4.6,9),MAT.timber,[0,2.3,0],[],[],'Konoha sacred cedar trunk');
  [[0,4.6,0],[-1,4.3,0.1],[1,4.35,-0.1],[-0.45,5.2,0.2],[0.5,5.05,-0.2]].forEach((p,i)=>mesh(sacredTree,new THREE.IcosahedronGeometry(1.15-(i%2)*0.12,1),i%2?MAT.foliageHi:MAT.foliage,p,[],[1.2,0.75,1],'Konoha sacred cedar canopy'));
  const konohaDetail=groupAt(regionalLayer,'Land of Fire - bridges and shrines',konohaOrigin);
  // The processional way: main gate, lanterns, torii, then the vermilion
  // bridge where the avenue crosses the canal, then the tower.
  const avenueBridge=konohaPlan.bridges().find(bridge=>bridge.street==='avenue');
  const span=konohaPlan.CANAL.half+0.36;
  deckBetween(konohaDetail,[avenueBridge.x,1.32,avenueBridge.z-span],[avenueBridge.x,1.32,avenueBridge.z+span],0.92,MAT.vermilion,'Konoha vermilion bridge');
  [-0.46,0.46].forEach(side=>beamBetween(konohaDetail,[avenueBridge.x+side,1.52,avenueBridge.z-span],[avenueBridge.x+side,1.52,avenueBridge.z+span],0.03,MAT.vermilion,'Konoha vermilion bridge rail'));
  torii(konohaDetail,[0,1.22,avenueBridge.z+span+0.42],0.8,'Konoha avenue torii');
  [-0.36,0.36].forEach(side=>lanternLine(konohaDetail,[side,1.52,4.25],[side,1.52,6.05],4,MAT.rainGlow,'Konoha avenue lantern'));

  // LAND OF WIND: circular defensive court and thin wind-catching towers.
  const suna=groupAt(silhouetteLayer,'Land of Wind - circular fortress silhouette',[-32,0,15]);
  [2.5,3.45,4.4].forEach((radius,index)=>mesh(suna,new THREE.TorusGeometry(radius,0.16+index*0.025,6,48,Math.PI*1.72),index===1?MAT.copper:MAT.sandstone,[0,1.4+index*0.16,0],[Math.PI/2,0,-0.55],[],`Suna circular fortress ring ${index+1}`));
  pagoda(suna,{name:'Suna wind council',position:[0,1.34,0],levels:3,scale:0.72,body:MAT.adobe,roof:MAT.sandstone,accent:MAT.copper});
  [[-3.6,0.4],[3.5,-0.5],[0.8,3.6]].forEach(([x,z],index)=>{
    mesh(suna,new THREE.CylinderGeometry(0.28,0.5,4.3+index*0.45,8),MAT.sandstone,[x,3.4+index*0.22,z],[],[],`Suna windtower ${index+1}`);
    mesh(suna,new THREE.ConeGeometry(0.55,0.7,8),MAT.copper,[x,5.75+index*0.45,z],[],[],`Suna windtower crown ${index+1}`);
  });
  const sunaDetail=groupAt(regionalLayer,'Land of Wind - oasis terraces',[-32,0,15]);
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2,rr=2.9;
    mesh(sunaDetail,new THREE.PlaneGeometry(0.42,0.82),MAT.windCloth,[Math.cos(a)*rr,2.5+(i%3)*0.28,Math.sin(a)*rr],[0,-a,0],[],`Suna wind banner ${i+1}`);
  }

  // LAND OF EARTH: vertical stone spines, monumental gate and aqueduct rhythm.
  const iwa=groupAt(silhouetteLayer,'Land of Earth - stone spine city silhouette',[-36,0,-14]);
  [[-3.5,0,5.6,1.0],[-1.8,-1.2,7.0,0.9],[0.2,-0.4,6.2,1.1],[2.2,-1.0,7.8,0.92],[3.7,0.5,5.3,1.05]].forEach(([x,z,h,s],index)=>{
    mesh(iwa,new THREE.ConeGeometry(0.72*s,h,5),index%2?MAT.granite:MAT.basalt,[x,1.28+h/2,z],[0,index*0.37,0],[],`Iwa stone spine ${index+1}`);
    mesh(iwa,new THREE.BoxGeometry(0.78,0.8,0.72),MAT.limestone,[x,1.6+h*0.68,z],[],[],`Iwa cliff dwelling ${index+1}`);
  });
  const iwaDetail=groupAt(regionalLayer,'Land of Earth - aqueduct and mountain gate',[-36,0,-14]);
  deckBetween(iwaDetail,[-4.4,3.5,3.2],[4.4,3.5,3.2],0.48,MAT.granite,'Iwa aqueduct channel');
  for(let i=0;i<7;i++){
    const x=-4.1+i*1.36;
    mesh(iwaDetail,new THREE.BoxGeometry(0.28,2.4,0.48),i%2?MAT.granite:MAT.basalt,[x,2.3,3.2],[],[],`Iwa aqueduct pier ${i+1}`);
  }
  [-1.15,1.15].forEach(x=>mesh(iwaDetail,new THREE.BoxGeometry(0.68,3.4,1.2),MAT.basalt,[x,3.0,-3.2],[],[], 'Iwa mountain gate tower'));
  mesh(iwaDetail,new THREE.BoxGeometry(3.2,0.52,1.2),MAT.iron,[0,4.45,-3.2],[],[],'Iwa mountain gate lintel');

  // LAND OF LIGHTNING: monasteries above the peaks connected by sky bridges.
  const kumo=groupAt(silhouetteLayer,'Land of Lightning - cloud monastery silhouette',[35,0,-19]);
  pagoda(kumo,{name:'Kumo western cloud temple',position:[-3.1,5.9,0.8],levels:3,scale:0.62,body:MAT.ivory,roof:MAT.cloudBlue,accent:MAT.gold});
  pagoda(kumo,{name:'Kumo eastern cloud temple',position:[3.3,6.6,-0.45],levels:4,scale:0.58,body:MAT.ivory,roof:MAT.cloudBlue,accent:MAT.gold});
  deckBetween(kumo,[-2.8,7.05,0.65],[3.0,7.05,-0.35],0.46,MAT.stormBlue,'Kumo sky bridge');
  beamBetween(kumo,[-2.8,7.3,0.95],[3.0,7.3,-0.05],0.035,MAT.gold,'Kumo sky bridge conductor');
  const kumoDetail=groupAt(regionalLayer,'Land of Lightning - lightning spires',[35,0,-19]);
  [[-4.5,-1.8],[4.4,1.2],[0.8,4.1]].forEach(([x,z],index)=>{
    mesh(kumoDetail,new THREE.CylinderGeometry(0.12,0.22,2.5+index*0.4,7),MAT.stormBlue,[x,5.0+index*0.2,z],[],[],`Kumo lightning spire ${index+1}`);
    mesh(kumoDetail,new THREE.ConeGeometry(0.18,0.85,5),MAT.gold,[x,6.65+index*0.4,z],[],[],`Kumo conductor ${index+1}`);
  });

  // LAND OF WATER: lighthouse skyline, tidal docks and a patinated coral tower.
  const kiri=groupAt(silhouetteLayer,'Land of Water - lighthouse city silhouette',[42,0,7]);
  const lighthouse=groupAt(kiri,'Kiri tidal lighthouse',[3.7,1.28,-0.8]);
  mesh(lighthouse,new THREE.CylinderGeometry(0.42,0.72,4.6,12),MAT.wetStone,[0,2.3,0],[],[],'Kiri lighthouse tower');
  mesh(lighthouse,new THREE.CylinderGeometry(0.65,0.65,0.32,12),MAT.seaGlass,[0,4.65,0],[],[],'Kiri lighthouse gallery');
  mesh(lighthouse,new THREE.ConeGeometry(0.76,0.62,10),MAT.patina,[0,5.12,0],[],[],'Kiri lighthouse roof');
  mesh(lighthouse,new THREE.SphereGeometry(0.12,10,7),MAT.rainGlow,[0,4.75,0.48],[],[],'Kiri lighthouse beacon');
  pagoda(kiri,{name:'Kiri coral watchtower',position:[-1.5,1.28,-2.7],levels:3,scale:0.55,body:MAT.wetStone,roof:MAT.seaGlass,accent:MAT.patina});
  const kiriDetail=groupAt(regionalLayer,'Land of Water - tidal docks',[42,0,7]);
  [[-4.4,2.8,-0.7,3.2],[-1.8,3.8,2.8,3.8],[1.7,3.4,4.2,3.4]].forEach(([x1,z1,x2,z2],index)=>{
    deckBetween(kiriDetail,[x1,1.58,z1],[x2,1.58,z2],0.52,MAT.waterWood,`Kiri tidal dock ${index+1}`);
  });
  lanternLine(kiriDetail,[-4.0,2.0,2.8],[4.0,2.0,3.55],9,MAT.seaGlass,'Kiri dock beacon');

  // Secondary regions: keep the existing authored cities and reinforce the
  // most important silhouettes from the expanded-world board.
  function landmark(name){return secondary.landmarkLayer.getObjectByName(name);}

  const ame=landmark('Amegakure - rain city silhouette');
  if(ame){
    [[-4.2,-2.8,9.6],[4.1,-2.1,8.4],[-4.5,2.5,7.8],[4.4,2.7,10.4]].forEach(([x,z,h],index)=>{
      mesh(ame,new THREE.CylinderGeometry(0.4,0.62,h,10),MAT.rainMetal,[x,1.5+h/2,z],[],[],`Amegakure industrial needle ${index+1}`);
      mesh(ame,new THREE.SphereGeometry(0.1,8,6),MAT.rainGlow,[x,1.6+h,z],[],[],`Amegakure tower lamp ${index+1}`);
    });
    beamBetween(ame,[-4.2,7.4,-2.8],[4.1,6.8,-2.1],0.07,MAT.rainMetal,'Amegakure high pipe');
  }

  const ironCity=landmark('Land of Iron - Five Kage summit hall');
  if(ironCity){
    [-4.4,4.4].forEach(x=>{
      mesh(ironCity,new THREE.CylinderGeometry(0.52,0.78,4.4,8),MAT.basalt,[x,4.2,5],[],[],'Land of Iron watchtower');
      mesh(ironCity,new THREE.ConeGeometry(0.86,0.9,8),MAT.ink,[x,6.85,5],[],[],'Land of Iron tower roof');
    });
    deckBetween(ironCity,[-4.4,3.3,2.7],[4.4,3.3,2.7],0.54,MAT.iron,'Land of Iron fortified wall');
  }

  const oto=landmark('Otogakure - underground laboratory gate');
  if(oto) [-2.4,0,2.4].forEach((x,index)=>{
    mesh(oto,new THREE.SphereGeometry(0.72+index*0.08,14,9,0,Math.PI*2,0,Math.PI/2),MAT.otoGlass,[x,1.55,-2.0-index*0.3],[],[1,0.7,1],`Otogakure alchemy dome ${index+1}`);
  });

  const uzushio=landmark('Uzushiogakure - spiral ruins');
  if(uzushio){
    [4.7,5.45].forEach((radius,index)=>mesh(uzushio,new THREE.TorusGeometry(radius,0.14,6,56,Math.PI*1.72),index?MAT.seal:MAT.wetStone,[0,1.45,0],[Math.PI/2,0,0.42],[],`Uzushio broken city ring ${index+1}`));
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2;
      torii(uzushio,[Math.cos(a)*4.7,1.42,Math.sin(a)*4.7],0.58,`Uzushio tide shrine ${i+1}`);
    }
  }

  const taki=landmark('Takigakure - hidden waterfall');
  if(taki){
    pagoda(taki,{name:'Takigakure canopy shrine',position:[3.2,2.0,0.7],levels:3,scale:0.48,body:MAT.timber,roof:MAT.foliage,accent:MAT.patina});
    deckBetween(taki,[-3.0,3.6,0.2],[3.2,3.6,0.7],0.34,MAT.timber,'Takigakure canopy bridge');
  }

  const wave=groupAt(regionalLayer,'Land of Waves - coastal cluster',[1,0,21]);
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2,rr=1.8+(i%2)*0.75,x=Math.cos(a)*rr,z=Math.sin(a)*rr;
    mesh(wave,new THREE.BoxGeometry(0.78,0.62,0.7),MAT.waterWood,[x,1.95,z],[],[],`Wave stilt house ${i+1}`);
    mesh(wave,new THREE.ConeGeometry(0.68,0.42,4),MAT.patina,[x,2.48,z],[0,Math.PI/4,0],[1,0.65,1],`Wave roof ${i+1}`);
    [-0.28,0.28].forEach(px=>mesh(wave,new THREE.CylinderGeometry(0.045,0.06,1.15,5),MAT.waterWood,[x+px,1.35,z],[],[],`Wave house stilt ${i+1}`));
  }
  deckBetween(wave,[-3.5,1.52,1.7],[3.8,1.52,1.7],0.42,MAT.waterWood,'Wave tidal boardwalk');

  const closeDetails=groupAt(detailLayer,'Material and traversal micro details',[0,0,0]);
  [[-7.2,1.55,-7.4,MAT.rainGlow,'Fire shrine lamp'],[-28.5,1.65,18.2,MAT.copper,'Wind market brazier'],[-32.0,1.7,-10.2,MAT.iron,'Earth quarry lantern'],[31.0,4.8,-18.0,MAT.gold,'Lightning bridge lamp'],[45.5,1.75,9.8,MAT.seaGlass,'Water harbour lamp']].forEach(([x,y,z,mat,name])=>{
    mesh(closeDetails,new THREE.CylinderGeometry(0.055,0.075,0.72,6),MAT.ink,[x,y,z],[],[],`${name} post`);
    mesh(closeDetails,new THREE.SphereGeometry(0.105,8,6),mat,[x,y+0.4,z],[],[],name);
  });

  // Climate is part of each nation's silhouette in the supplied board. These
  // five GPU fields stay readable from the atlas camera while remaining only
  // five draw calls: leaves, dust, mineral haze, storm cloud and sea mist.
  const climateVertex=`
    attribute float aPhase;
    attribute float aSize;
    uniform float uTime;
    uniform float uMode;
    uniform float uLod;
    varying float vAlpha;
    void main(){
      vec3 p=position;
      float t=uTime+aPhase*6.28318;
      if(uMode<0.5){
        p.x+=sin(t*0.72+aPhase)*1.35;
        p.z+=cos(t*0.54+aPhase*3.0)*1.05;
        p.y+=sin(t*1.35)*0.55;
      }else if(uMode<1.5){
        p.x+=sin(t*0.34)*3.4;
        p.z+=cos(t*0.22+aPhase)*0.8;
        p.y+=sin(t*0.9)*0.28;
      }else if(uMode<2.5){
        p.y+=1.8-3.6*fract(aPhase+uTime*0.035);
        p.x+=sin(t*0.42)*0.55;
      }else if(uMode<3.5){
        p.x+=sin(t*0.16)*2.4;
        p.z+=cos(t*0.13)*1.6;
        p.y+=sin(t*0.3)*0.35;
      }else{
        p.x+=sin(t*0.12)*3.0;
        p.z+=cos(t*0.1+aPhase)*2.0;
        p.y+=sin(t*0.24)*0.22;
      }
      vec4 mv=modelViewMatrix*vec4(p,1.0);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=aSize*uLod*(118.0/max(34.0,-mv.z));
      vAlpha=(0.09+uLod*0.08)*(0.76+sin(t)*0.24);
    }
  `;
  const climateFragment=`
    uniform vec3 uColor;
    uniform float uMode;
    varying float vAlpha;
    void main(){
      vec2 q=gl_PointCoord-0.5;
      float d;
      if(uMode<0.5) d=(abs(q.x)+abs(q.y))*0.9;
      else if(uMode<1.5) d=length(q*vec2(0.52,2.5));
      else if(uMode<2.5) d=length(q*vec2(1.15,0.82));
      else d=length(q*vec2(0.48,1.8));
      float alpha=smoothstep(0.5,0.12,d)*vAlpha;
      if(alpha<0.012) discard;
      gl_FragColor=vec4(uColor,alpha);
    }
  `;

  const climateSpecs=[
    {name:'Land of Fire drifting autumn leaves',center:[-4,3.2,-4],radius:[16,9],count:72,color:0xc66b3c,mode:0,size:[9,15]},
    {name:'Land of Wind sculpted dust streamers',center:[-34,3.1,15],radius:[13,10],count:58,color:0xc49a63,mode:1,size:[18,30]},
    {name:'Land of Earth mineral rain haze',center:[-42,5.0,-8],radius:[14,12],count:54,color:0xa6aba2,mode:2,size:[8,14]},
    {name:'Land of Lightning rolling storm shelf',center:[36,7.2,-20],radius:[14,11],count:62,color:0xc8d8dd,mode:3,size:[24,38]},
    {name:'Land of Water tidal sea mist',center:[45,4.1,6],radius:[13,11],count:68,color:0x9bc6c2,mode:4,size:[22,36]},
  ];
  const climateFields=climateSpecs.map((spec,specIndex)=>{
    const positions=new Float32Array(spec.count*3);
    const phases=new Float32Array(spec.count);
    const sizes=new Float32Array(spec.count);
    for(let i=0;i<spec.count;i++){
      const angle=seeded(i,specIndex+20)*Math.PI*2;
      const radius=Math.sqrt(seeded(i,specIndex+40));
      positions[i*3]=spec.center[0]+Math.cos(angle)*spec.radius[0]*radius;
      positions[i*3+1]=spec.center[1]+seeded(i,specIndex+60)*(spec.mode===3?3.6:2.5);
      positions[i*3+2]=spec.center[2]+Math.sin(angle)*spec.radius[1]*radius;
      phases[i]=seeded(i,specIndex+80);
      sizes[i]=THREE.MathUtils.lerp(spec.size[0],spec.size[1],seeded(i,specIndex+100));
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('aPhase',new THREE.BufferAttribute(phases,1));
    geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
    const shader=new THREE.ShaderMaterial({
      vertexShader:climateVertex,fragmentShader:climateFragment,transparent:true,depthWrite:false,
      uniforms:{uTime:{value:0},uMode:{value:spec.mode},uLod:{value:0.72},uColor:{value:new THREE.Color(spec.color)}},
      blending:spec.mode===3?THREE.AdditiveBlending:THREE.NormalBlending,
    });
    const points=new THREE.Points(geometry,shader); points.name=spec.name; points.frustumCulled=false; climateLayer.add(points);
    return {points,shader};
  });

  // The supplied board calls for stronger material separation than the former
  // pale atlas. Preserve each authored hue while increasing its ink/pigment
  // weight, without replacing the canonical village models.
  const villageGroups=[konohaVillage,sunaVillage,iwaVillage,kumoVillage,kiriVillage];
  villageGroups.forEach((village,villageIndex)=>{
    const seen=new Set();
    village.traverse(object=>{
      if(!object.isMesh) return;
      const materials=Array.isArray(object.material)?object.material:[object.material];
      materials.filter(Boolean).forEach(mat=>{
        if(seen.has(mat)||!mat.color||mat.transparent&&mat.opacity<0.55||mat.userData.referencePigment) return;
        seen.add(mat); mat.color.offsetHSL(0,0.045,-0.055+(villageIndex===1?0.018:0));
        if(mat.isMeshStandardMaterial){
          mat.roughness=Math.max(mat.roughness??0,0.72);
          mat.envMapIntensity=Math.min(mat.envMapIntensity??1,0.45);
        }
        mat.userData.referencePigment=true; mat.needsUpdate=true;
      });
    });
  });

  let previousLod='';
  function tick(time,activeCamera=camera,target=controls.target){
    const distance=activeCamera.position.distanceTo(target);
    const close=activeCamera.position.y<96||distance<78;
    const regional=activeCamera.position.y<166||distance<138;
    const lod=close?'close':regional?'regional':'world';
    const climateLod=close?0.8:regional?1:0.68;
    climateFields.forEach(field=>{
      field.shader.uniforms.uTime.value=reducedMotion?0:time;
      field.shader.uniforms.uLod.value=climateLod;
    });
    if(lod===previousLod) return;
    regionalLayer.visible=regional; detailLayer.visible=close;
    document.body.dataset.referenceLod=lod;
    previousLod=lod;
    renderer.shadowMap.needsUpdate=true;
  }
  tick(0);

  // What the render loop reads from it.
  return { tick };
}
