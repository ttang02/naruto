/* The regional landmarks: the desert, Iwa rocks, the Land of Iron, the Valley of the End, the Land of Waves, the Naruto Bridge, hot springs, bamboo, Myoboku and the graveyard. */
import * as THREE from 'three';
import { POLY_MAIN } from '../../data/world.js';

export function buildTerrainLandmarks({ stage, land }) {
const {
  _signTex, scene, water,
} = stage;
const {
  atlasBumpTexture, atlasLandTexture, makeLandDisc,
} = land;


/* ---------- biomes ---------- */

// Desert (Suna)
function makeDesert(cx, cy){
  const g = new THREE.Group();
  const sand = makeLandDisc(cx,-cy,13,POLY_MAIN,
    new THREE.MeshStandardMaterial({color:0xe2c486,roughness:1,map:atlasLandTexture,bumpMap:atlasBumpTexture,bumpScale:0.08}));
  sand.position.set(cx, 1.22, -cy);
  g.add(sand);
  // dunes
  const duneMat = new THREE.MeshStandardMaterial({color:0xcfa765, roughness:1, flatShading:true});
  for(let i=0;i<10;i++){
    const r = 1.5+Math.random()*1.6;
    const dune = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI*2, 0, Math.PI/2), duneMat);
    dune.position.set(cx + (Math.random()-0.5)*22, 1.22, -cy + (Math.random()-0.5)*16);
    dune.scale.y = 0.28;
    g.add(dune);
  }
  // cacti
  const cactMat = new THREE.MeshStandardMaterial({color:0x6e985a, roughness:0.9});
  for(let i=0;i<6;i++){
    const cx2 = cx + (Math.random()-0.5)*18;
    const cz2 = -cy + (Math.random()-0.5)*12;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.3, 6), cactMat);
    body.position.set(cx2, 1.85, cz2);
    g.add(body);
    if(Math.random()>0.5){
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.55, 6), cactMat);
      arm.position.set(cx2+0.28, 1.95, cz2);
      arm.rotation.z = -0.8;
      g.add(arm);
    }
  }
  // small oasis pond
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 24),
    new THREE.MeshStandardMaterial({color:0x8db8c8, roughness:0.5, metalness:0.1, emissive:0x2a4a5a, emissiveIntensity:0.2})
  );
  pond.rotation.x = -Math.PI/2;
  pond.position.set(cx-3, 1.23, -cy+4);
  g.add(pond);
  return g;
}

// Snow (Iron country)
function makeSnow(cx, cy){
  const g = new THREE.Group();
  const snow = new THREE.Mesh(
    new THREE.CircleGeometry(11, 48),
    new THREE.MeshStandardMaterial({color:0xf6f1e3, roughness:1, emissive:0xfffefa, emissiveIntensity:0.08})
  );
  snow.rotation.x = -Math.PI/2;
  snow.position.set(cx, 1.22, -cy);
  g.add(snow);
  const iceMat = new THREE.MeshStandardMaterial({color:0xdde9ed, roughness:0.4, metalness:0.15, flatShading:true});
  for(let i=0;i<7;i++){
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.35+Math.random()*0.25, 1.0+Math.random()*0.6, 4), iceMat);
    ic.position.set(cx + (Math.random()-0.5)*18, 1.72, -cy + (Math.random()-0.5)*10);
    ic.rotation.y = Math.random()*Math.PI;
    g.add(ic);
  }
  // pine trees with snow caps
  for(let i=0;i<10;i++){
    const px = cx + (Math.random()-0.5)*20;
    const pz = -cy + (Math.random()-0.5)*10;
    const trunk = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 1.4, 5),
      new THREE.MeshStandardMaterial({color:0x445a3b, roughness:0.9, flatShading:true})
    );
    trunk.position.set(px, 1.9, pz);
    g.add(trunk);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.3, 5),
      new THREE.MeshStandardMaterial({color:0xfafaf2, roughness:1, flatShading:true})
    );
    cap.position.set(px, 2.55, pz);
    g.add(cap);
  }
  return g;
}

// Rocks (Iwa)
function makeRocks(cx, cy, n=14){
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color:0xa49680, roughness:1, flatShading:true});
  const matD = new THREE.MeshStandardMaterial({color:0x7e7060, roughness:1, flatShading:true});
  for(let i=0;i<n;i++){
    const s = 0.45+Math.random()*1.1;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), Math.random()>0.5?mat:matD);
    rock.position.set(cx + (Math.random()-0.5)*16, 1.2+s*0.55, -cy + (Math.random()-0.5)*10);
    rock.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
    g.add(rock);
  }
  return g;
}

