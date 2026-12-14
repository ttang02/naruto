/* Unified atlas art direction: villages, tailed beasts and Team 7.
   The original builders stay available as a compatibility layer; this file
   replaces their presentation without changing mission or animation APIs. */
(function applyAtlasArtDirection(){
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

  function atlasRand(index, salt=0){
    const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function atlasTerrace(group, x, z, rx, rz, color, y=groundY){
    const base = atlasMesh(group, new THREE.CylinderGeometry(1, 1.08, 0.18, 10), atlasMat(color), [x,y,z], [rx,1,rz]);
    const rim = atlasMesh(group, new THREE.TorusGeometry(1,0.055,4,10), trim, [x,y+0.105,z], [rx,rz,1], [Math.PI/2,0,0]);
    base.userData.atlasTerrace = true;
    return {base,rim};
  }

  function atlasBuildings(group, clusters, options={}){
    const count = clusters.reduce((sum,c)=>sum+c.count,0);
    const bodyGeo = options.round
      ? new THREE.CylinderGeometry(0.5,0.56,1,options.sides || 8)
      : new THREE.BoxGeometry(1,1,1);
    const roofGeo = options.dome
      ? new THREE.SphereGeometry(0.55,10,6,0,Math.PI*2,0,Math.PI/2)
      : new THREE.ConeGeometry(0.72,0.38,options.roofSides || 4);
    const body = new THREE.InstancedMesh(bodyGeo, atlasMat(options.body || 0xc7af84), count);
    const roof = new THREE.InstancedMesh(roofGeo, atlasMat(options.roof || 0x8d392d), count);
    const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18,0.16,0.03), atlasMat(options.window || 0x253333,{emissive:options.window || 0x253333,emissiveIntensity:0.16}), count);
    const dummy = new THREE.Object3D();
    let n=0;
    clusters.forEach((cluster,ci)=>{
      for(let i=0;i<cluster.count;i++){
        const a = atlasRand(i+ci*71,2)*Math.PI*2;
        const r = Math.sqrt(atlasRand(i+ci*53,4));
        const x = cluster.x + Math.cos(a)*cluster.rx*r;
        const z = cluster.z + Math.sin(a)*cluster.rz*r;
        const h = (options.minH || 0.42) + atlasRand(i+ci*97,7)*(options.maxH || 0.7);
        const w = (options.minW || 0.32) + atlasRand(i+ci*89,9)*(options.maxW || 0.24);
        const rot = Math.round(atlasRand(i+ci*37,5)*3)*Math.PI/2;
        dummy.position.set(x,groundY+h/2,z); dummy.rotation.set(0,rot,0); dummy.scale.set(w,h,w*(0.8+atlasRand(i,11)*0.35)); dummy.updateMatrix();
        body.setMatrixAt(n,dummy.matrix);
        dummy.position.y = groundY+h+0.12;
        dummy.scale.set(w*1.18,options.dome?0.72:1,w*1.18);
        dummy.updateMatrix(); roof.setMatrixAt(n,dummy.matrix);
        dummy.position.set(x+Math.sin(rot)*w*0.51,groundY+h*0.55,z+Math.cos(rot)*w*0.51);
        dummy.rotation.set(0,rot,0); dummy.scale.set(1,1,1); dummy.updateMatrix(); windows.setMatrixAt(n,dummy.matrix);
        n++;
      }
    });
    [body,roof,windows].forEach(m=>{m.instanceMatrix.needsUpdate=true; m.castShadow=true; group.add(m);});
  }

  function atlasWall(group, rx, rz, options={}){
    const segments = options.segments || 32;
    const gap = options.gap ?? 0.12;
    const wallM = atlasMat(options.color || 0x766a4f);
    const transforms=[];
    for(let i=0;i<segments;i++){
      const t = i/segments;
      if(Math.abs(t-(options.gate ?? 0.25)) < gap) continue;
      const a=t*Math.PI*2;
      const x=Math.cos(a)*rx, z=Math.sin(a)*rz;
      const h=(options.height || 0.7)*(0.88+atlasRand(i,16)*0.24);
      transforms.push({x,z,h,a});
    }
    const wall=new THREE.InstancedMesh(new THREE.BoxGeometry(0.7,1,0.32),wallM,transforms.length);
    const dummy=new THREE.Object3D();
    transforms.forEach(({x,z,h,a},index)=>{
      dummy.position.set(x,groundY+h/2,z); dummy.rotation.set(0,-a,0); dummy.scale.set(1,h,1); dummy.updateMatrix();
      wall.setMatrixAt(index,dummy.matrix);
    });
    wall.instanceMatrix.needsUpdate=true; wall.castShadow=true; wall.receiveShadow=true; wall.name='Instanced atlas village wall';
    group.add(wall);
  }

  function atlasGate(group, x, z, rotation, color){
    const m=atlasMat(color);
    for(const sx of [-0.5,0.5]) atlasMesh(group,new THREE.BoxGeometry(0.16,1.4,0.18),m,[x+sx,groundY+0.7,z]);
    atlasMesh(group,new THREE.BoxGeometry(1.45,0.18,0.24),m,[x,groundY+1.32,z]);
    atlasMesh(group,new THREE.BoxGeometry(1.75,0.12,0.32),trim,[x,groundY+1.48,z],[1,1,1],[0,rotation,0]);
  }

  function makeAtlasKonoha(){
    const g=new THREE.Group(); g.name='Atlas Konohagakure'; g.position.set(-3,0,-4);
    atlasTerrace(g,-2.5,0.8,3.2,2.2,0x55733f);
    atlasTerrace(g,2.7,1.0,2.8,2.1,0x647c47);
    atlasTerrace(g,0,-2.5,3.1,2.25,0x76864f);
    atlasWall(g,7.6,5.8,{segments:40,gap:0.055,gate:0.25,color:0x6d6247,height:0.72});
    atlasBuildings(g,[{x:-2.5,z:0.8,rx:2.4,rz:1.5,count:38},{x:2.7,z:1,rx:2.1,rz:1.4,count:34},{x:0,z:-2.45,rx:2.5,rz:1.45,count:38}],{body:0xd7c493,roof:0xa44130,window:0xf4b45f});
    const red=atlasMat(0xb83e2d), plaster=atlasMat(0xeadfbd), blue=atlasMat(0x315c70);
    atlasMesh(g,new THREE.CylinderGeometry(1.05,1.25,1.9,12),red,[0,groundY+1.05,0]);
    atlasMesh(g,new THREE.CylinderGeometry(1.17,1.17,0.16,12),plaster,[0,groundY+1.94,0]);
    atlasMesh(g,new THREE.SphereGeometry(1.12,18,9,0,Math.PI*2,0,Math.PI/2),plaster,[0,groundY+2.04,0]);
    for(let i=0;i<6;i++) atlasMesh(g,new THREE.BoxGeometry(0.08,0.72,0.08),blue,[Math.sin(i*Math.PI/3)*0.73,groundY+2.32,Math.cos(i*Math.PI/3)*0.73],[1,1,1],[0,0,-Math.sin(i*Math.PI/3)*0.48]);
    // Hokage cliff: staggered natural rock, readable from the atlas camera.
    const cliffM=atlasMat(0x9c7950), faceM=atlasMat(0xc6a372);
    for(let i=0;i<7;i++) atlasMesh(g,new THREE.DodecahedronGeometry(1.2+atlasRand(i,22)*0.45,0),cliffM,[-4.8+i*1.6,groundY+1.25+atlasRand(i,23)*0.45,-6.25-atlasRand(i,24)*0.45],[1,1.2,0.9]);
    for(let i=0;i<5;i++){
      atlasMesh(g,new THREE.SphereGeometry(0.5,10,8),faceM,[-3.2+i*1.55,groundY+1.75,-5.58],[0.88,1.1,0.36]);
      atlasMesh(g,new THREE.BoxGeometry(0.38,0.08,0.08),trim,[-3.2+i*1.55,groundY+1.6,-5.2]);
    }
    atlasGate(g,0,5.85,0,0x8f3d2b);
    return g;
  }

  function makeAtlasSuna(){
    const g=new THREE.Group(); g.name='Atlas Sunagakure'; g.position.set(-32,0,15);
    const sand=atlasMat(0xc59558), sandDark=atlasMat(0x895f37), adobe=atlasMat(0xd4aa70);
    // Open horseshoe canyon, deliberately not a circular city wall.
    for(let i=0;i<22;i++){
      const a=-Math.PI*0.12+(i/21)*Math.PI*1.25;
      const r=6.2+Math.sin(i*1.7)*0.65;
      const h=1.6+atlasRand(i,30)*2.2;
      atlasMesh(g,new THREE.CylinderGeometry(0.45+atlasRand(i,31)*0.35,0.7, h,6),i%3?sand:sandDark,[Math.cos(a)*r,groundY+h/2,Math.sin(a)*r],[1,1,1],[0,atlasRand(i,32)*Math.PI,0]);
    }
    atlasTerrace(g,-1.8,0.8,2.7,2.1,0xb3834e);
    atlasTerrace(g,2.2,-0.3,2.5,2.3,0xc09157);
    atlasTerrace(g,0,2.9,2.4,1.7,0xa97845);
    atlasBuildings(g,[{x:-1.8,z:0.8,rx:2.1,rz:1.5,count:34},{x:2.1,z:-0.3,rx:1.9,rz:1.7,count:34},{x:0,z:2.9,rx:1.8,rz:1.15,count:24}],{round:true,dome:true,sides:10,body:0xd0a36b,roof:0xe0bb84,window:0x5b3923,minH:0.4,maxH:0.85,minW:0.3,maxW:0.25});
    // Kazekage wind tower and sculpted wind sails.
    atlasMesh(g,new THREE.CylinderGeometry(0.7,1.15,2.8,8),adobe,[0,groundY+1.45,0]);
    atlasMesh(g,new THREE.SphereGeometry(1.05,14,8,0,Math.PI*2,0,Math.PI/2),adobe,[0,groundY+2.82,0]);
    for(let i=0;i<3;i++) atlasMesh(g,new THREE.ConeGeometry(0.3,1.65,3),sandDark,[Math.sin(i*Math.PI*2/3)*0.95,groundY+3.35,Math.cos(i*Math.PI*2/3)*0.95],[1,1,0.35],[0,i*Math.PI*2/3,Math.PI/2]);
    atlasGate(g,-4.8,4.1,-0.7,0x715035);
    return g;
  }

  function makeAtlasIwa(){
    const g=new THREE.Group(); g.name='Atlas Iwagakure'; g.position.set(-36,0,-14);
    const rock=atlasMat(0x77746a), rockD=atlasMat(0x4c504b), warm=atlasMat(0xa48158), roof=atlasMat(0x45403a);
    // Vertical monolith districts joined by bridges.
    const pillars=[];
    for(let i=0;i<18;i++){
      const a=i*2.399, r=1.5+(i%5)*1.05, h=1.4+atlasRand(i,42)*2.9;
      const x=Math.cos(a)*r, z=Math.sin(a)*r;
      const p=atlasMesh(g,new THREE.CylinderGeometry(0.5+atlasRand(i,43)*0.35,0.75,h,5),i%3?rock:rockD,[x,groundY+h/2,z],[1,1,1],[0,atlasRand(i,44)*Math.PI,0]);
      pillars.push(p);
      atlasMesh(g,new THREE.CylinderGeometry(0.58,0.72,0.42,6),warm,[x,groundY+h+0.14,z]);
      atlasMesh(g,new THREE.ConeGeometry(0.72,0.38,5),roof,[x,groundY+h+0.53,z]);
    }
    for(let i=0;i<10;i++){
      const a=pillars[i], b=pillars[(i+5)%pillars.length];
      const dx=b.position.x-a.position.x, dz=b.position.z-a.position.z, len=Math.hypot(dx,dz);
      atlasMesh(g,new THREE.BoxGeometry(len,0.12,0.22),rockD,[(a.position.x+b.position.x)/2,groundY+1.45,(a.position.z+b.position.z)/2],[1,1,1],[0,-Math.atan2(dz,dx),0]);
    }
    atlasMesh(g,new THREE.CylinderGeometry(1.3,1.65,4.5,6),rockD,[0,groundY+2.25,0]);
    atlasMesh(g,new THREE.CylinderGeometry(1.0,1.2,1.25,8),warm,[0,groundY+4.65,0]);
    atlasMesh(g,new THREE.ConeGeometry(1.35,0.8,6),roof,[0,groundY+5.68,0]);
    return g;
  }

  function makeAtlasKumo(){
    const g=new THREE.Group(); g.name='Atlas Kumogakure'; g.position.set(35,0,-19);
    const stone=atlasMat(0x687072), stoneD=atlasMat(0x343c42), ivory=atlasMat(0xd7d0bd), gold=atlasMat(0xd6a441), cloud=atlasMat(0xdde4df,{transparent:true,opacity:0.7,depthWrite:false,flatShading:false});
    const towers=[];
    for(let i=0;i<11;i++){
      const a=(i/11)*Math.PI*2, r=2.2+(i%3)*1.4, h=2.1+atlasRand(i,51)*3.4;
      const x=Math.cos(a)*r, z=Math.sin(a)*r;
      atlasMesh(g,new THREE.ConeGeometry(0.75+atlasRand(i,52)*0.35,h,6),i%2?stone:stoneD,[x,groundY+h/2,z],[1,1,1],[0,atlasRand(i,53)*Math.PI,0]);
      atlasMesh(g,new THREE.CylinderGeometry(0.72,0.86,0.55,8),ivory,[x,groundY+h*0.74,z]);
      atlasMesh(g,new THREE.ConeGeometry(0.92,0.52,6),stoneD,[x,groundY+h*0.74+0.5,z]);
      towers.push([x,z,h]);
    }
    // Cloud banks wrap between the peaks rather than becoming a base platter.
    for(let i=0;i<20;i++){
      const a=i/20*Math.PI*2, r=2.4+(i%4)*0.7;
      atlasMesh(g,new THREE.SphereGeometry(0.62+atlasRand(i,54)*0.28,10,8),cloud,[Math.cos(a)*r,groundY+1.45+atlasRand(i,55)*1.2,Math.sin(a)*r],[1.45,0.55,1]);
    }
    atlasMesh(g,new THREE.CylinderGeometry(1.05,1.45,4.9,8),stoneD,[0,groundY+2.45,0]);
    atlasMesh(g,new THREE.CylinderGeometry(1.0,1.1,1.3,10),ivory,[0,groundY+4.25,0]);
    atlasMesh(g,new THREE.ConeGeometry(1.3,0.75,6),gold,[0,groundY+5.25,0]);
    // Lightning crown.
    const boltShape=new THREE.Shape(); boltShape.moveTo(-0.15,0.9); boltShape.lineTo(0.12,0.18); boltShape.lineTo(-0.03,0.18); boltShape.lineTo(0.16,-0.9); boltShape.lineTo(-0.23,-0.08); boltShape.lineTo(-0.06,-0.08); boltShape.closePath();
    const bolt=new THREE.Mesh(new THREE.ShapeGeometry(boltShape),atlasMat(0xffd258,{emissive:0xffba32,emissiveIntensity:0.9,flatShading:false,side:THREE.DoubleSide})); bolt.position.set(0,groundY+6.45,0); g.add(bolt);
    return g;
  }

  function makeAtlasKiri(){
    const g=new THREE.Group(); g.name='Atlas Kirigakure'; g.position.set(42,0,7);
    const water=atlasMat(0x2f7180,{transparent:true,opacity:0.82,roughness:0.35,flatShading:false}), wood=atlasMat(0x4f3c31), pale=atlasMat(0xaebfc0), teal=atlasMat(0x35646a), mist=atlasMat(0xd8e3df,{transparent:true,opacity:0.28,depthWrite:false,flatShading:false});
    const islands=[[-2.5,0,2.8,1.7],[2.1,0.5,2.5,1.6],[0,-2.6,2.3,1.45],[0,2.7,2.0,1.25]];
    islands.forEach((d,i)=>atlasTerrace(g,d[0],d[1],d[2],d[3],i%2?0x49665f:0x526f65));
    for(let i=0;i<5;i++) atlasMesh(g,new THREE.CircleGeometry(2.1-i*0.25,32),water,[0,groundY+0.02,0],[1+i*0.65,1,0.78+i*0.22],[-Math.PI/2,0,i*0.8]);
    atlasBuildings(g,[{x:-2.5,z:0,rx:2,rz:1.15,count:24},{x:2.1,z:0.5,rx:1.7,rz:1.05,count:22},{x:0,z:-2.6,rx:1.5,rz:0.9,count:18},{x:0,z:2.7,rx:1.3,rz:0.75,count:14}],{round:true,sides:8,body:0xb8c4bd,roof:0x315b61,window:0x8ed7d0,minH:0.48,maxH:0.8,minW:0.3,maxW:0.2});
    // Stilt bridges connecting the four watery districts.
    [[-1.3,0.1,1.05,0.3],[0.8,0.35,1.0,0.1],[0,-1.3,0.15,1.15],[0,1.4,0.1,1.0]].forEach(([x,z,sx,sz])=>atlasMesh(g,new THREE.BoxGeometry(2.2,0.12,0.35),wood,[x,groundY+0.3,z],[sx,1,sz],[0,-Math.atan2(sz,sx),0]));
    atlasMesh(g,new THREE.CylinderGeometry(0.85,1.12,3.4,8),pale,[0,groundY+1.72,0]);
    for(let level=0;level<3;level++) atlasMesh(g,new THREE.ConeGeometry(1.35-level*0.2,0.48,6),teal,[0,groundY+2.45+level*0.62,0]);
    for(let i=0;i<18;i++) atlasMesh(g,new THREE.SphereGeometry(0.75+atlasRand(i,61)*0.35,10,8),mist,[(atlasRand(i,62)-0.5)*10,groundY+0.8+atlasRand(i,63)*1.5,(atlasRand(i,64)-0.5)*7],[1.8,0.35,0.8]);
    return g;
  }

  // Canon pass: keep the denser, reference-led village builders from terrain.js.
  // The experimental simplified dioramas above stay as prototypes only.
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
  globalThis.AtlasVillageLOD=Object.freeze({
    canonicalVillages,tick:tickVillageLod,
  });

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
  globalThis.AtlasBijuuLOD=Object.freeze({proxies:bijuuOverviewProxies,tick:tickBijuuLod});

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
})();
