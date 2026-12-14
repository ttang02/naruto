/* Canonical village art pass: procedural PBR surfaces, instanced detail,
   atmospheric GPU particles and village-specific camera shot metadata. */
import * as THREE from 'three';
import gsap from 'gsap';

export function buildCanonicalVillageArt({ stage, terrain }) {
  const {
    canvas, reducedMotion, renderer, scene,
  } = stage;
  const {
    iwaVillage, kiriVillage, konohaVillage, kumoVillage, sunaVillage,
  } = terrain;
  const VILLAGES={
    konoha:{group:konohaVillage,center:new THREE.Vector3(-3,1.25,-4),radius:9,color:0xd96a38,mode:0,distance:56,targetY:2.0,elevation:0.69,orbit:0.04,presentation:{eyebrow:'Village caché de la Feuille',ja:'木ノ葉隠れの里',landmarks:[
      {label:'Rocher des Hokage',description:'La falaise monumentale veille sur Konoha et raconte la succession de ses dirigeants.',target:[-3,4.6,-10.2],distance:22,elevation:0.46,orbit:0.02},
      {label:'Tour du Hokage',description:'Le cœur administratif du village, identifiable à sa silhouette rouge et à son dôme.',target:[-3,3.0,-4],distance:18,elevation:0.48,orbit:0.56},
      {label:'Grande porte',description:'Le seuil fortifié de Konoha ouvre la route vers le Pays du Feu.',target:[-3,2.7,2.9],distance:18,elevation:0.42,orbit:0.05},
    ]}},
    suna:{group:sunaVillage,center:new THREE.Vector3(-32,1.25,15),radius:7.6,color:0xdcb56e,mode:1,distance:52,targetY:2.2,elevation:0.64,orbit:-0.1,presentation:{eyebrow:'Village caché du Sable',ja:'砂隠れの里',landmarks:[
      {label:'Canyon fortifié',description:'Une entrée unique et étroite protège la cité contre les armées du désert.',target:[-32,3.1,21.7],distance:20,elevation:0.42,orbit:0},
      {label:'Tour du Kazekage',description:'La haute tour centrale domine les habitations d’adobe et les dunes intérieures.',target:[-32,3.5,15],distance:19,elevation:0.5,orbit:-0.62},
      {label:'Passerelles hautes',description:'Les voies suspendues relient les quartiers construits contre les parois du canyon.',target:[-28.4,2.4,15],distance:20,elevation:0.44,orbit:-0.74},
    ]}},
    iwa:{group:iwaVillage,center:new THREE.Vector3(-36,1.25,-14),radius:6.5,color:0xa8c7c4,mode:2,distance:50,targetY:2.6,elevation:0.61,orbit:0.14,presentation:{eyebrow:'Village caché de la Roche',ja:'岩隠れの里',landmarks:[
      {label:'Aiguilles rocheuses',description:'Les pics naturels forment une enceinte verticale autour du village.',target:[-36,4.1,-18],distance:22,elevation:0.43,orbit:0.03},
      {label:'Tour du Tsuchikage',description:'La tour centrale émerge de la pierre comme une extension de la montagne.',target:[-36,3.4,-14],distance:18,elevation:0.48,orbit:0.58},
      {label:'Ponts suspendus',description:'Un réseau de ponts et de câbles franchit les failles entre les quartiers.',target:[-36,2.7,-8.7],distance:18,elevation:0.38,orbit:0.02},
    ]}},
    kumo:{group:kumoVillage,center:new THREE.Vector3(35,1.25,-19),radius:6.5,color:0xdcecef,mode:3,distance:54,targetY:3.5,elevation:0.7,orbit:-0.18,presentation:{eyebrow:'Village caché des Nuages',ja:'雲隠れの里',landmarks:[
      {label:'Palais du Raikage',description:'Le palais-vase couronne le principal piton rocheux au-dessus des nuages.',target:[35,5.0,-19],distance:22,elevation:0.52,orbit:-0.18},
      {label:'Tours d’orage',description:'Les tours bleues captent les éclairs et surveillent les vallées environnantes.',target:[38.6,4.2,-17.1],distance:17,elevation:0.43,orbit:-0.68},
      {label:'Plateformes célestes',description:'Des plateformes reliées par câbles portent jardins et postes d’observation.',target:[31.5,3.3,-16.6],distance:18,elevation:0.42,orbit:0.54},
    ]}},
    kiri:{group:kiriVillage,center:new THREE.Vector3(42,1.25,7),radius:6,color:0xa8dbe2,mode:4,distance:50,targetY:2.3,elevation:0.6,orbit:0.12,presentation:{eyebrow:'Village caché de la Brume',ja:'霧隠れの里',landmarks:[
      {label:'Tour du Mizukage',description:'La tour bleutée perce la brume au centre du village insulaire.',target:[42,3.8,7],distance:17,elevation:0.45,orbit:0.24},
      {label:'Port de la Brume',description:'Les quais humides et leurs balises guident les embarcations dans le brouillard.',target:[42,2.6,12.8],distance:18,elevation:0.38,orbit:0.05},
      {label:'Canaux intérieurs',description:'L’eau traverse les quartiers et relie les tours cylindriques aux îlots voisins.',target:[45.5,2.1,7],distance:19,elevation:0.4,orbit:0.78},
    ]}},
  };

  function seeded(index,salt=0){
    const value=Math.sin(index*127.1+salt*311.7)*43758.5453;
    return value-Math.floor(value);
  }

  function makeSurfaceTexture(type){
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d');
    const image=ctx.createImageData(128,128);
    const base={tile:178,plaster:196,sandstone:183,rock:158,painted:176,wet:148}[type]||175;
    for(let y=0;y<128;y++) for(let x=0;x<128;x++){
      const i=(y*128+x)*4;
      const coarse=Math.sin(x*0.17)+Math.cos(y*0.13)+Math.sin((x+y)*0.07);
      const grain=(seeded(x+y*131,type.length)-0.5)*34;
      let value=base+coarse*7+grain;
      if(type==='sandstone') value+=Math.sin(y*0.32+x*0.035)*13;
      if(type==='rock') value+=Math.abs(Math.sin(x*0.11-y*0.19))*15;
      if(type==='wet') value+=Math.sin(x*0.08+y*0.16)*11;
      value=Math.max(38,Math.min(238,value));
      image.data[i]=image.data[i+1]=image.data[i+2]=value; image.data[i+3]=255;
    }
    ctx.putImageData(image,0,0);
    ctx.globalAlpha=0.55;
    if(type==='tile'){
      ctx.strokeStyle='#555'; ctx.lineWidth=2;
      for(let y=0;y<128;y+=16){ ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(128,y); ctx.stroke(); }
      for(let y=0;y<128;y+=32) for(let x=(y/32)%2?8:0;x<128;x+=16){ ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x,y+16); ctx.stroke(); }
    } else if(type==='plaster'){
      ctx.fillStyle='#777'; for(let i=0;i<90;i++) ctx.fillRect(seeded(i,3)*128,seeded(i,4)*128,1+seeded(i,5)*2,1);
    } else if(type==='painted'){
      ctx.strokeStyle='#666'; ctx.lineWidth=1.5; for(let x=0;x<128;x+=12){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,128);ctx.stroke();}
    } else {
      ctx.strokeStyle='#666'; ctx.lineWidth=1;
      for(let i=0;i<34;i++){const x=seeded(i,6)*128,y=seeded(i,7)*128;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(seeded(i,8)-0.5)*28,y+(seeded(i,9)-0.5)*28);ctx.stroke();}
    }
    const texture=new THREE.CanvasTexture(canvas);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(type==='tile'?5:3,type==='tile'?5:3);
    texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    texture.colorSpace=THREE.NoColorSpace;
    texture.name=`Village ${type} surface`;
    return texture;
  }

  const surfaces={};
  ['tile','plaster','sandstone','rock','painted','wet'].forEach(type=>surfaces[type]=makeSurfaceTexture(type));

  function chooseSurface(id,material){
    const c=material.color;
    if(id==='suna') return 'sandstone';
    if(id==='iwa') return 'rock';
    if(id==='kumo') return c.b>c.r*1.08 ? 'painted':'rock';
    if(id==='kiri') return 'wet';
    if(c.r>c.g*1.25 && c.r>c.b*1.3) return 'tile';
    return c.g>c.r*1.12 ? 'rock':'plaster';
  }

  Object.entries(VILLAGES).forEach(([id,def])=>{
    const seen=new Set();
    def.group.traverse(child=>{
      if(!child.isMesh) return;
      const materials=Array.isArray(child.material)?child.material:[child.material];
      materials.filter(Boolean).forEach(material=>{
        if(seen.has(material)||!material.isMeshStandardMaterial||material.opacity<0.9||material.emissiveIntensity>0.55) return;
        seen.add(material);
        const texture=surfaces[chooseSurface(id,material)];
        material.bumpMap=texture;
        material.bumpScale=id==='suna'?0.055:id==='iwa'?0.06:0.035;
        material.roughnessMap=texture;
        material.roughness=Math.max(material.roughness||0,0.72);
        material.envMapIntensity=0.35;
        material.userData.canonicalPBR=true;
        material.needsUpdate=true;
      });
    });
  });

  function instanceSet(parent,geometry,material,transforms,name){
    const mesh=new THREE.InstancedMesh(geometry,material,transforms.length);
    const dummy=new THREE.Object3D();
    transforms.forEach((item,index)=>{
      // Same guard as the rotation and scale below: spreading a short array
      // leaves NaN behind rather than failing loudly.
      const p=item.p?.length===3?item.p:[0,0,0];
      dummy.position.set(...p);
      dummy.rotation.set(...(item.r?.length===3?item.r:[0,0,0]));
      dummy.scale.set(...(item.s?.length===3?item.s:[1,1,1]));
      dummy.updateMatrix(); mesh.setMatrixAt(index,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true; mesh.castShadow=true; mesh.receiveShadow=true; mesh.name=name;
    parent.add(mesh); return mesh;
  }

  // Konoha — wall lanterns and a dense living forest fringe.
  {
    const posts=[],lamps=[],foliage=[];
    for(let i=0;i<64;i++){
      const a=i/64*Math.PI*2, x=-3+Math.cos(a)*9.15, z=-4+Math.sin(a)*7.2;
      posts.push({p:[x,1.78,z],s:[1,1,1]}); lamps.push({p:[x,2.25,z],s:[1,1,1]});
    }
    for(let i=0;i<144;i++){
      const a=i/144*Math.PI*2+seeded(i,20)*0.09, rr=9.45+seeded(i,21)*1.25;
      foliage.push({p:[-3+Math.cos(a)*rr,1.5+seeded(i,22)*0.48,-4+Math.sin(a)*rr*0.8],s:[0.42+seeded(i,23)*0.5,0.55+seeded(i,24)*0.45,0.42+seeded(i,25)*0.5],r:[0,seeded(i,26)*Math.PI,0]});
    }
    instanceSet(konohaVillage,new THREE.CylinderGeometry(0.045,0.065,0.9,6),new THREE.MeshStandardMaterial({color:0x4b3524,roughness:0.92}),posts,'Konoha lantern posts');
    instanceSet(konohaVillage,new THREE.SphereGeometry(0.11,8,6),new THREE.MeshStandardMaterial({color:0xffb45a,emissive:0xff8c32,emissiveIntensity:1.1,roughness:0.42}),lamps,'Konoha lanterns');
    instanceSet(konohaVillage,new THREE.IcosahedronGeometry(0.5,0),new THREE.MeshStandardMaterial({color:0x426a38,roughness:1,flatShading:true}),foliage,'Konoha forest fringe');
  }

  // Suna — sun shades and cloth markers along the canyon walls.
  {
    const awnings=[],flags=[];
    for(let i=0;i<96;i++){
      const a=i/96*Math.PI*2, rr=1.1+seeded(i,30)*4.7;
      awnings.push({p:[-32+Math.cos(a)*rr,1.72+seeded(i,31)*0.35,15+Math.sin(a)*rr],s:[0.75+seeded(i,32)*0.5,0.42,0.75+seeded(i,33)*0.5],r:[0,a+Math.PI/4,0]});
    }
    for(let i=0;i<40;i++){
      const a=i/40*Math.PI*2, rr=7.7;
      flags.push({p:[-32+Math.cos(a)*rr,4.15+seeded(i,34)*0.8,15+Math.sin(a)*rr],s:[0.8,0.8+seeded(i,35)*0.5,1],r:[0,-a,0]});
    }
    instanceSet(sunaVillage,new THREE.ConeGeometry(0.23,0.12,4),new THREE.MeshStandardMaterial({color:0x9f6542,roughness:0.9,side:THREE.DoubleSide}),awnings,'Suna shade awnings');
    instanceSet(sunaVillage,new THREE.PlaneGeometry(0.24,0.48),new THREE.MeshStandardMaterial({color:0xb7513f,roughness:0.9,side:THREE.DoubleSide}),flags,'Suna canyon flags');
  }

  // Iwa — stone lanterns make the bridge network legible at middle zoom.
  {
    const bases=[],caps=[];
    for(let i=0;i<96;i++){
      const a=i/96*Math.PI*2, rr=1.3+seeded(i,40)*4.0, y=1.5+seeded(i,41)*1.7;
      const p=[-36+Math.cos(a)*rr,y,-14+Math.sin(a)*rr]; bases.push({p,s:[1,1,1]}); caps.push({p:[p[0],y+0.24,p[2]],s:[1,1,1],r:[0,a,0]});
    }
    instanceSet(iwaVillage,new THREE.CylinderGeometry(0.04,0.055,0.42,5),new THREE.MeshStandardMaterial({color:0x5c5c57,roughness:1}),bases,'Iwa bridge posts');
    instanceSet(iwaVillage,new THREE.ConeGeometry(0.11,0.18,4),new THREE.MeshStandardMaterial({color:0xd19958,emissive:0x70401c,emissiveIntensity:0.65,roughness:0.8}),caps,'Iwa bridge lamps');
  }

  // Kumo — cloud banks and lightning rods around the Raikage tower.
  {
    const clouds=[],rods=[];
    for(let i=0;i<84;i++){
      const a=i/84*Math.PI*2, rr=2.6+seeded(i,50)*4.4;
      clouds.push({p:[35+Math.cos(a)*rr,2+seeded(i,51)*3.4,-19+Math.sin(a)*rr],s:[0.9+seeded(i,52)*1.3,0.32+seeded(i,53)*0.3,0.7+seeded(i,54)*0.9]});
    }
    for(let i=0;i<48;i++){
      const a=i/48*Math.PI*2,rr=2.2+seeded(i,55)*3.8;
      rods.push({p:[35+Math.cos(a)*rr,3.5+seeded(i,56)*3,-19+Math.sin(a)*rr],s:[1,0.8+seeded(i,57),1],r:[0,0,(seeded(i,58)-0.5)*0.2]});
    }
    instanceSet(kumoVillage,new THREE.IcosahedronGeometry(0.42,1),new THREE.MeshStandardMaterial({color:0xf0f3ed,transparent:true,opacity:0.26,depthWrite:false,roughness:1}),clouds,'Kumo volumetric cloud bank');
    instanceSet(kumoVillage,new THREE.ConeGeometry(0.035,0.55,5),new THREE.MeshStandardMaterial({color:0xe2b84b,emissive:0xaa751e,emissiveIntensity:0.8,roughness:0.5}),rods,'Kumo lightning rods');
  }

  // Kiri — wet reeds and blue guide lamps around the settlement.
  {
    const reeds=[],lamps=[];
    for(let i=0;i<180;i++){
      const a=i/180*Math.PI*2,rr=4.6+seeded(i,60)*1.15;
      reeds.push({p:[42+Math.cos(a)*rr,1.58+seeded(i,61)*0.18,7+Math.sin(a)*rr],s:[0.7+seeded(i,62)*0.45,0.65+seeded(i,63)*0.8,0.7],r:[(seeded(i,64)-0.5)*0.2,0,(seeded(i,65)-0.5)*0.18]});
    }
    for(let i=0;i<36;i++){
      const a=i/36*Math.PI*2,rr=3.7+seeded(i,66)*1.0;
      lamps.push({p:[42+Math.cos(a)*rr,2.05+seeded(i,67)*0.5,7+Math.sin(a)*rr],s:[1,1,1]});
    }
    instanceSet(kiriVillage,new THREE.ConeGeometry(0.025,0.48,4),new THREE.MeshStandardMaterial({color:0x416f5e,roughness:1}),reeds,'Kiri wet reeds');
    instanceSet(kiriVillage,new THREE.SphereGeometry(0.075,8,6),new THREE.MeshStandardMaterial({color:0x72d0dd,emissive:0x3a9ead,emissiveIntensity:1.1,roughness:0.4}),lamps,'Kiri guide lamps');
  }

  function addLandmarkMesh(parent,geometry,material,position,rotation=[0,0,0],scale=[1,1,1],name=''){
    const mesh=new THREE.Mesh(geometry,material);
    const safePosition=position?.length===3?position:[0,0,0];
    const safeRotation=rotation?.length===3?rotation:[0,0,0];
    const safeScale=scale?.length===3?scale:[1,1,1];
    mesh.position.set(...safePosition); mesh.rotation.set(...safeRotation); mesh.scale.set(...safeScale);
    mesh.castShadow=true; mesh.receiveShadow=true; mesh.name=name; parent.add(mesh); return mesh;
  }

  const landmarkMaterials={
    timber:new THREE.MeshStandardMaterial({color:0x4d2d20,roughness:0.9}),
    vermilion:new THREE.MeshStandardMaterial({color:0xa9422f,roughness:0.78}),
    warmRoof:new THREE.MeshStandardMaterial({color:0x743326,roughness:0.82}),
    sandstone:new THREE.MeshStandardMaterial({color:0xb98858,roughness:0.96}),
    sunaCloth:new THREE.MeshStandardMaterial({color:0x8f4435,roughness:0.9,side:THREE.DoubleSide}),
    iwaStone:new THREE.MeshStandardMaterial({color:0x6f716b,roughness:1,flatShading:true}),
    iwaLight:new THREE.MeshStandardMaterial({color:0xe0ad67,emissive:0x8f541f,emissiveIntensity:0.8,roughness:0.65}),
    kumoBlue:new THREE.MeshStandardMaterial({color:0x3e7391,roughness:0.58,metalness:0.08}),
    kumoGold:new THREE.MeshStandardMaterial({color:0xd4aa42,emissive:0x795018,emissiveIntensity:0.35,roughness:0.5}),
    kiriBlue:new THREE.MeshStandardMaterial({color:0x547f91,roughness:0.6,metalness:0.05}),
    kiriGlow:new THREE.MeshStandardMaterial({color:0x8de3eb,emissive:0x3ba5b2,emissiveIntensity:0.9,roughness:0.35}),
  };

  // Konoha main gate: a strong foreground threshold with layered tiled roofs.
  {
    const gate=new THREE.Group(); gate.name='Konoha landmark - Main Gate'; gate.position.set(-3,0,2.9); konohaVillage.add(gate);
    [-1.25,1.25].forEach(x=>{
      addLandmarkMesh(gate,new THREE.BoxGeometry(0.42,2.5,0.52),landmarkMaterials.vermilion,[x,2.25,0],[],[],'Konoha gate pillar');
      addLandmarkMesh(gate,new THREE.BoxGeometry(0.62,0.2,0.72),landmarkMaterials.warmRoof,[x,3.52,0],[0,0,0.04*x],[1,1,1],'Konoha gate cap');
    });
    addLandmarkMesh(gate,new THREE.BoxGeometry(3.3,0.34,0.56),landmarkMaterials.timber,[0,3.18,0],[],[],'Konoha gate beam');
    addLandmarkMesh(gate,new THREE.BoxGeometry(1.85,0.18,0.82),landmarkMaterials.warmRoof,[0,3.64,-0.2],[0.3,0,0],[], 'Konoha gate roof front');
    addLandmarkMesh(gate,new THREE.BoxGeometry(1.85,0.18,0.82),landmarkMaterials.warmRoof,[0,3.64,0.2],[-0.3,0,0],[], 'Konoha gate roof back');
    addLandmarkMesh(gate,new THREE.CylinderGeometry(0.31,0.31,0.12,24),landmarkMaterials.vermilion,[0,3.18,0.35],[Math.PI/2,0,0],[], 'Konoha leaf seal');
  }

  // Suna canyon entrance: tall tapered pylons and a wind banner announce the only gate.
  {
    const gate=new THREE.Group(); gate.name='Suna landmark - Canyon Gate'; gate.position.set(-32,0,21.7); sunaVillage.add(gate);
    [-1.3,1.3].forEach(x=>{
      addLandmarkMesh(gate,new THREE.CylinderGeometry(0.4,0.68,3.8,7),landmarkMaterials.sandstone,[x,2.7,0],[],[],'Suna canyon pylon');
      addLandmarkMesh(gate,new THREE.ConeGeometry(0.58,0.55,7),landmarkMaterials.sandstone,[x,4.85,0],[],[],'Suna pylon crown');
    });
    addLandmarkMesh(gate,new THREE.BoxGeometry(3.15,0.38,0.54),landmarkMaterials.sandstone,[0,4.08,0],[],[],'Suna gate lintel');
    addLandmarkMesh(gate,new THREE.PlaneGeometry(1.35,0.72),landmarkMaterials.sunaCloth,[0,3.78,0.3],[],[],'Suna wind banner');
  }

  // Iwa suspended stone bridge: low foreground deck, lit posts and twin cables.
  {
    const bridge=new THREE.Group(); bridge.name='Iwa landmark - Suspended Bridge'; bridge.position.set(-36,0,-8.7); iwaVillage.add(bridge);
    addLandmarkMesh(bridge,new THREE.BoxGeometry(6.3,0.22,0.92),landmarkMaterials.iwaStone,[0,2.15,0],[],[],'Iwa bridge deck');
    [-2.75,-1.35,0,1.35,2.75].forEach(x=>[-0.56,0.56].forEach(z=>{
      addLandmarkMesh(bridge,new THREE.CylinderGeometry(0.055,0.075,0.9,5),landmarkMaterials.iwaStone,[x,2.62,z],[],[],'Iwa bridge post');
      addLandmarkMesh(bridge,new THREE.SphereGeometry(0.1,8,6),landmarkMaterials.iwaLight,[x,3.05,z],[],[],'Iwa bridge light');
    }));
    [-0.56,0.56].forEach(z=>{
      const cable=new THREE.CatmullRomCurve3([new THREE.Vector3(-3,3,z),new THREE.Vector3(0,2.55,z),new THREE.Vector3(3,3,z)]);
      addLandmarkMesh(bridge,new THREE.TubeGeometry(cable,24,0.025,5,false),landmarkMaterials.iwaStone,[0,0,0],[],[],'Iwa suspension cable');
    });
  }

  // Kumo storm watchtowers: blue cylinders on cloud platforms with gold conductors.
  {
    const towers=new THREE.Group(); towers.name='Kumo landmark - Storm Towers'; kumoVillage.add(towers);
    [[31.5,1.6,-16.6],[38.6,1.9,-17.1],[35.2,2.1,-23.1]].forEach(([x,y,z],index)=>{
      addLandmarkMesh(towers,new THREE.CylinderGeometry(0.82,1.0,0.24,20),landmarkMaterials.kumoBlue,[x,y,z],[],[],'Kumo sky platform');
      addLandmarkMesh(towers,new THREE.CylinderGeometry(0.34,0.5,2.15+index*0.18,14),landmarkMaterials.kumoBlue,[x,y+1.15,z],[],[],'Kumo watchtower');
      addLandmarkMesh(towers,new THREE.ConeGeometry(0.52,0.5,10),landmarkMaterials.kumoGold,[x,y+2.48+index*0.09,z],[],[],'Kumo tower crown');
      addLandmarkMesh(towers,new THREE.CylinderGeometry(0.025,0.04,0.95,5),landmarkMaterials.kumoGold,[x,y+3.15+index*0.09,z],[],[],'Kumo lightning conductor');
    });
  }

  // Kiri mist port: a wet timber pier framed by two blue guide towers.
  {
    const port=new THREE.Group(); port.name='Kiri landmark - Mist Port'; port.position.set(42,0,11.7); kiriVillage.add(port);
    addLandmarkMesh(port,new THREE.BoxGeometry(2.35,0.16,3.7),landmarkMaterials.timber,[0,1.48,1.15],[],[],'Kiri harbour pier');
    [-0.95,0.95].forEach(x=>{
      addLandmarkMesh(port,new THREE.CylinderGeometry(0.3,0.38,2.2,12),landmarkMaterials.kiriBlue,[x,2.45,0],[],[],'Kiri port tower');
      addLandmarkMesh(port,new THREE.SphereGeometry(0.36,12,8),landmarkMaterials.kiriBlue,[x,3.58,0],[],[1,0.62,1],'Kiri port dome');
      addLandmarkMesh(port,new THREE.SphereGeometry(0.085,8,6),landmarkMaterials.kiriGlow,[x,3.75,0.24],[],[],'Kiri port beacon');
    });
    [-0.88,0.88].forEach(x=>[-0.1,0.95,2.05,2.95].forEach(z=>addLandmarkMesh(port,new THREE.CylinderGeometry(0.045,0.06,1.0,6),landmarkMaterials.timber,[x,1.0,z],[],[],'Kiri pier support')));
  }

  const landmarkBeacon=new THREE.Group();
  landmarkBeacon.name='Active landmark beacon'; landmarkBeacon.visible=false; scene.add(landmarkBeacon);
  const landmarkRingMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.72,depthWrite:false,blending:THREE.AdditiveBlending});
  const landmarkCoreMat=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:1.1,roughness:0.32,transparent:true,opacity:0.9});
  const landmarkRingA=new THREE.Mesh(new THREE.TorusGeometry(0.62,0.035,6,48),landmarkRingMat);
  const landmarkRingB=new THREE.Mesh(new THREE.TorusGeometry(0.92,0.018,5,48),landmarkRingMat.clone());
  landmarkRingA.rotation.x=landmarkRingB.rotation.x=Math.PI/2;
  landmarkBeacon.add(landmarkRingA,landmarkRingB);
  const landmarkCore=new THREE.Mesh(new THREE.OctahedronGeometry(0.15,0),landmarkCoreMat);
  landmarkCore.position.y=0.72; landmarkBeacon.add(landmarkCore);
  let landmarkBeaconTimeline=null;

  function showLandmarkBeacon(def,landmark){
    landmarkBeaconTimeline?.kill();
    landmarkBeacon.visible=true;
    landmarkBeacon.position.set(landmark.target[0],landmark.target[1],landmark.target[2]);
    landmarkBeacon.scale.setScalar(0.72);
    landmarkRingMat.color.setHex(def.color); landmarkRingB.material.color.setHex(def.color); landmarkCoreMat.color.setHex(def.color); landmarkCoreMat.emissive.setHex(def.color);
    landmarkRingMat.opacity=0.78; landmarkRingB.material.opacity=0.48; landmarkCoreMat.opacity=0.94;
    if(reducedMotion){ landmarkBeacon.scale.setScalar(1); return; }
    landmarkBeaconTimeline=gsap.timeline({repeat:-1,yoyo:true,defaults:{ease:'sine.inOut'}})
      .to(landmarkBeacon.scale,{x:1.08,y:1.08,z:1.08,duration:0.9},0)
      .to(landmarkRingMat,{opacity:0.3,duration:0.9},0)
      .to(landmarkRingB.material,{opacity:0.16,duration:0.9},0)
      .to(landmarkCore.position,{y:0.92,duration:0.9},0);
  }

  function hideLandmarkBeacon(){
    landmarkBeaconTimeline?.kill(); landmarkBeaconTimeline=null;
    landmarkBeacon.visible=false;
  }

  const particleVertex=`
    attribute float aPhase;
    attribute float aSize;
    uniform float uTime;
    uniform float uMode;
    uniform float uFocus;
    varying float vAlpha;
    void main(){
      vec3 p=position;
      float t=uTime+aPhase*6.28318;
      if(uMode<0.5){ p.x+=sin(t*0.65)*1.0; p.z+=cos(t*0.5+aPhase)*0.75; p.y+=sin(t*1.2)*0.45; }
      else if(uMode<1.5){ p.x+=sin(t*0.9)*2.0; p.z+=cos(t*0.4)*0.45; p.y+=sin(t*1.8+aPhase)*0.16; }
      else if(uMode<2.5){ p.y+=abs(sin(t*1.4))*0.7; p.x+=sin(t)*0.3; }
      else if(uMode<3.5){ p.x+=sin(t*0.22)*1.8; p.z+=cos(t*0.18)*1.3; p.y+=sin(t*0.35)*0.28; }
      else { p.x+=sin(t*0.18)*2.1; p.z+=cos(t*0.15)*1.5; p.y+=sin(t*0.3)*0.18; }
      vec4 mv=modelViewMatrix*vec4(p,1.0);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=aSize*(105.0/max(30.0,-mv.z));
      vAlpha=(0.035+uFocus*0.16)*(0.72+0.28*sin(t+aPhase));
    }
  `;
  const particleFragment=`
    uniform vec3 uColor;
    uniform float uMode;
    varying float vAlpha;
    void main(){
      vec2 q=gl_PointCoord-0.5;
      float d=length(q*vec2(uMode<1.5?1.8:1.0,1.0));
      float alpha=smoothstep(0.5,0.12,d)*vAlpha;
      if(alpha<0.02) discard;
      gl_FragColor=vec4(uColor,alpha);
    }
  `;

  const effects={};
  Object.entries(VILLAGES).forEach(([id,def],villageIndex)=>{
    const count=id==='kiri'?130:id==='kumo'?110:90;
    const positions=new Float32Array(count*3),phases=new Float32Array(count),sizes=new Float32Array(count);
    for(let i=0;i<count;i++){
      const a=seeded(i,villageIndex+70)*Math.PI*2,rr=Math.sqrt(seeded(i,villageIndex+80))*def.radius;
      positions[i*3]=def.center.x+Math.cos(a)*rr;
      positions[i*3+1]=1.8+seeded(i,villageIndex+90)*(id==='kumo'?5.5:3.6);
      positions[i*3+2]=def.center.z+Math.sin(a)*rr;
      phases[i]=seeded(i,villageIndex+100);
      sizes[i]=(id==='kiri'||id==='kumo'?10:4)+seeded(i,villageIndex+110)*(id==='kiri'||id==='kumo'?7:5);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('aPhase',new THREE.BufferAttribute(phases,1));
    geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
    const material=new THREE.ShaderMaterial({
      vertexShader:particleVertex,fragmentShader:particleFragment,transparent:true,depthWrite:false,
      uniforms:{uTime:{value:0},uMode:{value:def.mode},uFocus:{value:0.18},uColor:{value:new THREE.Color(def.color)}},
      blending:id==='kumo'?THREE.AdditiveBlending:THREE.NormalBlending,
    });
    const points=new THREE.Points(geometry,material); points.name=`${id} atmosphere`; points.frustumCulled=false; scene.add(points);
    const ringMaterial=new THREE.MeshBasicMaterial({color:def.color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(def.radius*0.72,0.04,5,64),ringMaterial);
    ring.rotation.x=Math.PI/2; ring.position.copy(def.center); ring.position.y=1.3; ring.name=`${id} focus ring`; scene.add(ring);
    effects[id]={material,ring};
  });

  let focusedVillage='';
  function focusVillage(id){
    if(!VILLAGES[id]) return null;
    hideLandmarkBeacon();
    focusedVillage=id;
    Object.entries(effects).forEach(([key,effect])=>{
      gsap.to(effect.material.uniforms.uFocus,{value:key===id?1:0.12,duration:0.65,ease:'power2.out'});
      gsap.killTweensOf(effect.ring.material);
      effect.ring.material.opacity=key===id?0.72:0;
      if(key===id) gsap.to(effect.ring.material,{opacity:0,duration:1.8,ease:'power2.out',delay:0.35});
    });
    const def=VILLAGES[id];
    return {distance:def.distance,targetY:def.targetY,elevation:def.elevation,orbit:def.orbit,presentation:def.presentation,color:def.color,duration:1.8,ease:'power3.inOut'};
  }

  function focusLandmark(id,index){
    const def=VILLAGES[id],landmark=def?.presentation?.landmarks?.[index];
    if(!landmark) return null;
    focusedVillage=id; showLandmarkBeacon(def,landmark);
    return {...landmark,target:new THREE.Vector3(...landmark.target),duration:1.35,ease:'power3.inOut',color:def.color};
  }

  function blurVillage(){
    focusedVillage='';
    hideLandmarkBeacon();
    Object.values(effects).forEach(effect=>{
      gsap.to(effect.material.uniforms.uFocus,{value:0.16,duration:0.45,ease:'power2.out'});
      gsap.to(effect.ring.material,{opacity:0,duration:0.25,overwrite:'auto'});
    });
  }

  function tickVillageArt(time){
    Object.values(effects).forEach(effect=>effect.material.uniforms.uTime.value=time);
    if(landmarkBeacon.visible && !reducedMotion) landmarkBeacon.rotation.y=time*0.45;
  }

  // What the interface and the render loop read from it.
  return { blurVillage, focusLandmark, focusVillage, tickVillageArt };
}
