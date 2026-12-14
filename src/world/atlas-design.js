/* Unified atlas art direction: villages, tailed beasts and Team 7.
   The original builders stay available as a compatibility layer; this file
   replaces their presentation without changing mission or animation APIs. */
import * as THREE from 'three';
import gsap from 'gsap';

export function buildAtlasDesign({ stage, terrain, actors }) {
  const {
    _bijuu, camera, controls, renderer, scene,
  } = stage;
  const {
    iwaVillage, kiriVillage, konohaVillage, kumoVillage, sunaVillage,
  } = terrain;
  const {
    kakashiChar, naruto, sakuraChar, sasuke,
  } = actors;
  const groundY = 1.24;
  const ink = new THREE.MeshStandardMaterial({color:0x171a18, roughness:1, flatShading:true});
  const trim = new THREE.MeshStandardMaterial({color:0x302920, roughness:0.96, flatShading:true});

  function atlasMat(color, options={}){
    return new THREE.MeshStandardMaterial({
      color,
      roughness: options.roughness ?? 0.88,
      metalness: options.metalness ?? 0,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveIntensity ?? 0,
      transparent: options.transparent ?? false,
      opacity: options.opacity ?? 1,
      side: options.side ?? THREE.FrontSide,
      flatShading: options.flatShading ?? true,
      depthWrite: options.depthWrite ?? true,
    });
  }

  function atlasMesh(group, geometry, material, position, scale=[1,1,1], rotation=[0,0,0]){
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  // Canon pass: the dense, reference-led village builders from terrain.js are
  // the only village models. Simplified overview dioramas were tried and cut:
  // village identity must not be traded for a cheaper proxy at any distance.
  const canonicalVillages=[konohaVillage,sunaVillage,iwaVillage,kumoVillage,kiriVillage];
  ['Konohagakure canon','Sunagakure canon','Iwagakure canon','Kumogakure canon','Kirigakure canon']
    .forEach((name,index)=>{
      const village=canonicalVillages[index];
      village.name=name;
      village.userData.canonicalVillage=true;
      village.visible=true;
    });

  // Village identity must never be traded for a cheaper overview proxy. The
  // atlas LOD now controls only interface density while the canonical models
  // remain present at every camera distance.
  let previousVillageLodMode='';
  function tickVillageLod(activeCamera=camera,target=controls.target){
    const inspectionDistance=activeCamera.position.distanceTo(target);
    const inspectionView=activeCamera.position.y<118&&inspectionDistance<82;
    const lodMode=inspectionView?'inspection':'overview';
    if(lodMode!==previousVillageLodMode){
      document.body.dataset.atlasLod=lodMode;
      previousVillageLodMode=lodMode;
    }
  }
  tickVillageLod();

  function addInkOutline(mesh, thickness=1.055){
    if(!mesh?.geometry || mesh.isInstancedMesh) return;
    const outline=new THREE.Mesh(mesh.geometry,new THREE.MeshBasicMaterial({color:0x151319,side:THREE.BackSide,depthWrite:false,toneMapped:false}));
    outline.position.copy(mesh.position); outline.rotation.copy(mesh.rotation); outline.scale.copy(mesh.scale).multiplyScalar(thickness);
    outline.renderOrder=-1; outline.userData.atlasOutline=true;
    mesh.parent.add(outline);
  }

  function sharpenBijuu(beast, data, index){
    const large=[];
    beast.traverse(child=>{
      if(!child.isMesh || child.userData.atlasOutline) return;
      const mat=child.material;
      if(mat?.color?.getHex?.()===0xff9a8a){ child.visible=false; return; }
      if(mat?.isMeshStandardMaterial){
        mat.roughness=Math.max(mat.roughness||0,0.76);
        mat.metalness=0;
        // Keeps each beast readable during the atlas' dusk and night states.
        mat.emissive.copy(mat.color).multiplyScalar(0.16);
        mat.emissiveIntensity=0.38;
      }
      child.geometry?.computeBoundingSphere?.();
      if((child.geometry?.boundingSphere?.radius||0)>0.22 && child.parent===beast) large.push(child);
    });
    // Less vinyl-toy, more compact anime creature: smaller heads and a longer,
    // heavier torso while keeping every original tail and species silhouette.
    large.forEach(mesh=>{
      if(mesh.position.y>0.3 || (mesh.position.y>0.1 && mesh.position.z>0.22)){
        mesh.scale.multiplyScalar(0.88);
        mesh.position.y=0.42+(mesh.position.y-0.42)*0.9;
      } else if(mesh.position.y<0.16){
        mesh.scale.y*=1.12;
        mesh.position.y-=0.035;
      }
    });
    large.slice(0,7).forEach(m=>addInkOutline(m,1.045));
    const eyeColor=index===1?0xe9f8ff:index===6?0xffef7a:0xff5538;
    const browM=new THREE.MeshBasicMaterial({color:0x1c1520,toneMapped:false});
    for(const sx of [-1,1]){
      const eye=atlasMesh(beast,new THREE.SphereGeometry(0.045,10,8),atlasMat(eyeColor,{emissive:eyeColor,emissiveIntensity:1.8,roughness:0.25,flatShading:false}),[sx*0.14,0.53,0.49],[1.25,0.55,0.45]);
      eye.castShadow=false;
      const brow=new THREE.Mesh(new THREE.BoxGeometry(0.18,0.027,0.025),browM); brow.position.set(sx*0.14,0.62,0.5); brow.rotation.z=sx*0.28; beast.add(brow);
    }
    // Chakra crown: a unique, aggressive silhouette visible at atlas scale.
    const crownM=atlasMat(data.c,{emissive:data.c,emissiveIntensity:0.32,roughness:0.78});
    const crownCount=Math.min(7,3+Math.floor(index/2));
    for(let i=0;i<crownCount;i++){
      const a=(i/(crownCount-1)-0.5)*1.75;
      atlasMesh(beast,new THREE.ConeGeometry(0.055,0.32+0.04*(i%2),5),crownM,[Math.sin(a)*0.36,0.48+Math.cos(a)*0.42,-0.1],[1,1,0.7],[0,0,-a]);
    }
    // Ink sigil on the chest, with one bar per tail family.
    for(let i=0;i<Math.min(index+1,5);i++) atlasMesh(beast,new THREE.BoxGeometry(0.06,0.015,0.018),ink,[-0.12+i*0.06,0.02+i*0.035,0.37],[1,1,1],[0,0,-0.38]);

    const accentColor=data.m2 || new THREE.Color(data.c).offsetHSL(index%2?0.08:-0.06,0.08,-0.16).getHex();
    const accentM=atlasMat(accentColor,{emissive:accentColor,emissiveIntensity:0.24});
    if(index===0){
      // Shukaku — mineral shoulder armour and blue cursed seals.
      for(const sx of [-1,1]) atlasMesh(beast,new THREE.DodecahedronGeometry(0.17,0),crownM,[sx*0.35,0.16,0.08],[1.15,0.75,1]);
      for(const sx of [-1,1]) atlasMesh(beast,new THREE.TorusGeometry(0.1,0.014,5,12,Math.PI),accentM,[sx*0.2,0.28,0.37],[1,1,0.35],[0,0,sx*0.25]);
    } else if(index===1){
      // Matatabi — licking spectral flames along the spine.
      for(let i=0;i<5;i++) atlasMesh(beast,new THREE.ConeGeometry(0.065,0.3+0.04*(i%2),5),accentM,[-0.3+i*0.15,0.2+Math.sin(i)*0.08,-0.3],[0.75,1,0.55],[0,0,(i-2)*0.18]);
    } else if(index===2){
      // Isobu — a hard shell rim and outward coral blades.
      atlasMesh(beast,new THREE.TorusGeometry(0.42,0.055,6,14),accentM,[0,0.08,-0.02],[1,0.82,1],[Math.PI/2,0,0]);
      for(const sx of [-1,1]) atlasMesh(beast,new THREE.ConeGeometry(0.08,0.38,6),accentM,[sx*0.42,0.2,-0.02],[1,1,0.7],[0,0,-sx*0.75]);
    } else if(index===3){
      // Son Gokū — incandescent lava guards.
      for(const sx of [-1,1]) atlasMesh(beast,new THREE.SphereGeometry(0.15,10,8),accentM,[sx*0.37,0.15,0.06],[1.1,0.75,1]);
      for(let i=0;i<3;i++) atlasMesh(beast,new THREE.BoxGeometry(0.035,0.24,0.02),accentM,[-0.08+i*0.08,-0.02,0.37],[1,1,1],[0,0,(i-1)*0.18]);
    } else if(index===4){
      // Kokuō — two swept steam fins reinforce the horse-dolphin profile.
      for(const sx of [-1,1]) atlasMesh(beast,new THREE.ConeGeometry(0.075,0.45,6),accentM,[sx*0.25,0.56,0.05],[0.8,1,0.65],[0,0,-sx*0.72]);
    } else if(index===5){
      // Saiken — floating acid pearls, translucent but still cel-shaded.
      const bubbleM=atlasMat(data.c,{transparent:true,opacity:0.38,depthWrite:false,emissive:data.c,emissiveIntensity:0.35,flatShading:false});
      for(let i=0;i<6;i++) atlasMesh(beast,new THREE.SphereGeometry(0.05+0.012*(i%3),10,8),bubbleM,[-0.36+i*0.14,0.35+Math.sin(i*1.8)*0.2,-0.1-i*0.035]);
    } else if(index===6){
      // Chōmei — dark wing veins improve readability against the ocean.
      for(const sx of [-1,1]) for(let i=0;i<3;i++) atlasMesh(beast,new THREE.BoxGeometry(0.36,0.012,0.018),accentM,[sx*(0.3+i*0.06),0.18+i*0.08,-0.02],[1,1,1],[0,0,sx*(0.45+i*0.12)]);
    } else if(index===7){
      // Gyūki — reinforced horn roots above the octopus mantle.
      for(const sx of [-1,1]) atlasMesh(beast,new THREE.TorusGeometry(0.12,0.025,5,10,Math.PI),accentM,[sx*0.25,0.61,0.3],[1,1,0.5],[0,0,sx*0.65]);
    } else {
      // Kurama — angular facial stripes, replacing the plush blush language.
      for(const sx of [-1,1]) for(let i=0;i<3;i++) atlasMesh(beast,new THREE.BoxGeometry(0.18-i*0.025,0.022,0.018),accentM,[sx*(0.22+i*0.025),0.43-i*0.055,0.39],[1,1,1],[0,0,sx*(-0.38+i*0.08)]);
    }
    beast.userData.atlasRedesign=true;
  }

  _bijuu.forEach((entry,index)=>{
    entry.h.visible=false; // removes the old black-looking billboard orb
    entry.shadow.material.opacity=0.34;
    entry.shadow.material.color.set(0x0a1012);
    sharpenBijuu(entry.m,entry.data,index);
  });
  setTimeout(()=>{
    _bijuu.forEach((entry,index)=>{
      const target=index===8?2.2:2.05;
      entry.baseScale=target;
      gsap.to(entry.m.scale,{x:target,y:target,z:target,duration:0.7,ease:'back.out(1.35)'});
    });
  },1150);

  // Detailed Bijuu are presentation pieces, not overview geometry. A compact
  // chakra seal preserves colour and tail count from the atlas camera, while
  // the full creature returns when its territory becomes the camera target.
  function makeOverviewBijuuProxy(entry,index){
    const group=new THREE.Group();
    group.name=`Bijuu overview seal - ${entry.data.nm}`;
    group.position.set(entry.m.position.x,3.05,entry.m.position.z);

    const coreMaterial=atlasMat(entry.data.c,{
      emissive:entry.data.c,emissiveIntensity:0.5,roughness:0.48,flatShading:true,
    });
    const core=atlasMesh(group,new THREE.IcosahedronGeometry(0.48,1),coreMaterial,[0,0,0],[1.12,0.72,1.12]);
    core.name='Bijuu overview chakra core';

    const ringMaterial=new THREE.MeshBasicMaterial({
      color:entry.data.c,transparent:true,opacity:0.58,depthWrite:false,
      blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    });
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.77,0.055,7,28),ringMaterial);
    ring.name='Bijuu overview chakra ring'; ring.rotation.x=Math.PI/2; group.add(ring);

    const tailPositions=[];
    const tailCount=index+1;
    for(let tail=0;tail<tailCount;tail++){
      const angle=(tail/Math.max(1,tailCount))*Math.PI*2-Math.PI/2;
      const inner=0.34,outer=0.84+tailCount*0.025;
      tailPositions.push(Math.cos(angle)*inner,0.02,Math.sin(angle)*inner);
      tailPositions.push(Math.cos(angle)*outer,0.12+Math.sin(tail*2.4)*0.08,Math.sin(angle)*outer);
    }
    const tailGeometry=new THREE.BufferGeometry();
    tailGeometry.setAttribute('position',new THREE.Float32BufferAttribute(tailPositions,3));
    const tails=new THREE.LineSegments(tailGeometry,new THREE.LineBasicMaterial({
      color:entry.data.m2||entry.data.c,transparent:true,opacity:0.78,depthWrite:false,
    }));
    tails.name=`Bijuu overview tails - ${tailCount}`; group.add(tails);

    const crown=atlasMesh(group,new THREE.ConeGeometry(0.13,0.42,5),coreMaterial,[0,0.62,0],[1,1,0.75]);
    crown.name='Bijuu overview crown';
    group.userData.bijuuOverview=true;
    entry.overviewProxy=group;
    entry.m.visible=false;
    scene.add(group);
    return {group,ring,ringMaterial,coreMaterial};
  }

  const bijuuOverviewProxies=_bijuu.map(makeOverviewBijuuProxy);
  const previousBijuuLod=new Array(_bijuu.length).fill(null);
  function tickBijuuLod(time,activeCamera=camera,target=controls.target){
    const inspectionDistance=activeCamera.position.distanceTo(target);
    const inspectionView=activeCamera.position.y<105&&inspectionDistance<78;
    let lodChanged=false;
    _bijuu.forEach((entry,index)=>{
      const targetDistance=Math.hypot(target.x-entry.m.position.x,target.z-entry.m.position.z);
      const detailed=inspectionView&&targetDistance<8.5;
      if(previousBijuuLod[index]!==detailed){
        entry.m.visible=detailed;
        entry.overviewProxy.visible=!detailed;
        previousBijuuLod[index]=detailed;
        lodChanged=true;
      }
      if(!detailed){
        const proxy=bijuuOverviewProxies[index];
        const pulse=(0.95+Math.sin(time*1.8+entry.ph)*0.06)*entry.hoverK;
        proxy.group.scale.setScalar(pulse);
        proxy.group.rotation.y=time*0.18+index*0.42;
        proxy.ring.rotation.z=-time*0.32-index*0.17;
        proxy.ringMaterial.opacity=0.46+Math.sin(time*2.2+entry.ph)*0.12;
      }
    });
    if(lodChanged) renderer.shadowMap.needsUpdate=true;
  }
  tickBijuuLod(0);

  function refineHero(hero, kind){
    hero.name=`Atlas ${kind[0].toUpperCase()}${kind.slice(1)}`;
    const direct=[...hero.children].filter(o=>o.isMesh);
    // Pull the original chibi proportions toward an anime figurine silhouette.
    direct.forEach(mesh=>{
      if(mesh.position.y>1.48){
        mesh.position.x*=0.9;
        mesh.position.y=1.82+(mesh.position.y-1.82)*0.9;
        mesh.scale.multiplyScalar(0.9);
      }
      if(mesh.material?.isMeshStandardMaterial){ mesh.material.roughness=Math.max(mesh.material.roughness||0,0.7); mesh.material.metalness=Math.min(mesh.material.metalness||0,0.35); }
    });
    direct.filter(m=>m!==hero.userData.armL&&m!==hero.userData.armR).slice(0,6).forEach(m=>addInkOutline(m,1.035));
    const shadow=new THREE.Mesh(new THREE.CircleGeometry(0.5,20),new THREE.MeshBasicMaterial({color:0x070a0a,transparent:true,opacity:0.38,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2; shadow.position.y=-0.02; shadow.scale.set(1,0.58,1); hero.add(shadow);

    if(kind==='naruto'){
      const orange=atlasMat(0xe76f18), red=atlasMat(0xbc3030), dark=atlasMat(0x1e3554);
      atlasMesh(hero,new THREE.BoxGeometry(0.32,0.4,0.2),dark,[0.42,0.72,-0.25],[1,1,1],[0,0,-0.12]);
      atlasMesh(hero,new THREE.TorusGeometry(0.16,0.04,5,18),red,[-0.31,1.02,0.43],[1,1,0.3]);
      for(const sx of [-1,1]) atlasMesh(hero,new THREE.BoxGeometry(0.2,0.45,0.06),orange,[sx*0.28,0.8,-0.42],[1,1,1],[0,0,sx*0.08]);
    } else if(kind==='sasuke'){
      const rope=atlasMat(0xb8a993), steel=atlasMat(0xc5d1d4,{metalness:0.55,roughness:0.28}), sheath=atlasMat(0x202733);
      atlasMesh(hero,new THREE.TorusGeometry(0.43,0.09,7,18),rope,[0,0.72,0],[1,0.72,1],[Math.PI/2,0,0]);
      atlasMesh(hero,new THREE.CylinderGeometry(0.055,0.065,1.65,7),sheath,[0.48,1.05,-0.28],[1,1,1],[0,0,-0.5]);
      atlasMesh(hero,new THREE.BoxGeometry(0.62,0.08,0.08),steel,[0.16,1.72,-0.29],[1,1,1],[0,0,-0.5]);
    } else if(kind==='sakura'){
      const glove=atlasMat(0xe8d9cf), gem=atlasMat(0x9d3155,{emissive:0x6d1738,emissiveIntensity:0.3});
      atlasMesh(hero,new THREE.ConeGeometry(0.09,0.16,4),gem,[0,2.21,0.53],[1,1,0.35],[0,0,Math.PI]);
      [hero.userData.armL,hero.userData.armR].forEach(arm=>atlasMesh(arm,new THREE.CylinderGeometry(0.175,0.18,0.24,8),glove,[0,-0.35,0]));
      atlasMesh(hero,new THREE.BoxGeometry(0.12,0.52,0.05),trim,[0,0.82,0.45]);
    } else if(kind==='kakashi'){
      const vest=hero.userData.mats.vestM, paper=atlasMat(0xd9c7a3), red=atlasMat(0x9f3b36);
      for(const sx of [-1,1]) atlasMesh(hero,new THREE.BoxGeometry(0.3,0.34,0.12),vest,[sx*0.23,1.08,0.45]);
      const book=atlasMesh(hero,new THREE.BoxGeometry(0.42,0.55,0.07),paper,[0.52,0.92,0.1],[1,1,1],[0.15,0,-0.32]);
      atlasMesh(book,new THREE.BoxGeometry(0.2,0.18,0.01),red,[0,0,0.55]);
    }
    hero.userData.atlasRedesign=true;
  }

  refineHero(naruto,'naruto');
  refineHero(sasuke,'sasuke');
  refineHero(sakuraChar,'sakura');
  refineHero(kakashiChar,'kakashi');

  // What the render loop reads from it.
  return { tickBijuuLod, tickVillageLod };
}