// Mist (Kiri)
function makeMist(cx, cy){
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color:0xeef4f8, roughness:1, transparent:true, opacity:0.62, emissive:0xffffff, emissiveIntensity:0.06});
  for(let i=0;i<10;i++){
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7+Math.random()*0.7, 1), mat);
    m.position.set(cx + (Math.random()-0.5)*22, 0.6+Math.random()*1.4, -cy + (Math.random()-0.5)*14);
    m.scale.set(1.2, 0.35, 1.0);
    g.add(m);
    g.userData.drift = true;
  }
  return g;
}

// Storm pillars (Kumo)
function makeStorm(cx, cy){
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color:0x707684, roughness:1, flatShading:true});
  for(let i=0;i<6;i++){
    const h = 2.2+Math.random()*1.8;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, h, 5), mat);
    p.position.set(cx+(Math.random()-0.5)*10, 1.2+h/2, -cy+(Math.random()-0.5)*8);
    p.rotation.y = Math.random()*Math.PI;
    g.add(p);
  }
  return g;
}

// Valley of the End — two colossal facing statues flanking the falls
// (stylized homage, deliberately faceless — not a likeness of any character)
function makeValleyEnd(cx, cy){
  const g = new THREE.Group();
  g.name = 'Valley of the End';
  const cz = -cy;
  const mat = new THREE.MeshStandardMaterial({color:0x8a7c66, roughness:0.95, flatShading:true});
  const matD = new THREE.MeshStandardMaterial({color:0x6f6453, roughness:1, flatShading:true});
  for(const s of [-1, 1]){
    const bx = cx + s*2.9;
    // One group per statue, so a hero asset can stand in for it (docs/hero-assets.md).
    const statue = new THREE.Group();
    statue.name = `Valley of the End - ${s < 0 ? 'west' : 'east'} statue`;
    g.add(statue);
    // plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.35, 0.9, 8), matD);
    plinth.position.set(bx, 1.05, cz); statue.add(plinth);
    // robed tapered body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.15, 3.5, 10), mat);
    body.position.set(bx, 3.2, cz); statue.add(body);
    // robe folds
    for(let i=0;i<3;i++){ const fold=new THREE.Mesh(new THREE.BoxGeometry(0.16,3.0,0.12),matD); fold.position.set(bx-0.4+i*0.4,3.1,cz+0.95); statue.add(fold); }
    // shoulders + smooth head (no face) + topknot
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.95,12,8), mat); sh.scale.set(1.35,0.7,0.95); sh.position.set(bx,4.85,cz); statue.add(sh);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.52,12,10), mat); head.position.set(bx,5.6,cz); statue.add(head);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.24,8,6), matD); knot.position.set(bx,6.1,cz); statue.add(knot);
    // arm raised toward the center (the iconic clash pose), hand meeting over the falls
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.26,0.3,1.7,8), mat);
    upper.position.set(bx - s*0.9, 4.8, cz+0.2); upper.rotation.z = s*1.15; statue.add(upper);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.26,1.6,8), mat);
    fore.position.set(bx - s*1.95, 5.05, cz+0.35); fore.rotation.z = s*1.5; statue.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.3,10,8), mat); hand.position.set(bx - s*2.6, 5.1, cz+0.4); statue.add(hand);
    // other arm resting down the side
    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.26,2.3,8), mat);
    arm2.position.set(bx + s*0.92, 3.8, cz+0.12); arm2.rotation.z = s*0.25; statue.add(arm2);
  }
  // vertical waterfall sheet between the statues
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.4),
    new THREE.MeshStandardMaterial({color:0xb8d4e2, transparent:true, opacity:0.78, emissive:0xc4dde8, emissiveIntensity:0.25, side:THREE.DoubleSide}));
  fall.position.set(cx, 3.5, cz - 0.5); g.add(fall);
  // plunge pool at the base
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.5, 28),
    new THREE.MeshStandardMaterial({color:0x6fb0c4, transparent:true, opacity:0.7}));
  pool.rotation.x = -Math.PI/2; pool.position.set(cx, 1.26, cz); g.add(pool);
  return g;
}

// Wave country bridge
function makeBridge(cx, cy){
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({color:0xc09060, roughness:0.85, flatShading:true});
  for(let i=0;i<7;i++){
    const k = i/6;
    const angle = Math.PI*k;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.55), mat);
    seg.position.set(cx-1.8+k*3.6, 1.3+Math.sin(angle)*0.7, -cy);
    seg.rotation.z = -Math.cos(angle)*0.55;
    g.add(seg);
  }
  // ropes
  const ropeMat = new THREE.MeshStandardMaterial({color:0x6a4a2e, roughness:1});
  [-0.32, 0.32].forEach(zoff=>{
    const r = new THREE.Mesh(new THREE.TorusGeometry(2, 0.04, 4, 24, Math.PI), ropeMat);
    r.position.set(cx, 1.5, -cy+zoff);
    r.rotation.x = Math.PI/2;
    g.add(r);
  });
  // signpost — « Grand Pont Naruto »
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,1.7,6), new THREE.MeshStandardMaterial({color:0x5a3c22, roughness:0.9}));
  post.position.set(cx-2.2, 2.0, -cy+0.55); g.add(post);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6,0.45), new THREE.MeshBasicMaterial({map:_signTex('大なると橋'), side:THREE.DoubleSide}));
  board.position.set(cx-2.2, 2.65, -cy+0.55); g.add(board);
  return g;
}

