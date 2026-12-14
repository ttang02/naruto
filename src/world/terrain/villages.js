/* The four other hidden villages: Suna, Iwa, Kumo and Kiri. */
import * as THREE from 'three';
import { POLY_MAIN } from '../../data/world.js';

export function buildTerrainVillages({ stage, land }) {
const {
  scene,
} = stage;
const {
  makeLandDisc,
} = land;


// Sunagakure — canon: canyon-enclosed village, cylinder-dome adobe buildings, concentric organic layout
function makeSunaVillage(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const R = 7.5;
  const cliffM1 = new THREE.MeshStandardMaterial({color:0xb89060, roughness:1, flatShading:true});
  const cliffM2 = new THREE.MeshStandardMaterial({color:0x8e6a3c, roughness:1, flatShading:true});
  const cliffM3 = new THREE.MeshStandardMaterial({color:0xc89868, roughness:1, flatShading:true});

  // Tall continuous cliff walls (arc with single south entrance)
  for(let i=0;i<72;i++){
    const a = (i/72)*Math.PI*2;
    if(a > Math.PI*0.87 && a < Math.PI*1.13) continue; // south entrance gap
    const wobble = Math.sin(i*0.45)*0.2;
    const r = R + wobble;
    const h = 3.6 + Math.sin(i*0.6)*0.4 + Math.random()*0.4;
    // wall block
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.85, h, 0.85), [cliffM1, cliffM2, cliffM3][i%3]);
    seg.position.set(cx + Math.cos(a)*r, 1.2+h/2, cz + Math.sin(a)*r);
    seg.rotation.y = -a + Math.PI/2;
    g.add(seg);
    // jagged top peak (occasional)
    if(i%3===0){
      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.55+Math.random()*0.25, 1.0+Math.random()*0.4, 5), cliffM2);
      peak.position.set(cx + Math.cos(a)*r, 1.2+h+0.5, cz + Math.sin(a)*r);
      peak.rotation.y = Math.random()*Math.PI;
      g.add(peak);
    }
  }
  // entrance gate posts
  [Math.PI*0.87, Math.PI*1.13].forEach(a=>{
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.6, 0.9), cliffM1);
    post.position.set(cx + Math.cos(a)*R, 1.2+2.3, cz + Math.sin(a)*R);
    post.rotation.y = -a + Math.PI/2;
    g.add(post);
  });

  // Sand floor inside crater (clipped to land coastline)
  const floor = makeLandDisc(cx, cz, R-0.4, POLY_MAIN,
    new THREE.MeshStandardMaterial({color:0xd4b078, roughness:1}));
  floor.position.set(cx, 1.22, cz);
  g.add(floor);

  // Adobe cylinder-dome buildings — concentric organic rings (canon)
  const bldA = new THREE.MeshStandardMaterial({color:0xc8a878, roughness:0.95});
  const bldB = new THREE.MeshStandardMaterial({color:0xb88858, roughness:0.95});
  const bldC = new THREE.MeshStandardMaterial({color:0xa87848, roughness:0.95});
  const bldD = new THREE.MeshStandardMaterial({color:0xd4b888, roughness:0.95});
  const windowM = new THREE.MeshStandardMaterial({color:0x4a3520, roughness:1});

  const bldPalette = [bldA, bldB, bldC, bldD];
  let placedCount = 0;
  for(let ring=1; ring<=5; ring++){
    const ringR = ring * 1.1;
    if(ringR > R-1.6) continue;
    const count = 5 + ring*5;
    for(let i=0; i<count; i++){
      const a = (i/count)*Math.PI*2 + (Math.random()-0.5)*0.4;
      const rr = ringR + (Math.random()-0.5)*0.7;
      if(rr < 0.9 || rr > R-1.6) continue;
      const dx = Math.cos(a)*rr;
      const dz = Math.sin(a)*rr;

      const h = 0.55 + Math.random()*0.7;
      const r = 0.24 + Math.random()*0.18;
      const mat = bldPalette[Math.floor(Math.random()*4)];

      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), mat);
      body.position.set(cx+dx, 1.2+h/2, cz+dz);
      g.add(body);
      // rounded dome top (signature Suna shape)
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r*1.02, 12, 8, 0, Math.PI*2, 0, Math.PI/2), mat);
      dome.position.set(cx+dx, 1.2+h, cz+dz);
      g.add(dome);
      // dark window slit
      if(Math.random()>0.35){
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, r*2.0), windowM);
        slit.position.set(cx+dx, 1.2+h*0.6, cz+dz);
        slit.rotation.y = a;
        g.add(slit);
      }
      placedCount++;
    }
  }

  // Central Kazekage tower (canon: cylindrical, tall, with 風 plate, rounded dome)
  const kazeM = new THREE.MeshStandardMaterial({color:0xb88450, roughness:0.9});
  const kazeM2 = new THREE.MeshStandardMaterial({color:0xa07040, roughness:0.9});
  const kazeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 0.5, 18), kazeM2);
  kazeBase.position.set(cx, 1.45, cz);
  g.add(kazeBase);
  const kazeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 2.6, 18), kazeM);
  kazeBody.position.set(cx, 3.0, cz);
  g.add(kazeBody);
  const kazeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.83, 0.83, 0.12, 18), kazeM2);
  kazeBand.position.set(cx, 2.8, cz);
  g.add(kazeBand);
  const kazeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.7, 18), kazeM2);
  kazeTop.position.set(cx, 4.65, cz);
  g.add(kazeTop);
  const kazeDome = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 12, 0, Math.PI*2, 0, Math.PI/2), kazeM);
  kazeDome.position.set(cx, 5.0, cz);
  g.add(kazeDome);
  // 風 kanji plate
  const windPlate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.05), new THREE.MeshStandardMaterial({color:0xefe5cf, roughness:0.8}));
  windPlate.position.set(cx, 3.3, cz+0.78);
  g.add(windPlate);
  const windKanji = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.04), new THREE.MeshStandardMaterial({color:0x6a4828, roughness:0.7}));
  windKanji.position.set(cx, 3.3, cz+0.81);
  g.add(windKanji);

  // Raised radial walkways visible in the anime's canyon panoramas.
  const walkM = new THREE.MeshStandardMaterial({color:0x805b35, roughness:0.95});
  const supportM = new THREE.MeshStandardMaterial({color:0x65462d, roughness:1});
  for(let i=0;i<8;i++){
    const a=(i/8)*Math.PI*2;
    const len=3.8;
    const walk = new THREE.Mesh(new THREE.BoxGeometry(len,0.12,0.24),walkM);
    walk.position.set(cx+Math.cos(a)*len/2,1.66,cz+Math.sin(a)*len/2);
    walk.rotation.y=-a; g.add(walk);
    for(const rr of [1.1,3.2]){
      const post=new THREE.Mesh(new THREE.CylinderGeometry(0.045,0.065,0.44,6),supportM);
      post.position.set(cx+Math.cos(a)*rr,1.42,cz+Math.sin(a)*rr); g.add(post);
    }
  }

  // Sand drifts scattered
  for(let i=0;i<14;i++){
    const a = Math.random()*Math.PI*2;
    const r = R*0.45 + Math.random()*(R*0.35);
    const drift = new THREE.Mesh(
      new THREE.SphereGeometry(0.45+Math.random()*0.3, 10, 6, 0, Math.PI*2, 0, Math.PI/2),
      new THREE.MeshStandardMaterial({color:0xcfa770, roughness:1})
    );
    drift.position.set(cx + Math.cos(a)*r, 1.22, cz + Math.sin(a)*r);
    drift.scale.y = 0.3;
    g.add(drift);
  }
  return g;
}

