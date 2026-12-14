/* The regional landmarks: the desert, Iwa rocks, the Land of Iron, the Valley of the End, the Land of Waves, the Naruto Bridge, bamboo and the graveyard. */
import * as THREE from 'three';
import { place } from '../places/kit.js';
import { buildWaveVillage, buildGreatBridge } from '../places/seaside.js';
import { ROCK, mountain, boulder, rocks } from '../environment/shapes.js';
import { rng } from '../konoha/paint.js';
import { ground } from '../environment/ground.js';

export function buildTerrainLandmarks({ stage }) {
const {
  scene,
} = stage;


/* ---------- biomes ---------- */

// Desert (Suna)
function makeDesert(cx, cy){
  const g = new THREE.Group();
  // dunes
  const duneMat = new THREE.MeshStandardMaterial({color:0xeac47e, roughness:1});
  for(let i=0;i<10;i++){
    const r = 1.5+Math.random()*1.6;
    const dune = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 8, 0, Math.PI*2, 0, Math.PI/2), duneMat);
    dune.position.set(cx + (Math.random()-0.5)*22, 0, -cy + (Math.random()-0.5)*16);
    dune.position.y = ground.heightAt(dune.position.x, dune.position.z) - 0.1;
    dune.scale.y = 0.28;
    if(Math.hypot(dune.position.x+32, dune.position.z-15) > 9.4 + r) g.add(dune);   // not through Suna
  }
  // cacti
  const cactMat = new THREE.MeshStandardMaterial({color:0x6e985a, roughness:0.9});
  for(let i=0;i<6;i++){
    const cx2 = cx + (Math.random()-0.5)*18;
    const cz2 = -cy + (Math.random()-0.5)*12;
    if(Math.hypot(cx2+32, cz2-15) < 9.4) continue;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.3, 6), cactMat);
    const foot = ground.heightAt(cx2, cz2);
    body.position.set(cx2, foot+0.62, cz2);
    g.add(body);
    if(Math.random()>0.5){
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.55, 6), cactMat);
      arm.position.set(cx2+0.28, foot+0.72, cz2);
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
  pond.position.set(cx+9, ground.heightAt(cx+9, -cy+5)+0.12, -cy+5);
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
  const r = rng(517);
  const pieces = [];
  for(let i=0;i<n;i++){
    const s = 0.45+r()*1.1;
    const x = cx + (r()-0.5)*16, z = -cy + (r()-0.5)*10;
    if(Math.hypot(x+36, z+14) > 7.6) pieces.push(boulder(x, ground.heightAt(x, z)+s*0.35, z, s, r()*40, ROCK.stone));   // not inside Iwa
  }
  rocks(g, pieces, 'Earth country boulders');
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
    const foot = ground.heightAt(x, z) - 0.05;
    d.position.set(x, foot+h/2, z);
    d.scale.set(1, h, 1);
    d.rotation.set(0, 0, 0);
    d.updateMatrix();
    stalkInst.setMatrixAt(i, d.matrix);
    // vary color per instance
    stalkInst.setColorAt(i, new THREE.Color(i%2 ? 0x8aab5e : 0x6a9a4a));
    stalkData.push({x, z, h, foot});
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
      d.position.set(sd.x+Math.cos(la)*0.1, sd.foot+sd.h - l*0.35, sd.z+Math.sin(la)*0.1);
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

// Mountain graveyard — broken sliced peaks
function makeMountainGraveyard(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const r = rng(733);
  const pieces = [];
  for(let i=0;i<10;i++){
    const a = (i/10)*Math.PI*2, reach = 1.5 + r()*2.5;
    const x = cx + Math.cos(a)*reach, z = cz + Math.sin(a)*reach;
    pieces.push(mountain(x, ground.heightAt(x, z)-0.4, z, { radius:0.75+r()*0.45, height:2.2+r()*2.2, seed:r()*40, palette:ROCK.volcanic, sides:9, levels:4, crown:0.22+r()*0.2 }));
    for(let j=0;j<2;j++){
      const bx = x + (r()-0.5)*1.5, bz = z + (r()-0.5)*1.5;
      pieces.push(boulder(bx, ground.heightAt(bx, bz)+0.15, bz, 0.28+r()*0.2, r()*40, ROCK.volcanic));
    }
  }
  rocks(g, pieces, 'Mountain graveyard');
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

// Pays du Fer — 3 massive snow-capped peaks w/ dripping icicle teeth
function makeIronCountry(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const r = rng(911);
  const pieces = [];
  const peak = (x, z, radius, height, sides, levels) => pieces.push(
    mountain(x, ground.heightAt(x, z)-0.5, z, { radius, height, seed:r()*40, palette:ROCK.iron, sides, levels }));
  // Three iconic peaks (left, center taller, right), then the ridges before them.
  peak(cx-3.0, cz+0.2, 2.5, 6.2, 18, 9);
  peak(cx, cz-0.2, 3.0, 8.0, 20, 10);
  peak(cx+3.0, cz+0.4, 2.3, 5.8, 18, 9);
  for(let i=0;i<14;i++){
    const a = Math.PI*0.7 + (i/13)*Math.PI*0.6;
    const reach = 4.5 + r()*2.5;
    peak(cx + Math.cos(a)*reach, cz + Math.sin(a)*reach, 0.75+r()*0.4, 1.2+r()*1.5, 9, 5);
  }
  rocks(g, pieces, 'Land of Iron peaks');
  return g;
}

// place biomes
scene.add(makeDesert(-28, -15));        // Suna
scene.add(makeRocks(-40, 14, 16));      // Iwa
scene.add(makeIronCountry(-4, 24.6));     // Pays du Fer — 3 snow peaks (northern mainland)
// makeMist removed — shader mist planes handle Kiri fog
// makeStorm at Kumo removed — new village includes jagged peaks
scene.add(makeValleyEnd(11, 11));       // Valley of End
buildWaveVillage(place(scene, 'Land of Waves', -2, 19), place(scene, 'Land of Waves harbour', -2, 19));
buildGreatBridge(place(scene, 'Great Naruto Bridge', 0, 0, 0), [2, 22], [10, 28]);

/* ---------- ambient terrain fillers — fill empty territory ---------- */

// Tea/Bamboo forest — Earth/Wind border SW
scene.add(makeBambooForest(-42, -4));
// Vast eastern bamboo canopy from the illustrated atlas
scene.add(makeBambooForest(82, 9));

// Mountain graveyard (山岳の墓場) — north between Iron and Earth
scene.add(makeMountainGraveyard(-20, 22));
}