// Hot springs (Yugakure — Land of Hot Water)
function makeHotSprings(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const stoneM = new THREE.MeshStandardMaterial({color:0x8a7c66, roughness:1, flatShading:true});
  const stoneD = new THREE.MeshStandardMaterial({color:0x6a5c46, roughness:1, flatShading:true});
  const waterM = new THREE.MeshStandardMaterial({color:0xb6d0e0, roughness:0.45, metalness:0.18, emissive:0x4a6a80, emissiveIntensity:0.28});
  const steamM = new THREE.MeshStandardMaterial({color:0xfafafa, roughness:1, transparent:true, opacity:0.72, emissive:0xffffff, emissiveIntensity:0.18});

  const pools = [[0, 0, 1.4], [-2.6, 0.9, 1.0], [2.3, -1.3, 0.9], [-0.4, -2.4, 0.7]];
  pools.forEach(([dx, dz, r])=>{
    // rim boulders
    const rimN = 14;
    for(let i=0;i<rimN;i++){
      const a = (i/rimN)*Math.PI*2;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26+Math.random()*0.16, 0), i%2?stoneM:stoneD);
      rock.position.set(cx+dx + Math.cos(a)*r, 1.42, cz+dz + Math.sin(a)*r);
      rock.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
      g.add(rock);
    }
    // water disc
    const water = new THREE.Mesh(new THREE.CircleGeometry(r-0.12, 28), waterM);
    water.rotation.x = -Math.PI/2;
    water.position.set(cx+dx, 1.34, cz+dz);
    g.add(water);
    // rising steam puffs
    for(let s=0; s<6; s++){
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32+Math.random()*0.25, 1), steamM);
      puff.position.set(cx+dx + (Math.random()-0.5)*r, 1.8 + s*0.45 + Math.random()*0.2, cz+dz + (Math.random()-0.5)*r);
      puff.scale.set(1.3, 0.55, 1.0);
      g.add(puff);
    }
  });
  // small wooden onsen pavilion
  const pavM = new THREE.MeshStandardMaterial({color:0x9a6a40, roughness:0.9});
  const pavRoof = new THREE.MeshStandardMaterial({color:0x6a3e20, roughness:0.9, flatShading:true});
  const pav = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), pavM);
  pav.position.set(cx+1.2, 1.5, cz+1.4);
  g.add(pav);
  const pavR = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.45, 4), pavRoof);
  pavR.position.set(cx+1.2, 1.95, cz+1.4);
  pavR.rotation.y = Math.PI/4;
  g.add(pavR);
  return g;
}

// Bamboo forest (Tea country / Cha no Kuni inspired) — InstancedMesh for performance
function makeBambooForest(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const d = new THREE.Object3D();
  const N = 70;

  // stalks — single InstancedMesh
  const stalkGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 5); // unit height, scaled per instance
  const stalkMat = new THREE.MeshStandardMaterial({color:0x7aa54f, roughness:0.85});
  const stalkInst = new THREE.InstancedMesh(stalkGeo, stalkMat, N);
  const stalkData = []; // store positions for leaf placement
  for(let i=0;i<N;i++){
    const a = Math.random()*Math.PI*2;
    const r = Math.random() * 4.5;
    const x = cx + Math.cos(a)*r;
    const z = cz + Math.sin(a)*r;
    const h = 1.6 + Math.random()*1.6;
    d.position.set(x, 1.2+h/2, z);
    d.scale.set(1, h, 1);
    d.rotation.set(0, 0, 0);
    d.updateMatrix();
    stalkInst.setMatrixAt(i, d.matrix);
    // vary color per instance
    stalkInst.setColorAt(i, new THREE.Color(i%2 ? 0x8aab5e : 0x6a9a4a));
    stalkData.push({x, z, h});
  }
  stalkInst.instanceMatrix.needsUpdate = true;
  stalkInst.instanceColor.needsUpdate = true;
  g.add(stalkInst);

  // leaves — single InstancedMesh (2 per stalk)
  const leafGeo = new THREE.ConeGeometry(0.17, 0.32, 3);
  const leafMat = new THREE.MeshStandardMaterial({color:0x4a7a3a, roughness:0.9, flatShading:true});
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, N*2);
  let li = 0;
  stalkData.forEach(sd=>{
    for(let l=0; l<2; l++){
      const la = Math.random()*Math.PI*2;
      d.position.set(sd.x+Math.cos(la)*0.1, 1.2+sd.h - l*0.35, sd.z+Math.sin(la)*0.1);
      d.scale.set(1, 1, 1);
      d.rotation.set((Math.random()-0.5)*0.6, la, (Math.random()-0.5)*0.6);
      d.updateMatrix();
      leafInst.setMatrixAt(li++, d.matrix);
    }
  });
  leafInst.instanceMatrix.needsUpdate = true;
  g.add(leafInst);

  return g;
}