// Iwagakure — clustered cone-towers in jagged mountain range w/ cables
function makeIwaVillage(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const stoneL = new THREE.MeshStandardMaterial({color:0xb8b0a0, roughness:1, flatShading:true});
  const stoneM = new THREE.MeshStandardMaterial({color:0x97958f, roughness:1, flatShading:true});
  const stoneD = new THREE.MeshStandardMaterial({color:0x686c69, roughness:1, flatShading:true});
  const roofM  = new THREE.MeshStandardMaterial({color:0x4f5351, roughness:0.95, flatShading:true});
  const accent = new THREE.MeshStandardMaterial({color:0x8a3030, roughness:0.85});
  const cableM = new THREE.MeshStandardMaterial({color:0x404040, roughness:0.7});

  // Background jagged peaks (north semicircle, taller than buildings)
  for(let i=0;i<14;i++){
    const a = Math.PI*0.7 + (i/13)*Math.PI*1.6;
    const dist = 5.5 + Math.random()*1.5;
    const h = 5.0 + Math.random()*3.0;
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(1.1+Math.random()*0.5, h, 5),
      i%2 ? stoneM : stoneD
    );
    peak.position.set(cx + Math.cos(a)*dist, 1.2+h/2, cz + Math.sin(a)*dist);
    peak.rotation.y = Math.random()*Math.PI;
    g.add(peak);
  }

  // Iwa's narrow mountain waterfalls, a recurring part of its canonical
  // panorama, descending between the rock towers.
  const fallM = new THREE.MeshStandardMaterial({
    color:0x72b9ca, emissive:0x236b7c, emissiveIntensity:0.35,
    transparent:true, opacity:0.78, roughness:0.38, side:THREE.DoubleSide,
  });
  [-3.8,-0.9,2.9].forEach((dx,i)=>{
    const h=2.6+i*0.55;
    const fall=new THREE.Mesh(new THREE.PlaneGeometry(0.22+i*0.04,h),fallM);
    fall.position.set(cx+dx,1.35+h/2,cz+5.1-(i%2)*0.35); g.add(fall);
    const pool=new THREE.Mesh(new THREE.CircleGeometry(0.38+i*0.08,16),fallM);
    pool.rotation.x=-Math.PI/2; pool.position.set(cx+dx,1.24,cz+5.12-(i%2)*0.35); g.add(pool);
  });

  // central Tsuchikage tower — bulbous body + conical roof + finial
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 1.4, 12), stoneM);
  tBase.position.set(cx, 1.9, cz);
  g.add(tBase);
  const tBody = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.75, 1.4, 12), stoneL);
  tBody.position.set(cx, 3.3, cz);
  g.add(tBody);
  const tRoof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.3, 12), roofM);
  tRoof.position.set(cx, 4.65, cz);
  g.add(tRoof);
  // finial sphere + dot
  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 6), roofM);
  finialBase.position.set(cx, 5.45, cz);
  g.add(finialBase);
  const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), accent);
  finialBall.position.set(cx, 5.7, cz);
  g.add(finialBall);

  // Cluster of cone-towers in 3 rings
  const positions = [];
  for(let ring=0; ring<3; ring++){
    const ringR = 1.4 + ring*1.3;
    const count = 9 + ring*5;
    for(let i=0; i<count; i++){
      const a = (i/count)*Math.PI*2 + Math.random()*0.18;
      const r = ringR + (Math.random()-0.5)*0.7;
      // skip back area where mountains sit
      if(a > Math.PI*0.75 && a < Math.PI*0.95) continue;
      const dx = Math.cos(a)*r;
      const dz = Math.sin(a)*r;
      const h = 1.2 + Math.random()*1.4;
      positions.push([dx, dz, h, a]);
    }
  }
  positions.forEach(([dx,dz,h,a],i)=>{
    // cone-tower body (cylinder tapered)
    const r1 = 0.32, r2 = 0.5;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 8), i%3===0?stoneL : (i%3===1?stoneM:stoneD));
    body.position.set(cx+dx, 1.2+h/2, cz+dz);
    g.add(body);
    // conical roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.55, 8), roofM);
    roof.position.set(cx+dx, 1.2+h+0.27, cz+dz);
    g.add(roof);
    // tiny red roof accent (occasionally)
    if(Math.random()>0.75){
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), accent);
      dot.position.set(cx+dx, 1.2+h+0.6, cz+dz);
      g.add(dot);
    }
    // window slits
    if(h > 1.6){
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.04), roofM);
      slit.position.set(cx+dx + Math.cos(a)*0.32, 1.2+h*0.6, cz+dz + Math.sin(a)*0.32);
      slit.rotation.y = -a;
      g.add(slit);
    }
  });

  // cables from central tower to ~8 surrounding towers
  function cableLine(x1,y1,z1, x2,y2,z2){
    const dx = x2-x1, dy = y2-y1, dz = z2-z1;
    const len = Math.hypot(dx,dy,dz);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 4), cableM);
    c.position.set((x1+x2)/2, (y1+y2)/2, (z1+z2)/2);
    const up = new THREE.Vector3(0,1,0);
    const dir = new THREE.Vector3(dx,dy,dz).normalize();
    c.quaternion.setFromUnitVectors(up, dir);
    g.add(c);
  }
  const cableTargets = positions.filter((_,i)=>i%3===0).slice(0,10);
  cableTargets.forEach(([dx,dz,h])=>{
    cableLine(cx, 4.5, cz, cx+dx, 1.2+h+0.4, cz+dz);
  });
  return g;
}

