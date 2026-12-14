/* Konoha and its close-up detail layer, which only shows when the camera comes near. */
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import * as THREE from 'three';
import { NarutoKonohaPlan } from '../../data/konoha-plan.js';

export function buildTerrainKonoha({ stage }) {
const {
  _fireEmblemTex, scene,
} = stage;


/* ---------- villages (episode-accurate stylizations) ---------- */

// Konohagakure — oval walled city under the Hokage rock, laid out by src/data/konoha-plan.js
function makeKonohaVillage(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const R = 9.0;
  const Rb = R * 0.78; // squash factor → oval
  const wallM = new THREE.MeshStandardMaterial({color:0x8a7c60, roughness:0.95, flatShading:true});
  const wallCapM = new THREE.MeshStandardMaterial({color:0xb8a878, roughness:0.85});
  const groundM = new THREE.MeshStandardMaterial({color:0x9bb978, roughness:1});
  const riverM = new THREE.MeshStandardMaterial({color:0x6b9cb8, roughness:0.5, metalness:0.15, emissive:0x3a5a7a, emissiveIntensity:0.18});
  const towerM = new THREE.MeshStandardMaterial({color:0xefe5cf, roughness:0.85});
  const cliffM = new THREE.MeshStandardMaterial({color:0xc2a061, roughness:1, flatShading:true});
  const cliffDark = new THREE.MeshStandardMaterial({color:0x9c7b46, roughness:1, flatShading:true});

  // inner ground disc (oval) — slightly raised over land
  const groundShape = new THREE.Shape();
  for(let i=0;i<=64;i++){
    const a = (i/64)*Math.PI*2;
    const x = Math.cos(a)*(R-0.4);
    const y = Math.sin(a)*(Rb-0.4);
    if(i===0) groundShape.moveTo(x,y); else groundShape.lineTo(x,y);
  }
  const groundGeo = new THREE.ShapeGeometry(groundShape);
  groundGeo.rotateX(-Math.PI/2);
  const ground = new THREE.Mesh(groundGeo, groundM);
  ground.position.set(cx, 1.21, cz);
  g.add(ground);

  // outer wall — torus squashed oval
  const wallGeo = new THREE.TorusGeometry(R, 0.42, 8, 96);
  const wall = new THREE.Mesh(wallGeo, wallM);
  wall.position.set(cx, 1.7, cz);
  wall.rotation.x = Math.PI/2;
  wall.scale.set(1, Rb/R, 1);
  g.add(wall);
  // wall walkway cap
  const capGeo = new THREE.TorusGeometry(R, 0.12, 4, 96);
  const cap = new THREE.Mesh(capGeo, wallCapM);
  cap.position.set(cx, 2.18, cz);
  cap.rotation.x = Math.PI/2;
  cap.scale.set(1, Rb/R, 1);
  g.add(cap);

  // 4 gates (small towers at cardinal points)
  const gateAngles = [0, Math.PI/2, Math.PI, -Math.PI/2];
  gateAngles.forEach(a=>{
    const gx = Math.cos(a)*R;
    const gz = Math.sin(a)*Rb;
    for(const off of [-0.4, 0.4]){
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 0.25), wallM);
      post.position.set(cx + gx + Math.sin(a)*off, 2.0, cz + gz - Math.cos(a)*off);
      g.add(post);
    }
  });

  /* Everything inside the wall now comes from one plan (src/data/konoha-plan.js):
     streets and the canal, then the landmarks' lots, then houses on what is
     left. The plan is checked in Node; this only gives it a shape. */
  const plan = NarutoKonohaPlan;
  const gy = plan.GROUND_Y;

  // A flat strip from a to b, `half` wide on each side, `lift` above the ground.
  function strip(a, b, half, material, lift, overlap = 0){
    const dx = b[0]-a[0], dz = b[1]-a[1];
    const length = Math.hypot(dx, dz) + overlap*2;
    const geo = new THREE.PlaneGeometry(length, half*2);
    geo.rotateX(-Math.PI/2);
    geo.rotateY(-Math.atan2(dz, dx));
    const m = new THREE.Mesh(geo, material);
    m.position.set(cx + (a[0]+b[0])/2, gy + lift, cz + (a[1]+b[1])/2);
    m.receiveShadow = true;
    g.add(m);
    return m;
  }

  // The plaza the avenue and the cross street open onto.
  const pavedM = new THREE.MeshStandardMaterial({color:0xd3c29a, roughness:1});
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(2.05, 40), pavedM);
  plaza.rotation.x = -Math.PI/2; plaza.position.set(cx, gy + 0.0135, cz); g.add(plaza);

  // Streets: the avenue is paved and sits a hair above the dirt lanes it
  // crosses, so the two never fight for the same pixels.
  const laneM = new THREE.MeshStandardMaterial({color:0xb59c74, roughness:1});
  plan.STREETS.forEach(street=>{
    const avenue = street.kind === 'avenue';
    for(let i=0;i<street.points.length-1;i++){
      strip(street.points[i], street.points[i+1], street.half, avenue ? pavedM : laneM, avenue ? 0.02 : 0.017, street.half*0.5);
    }
  });

  // The canal: stone banks under a strip of water.
  const bankM = new THREE.MeshStandardMaterial({color:0x8c8573, roughness:1, flatShading:true});
  for(let i=0;i<plan.CANAL.points.length-1;i++){
    const a = plan.CANAL.points[i], b = plan.CANAL.points[i+1];
    strip(a, b, plan.CANAL.half + 0.08, bankM, 0.021, 0.05);
    strip(a, b, plan.CANAL.half, riverM, 0.024, 0.05);
  }

  // Timber footbridges where a lane crosses the canal. The avenue's crossing
  // is the vermilion bridge in reference-world-design.js.
  const plankM = new THREE.MeshStandardMaterial({color:0x7a5a3a, roughness:0.9, flatShading:true});
  const seenBridge = new Set();
  plan.bridges().forEach(bridge=>{
    const key = `${bridge.x.toFixed(2)},${bridge.z.toFixed(2)}`;
    if(bridge.kind === 'avenue' || seenBridge.has(key)) return;
    seenBridge.add(key);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(plan.CANAL.half*2 + 0.34, 0.05, bridge.half*2 + 0.06), plankM);
    deck.position.set(cx + bridge.x, gy + 0.06, cz + bridge.z);
    // The deck's long side follows the lane, across the water.
    deck.rotation.y = -bridge.angle;
    g.add(deck);
  });

  /* Houses: one instanced mesh per material, so every house in the village
     costs eight draw calls in all. Walls come in two plasters; roofs are hipped
     tile, hipped umber, gabled slate, gabled tile, or flat with a round water
     tank — the skyline Konoha is recognised by. */
  const houses = plan.planHouses();

  function gableGeometry(){
    // A unit prism: 1 × 1 base at y = −0.5, ridge along x at y = +0.5.
    const p = [
      [-0.5,-0.5,-0.5],[0.5,-0.5,-0.5],[0.5,0.5,0],
      [-0.5,-0.5,-0.5],[0.5,0.5,0],[-0.5,0.5,0],
      [-0.5,-0.5,0.5],[0.5,0.5,0],[0.5,-0.5,0.5],
      [-0.5,-0.5,0.5],[-0.5,0.5,0],[0.5,0.5,0],
      [-0.5,-0.5,-0.5],[-0.5,0.5,0],[-0.5,-0.5,0.5],
      [0.5,-0.5,-0.5],[0.5,-0.5,0.5],[0.5,0.5,0],
    ];
    // Wind every face outward rather than trusting the table above.
    const out = [];
    const inside = new THREE.Vector3(0,-0.2,0);
    for(let i=0;i<p.length;i+=3){
      let [a,b,c] = [p[i],p[i+1],p[i+2]].map(v=>new THREE.Vector3(...v));
      const n = new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a));
      const centroid = a.clone().add(b).add(c).divideScalar(3);
      if(n.dot(centroid.sub(inside)) < 0) [b,c] = [c,b];
      out.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    geo.computeVertexNormals();
    return geo;
  }

  const hipGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4);
  hipGeo.rotateY(Math.PI/4);
  const gableGeo = gableGeometry();
  const roofShapes = {
    'hip-tile': [hipGeo, new THREE.MeshStandardMaterial({color:0xb24c31, roughness:0.85, flatShading:true})],
    'hip-umber': [hipGeo, new THREE.MeshStandardMaterial({color:0x7d5439, roughness:0.85, flatShading:true})],
    'gable-slate': [gableGeo, new THREE.MeshStandardMaterial({color:0x5a7c90, roughness:0.8, flatShading:true})],
    'gable-tile': [gableGeo, new THREE.MeshStandardMaterial({color:0xa9442c, roughness:0.85, flatShading:true})],
  };
  const wallMaterials = [
    new THREE.MeshStandardMaterial({color:0xe7dabb, roughness:0.88}),
    new THREE.MeshStandardMaterial({color:0xd9c096, roughness:0.88}),
  ];
  const slabM = new THREE.MeshStandardMaterial({color:0xc4b89e, roughness:0.92});
  const tankM = new THREE.MeshStandardMaterial({color:0xaebfba, roughness:0.7});
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const tankGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);

  const buckets = new Map();
  function bucket(key, geometry, material){
    if(!buckets.has(key)) buckets.set(key, {geometry, material, matrices:[]});
    return buckets.get(key).matrices;
  }
  const dm = new THREE.Object3D();
  function push(list, x, y, z, rot, sx, sy, sz){
    dm.position.set(x, y, z); dm.rotation.set(0, rot, 0); dm.scale.set(sx, sy, sz);
    dm.updateMatrix(); list.push(dm.matrix.clone());
  }

  houses.forEach((house, index)=>{
    const x = cx + house.x, z = cz + house.z;
    const plaster = index%3===0 ? 1 : 0;
    push(bucket(`wall-${plaster}`, unitBox, wallMaterials[plaster]), x, gy + house.h/2, z, house.rot, house.w, house.h, house.d);
    if(house.roof === 'flat'){
      push(bucket('slab', unitBox, slabM), x, gy + house.h + 0.03, z, house.rot, house.w*1.05, 0.06, house.d*1.05);
      if(house.tank){
        // On the roof, toward one corner, in the house's own frame.
        const c = Math.cos(house.rot), s = Math.sin(house.rot);
        const lx = house.w*0.2, lz = house.d*0.14;
        push(bucket('tank', tankGeo, tankM), x + lx*c + lz*s, gy + house.h + 0.15, z - lx*s + lz*c, 0, 0.19, 0.18, 0.19);
      }
      return;
    }
    const gable = house.roof.startsWith('gable');
    const rh = gable ? 0.2 + house.d*0.18 : 0.18 + house.w*0.16;
    const [geometry, material] = roofShapes[house.roof];
    push(bucket(house.roof, geometry, material), x, gy + house.h + rh/2, z, house.rot, house.w*1.12, rh, house.d*(gable?1.16:1.12));
  });

  buckets.forEach((entry, key)=>{
    const mesh = new THREE.InstancedMesh(entry.geometry, entry.material, entry.matrices.length);
    entry.matrices.forEach((matrix, i)=>mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.name = `Konoha houses - ${key}`;
    g.add(mesh);
  });

  // Canon skyline accents — the round civic buildings with blue and green
  // domes, on the corner lots the plan keeps for them.
  const canonTowerM = new THREE.MeshStandardMaterial({color:0xd9cfad, roughness:0.86});
  const canonBlueM = new THREE.MeshStandardMaterial({color:0x416f86, roughness:0.78, emissive:0x132f3c, emissiveIntensity:0.12});
  const canonGreenM = new THREE.MeshStandardMaterial({color:0x5f7650, roughness:0.84});
  plan.CIVIC.forEach((civic, i)=>{
    const h = 0.78 + (i%3)*0.2;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(civic.r*0.82, civic.r*0.95, h, 12), canonTowerM);
    body.position.set(cx + civic.x, gy + h/2, cz + civic.z); g.add(body);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(civic.r, 14, 7, 0, Math.PI*2, 0, Math.PI/2), civic.dome === 'green' ? canonGreenM : canonBlueM);
    dome.position.set(cx + civic.x, gy + h, cz + civic.z); g.add(dome);
  });

  // Hokage residence — red drum tower with white dome + 火 emblem (anime-accurate)
  const redM = new THREE.MeshStandardMaterial({color:0xc0392b, roughness:0.7});
  const redDarkM = new THREE.MeshStandardMaterial({color:0x9c2b20, roughness:0.75});
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.6, 24), redDarkM);
  tBase.position.set(cx, 1.5, cz); g.add(tBase);
  const tBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 2.1, 24), redM);
  tBody.position.set(cx, 2.85, cz); g.add(tBody);
  // tan trim band near the top
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.17, 1.17, 0.28, 24), towerM);
  band.position.set(cx, 3.7, cz); g.add(band);
  // white domed roof + finial
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 12, 0, Math.PI*2, 0, Math.PI*0.5),
    new THREE.MeshStandardMaterial({color:0xeef0ee, roughness:0.6}));
  dome.position.set(cx, 3.95, cz); g.add(dome);
  // blue meridian ribs on the dome
  for(let i=0;i<6;i++){
    const a = (i/6)*Math.PI;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.035, 6, 20, Math.PI),
      new THREE.MeshStandardMaterial({color:0x3a6ea5, roughness:0.6}));
    rib.position.set(cx, 3.95, cz); rib.rotation.set(0, a, 0);
    g.add(rib);
  }
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), redDarkM);
  finial.position.set(cx, 4.78, cz); g.add(finial);
  // 火 emblem disc on the front of the drum
  const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28),
    new THREE.MeshBasicMaterial({map:_fireEmblemTex(), transparent:true}));
  emblem.position.set(cx, 2.95, cz + 1.27); g.add(emblem);

  // Hokage rock — natural irregular cliff/mountain (not a flat wall)
  const cliffW = 14, cliffH = 4.4;
  const baseZ = cz - Rb - 0.3;
  // rounded mountain bulk rising behind the carved face
  for(let i=0;i<5;i++){
    const mound = new THREE.Mesh(new THREE.SphereGeometry(2.5+Math.random()*0.9, 10, 8), cliffDark);
    mound.position.set(cx - 4 + i*2, 1.2 + 1.1 + Math.random()*0.7, baseZ - 1.7 - Math.random()*0.9);
    mound.scale.set(1, 0.9, 1.1);
    g.add(mound);
  }
  // recessed planar rock band the faces are carved into
  const facePanel = new THREE.Mesh(new THREE.BoxGeometry(cliffW-2, cliffH, 1.0), cliffM);
  facePanel.position.set(cx, 1.2 + cliffH/2, baseZ);
  g.add(facePanel);
  // ragged rock columns — break the straight silhouette; tall on flanks, low rubble across base
  for(let i=0;i<16;i++){
    const x = cx - cliffW/2 + (i/15)*cliffW;
    const inFaceZone = Math.abs(x - cx) <= 3.4;
    const h = inFaceZone ? cliffH*(0.28+Math.random()*0.18) : cliffH*(0.75+Math.random()*0.6);
    const w = 0.6 + Math.random()*0.7;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.0+Math.random()*0.6), Math.random()<0.5?cliffM:cliffDark);
    const y = inFaceZone ? 1.2 + h/2 : 1.2 + h/2 + (Math.random()-0.3)*0.3;
    slab.position.set(x, y, baseZ - 0.15 - Math.random()*0.5);
    slab.rotation.set((Math.random()-0.5)*0.12, (Math.random()-0.5)*0.35, (Math.random()-0.5)*0.12);
    g.add(slab);
  }
  // jagged rocky top ridge
  for(let i=0;i<10;i++){
    const x = cx - cliffW/2 + 0.4 + i*((cliffW-0.8)/9);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.42+Math.random()*0.4, 0.9+Math.random()*0.9, 5), cliffDark);
    peak.position.set(x, 1.2+cliffH+0.1+Math.random()*0.5, baseZ - 0.3 - Math.random()*0.7);
    peak.rotation.y = Math.random()*Math.PI;
    g.add(peak);
  }
  // side buttress rocks flanking the cliff
  for(const s of [-1,1]){
    const butt = new THREE.Mesh(new THREE.ConeGeometry(1.5, cliffH+1.4, 6), cliffM);
    butt.position.set(cx + s*(cliffW/2+0.2), 1.2+(cliffH+1.4)/2-0.7, baseZ-0.5);
    butt.scale.set(1, 1, 1.3); butt.rotation.y = Math.random()*Math.PI;
    g.add(butt);
  }
  // vegetation clinging to the cliff (flanks + crest, keeping the faces clear)
  const folM = new THREE.MeshStandardMaterial({color:0x3f6b39, roughness:0.9, flatShading:true});
  const folM2 = new THREE.MeshStandardMaterial({color:0x547f47, roughness:0.9, flatShading:true});
  for(let i=0;i<12;i++){
    const onTop = Math.random()<0.55;
    const x = onTop ? (cx - cliffW/2 + Math.random()*cliffW)
                    : (cx + (Math.random()<0.5?-1:1)*(cliffW/2 - Math.random()*1.0));
    const y = onTop ? (1.2+cliffH + Math.random()*0.5) : (1.2+0.7 + Math.random()*(cliffH-0.6));
    const z = baseZ + 0.4 + Math.random()*0.5;
    const clump = new THREE.Mesh(new THREE.SphereGeometry(0.3+Math.random()*0.35, 8, 6), Math.random()<0.5?folM:folM2);
    clump.scale.set(1, 0.8, 1); clump.position.set(x, y, z); g.add(clump);
  }
  // === carved Hokage faces — large Mt-Rushmore-style relief in the cliff ===
  const NFACE = 4;
  const faceZ = cz - Rb + 0.7;        // protrude in front of the rock band
  const faceCy = 1.2 + cliffH*0.5;    // vertical center of each face
  const stepX = 3.0;
  for(let i=0;i<NFACE;i++){
    const x = cx - (NFACE-1)*stepX/2 + i*stepX;
    const fg = new THREE.Group();
    fg.position.set(x, faceCy, faceZ);
    // soft recess shadow behind the face (AO) to ground it in the cliff
    const ao = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 12), cliffDark);
    ao.scale.set(0.95, 1.5, 0.22); ao.position.set(0, -0.05, -0.25); fg.add(ao);
    // face mass — wider, tall flattened relief (forehead → chin)
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 16), cliffM);
    face.scale.set(0.96, 1.3, 0.62); fg.add(face);
    const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.8, 10), cliffM);
    jaw.position.set(0, -0.95, 0.1); jaw.scale.set(1, 1, 0.6); fg.add(jaw);
    for(const sx of [-1,1]){ const ch=new THREE.Mesh(new THREE.SphereGeometry(0.34,10,8),cliffM); ch.scale.set(0.8,0.9,0.5); ch.position.set(sx*0.42,-0.25,0.42); fg.add(ch); }
    // deep brow ridge
    const brow = new THREE.Mesh(new THREE.BoxGeometry(1.05,0.18,0.3), cliffDark); brow.position.set(0,0.42,0.6); fg.add(brow);
    // shadowed eye sockets + carved eyeballs
    for(const sx of [-1,1]){
      const sock=new THREE.Mesh(new THREE.SphereGeometry(0.2,12,10),cliffDark); sock.scale.set(1.25,0.85,0.55); sock.position.set(sx*0.34,0.2,0.62); fg.add(sock);
      const eye=new THREE.Mesh(new THREE.SphereGeometry(0.08,8,8),cliffM); eye.position.set(sx*0.34,0.2,0.74); fg.add(eye);
    }
    // long nose ridge + tip
    const nose=new THREE.Mesh(new THREE.BoxGeometry(0.18,0.7,0.3),cliffM); nose.position.set(0,-0.05,0.74); fg.add(nose);
    const noseTip=new THREE.Mesh(new THREE.SphereGeometry(0.13,8,8),cliffM); noseTip.scale.set(1,0.8,1); noseTip.position.set(0,-0.42,0.82); fg.add(noseTip);
    // mouth
    const mouth=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.1,0.12),cliffDark); mouth.position.set(0,-0.62,0.66); fg.add(mouth);
    // distinct hair — 1 Hashirama (long), 2 Tobirama (back spikes), 3 Hiruzen (cap), 4 Minato (bangs)
    if(i===0){
      const top=new THREE.Mesh(new THREE.SphereGeometry(0.95,14,10),cliffDark); top.scale.set(0.95,0.7,0.7); top.position.set(0,0.8,0.05); fg.add(top);
      for(const sx of [-1,1]){ const side=new THREE.Mesh(new THREE.BoxGeometry(0.3,1.6,0.45),cliffDark); side.position.set(sx*0.78,-0.1,0.2); side.rotation.z=sx*0.12; fg.add(side); }
    } else if(i===1){
      const top=new THREE.Mesh(new THREE.SphereGeometry(0.85,14,10),cliffDark); top.scale.set(0.95,0.6,0.7); top.position.set(0,0.82,0.0); fg.add(top);
      for(let s=0;s<3;s++){ const sp=new THREE.Mesh(new THREE.ConeGeometry(0.22,0.7,5),cliffDark); sp.position.set(-0.4+s*0.4,1.05,-0.15); sp.rotation.x=0.5; fg.add(sp); }
    } else if(i===2){
      const cap=new THREE.Mesh(new THREE.SphereGeometry(0.92,16,10,0,Math.PI*2,0,Math.PI*0.55),cliffDark); cap.scale.set(0.95,0.9,0.7); cap.position.set(0,0.55,0.05); fg.add(cap);
    } else {
      const top=new THREE.Mesh(new THREE.SphereGeometry(0.9,14,10),cliffDark); top.scale.set(0.95,0.6,0.7); top.position.set(0,0.78,0.0); fg.add(top);
      for(let s=0;s<5;s++){ const sp=new THREE.Mesh(new THREE.ConeGeometry(0.16,0.6,5),cliffDark); sp.position.set(-0.5+s*0.25,1.05,0.0); sp.rotation.z=(s-2)*0.18; fg.add(sp); }
      for(const sx of [-1,1]){ const bang=new THREE.Mesh(new THREE.BoxGeometry(0.18,0.7,0.3),cliffDark); bang.position.set(sx*0.62,0.25,0.5); bang.rotation.z=sx*0.2; fg.add(bang); }
    }
    g.add(fg);
  }

  return g;
}