// Mt Myōboku — giant toad-shaped rocks + mushroom trees
function makeMyobokuLandscape(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const rockM = new THREE.MeshStandardMaterial({color:0x6a8a5a, roughness:0.95, flatShading:true});
  const rockD = new THREE.MeshStandardMaterial({color:0x4a6a3a, roughness:0.95, flatShading:true});
  const eyeM = new THREE.MeshStandardMaterial({color:0xfaf5e0, roughness:0.5});
  const pupilM = new THREE.MeshStandardMaterial({color:0x222222, roughness:0.6});
  const trunkM = new THREE.MeshStandardMaterial({color:0xc8b0a0, roughness:0.9});
  const capA = new THREE.MeshStandardMaterial({color:0xd47878, roughness:0.7});
  const capB = new THREE.MeshStandardMaterial({color:0xe0a060, roughness:0.7});
  const capC = new THREE.MeshStandardMaterial({color:0xb8a4d4, roughness:0.7});

  // 3 toad-rock formations
  const toads = [[0, 0, 1.5], [-2.6, 1.1, 1.0], [2.4, -0.8, 1.2]];
  toads.forEach(([dx, dz, s])=>{
    // body (squashed sphere)
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.95*s, 18, 12), rockM);
    body.position.set(cx+dx, 1.2+0.55*s, cz+dz);
    body.scale.set(1.25, 0.8, 1.15);
    g.add(body);
    // head bump
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.6*s, 16, 10), rockM);
    head.position.set(cx+dx, 1.2+1.05*s, cz+dz+0.55*s);
    head.scale.set(1.05, 0.8, 1.0);
    g.add(head);
    // eyes — 2 bumps with sclera
    for(const off of [-0.28, 0.28]){
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22*s, 12, 10), eyeM);
      eye.position.set(cx+dx+off*s, 1.2+1.4*s, cz+dz+0.55*s);
      g.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.10*s, 10, 8), pupilM);
      pupil.position.set(cx+dx+off*s, 1.2+1.42*s, cz+dz+0.7*s);
      g.add(pupil);
    }
    // mouth slit
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.6*s, 0.05*s, 0.04*s), rockD);
    mouth.position.set(cx+dx, 1.2+0.85*s, cz+dz+0.95*s);
    g.add(mouth);
  });

  // Mushroom-tree clusters
  const caps = [capA, capB, capC];
  for(let i=0; i<22; i++){
    const a = Math.random()*Math.PI*2;
    const r = 1.5 + Math.random()*3.5;
    const sx = cx + Math.cos(a)*r;
    const sz = cz + Math.sin(a)*r;
    const tH = 0.6 + Math.random()*0.5;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, tH, 6), trunkM);
    trunk.position.set(sx, 1.2+tH/2, sz);
    g.add(trunk);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38+Math.random()*0.18, 14, 8, 0, Math.PI*2, 0, Math.PI*0.55), caps[Math.floor(Math.random()*3)]);
    cap.position.set(sx, 1.2+tH+0.05, sz);
    cap.scale.y = 0.55;
    g.add(cap);
  }
  return g;
}

// Mountain graveyard — broken sliced peaks
function makeMountainGraveyard(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const matL = new THREE.MeshStandardMaterial({color:0x8a8478, roughness:1, flatShading:true});
  const matD = new THREE.MeshStandardMaterial({color:0x5a5448, roughness:1, flatShading:true});
  // Half-mountains: cones intersected with planes (use thin box clipping illusion via partial cone)
  for(let i=0;i<10;i++){
    const a = (i/10)*Math.PI*2;
    const r = 1.5 + Math.random()*2.5;
    const h = 2.5 + Math.random()*2.0;
    const fragmentR = 0.6 + Math.random()*0.4;
    // tilted broken cone
    const peak = new THREE.Mesh(new THREE.ConeGeometry(fragmentR, h, 5), i%2?matL:matD);
    peak.position.set(cx + Math.cos(a)*r, 1.2+h*0.4, cz + Math.sin(a)*r);
    peak.rotation.z = (Math.random()-0.5)*0.6;
    peak.rotation.x = (Math.random()-0.5)*0.4;
    g.add(peak);
    // jagged tip rubble
    for(let j=0;j<3;j++){
      const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3+Math.random()*0.2, 0), matD);
      rubble.position.set(peak.position.x + (Math.random()-0.5)*1.5, 1.2 + Math.random()*0.5, peak.position.z + (Math.random()-0.5)*1.5);
      rubble.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
      g.add(rubble);
    }
  }
  return g;
}