// Kumogakure — vase-tower atop rock pinnacle, surrounded by jagged peaks + floating tree-platforms
function makeKumoVillage(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const rockL = new THREE.MeshStandardMaterial({color:0xa89478, roughness:1, flatShading:true});
  const rockM = new THREE.MeshStandardMaterial({color:0x8a7660, roughness:1, flatShading:true});
  const rockD = new THREE.MeshStandardMaterial({color:0x6c5848, roughness:1, flatShading:true});
  const blueTower = new THREE.MeshStandardMaterial({color:0x397aa5, roughness:0.65, metalness:0.14, emissive:0x164c70, emissiveIntensity:0.42});
  const blueDark  = new THREE.MeshStandardMaterial({color:0x203f5d, roughness:0.7, metalness:0.2, emissive:0x0d263c, emissiveIntensity:0.2});
  const gold      = new THREE.MeshStandardMaterial({color:0xe0b947, roughness:0.55, metalness:0.42, emissive:0x765718, emissiveIntensity:0.42});
  const finialM   = new THREE.MeshStandardMaterial({color:0xe8c248, roughness:0.4, metalness:0.7, emissive:0x8a6a18, emissiveIntensity:0.45});
  const treeM     = new THREE.MeshStandardMaterial({color:0x3a6a30, roughness:0.85, flatShading:true});
  const cableM    = new THREE.MeshStandardMaterial({color:0x404040, roughness:0.7});

  // Surrounding jagged rock peaks
  const peakSlots = [];
  for(let i=0;i<16;i++){
    const a = (i/16)*Math.PI*2;
    const dist = 4.2 + Math.random()*1.6;
    const h = 5.2 + Math.random()*2.8;
    const x = cx + Math.cos(a)*dist;
    const z = cz + Math.sin(a)*dist;
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(1.0+Math.random()*0.5, h, 5),
      [rockL, rockM, rockD][i%3]
    );
    peak.position.set(x, 1.2+h/2, z);
    peak.rotation.y = Math.random()*Math.PI;
    g.add(peak);
    // chunky boulder base
    if(Math.random()>0.4){
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7+Math.random()*0.3, 0), rockD);
      boulder.position.set(x + (Math.random()-0.5)*0.5, 1.6, z + (Math.random()-0.5)*0.5);
      g.add(boulder);
    }
    peakSlots.push({x, z, top: 1.2+h, h});
  }

  // Central rock pinnacle holding the tower
  const pinnacle = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.6, 6), rockM);
  pinnacle.position.set(cx, 1.2+1.8, cz);
  g.add(pinnacle);
  const pinTop = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.4, 10), rockL);
  pinTop.position.set(cx, 1.2+3.8, cz);
  g.add(pinTop);

  // Vase-shaped Raikage tower built from LatheGeometry
  const baseY = 1.2 + 4.0;
  const profile = [
    [0.40, 0.0],[0.55, 0.4],[0.85, 1.0],[1.10, 1.7],
    [1.35, 2.5],[1.30, 3.3],[1.05, 4.1],[0.80, 4.7],
    [0.60, 5.1],[0.45, 5.4],[0.35, 5.55]
  ];
  const lathePts = profile.map(([r,y]) => new THREE.Vector2(r, y));
  const towerGeo = new THREE.LatheGeometry(lathePts, 36);
  const tower = new THREE.Mesh(towerGeo, blueTower);
  tower.position.set(cx, baseY, cz);
  g.add(tower);

  // helper: radius at y on profile
  function radiusAt(y){
    for(let i=0;i<profile.length-1;i++){
      if(profile[i][1] <= y && profile[i+1][1] >= y){
        const t = (y - profile[i][1])/(profile[i+1][1]-profile[i][1] + 1e-6);
        return profile[i][0] + t*(profile[i+1][0]-profile[i][0]);
      }
    }
    return profile[profile.length-1][0];
  }

  // Gold band rings along vase
  const bandYs = [0.45, 1.35, 2.4, 3.3, 4.3, 5.05];
  bandYs.forEach(y=>{
    const r = radiusAt(y);
    const band = new THREE.Mesh(new THREE.TorusGeometry(r+0.02, 0.045, 6, 36), gold);
    band.position.set(cx, baseY+y, cz);
    band.rotation.x = Math.PI/2;
    g.add(band);
  });

  // Dark vertical stripes around tower (12 ribs)
  for(let i=0;i<12;i++){
    const a = (i/12)*Math.PI*2;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 5.0, 0.05), blueDark);
    // place at average tower radius
    stripe.position.set(cx + Math.cos(a)*1.1, baseY+2.5, cz + Math.sin(a)*1.1);
    stripe.rotation.y = -a;
    g.add(stripe);
  }

  // Vegetation ring around tower base (trees + grass)
  for(let i=0;i<14;i++){
    const a = (i/14)*Math.PI*2;
    const tx = cx + Math.cos(a)*0.75;
    const tz = cz + Math.sin(a)*0.75;
    const tree = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 5), treeM);
    tree.position.set(tx, baseY+0.2, tz);
    g.add(tree);
  }

  // Top ornament — finial structure
  const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.4, 10), blueDark);
  finialBase.position.set(cx, baseY+5.75, cz);
  g.add(finialBase);
  // 4 support struts forming a frame
  for(let i=0;i<4;i++){
    const a = (i/4)*Math.PI*2;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 4), blueDark);
    strut.position.set(cx + Math.cos(a)*0.12, baseY+6.05, cz + Math.sin(a)*0.12);
    strut.rotation.z = Math.cos(a)*0.18;
    strut.rotation.x = -Math.sin(a)*0.18;
    g.add(strut);
  }
  // ornament sphere + crown
  const orn = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), finialM);
  orn.position.set(cx, baseY+6.45, cz);
  g.add(orn);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 10), finialM);
  crown.position.set(cx, baseY+6.75, cz);
  g.add(crown);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), finialM);
  tip.position.set(cx, baseY+6.95, cz);
  g.add(tip);

  // Floating bowl-platforms with tree clusters
  const platforms = [
    [2.7, 0.6, 2.4],[-2.6, 0.5, 1.9],[2.2, 1.2, -2.1],[-2.1, 1.0, -2.5],
    [3.2, 0.4, 0.3],[-3.0, 0.7, 0.4],[0.6, 0.5, 3.2],[-0.4, 0.9, -3.0]
  ];
  platforms.forEach(([dx, dy, dz])=>{
    // upper plate (round)
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.3, 10), rockL);
    top.position.set(cx+dx, 1.2+dy+0.15, cz+dz);
    g.add(top);
    // inverted cone base (rocky)
    const base = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.65, 8), rockM);
    base.position.set(cx+dx, 1.2+dy-0.2, cz+dz);
    base.rotation.x = Math.PI;
    g.add(base);
    // trees on platform
    for(let j=0;j<3;j++){
      const tx = cx+dx + (Math.random()-0.5)*0.5;
      const tz = cz+dz + (Math.random()-0.5)*0.5;
      const tree = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 5), treeM);
      tree.position.set(tx, 1.2+dy+0.55, tz);
      g.add(tree);
    }
  });

  // Cables connecting peaks (suspension wires)
  function cable(x1,y1,z1, x2,y2,z2, thick=0.025){
    const dx = x2-x1, dy = y2-y1, dz = z2-z1;
    const len = Math.hypot(dx,dy,dz);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, len, 4), cableM);
    c.position.set((x1+x2)/2, (y1+y2)/2, (z1+z2)/2);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), new THREE.Vector3(dx,dy,dz).normalize());
    g.add(c);
  }
  // peak-to-peak cables
  for(let i=0;i<peakSlots.length;i++){
    if(Math.random() > 0.55) continue;
    const a = peakSlots[i];
    const b = peakSlots[(i+1) % peakSlots.length];
    cable(a.x, a.top-0.5, a.z, b.x, b.top-0.5, b.z);
  }
  // cables from tower top frame to nearest peaks
  for(let i=0;i<peakSlots.length;i+=4){
    const a = peakSlots[i];
    cable(cx, baseY+6.0, cz, a.x, a.top-0.8, a.z, 0.018);
  }

  // Cloud puffs swirling between peaks
  const cloudM = new THREE.MeshStandardMaterial({color:0xfffaf0, roughness:1, transparent:true, opacity:0.7});
  for(let i=0;i<14;i++){
    const a = (i/14)*Math.PI*2 + Math.random()*0.3;
    const r = 2.8 + Math.random()*1.8;
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95+Math.random()*0.55, 2), cloudM);
    c.position.set(cx + Math.cos(a)*r, 2.4 + Math.random()*1.8, cz + Math.sin(a)*r);
    c.scale.set(1.5, 0.5, 1.2);
    g.add(c);
  }

  return g;
}