const konohaVillage = makeKonohaVillage(-3, 4);    // Hidden Leaf (includes Hokage rock cliff)
scene.add(konohaVillage);

/* ---------- Konoha village detail props (LOD — shown only on close zoom) ---------- */
const konohaDetailPos = new THREE.Vector3(-3, 1.3, -4);
const konohaDetails = new THREE.Group();
konohaDetails.visible = false;
scene.add(konohaDetails);
const konohaDetailLabels = [];

(function buildKonohaDetails(){
  const cx = -3, cz = -4, gy = 1.2;
  const woodM = new THREE.MeshStandardMaterial({color:0x6a4a2e, roughness:0.9});
  const roofRedM = new THREE.MeshStandardMaterial({color:0xb5402c, roughness:0.8, flatShading:true});
  const norenM = new THREE.MeshStandardMaterial({color:0x7a2020, roughness:0.85, side:THREE.DoubleSide});
  const lanternM = new THREE.MeshStandardMaterial({color:0xff9d3a, emissive:0xff9d3a, emissiveIntensity:0.7, roughness:0.6});
  const beigeM = new THREE.MeshStandardMaterial({color:0xdfd0a8, roughness:0.85});
  const acadRoofM = new THREE.MeshStandardMaterial({color:0xa8382a, roughness:0.8, flatShading:true});
  const courtM = new THREE.MeshStandardMaterial({color:0xc9b98a, roughness:1});
  const hospM = new THREE.MeshStandardMaterial({color:0xf4efe4, roughness:0.75});
  const crossM = new THREE.MeshStandardMaterial({color:0xc0392b, roughness:0.7});
  const dirtM2 = new THREE.MeshStandardMaterial({color:0x9c7f56, roughness:1});
  const poleM = new THREE.MeshStandardMaterial({color:0x5a3d22, roughness:0.9});
  // Window bands: a blank box reads as a crate at this scale; a row of glass
  // per storey reads as a building.
  const glassM = new THREE.MeshStandardMaterial({color:0x3f525c, roughness:0.38, metalness:0.1});
  function windowBands(grp, w, d, heights){
    heights.forEach(y=>{
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.15, d + 0.02), glassM);
      band.position.set(0, gy + y, 0); grp.add(band);
    });
  }

  function addLabel(x, y, z, text){
    const el = document.createElement('div');
    el.className = 'vdetail-label';
    el.textContent = text;
    const obj = new CSS2DObject(el);
    obj.position.set(x, y, z);
    obj.visible = false;
    konohaDetails.add(obj);
    konohaDetailLabels.push(obj);
  }

  // --- Ichiraku Ramen — small noodle stand ---
  {
    const lot = NarutoKonohaPlan.landmark('ichiraku');
    const wx = cx + lot.x, wz = cz + lot.z;
    const grp = new THREE.Group();
    grp.name = 'Konoha landmark - Ichiraku';
    // A stall, not a hall: Ichiraku seats eight at its counter.
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 0.6), woodM);
    counter.position.set(0, gy+0.3, 0); grp.add(counter);
    // A sloped board awning, lower toward the cross street it serves.
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.85), roofRedM);
    awning.rotation.x = 0.32;
    awning.position.set(0, gy+1.48, -0.12); grp.add(awning);
    [-0.75, 0.75].forEach(ox=>{
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6), woodM);
      post.position.set(ox, gy+0.95, -0.3); grp.add(post);
    });
    const noren = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.5), norenM);
    noren.position.set(0, gy+1.15, -0.32); grp.add(noren);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), lanternM);
    lantern.position.set(0.92, gy+1.3, -0.05); grp.add(lantern);
    grp.position.set(wx, 0, wz);
    konohaDetails.add(grp);
    addLabel(wx, gy+2.1, wz, '一楽 Ichiraku');
  }

  // --- Académie ninja — 2-story beige building, pointed roof, small courtyard ---
  {
    const lot = NarutoKonohaPlan.landmark('academy');
    const wx = cx + lot.x, wz = cz + lot.z;
    const grp = new THREE.Group();
    const bld = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.0), beigeM);
    bld.position.set(0, gy+0.8, 0); grp.add(bld);
    windowBands(grp, 2.6, 2.0, [0.5, 1.15]);
    // A hipped roof fitted to the walls, with a modest overhang. It used to be
    // a cone twice the building's width, which read as a red sheet from above.
    const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 0.9, 4);
    roofGeo.rotateY(Math.PI/4);
    const roof = new THREE.Mesh(roofGeo, acadRoofM);
    roof.scale.set(2.9, 1, 2.3);
    roof.position.set(0, gy+1.6+0.45, 0); grp.add(roof);
    // The yard sits in front, toward the cross street.
    const court = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), courtM);
    court.rotation.x = -Math.PI/2; court.position.set(0, gy+0.012, 1.25); grp.add(court);
    grp.position.set(wx, 0, wz);
    konohaDetails.add(grp);
    addLabel(wx, gy+2.7, wz, '忍者アカデミー Académie');
  }

  // --- Hôpital — wide flat-roofed white/cream building with red cross ---
  {
    const lot = NarutoKonohaPlan.landmark('hospital');
    const wx = cx + lot.x, wz = cz + lot.z;
    const grp = new THREE.Group();
    // Sized by its lot, so the plan's checks cover the building itself.
    const hw = lot.hx*2, hd = lot.hz*2;
    const bld = new THREE.Mesh(new THREE.BoxGeometry(hw, 1.5, hd), hospM);
    bld.position.set(0, gy+0.75, 0); grp.add(bld);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.12, 0.12, hd + 0.12), hospM);
    roof.position.set(0, gy+1.5+0.06, 0); grp.add(roof);
    windowBands(grp, hw, hd, [0.33, 1.22]);
    // The red cross sits between the two rows of windows, facing the lane.
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.05), crossM);
    crossV.position.set(0, gy+0.78, -lot.hz - 0.03); grp.add(crossV);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.05), crossM);
    crossH.position.set(0, gy+0.78, -lot.hz - 0.03); grp.add(crossH);
    grp.position.set(wx, 0, wz);
    konohaDetails.add(grp);
    addLabel(wx, gy+2.1, wz, '病院 Hôpital');
  }

  // --- Terrain d'entraînement — three wooden posts on a dirt disc (bell test stumps) ---
  {
    const lot = NarutoKonohaPlan.landmark('training-ground');
    const wx = cx + lot.x, wz = cz + lot.z;
    const grp = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(lot.r - 0.05, 24), dirtM2);
    disc.rotation.x = -Math.PI/2; disc.position.set(0, gy+0.005, 0); grp.add(disc);
    [-0.6, 0, 0.6].forEach(px=>{
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.0, 8), poleM);
      post.position.set(px, gy+0.5, 0); grp.add(post);
    });
    grp.position.set(wx, 0, wz);
    konohaDetails.add(grp);
    addLabel(wx, gy+1.6, wz, '修行場 Terrain d\'entraînement');
  }
})();

// What the parts after this one read from it.
return {
  konohaDetailLabels, konohaDetailPos, konohaDetails, konohaVillage,
};
}