// Hokage rock plateau (Konoha)
function makeHokageRock(cx, cy){
  const g = new THREE.Group();
  const matStone = new THREE.MeshStandardMaterial({color:0xa89070, roughness:0.95, flatShading:true});
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 1.5, 8), matStone);
  base.position.set(cx, 1.95, -cy);
  g.add(base);
  // four faces — small bumps
  for(let i=0;i<4;i++){
    const bump = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), matStone);
    bump.position.set(cx-1.4+i*0.95, 2.65, -cy+1.3);
    g.add(bump);
  }
  return g;
}

// Pays des Vagues — canon: small poor coastal fishing village w/ wooden shacks
function makeWaveTown(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;

  const sandM    = new THREE.MeshStandardMaterial({color:0xc8b89a, roughness:1});
  const woodL    = new THREE.MeshStandardMaterial({color:0xb89870, roughness:0.95});
  const woodM    = new THREE.MeshStandardMaterial({color:0x9a7a52, roughness:0.95});
  const woodD    = new THREE.MeshStandardMaterial({color:0x6a4a2a, roughness:0.95});
  const woodVD   = new THREE.MeshStandardMaterial({color:0x4a3018, roughness:1});
  const roofA    = new THREE.MeshStandardMaterial({color:0x7a5836, roughness:1, flatShading:true});
  const roofB    = new THREE.MeshStandardMaterial({color:0x8a6a4a, roughness:1, flatShading:true});
  const roofC    = new THREE.MeshStandardMaterial({color:0x5a3e22, roughness:1, flatShading:true});
  const stiltM   = new THREE.MeshStandardMaterial({color:0x4a3018, roughness:1});

  // sandy ground patch (clipped to land coastline)
  const ground = makeLandDisc(cx, cz, 3.8, POLY_MAIN, sandM);
  ground.position.set(cx, 1.218, cz);
  g.add(ground);

  // Dirt path strip going toward bridge (east-ish)
  const path = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 0.6), woodD);
  path.rotation.x = -Math.PI/2;
  path.position.set(cx+1.5, 1.222, cz);
  g.add(path);

  // Small wooden shacks (canon — poor village, sparse)
  // Pitched roof helper — built from 2 sloped boxes forming a wedge
  function pitchedRoof(px, py, pz, w, d, rotY, mat){
    const slope = d*0.6;
    const tilt = Math.atan2(slope, w*0.5);
    for(const side of [-1, 1]){
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w*0.55, 0.05, d*1.08), mat);
      slab.position.set(px, py+slope*0.5, pz);
      slab.rotation.y = rotY;
      slab.rotation.z = side*tilt;
      slab.translateX(side*w*0.255);
      slab.translateY(0);
      g.add(slab);
    }
    // tiny ridge cap
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, d*1.1), mat);
    ridge.position.set(px, py+slope+0.04, pz);
    ridge.rotation.y = rotY;
    g.add(ridge);
  }

  // place shacks
  const shacks = [];
  for(let i=0;i<22;i++){
    const a = Math.random()*Math.PI*2;
    const r = 0.5 + Math.sqrt(Math.random())*3.0;
    shacks.push([Math.cos(a)*r, Math.sin(a)*r]);
  }
  shacks.forEach(([dx,dz])=>{
    const w = 0.55 + Math.random()*0.4;
    const d = 0.5 + Math.random()*0.35;
    const h = 0.5 + Math.random()*0.28;
    const rotY = Math.floor(Math.random()*4)*Math.PI/2;
    const useDark = Math.random()>0.55;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), useDark?woodM:woodL);
    body.position.set(cx+dx, 1.2+h/2, cz+dz);
    body.rotation.y = rotY;
    g.add(body);
    // dark window panel
    if(Math.random()>0.4){
      const win = new THREE.Mesh(new THREE.BoxGeometry(w*0.4, h*0.4, 0.04), woodVD);
      win.position.set(cx+dx, 1.2+h*0.55, cz+dz);
      const off = new THREE.Vector3(0, 0, d*0.52);
      off.applyEuler(new THREE.Euler(0, rotY, 0));
      win.position.add(off);
      win.rotation.y = rotY;
      g.add(win);
    }
    // pitched roof
    const roofMat = [roofA, roofB, roofC][Math.floor(Math.random()*3)];
    pitchedRoof(cx+dx, 1.2+h, cz+dz, w, d, rotY, roofMat);
  });

  // Tazuna's house (slightly larger, central)
  const tazW = 1.15, tazD = 0.95, tazH = 0.75;
  const taz = new THREE.Mesh(new THREE.BoxGeometry(tazW, tazH, tazD), woodM);
  taz.position.set(cx, 1.2+tazH/2, cz);
  g.add(taz);
  pitchedRoof(cx, 1.2+tazH, cz, tazW, tazD, 0, roofA);
  // chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.12), woodD);
  chim.position.set(cx+0.35, 1.2+tazH+0.4, cz-0.25);
  g.add(chim);

  // Fishing boats at edge (toward water — south side)
  function makeBoat(bx, bz, ang){
    const hull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 8, 0, Math.PI*2, 0, Math.PI/2), woodD);
    hull.position.set(bx, 1.32, bz);
    hull.scale.set(1.7, 0.45, 0.6);
    hull.rotation.set(Math.PI, ang, 0);
    g.add(hull);
    // mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), stiltM);
    mast.position.set(bx, 1.55, bz);
    g.add(mast);
  }
  makeBoat(cx-3.0, cz+2.4, 0.4);
  makeBoat(cx-2.0, cz+2.9, -0.2);
  makeBoat(cx-3.6, cz+1.5, 0.8);

  // Wooden dock — planks extending south toward water
  const dockPlanksM = woodM;
  for(let i=0; i<5; i++){
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.18), dockPlanksM);
    plank.position.set(cx-2.5+i*0.12, 1.28, cz+3.5);
    plank.rotation.y = 0.1;
    g.add(plank);
  }
  // dock support stilts
  for(let i=0; i<4; i++){
    const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), stiltM);
    stilt.position.set(cx-2.4+i*0.45, 1.05, cz+3.5);
    g.add(stilt);
  }

  return g;
}