// Kirigakure — canon (Shippuden): cylinder buildings w/ rounded domes in heavy mist
function makeKiriVillage(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;

  // Rocky island base
  const baseM = new THREE.MeshStandardMaterial({color:0x6a7280, roughness:1, flatShading:true});
  const baseDarkM = new THREE.MeshStandardMaterial({color:0x4a5260, roughness:1, flatShading:true});
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.9, 0.5, 16), baseM);
  platform.position.set(cx, 1.45, cz);
  g.add(platform);
  // rocky outcrops
  for(let i=0;i<12;i++){
    const a = (i/12)*Math.PI*2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55+Math.random()*0.35, 0), baseDarkM);
    rock.position.set(cx + Math.cos(a)*5.4, 1.55, cz + Math.sin(a)*5.4);
    rock.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
    g.add(rock);
  }

  // Canon Kiri palette — gray, gray-blue, slate
  const wallA = new THREE.MeshStandardMaterial({color:0xa8b0b8, roughness:0.88});
  const wallB = new THREE.MeshStandardMaterial({color:0x8a929c, roughness:0.88});
  const wallC = new THREE.MeshStandardMaterial({color:0xb8c0c8, roughness:0.88});
  const domeA = new THREE.MeshStandardMaterial({color:0x7896aa, roughness:0.82, emissive:0x25485d, emissiveIntensity:0.42});
  const domeB = new THREE.MeshStandardMaterial({color:0x5e7b92, roughness:0.84, emissive:0x1d4056, emissiveIntensity:0.38});
  const trimM = new THREE.MeshStandardMaterial({color:0x697b87, roughness:0.85});
  const accentM = new THREE.MeshStandardMaterial({color:0x8a3030, roughness:0.85});
  const plateM = new THREE.MeshStandardMaterial({color:0xc8d0d8, roughness:0.8});

  // Cylinder-dome buildings, concentric organic placement
  const slots = [];
  // Mizukage tower (central, tallest)
  slots.push({dx:0, dz:0, h:3.6, r:0.85, mizu:true});
  for(let ring=1; ring<=3; ring++){
    const ringR = 1.3 + ring*1.1;
    const count = 6 + ring*4;
    for(let i=0;i<count;i++){
      const a = (i/count)*Math.PI*2 + Math.random()*0.25;
      const rr = ringR + (Math.random()-0.5)*0.6;
      if(rr > 4.5) continue;
      const h = 1.5 + Math.random()*1.5;
      const r = 0.38 + Math.random()*0.22;
      slots.push({dx:Math.cos(a)*rr, dz:Math.sin(a)*rr, h, r, mizu:false});
    }
  }
  slots.forEach(({dx,dz,h,r,mizu},i)=>{
    const wMat = [wallA, wallB, wallC][i%3];
    const dMat = i%2 ? domeA : domeB;
    // body cylinder
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), wMat);
    body.position.set(cx+dx, 1.7+h/2, cz+dz);
    g.add(body);
    // mid trim ring (canon detail)
    if(h>1.5){
      const trim = new THREE.Mesh(new THREE.CylinderGeometry(r+0.05, r+0.05, 0.08, 16), trimM);
      trim.position.set(cx+dx, 1.7+h*0.5, cz+dz);
      g.add(trim);
    }
    // rounded dome top (canon signature)
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r*1.02, 16, 10, 0, Math.PI*2, 0, Math.PI/2), dMat);
    dome.position.set(cx+dx, 1.7+h, cz+dz);
    g.add(dome);
    // Canon Kiri rooftops often carry moss and vegetation in the wet climate.
    if(!mizu && i%3===0){
      const mossM = new THREE.MeshStandardMaterial({color:i%2?0x496e58:0x5a7960,roughness:1,flatShading:true});
      for(let j=0;j<3;j++){
        const moss = new THREE.Mesh(new THREE.IcosahedronGeometry(r*0.22,0),mossM);
        moss.position.set(cx+dx+(j-1)*r*0.28,1.7+h+r*0.36,cz+dz-r*0.08);
        moss.scale.set(1.1,0.45,0.9); g.add(moss);
      }
    }
    // antenna spike (some buildings)
    if(Math.random()>0.55 && !mizu){
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.45, 6), dMat);
      sp.position.set(cx+dx, 1.7+h+r+0.22, cz+dz);
      g.add(sp);
    }
    if(mizu){
      // Mizukage tower extras — taller spike + 水 plate
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.8, 8), accentM);
      spike.position.set(cx+dx, 1.7+h+r+0.4, cz+dz);
      g.add(spike);
      // ring on spike
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 14), accentM);
      ring2.position.set(cx+dx, 1.7+h+r+0.5, cz+dz);
      ring2.rotation.x = Math.PI/2;
      g.add(ring2);
      // 水 plate
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.05), plateM);
      plate.position.set(cx+dx, 1.7+h*0.65, cz+dz+r+0.05);
      g.add(plate);
      const kanji = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.32, 0.04), domeA);
      kanji.position.set(cx+dx, 1.7+h*0.65, cz+dz+r+0.08);
      g.add(kanji);
    }
  });

  // Low translucent mist frames the skyline without hiding the blue towers.
  const mistA = new THREE.MeshStandardMaterial({color:0xeaeef2, roughness:1, transparent:true, opacity:0.2, depthWrite:false});
  const mistB = new THREE.MeshStandardMaterial({color:0xc0c8d0, roughness:1, transparent:true, opacity:0.13, depthWrite:false});
  for(let i=0;i<12;i++){
    const a = Math.random()*Math.PI*2;
    const r = Math.random()*5.5;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95+Math.random()*0.65, 1), Math.random()>0.5?mistA:mistB);
    m.position.set(cx+Math.cos(a)*r, 1.25+Math.random()*1.5, cz+Math.sin(a)*r);
    m.scale.set(1.35+Math.random()*0.45, 0.2+Math.random()*0.12, 1.1+Math.random()*0.35);
    g.add(m);
  }

  return g;
}
const sunaVillage = makeSunaVillage(-32, -15);   // Hidden Sand
const iwaVillage = makeIwaVillage(-36, 14);      // Hidden Stone
const kumoVillage = makeKumoVillage(35, 19);     // Hidden Cloud
const kiriVillage = makeKiriVillage(42, -7);     // Hidden Mist
scene.add(sunaVillage, iwaVillage, kumoVillage, kiriVillage);

// What the parts after this one read from it.
return {
  iwaVillage, kiriVillage, kumoVillage, sunaVillage,
};
}