// Great Naruto Bridge — long arched suspended bridge spanning to S_ISLAND
function makeNarutoBridge(x1, y1, x2, y2){
  const g = new THREE.Group();
  const z1 = -y1, z2 = -y2;
  const dx = x2-x1, dz = z2-z1;
  const len = Math.hypot(dx, dz);
  const ang = Math.atan2(dz, dx);

  const deckM   = new THREE.MeshStandardMaterial({color:0xc09060, roughness:0.85, flatShading:true});
  const railM   = new THREE.MeshStandardMaterial({color:0x6a4828, roughness:0.9});
  const towerM  = new THREE.MeshStandardMaterial({color:0x8a6840, roughness:0.9, flatShading:true});
  const cableM  = new THREE.MeshStandardMaterial({color:0x3a2a18, roughness:0.85});

  // deck along axis
  const deckSegs = 18;
  for(let i=0;i<deckSegs;i++){
    const t = (i+0.5)/deckSegs;
    const px = x1 + dx*t;
    const pz = z1 + dz*t;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(len/deckSegs*0.95, 0.12, 0.9), deckM);
    plank.position.set(px, 1.45, pz);
    plank.rotation.y = -ang;
    g.add(plank);
  }
  // rails
  for(const side of [-1, 1]){
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.04), railM);
    const ox = Math.sin(ang)*0.42*side;
    const oz = -Math.cos(ang)*0.42*side;
    rail.position.set((x1+x2)/2 + ox, 1.7, (z1+z2)/2 + oz);
    rail.rotation.y = -ang;
    g.add(rail);
    // posts
    for(let i=0;i<10;i++){
      const t = (i+0.5)/10;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 5), railM);
      post.position.set(x1+dx*t+ox, 1.58, z1+dz*t+oz);
      g.add(post);
    }
  }
  // Two iconic suspension towers at 1/3 and 2/3 positions
  for(const t of [0.33, 0.67]){
    const px = x1 + dx*t;
    const pz = z1 + dz*t;
    for(const side of [-1, 1]){
      const ox = Math.sin(ang)*0.55*side;
      const oz = -Math.cos(ang)*0.55*side;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 0.18), towerM);
      tower.position.set(px+ox, 2.25, pz+oz);
      g.add(tower);
      // cross beam
      if(side===1){
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 1.2), towerM);
        beam.position.set(px, 2.95, pz);
        beam.rotation.y = -ang;
        g.add(beam);
      }
    }
  }
  // suspension cables — main arches
  function cable(x1c,y1c,z1c, x2c,y2c,z2c, thick=0.025){
    const dxc = x2c-x1c, dyc = y2c-y1c, dzc = z2c-z1c;
    const l = Math.hypot(dxc,dyc,dzc);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, l, 4), cableM);
    c.position.set((x1c+x2c)/2, (y1c+y2c)/2, (z1c+z2c)/2);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), new THREE.Vector3(dxc,dyc,dzc).normalize());
    g.add(c);
  }
  for(const side of [-1, 1]){
    const ox = Math.sin(ang)*0.55*side;
    const oz = -Math.cos(ang)*0.55*side;
    const tx1 = x1 + dx*0.33 + ox, tz1 = z1 + dz*0.33 + oz;
    const tx2 = x1 + dx*0.67 + ox, tz2 = z1 + dz*0.67 + oz;
    // anchor to deck ends, peak at tower tops
    cable(x1+ox, 1.7, z1+oz, tx1, 3.0, tz1);
    cable(tx1, 3.0, tz1, tx2, 3.0, tz2);
    cable(tx2, 3.0, tz2, x2+ox, 1.7, z2+oz);
    // vertical droppers
    for(let i=0;i<6;i++){
      const t = 0.33 + (i/6)*0.34;
      const px = x1 + dx*t + ox;
      const pz = z1 + dz*t + oz;
      // sag curve approximation
      const sag = Math.sin((t-0.33)/0.34 * Math.PI) * 0.0;
      cable(px, 3.0 - sag, pz, px, 1.7, pz, 0.012);
    }
  }
  return g;
}

// Pays du Fer — 3 massive snow-capped peaks w/ dripping icicle teeth
function makeIronCountry(cx, cy, clipPoly){
  const g = new THREE.Group();
  const cz = -cy;
  clipPoly = clipPoly || POLY_MAIN;

  const rockM    = new THREE.MeshStandardMaterial({color:0x4e4e58, roughness:1, flatShading:true});
  const rockD    = new THREE.MeshStandardMaterial({color:0x3a3a44, roughness:1, flatShading:true});
  const snowM    = new THREE.MeshStandardMaterial({color:0xf8f4e6, roughness:0.95, emissive:0xfff8e8, emissiveIntensity:0.06});
  const snowDimM = new THREE.MeshStandardMaterial({color:0xe2dec8, roughness:1});
  const iceM     = new THREE.MeshStandardMaterial({color:0xeef1f0, roughness:0.55, metalness:0.18, emissive:0xc8d8da, emissiveIntensity:0.12});
  const ridgeM   = new THREE.MeshStandardMaterial({color:0x6c6c74, roughness:1, flatShading:true});
  const ridgeSnowM = new THREE.MeshStandardMaterial({color:0xefe9d6, roughness:1, flatShading:true});

  // Ground snow patch (clipped to land so it never spills onto the sea)
  const ground = makeLandDisc(cx, cz, 6.2, clipPoly,
    new THREE.MeshStandardMaterial({color:0xefe9d6, roughness:1, emissive:0xfffaf0, emissiveIntensity:0.08}));
  ground.position.set(cx, 1.221, cz);
  g.add(ground);

  // Three iconic peaks (left, center taller, right)
  const peaks = [
    {dx:-3.0, dz: 0.2, h: 6.0, r: 1.7},
    {dx: 0.0, dz:-0.2, h: 7.5, r: 2.0},
    {dx: 3.0, dz: 0.4, h: 5.6, r: 1.6},
  ];

  peaks.forEach(p=>{
    // rocky body — cone for elevation
    const body = new THREE.Mesh(new THREE.ConeGeometry(p.r, p.h, 10), rockM);
    body.position.set(cx+p.dx, 1.2+p.h/2, cz+p.dz);
    g.add(body);
    // rounded boulder top
    const cap = new THREE.Mesh(new THREE.SphereGeometry(p.r*0.85, 18, 12), rockD);
    cap.position.set(cx+p.dx, 1.2+p.h-p.r*0.15, cz+p.dz);
    cap.scale.set(1.1, 1.05, 1.05);
    g.add(cap);
    // snow cap — flattened wider hemisphere on top
    const cy2 = 1.2+p.h-p.r*0.08;
    const sCap = new THREE.Mesh(new THREE.SphereGeometry(p.r*1.05, 22, 14, 0, Math.PI*2, 0, Math.PI*0.62), snowM);
    sCap.position.set(cx+p.dx, cy2, cz+p.dz);
    sCap.scale.set(1.12, 0.95, 1.08);
    g.add(sCap);
    // secondary smaller snow lump for layered look
    const sCap2 = new THREE.Mesh(new THREE.SphereGeometry(p.r*0.7, 16, 10, 0, Math.PI*2, 0, Math.PI/2), snowM);
    sCap2.position.set(cx+p.dx, cy2+p.r*0.3, cz+p.dz);
    sCap2.scale.set(1.0, 0.7, 1.0);
    g.add(sCap2);

    // Icicle teeth — primary ring (long, dripping)
    const teeth = 16;
    for(let i=0;i<teeth;i++){
      const a = (i/teeth)*Math.PI*2 + (Math.random()-0.5)*0.06;
      const len = 0.7 + Math.random()*1.1;
      const r = 0.07 + Math.random()*0.06;
      const ice = new THREE.Mesh(new THREE.ConeGeometry(r, len, 6), iceM);
      const baseY = cy2 + p.r*0.04;
      ice.position.set(
        cx+p.dx + Math.cos(a)*p.r*1.05,
        baseY - len/2,
        cz+p.dz + Math.sin(a)*p.r*1.05
      );
      ice.rotation.x = Math.PI;
      // slight outward lean
      ice.rotation.z = -Math.cos(a)*0.12;
      ice.rotation.x += Math.sin(a)*0.06;
      g.add(ice);
    }
    // Secondary smaller teeth ring (interspersed)
    const teeth2 = 22;
    for(let i=0;i<teeth2;i++){
      const a = (i/teeth2)*Math.PI*2 + Math.PI/teeth2;
      const len = 0.35 + Math.random()*0.6;
      const ice = new THREE.Mesh(new THREE.ConeGeometry(0.05, len, 5), iceM);
      const baseY = cy2 - p.r*0.18;
      ice.position.set(
        cx+p.dx + Math.cos(a)*p.r*0.92,
        baseY - len/2,
        cz+p.dz + Math.sin(a)*p.r*0.92
      );
      ice.rotation.x = Math.PI;
      g.add(ice);
    }
    // Hanging snow blobs (rounder shapes at edge, between teeth)
    const blobs = 6;
    for(let i=0;i<blobs;i++){
      const a = (i/blobs)*Math.PI*2 + Math.random()*0.3;
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.22+Math.random()*0.12, 10, 8), snowDimM);
      blob.position.set(
        cx+p.dx + Math.cos(a)*p.r*1.0,
        cy2 - 0.15 - Math.random()*0.25,
        cz+p.dz + Math.sin(a)*p.r*1.0
      );
      blob.scale.set(1.1, 0.7, 1.1);
      g.add(blob);
    }
  });

  // Foreground jagged snowy ridges (south arc, in front)
  for(let i=0;i<14;i++){
    const a = Math.PI*0.7 + (i/13)*Math.PI*0.6;  // front semicircle (south)
    const dist = 4.5 + Math.random()*2.5;
    const x = cx + Math.cos(a)*dist;
    const z = cz + Math.sin(a)*dist;
    const h = 1.0 + Math.random()*1.4;
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.5+Math.random()*0.3, h, 4), ridgeM);
    ridge.position.set(x, 1.2+h/2, z);
    ridge.rotation.y = Math.random()*Math.PI;
    g.add(ridge);
    // snow cap
    const sc = new THREE.Mesh(new THREE.ConeGeometry(0.4+Math.random()*0.18, h*0.45, 4), ridgeSnowM);
    sc.position.set(x, 1.2+h*0.85, z);
    sc.rotation.y = ridge.rotation.y;
    g.add(sc);
  }

  // Snow drift mounds scattered around base
  for(let i=0;i<14;i++){
    const a = Math.random()*Math.PI*2;
    const r = 3 + Math.random()*5;
    const drift = new THREE.Mesh(
      new THREE.SphereGeometry(0.55+Math.random()*0.45, 10, 7, 0, Math.PI*2, 0, Math.PI/2),
      snowM
    );
    drift.position.set(cx + Math.cos(a)*r, 1.22, cz + Math.sin(a)*r);
    drift.scale.y = 0.35;
    g.add(drift);
  }

  // local snowflake puffs (4 small high clouds above for snowfall hint)
  const flakeM = new THREE.MeshStandardMaterial({color:0xfafaf0, roughness:1, transparent:true, opacity:0.7});
  for(let i=0;i<6;i++){
    const a = (i/6)*Math.PI*2;
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6+Math.random()*0.3, 1), flakeM);
    c.position.set(cx+Math.cos(a)*4, 9+Math.random()*2, cz+Math.sin(a)*4);
    c.scale.set(1.2, 0.5, 1.0);
    g.add(c);
  }

  return g;
}

// place biomes
scene.add(makeDesert(-28, -15));        // Suna
scene.add(makeRocks(-40, 14, 16));      // Iwa
scene.add(makeIronCountry(-4, 22));     // Pays du Fer — 3 snow peaks (northern mainland)
// makeMist removed — shader mist planes handle Kiri fog
// makeStorm at Kumo removed — new village includes jagged peaks
scene.add(makeValleyEnd(11, 11));       // Valley of End
scene.add(makeWaveTown(-2, -19));       // Pays des Vagues — coastal village
scene.add(makeNarutoBridge(2, -22, 10, -28)); // Great Naruto Bridge → S_ISLAND

/* ---------- ambient terrain fillers — fill empty territory ---------- */

// Yugakure (hot springs) — north Fire country between Konoha and Iron
scene.add(makeHotSprings(8, 17));

// Tea/Bamboo forest — Earth/Wind border SW
scene.add(makeBambooForest(-42, -4));
// Vast eastern bamboo canopy from the illustrated atlas
scene.add(makeBambooForest(82, 9));

// Mt Myōboku landscape — south Fire (Naruto's sennin training)
scene.add(makeMyobokuLandscape(-12, -16));

// Mountain graveyard (山岳の墓場) — north between Iron and Earth
scene.add(makeMountainGraveyard(-20, 22));
}
