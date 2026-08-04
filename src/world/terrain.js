function makeLand(pts, opts={}){
  // bounding box
  let mnX=Infinity, mxX=-Infinity, mnY=Infinity, mxY=-Infinity;
  for(const p of pts){
    mnX=Math.min(mnX,p[0]); mxX=Math.max(mxX,p[0]);
    mnY=Math.min(mnY,p[1]); mxY=Math.max(mxY,p[1]);
  }
  const pad=0.5;
  mnX-=pad; mxX+=pad; mnY-=pad; mxY+=pad;
  const w=mxX-mnX, h=mxY-mnY;
  const res=(w<16 && h<16)?0.55:1.05; // finer mesh → smoother rounded coastlines
  const segsX=Math.max(4,Math.ceil(w/res));
  const segsY=Math.max(4,Math.ceil(h/res));

  const geo = new THREE.PlaneGeometry(w, h, segsX, segsY);
  geo.rotateX(-Math.PI/2);
  const cx=(mnX+mxX)/2, cy=(mnY+mxY)/2;
  geo.translate(cx, 0, -cy);

  const pos = geo.attributes.position;
  const arr = pos.array;
  const colors = new Float32Array(pos.count*3);
  const mask = new Uint8Array(pos.count);

  for(let i=0; i<pos.count; i++){
    const vx=arr[i*3], vz=arr[i*3+2];
    mask[i] = pip(vx, -vz, pts) ? 1 : 0;
    if(!mask[i]){
      arr[i*3+1] = -10;
      colors[i*3]=colors[i*3+1]=colors[i*3+2]=0;
    } else {
      // very gentle undulation
      const n = Math.sin(vx*0.15+vz*0.12)*Math.cos(vz*0.18-vx*0.08);
      arr[i*3+1] = 0.08 + Math.max(0,n)*0.2;
      // territory color
      let col;
      if(opts.fixedColor){
        col = new THREE.Color(opts.fixedColor);
        const t = Math.sin(vx*0.8)*Math.cos(vz*0.7)*0.025;
        col.r+=t; col.g+=t; col.b+=t;
      } else {
        col = territoryColor(vx, vz);
      }
      colors[i*3]=col.r; colors[i*3+1]=col.g; colors[i*3+2]=col.b;
    }
  }

  // remove faces touching outside vertices
  const idx = geo.index;
  if(idx){
    const ni=[];
    for(let f=0; f<idx.count; f+=3){
      const a=idx.getX(f), b=idx.getX(f+1), c=idx.getX(f+2);
      if(mask[a]&&mask[b]&&mask[c]) ni.push(a,b,c);
    }
    geo.setIndex(ni);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors,3));
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:0.95, metalness:0.0,
    flatShading:false, side:THREE.DoubleSide,
  });
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  m.castShadow = true;
  m.position.y = opts.y ?? 0;
  m.userData.pts = pts; // store for terrain displacement edge-fade
  return m;
}

// shore halo: slightly larger flat ring
function makeShore(pts, padding=1.0){
  const cx = pts.reduce((s,p)=>s+p[0],0)/pts.length;
  const cy = pts.reduce((s,p)=>s+p[1],0)/pts.length;
  const exp = pts.map(p=>{
    const dx = p[0]-cx, dy = p[1]-cy;
    const len = Math.hypot(dx,dy) || 1;
    return [p[0]+dx/len*padding, p[1]+dy/len*padding];
  });
  const shape = new THREE.Shape(exp.map(p=>new THREE.Vector2(p[0],p[1])));
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI/2);
  const mat = new THREE.MeshBasicMaterial({color:0xd8ca96, transparent:true, opacity:0.55});
  const m = new THREE.Mesh(geo, mat);
  m.position.y = -0.05;
  return m;
}

// circular ground disc clipped to a coastline — points on water are pulled back
// to the land edge so the disc never spills onto the sea. Returns a Mesh at y=0.
// (cx,cz) world center; poly is the land polygon in (x, y=-worldZ) space.
function makeLandDisc(cx, cz, r, poly, material, segs=72){
  const shape = new THREE.Shape();
  for(let i=0;i<=segs;i++){
    const a = (i/segs)*Math.PI*2;
    const px = Math.cos(a)*r, pz = Math.sin(a)*r;
    let gx = cx+px, gz = cz+pz, k = 1;
    while(k > 0.2 && !pip(gx, -gz, poly)){
      k -= 0.1; gx = cx+px*k; gz = cz+pz*k;
    }
    const lx = gx-cx, lz = gz-cz;
    // rotateX(-PI/2) flips shape-Y → world -Z, so store -lz
    if(i===0) shape.moveTo(lx, -lz); else shape.lineTo(lx, -lz);
  }
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI/2);
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
}

const landGroup = new THREE.Group();
scene.add(landGroup);

// Main continent — Voronoi territory colors
landGroup.add(makeLand(POLY_MAIN));

// Lightning country — dark green
landGroup.add(makeLand(POLY_KUMO, {fixedColor:0x4a7a55}));

// Water country — teal
landGroup.add(makeLand(POLY_MIZU, {fixedColor:0x5a9a7a}));

// Wave island
landGroup.add(makeLand(POLY_S_ISLAND, {fixedColor:0x88a868}));

// Kiri archipelago
POLY_KIRI_ISLANDS.forEach(p=>{
  landGroup.add(makeLand(p, {fixedColor:0x5a9a7a}));
});

// --- terrain relief (hills, plains, mountains) ---

function terrainNoise(x, z){
  const n1 = Math.sin(x*0.15 + z*0.12) * Math.cos(z*0.18 - x*0.08);
  const n2 = Math.sin(x*0.32 - z*0.25) * 0.5;
  const n3 = Math.sin(x*0.55 + z*0.48) * 0.25;
  return (n1 + n2 + n3) * 0.5 + 0.5;
}

// point-to-polygon-edge min distance
function distToEdge(px, pz, poly){
  let minD = Infinity;
  for(let i=0, j=poly.length-1; i<poly.length; j=i++){
    const ax=poly[i][0], ay=poly[i][1], bx=poly[j][0], by=poly[j][1];
    const dx=bx-ax, dy=by-ay, len2=dx*dx+dy*dy;
    let t = len2>0 ? ((px-ax)*dx+(pz-ay)*dy)/len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(px-(ax+t*dx), pz-(ay+t*dy));
    if(d<minD) minD=d;
  }
  return minD;
}

// mountain hotspots (3D coords)
const HEIGHT_HOTSPOTS = [
  {x:-36, z:-14, r:18, h:3.5},   // Iwa mountains
  {x:-42, z:-10, r:14, h:2.8},   // Iwa west ridge
  {x:-50, z:4,   r:16, h:2.5},   // far west cliffs
  {x:35,  z:-19, r:16, h:3.0},   // Kumo peaks
  {x:42,  z:-22, r:10, h:2.5},   // Kumo east
  {x:-4,  z:-24, r:12, h:3.0},   // Iron country peaks
  {x:-8,  z:-22, r:8,  h:2.2},   // Iron west
  {x:42,  z:7,   r:12, h:2.0},   // Water hills
  {x:-20, z:-22, r:12, h:2.5},   // Mountain graveyard
  {x:11,  z:-11, r:8,  h:2.0},   // Valley of End
  {x:-12, z:17,  r:10, h:1.8},   // Myoboku
  {x:-3,  z:-5,  r:14, h:1.2},   // Konoha hills
  {x:5,   z:-2,  r:10, h:0.8},   // east Fire
  {x:-15, z:0,   r:12, h:0.7},   // central plains
  {x:-28, z:15,  r:10, h:0.5},   // Wind dunes (low)
  {x:50,  z:-15, r:8,  h:1.5},   // Water peninsula
  {x:10,  z:29,  r:5,  h:0.9},   // Wave island — central hill (vz=+29 ≈ poly y -29)
];

// village clearings — flatten terrain to a plateau so each hidden village sits
// on clean, level ground (3D world coords; z = -call.cy)
const VILLAGE_SITES = [
  {x:-3,  z:-4,  r:12.5, level:0.55},  // Konoha
  {x:-32, z:15,  r:9.5,  level:0.55},  // Suna
  {x:-36, z:-14, r:7.5,  level:0.55},  // Iwa
  {x:35,  z:-19, r:7.5,  level:0.55},  // Kumo
  {x:42,  z:7,   r:7.0,  level:0.55},  // Kiri
  {x:-2,  z:19,  r:6.0,  level:0.55},  // Wave town
];
function smoothstep(e0, e1, x){
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// apply terrain to all land meshes
landGroup.children.forEach(mesh => {
  if(!mesh.userData.pts) return; // skip shore halos
  const pts = mesh.userData.pts;
  const pos = mesh.geometry.attributes.position;
  const arr = pos.array;
  const colors = mesh.geometry.attributes.color?.array;

  // adaptive fade distance: tiny islands reach full relief at their center
  // (big landmasses keep the 5-unit coastal slope)
  let maxED = 0;
  for(let i=0; i<pos.count; i++){
    if(arr[i*3+1] < -1) continue;
    const e = distToEdge(arr[i*3], -arr[i*3+2], pts);
    if(e > maxED) maxED = e;
  }
  const fadeDist = Math.max(1.6, Math.min(5.0, maxED * 0.8));

  for(let i=0; i<pos.count; i++){
    const vx=arr[i*3], vy=arr[i*3+1], vz=arr[i*3+2];
    if(vy < -1) continue; // skip underwater verts

    // edge fade: 0 at coast, 1 toward interior
    const eDist = distToEdge(vx, -vz, pts);
    const edgeFade = Math.min(1, eDist / fadeDist);
    if(edgeFade < 0.01) continue;

    // base terrain noise — rolling hills
    let bump = terrainNoise(vx, vz) * 1.6;
    bump += terrainNoise(vx*0.45, vz*0.45) * 1.0; // broad swells

    // hotspot mountains — taller, sharper
    for(const hs of HEIGHT_HOTSPOTS){
      const dx=vx-hs.x, dz=vz-hs.z;
      const dist = Math.hypot(dx, dz);
      if(dist < hs.r){
        const k = 1 - dist/hs.r;
        bump += hs.h * 1.8 * k * k * k;
        bump += terrainNoise(vx*3, vz*3) * hs.h * k * 0.45; // jagged ridge detail
        bump += terrainNoise(vx*6, vz*6) * hs.h * k * 0.18;
      }
    }

    // apply with edge fade — coast slopes up, inland rises high
    let finalBump = bump * edgeFade * edgeFade;

    // flatten village clearings into level plateaus (blend out mountains)
    let clear = 0;
    for(const vs of VILLAGE_SITES){
      const c = 1 - smoothstep(vs.r * 0.62, vs.r, Math.hypot(vx - vs.x, vz - vs.z));
      if(c > clear) clear = c;
    }
    if(clear > 0){
      const vs0 = VILLAGE_SITES[0];
      finalBump = finalBump * (1 - clear) + vs0.level * clear;
    }

    arr[i*3+1] += finalBump;

    // shade by height: darker low valleys, lighter sunlit peaks
    if(colors){
      const shade = 0.78 + Math.min(0.42, finalBump * 0.05);
      colors[i*3]   *= shade;
      colors[i*3+1] *= shade;
      colors[i*3+2] *= shade;
    }
  }
  pos.needsUpdate = true;
  if(mesh.geometry.attributes.color) mesh.geometry.attributes.color.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
});

// Kiri mist — local fog planes around Water country
const mistGeo = new THREE.PlaneGeometry(20, 12);
mistGeo.rotateX(-Math.PI/2);
const mistMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false,
  uniforms:{uTime:{value:0}, uOpacity:{value:0.2}},
  vertexShader:`varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`
    uniform float uTime, uOpacity;
    varying vec2 vUv;
    void main(){
      float d = length(vUv - 0.5) * 2.0;
      float fade = 1.0 - smoothstep(0.3, 1.0, d);
      float drift = sin(vUv.x*6.0 + uTime*0.4) * cos(vUv.y*4.0 - uTime*0.3) * 0.5 + 0.5;
      gl_FragColor = vec4(0.85, 0.9, 0.92, fade * drift * uOpacity);
    }`,
});
const mist = new THREE.Mesh(mistGeo, mistMat);
mist.position.set(42, 1.5, 7);
scene.add(mist);
const mist2 = new THREE.Mesh(mistGeo, mistMat.clone());
mist2.position.set(38, 2.0, 3);
mist2.scale.set(0.7, 1, 0.8);
scene.add(mist2);

// point-in-polygon helper (ray casting)
function pip(x, y, poly){
  let inside = false;
  for(let i=0, j=poly.length-1; i<poly.length; j=i++){
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = ((yi>y) !== (yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi) + xi);
    if(intersect) inside = !inside;
  }
  return inside;
}
const ALL_LANDS = [POLY_MAIN, POLY_KUMO, POLY_MIZU];
function onLand(x, y){
  return ALL_LANDS.some(p => pip(x, y, p));
}

// forest clusters — instanced low-poly conifers
function forestCluster(cx, cy, n, spread, color=0x4a6b3d){
  const geo = new THREE.ConeGeometry(0.42, 1.0, 5);
  const mat = new THREE.MeshStandardMaterial({color, roughness:0.92, flatShading:true});
  const inst = new THREE.InstancedMesh(geo, mat, n);
  const d = new THREE.Object3D();
  let k = 0, guard = 0;
  while(k < n && guard < n*6){
    guard++;
    const x = cx + (Math.random()-0.5)*spread*2;
    const y = cy + (Math.random()-0.5)*spread*1.4;
    if(!onLand(x, y)) continue;
    const s = 0.7 + Math.random()*0.9;
    d.position.set(x, 1.2 + s*0.5, -y);
    d.rotation.y = Math.random()*Math.PI*2;
    d.scale.setScalar(s);
    d.updateMatrix();
    inst.setMatrixAt(k++, d.matrix);
  }
  inst.count = k;
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

/* ---------- biomes ---------- */

// Desert (Suna)
function makeDesert(cx, cy){
  const g = new THREE.Group();
  const sand = new THREE.Mesh(
    new THREE.CircleGeometry(13, 48),
    new THREE.MeshStandardMaterial({color:0xe2c486, roughness:1})
  );
  sand.rotation.x = -Math.PI/2;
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
  const cz = -cy;
  const mat = new THREE.MeshStandardMaterial({color:0x8a7c66, roughness:0.95, flatShading:true});
  const matD = new THREE.MeshStandardMaterial({color:0x6f6453, roughness:1, flatShading:true});
  for(const s of [-1, 1]){
    const bx = cx + s*2.9;
    // plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.35, 0.9, 8), matD);
    plinth.position.set(bx, 1.05, cz); g.add(plinth);
    // robed tapered body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.15, 3.5, 10), mat);
    body.position.set(bx, 3.2, cz); g.add(body);
    // robe folds
    for(let i=0;i<3;i++){ const fold=new THREE.Mesh(new THREE.BoxGeometry(0.16,3.0,0.12),matD); fold.position.set(bx-0.4+i*0.4,3.1,cz+0.95); g.add(fold); }
    // shoulders + smooth head (no face) + topknot
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.95,12,8), mat); sh.scale.set(1.35,0.7,0.95); sh.position.set(bx,4.85,cz); g.add(sh);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.52,12,10), mat); head.position.set(bx,5.6,cz); g.add(head);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.24,8,6), matD); knot.position.set(bx,6.1,cz); g.add(knot);
    // arm raised toward the center (the iconic clash pose), hand meeting over the falls
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.26,0.3,1.7,8), mat);
    upper.position.set(bx - s*0.9, 4.8, cz+0.2); upper.rotation.z = s*1.15; g.add(upper);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.2,0.26,1.6,8), mat);
    fore.position.set(bx - s*1.95, 5.05, cz+0.35); fore.rotation.z = s*1.5; g.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.3,10,8), mat); hand.position.set(bx - s*2.6, 5.1, cz+0.4); g.add(hand);
    // other arm resting down the side
    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.26,2.3,8), mat);
    arm2.position.set(bx + s*0.92, 3.8, cz+0.12); arm2.rotation.z = s*0.25; g.add(arm2);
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

/* ---------- ambient terrain fillers ---------- */

// Stylized mountain peak cluster — fills empty land
function makePeakCluster(cx, cy, count=6, scale=1.0, palette='stone'){
  const g = new THREE.Group();
  const cz = -cy;
  let palA, palB, palC;
  if(palette === 'stone'){
    palA = new THREE.MeshStandardMaterial({color:0x9a8e7c, roughness:1, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x7a6e5c, roughness:1, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0xb0a48c, roughness:1, flatShading:true});
  } else if(palette === 'forest'){
    palA = new THREE.MeshStandardMaterial({color:0x6a8a5a, roughness:1, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x4a6a3a, roughness:1, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0x7a9a6a, roughness:1, flatShading:true});
  } else if(palette === 'desert'){
    palA = new THREE.MeshStandardMaterial({color:0xb89568, roughness:1, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x886a40, roughness:1, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0xc8a878, roughness:1, flatShading:true});
  } else if(palette === 'volcanic'){
    palA = new THREE.MeshStandardMaterial({color:0x5a4a4a, roughness:1, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x3a2a2a, roughness:1, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0x7a6060, roughness:1, flatShading:true});
  }
  const pal = [palA, palB, palC];
  for(let i=0;i<count;i++){
    const a = (i/count)*Math.PI*2 + Math.random()*0.6;
    const r = Math.random()*3.5*scale;
    const h = (1.8 + Math.random()*2.4) * scale;
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry((0.65+Math.random()*0.45)*scale, h, 5),
      pal[i%3]
    );
    peak.position.set(cx + Math.cos(a)*r, 1.2+h/2, cz + Math.sin(a)*r);
    peak.rotation.y = Math.random()*Math.PI;
    g.add(peak);
    // chunky base boulder
    if(Math.random()>0.4){
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55*scale, 0), pal[(i+1)%3]);
      b.position.set(peak.position.x + (Math.random()-0.5)*1.2, 1.2+0.4*scale, peak.position.z + (Math.random()-0.5)*1.2);
      b.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
      g.add(b);
    }
  }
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

/* ---------- villages (episode-accurate stylizations) ---------- */

// Konohagakure — massive oval walled city w/ Hokage rock cliff, dense urban grid, rivers
function makeKonohaVillage(cx, cy){
  const g = new THREE.Group();
  const cz = -cy;
  const R = 9.0;
  const Rb = R * 0.78; // squash factor → oval
  const wallM = new THREE.MeshStandardMaterial({color:0x8a7c60, roughness:0.95, flatShading:true});
  const wallCapM = new THREE.MeshStandardMaterial({color:0xb8a878, roughness:0.85});
  const groundM = new THREE.MeshStandardMaterial({color:0x9bb978, roughness:1});
  const dirtM = new THREE.MeshStandardMaterial({color:0xa89070, roughness:1});
  const riverM = new THREE.MeshStandardMaterial({color:0x6b9cb8, roughness:0.5, metalness:0.15, emissive:0x3a5a7a, emissiveIntensity:0.18});
  const bldM = new THREE.MeshStandardMaterial({color:0xd4c198, roughness:0.85});
  const bldM2 = new THREE.MeshStandardMaterial({color:0xc4a878, roughness:0.85});
  const roofM = new THREE.MeshStandardMaterial({color:0x9a3a28, roughness:0.85, flatShading:true});
  const roofM2 = new THREE.MeshStandardMaterial({color:0x7a4a32, roughness:0.85, flatShading:true});
  const towerM = new THREE.MeshStandardMaterial({color:0xefe5cf, roughness:0.85});
  const conM = new THREE.MeshStandardMaterial({color:0xc04026, roughness:0.85});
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

  // rivers — winding lines crossing city diagonally
  const riverPaths = [
    [[-7,-5],[-3,-1],[1,3],[6,5]],
    [[-6,4],[-1,2],[3,-1],[7,-4]],
    [[0,-7],[0.5,-3],[-0.5,2],[0,7]],
    [[-7,1],[-2,0.5],[3,1.5],[7,1]],
  ];
  riverPaths.forEach(path=>{
    for(let i=0;i<path.length-1;i++){
      const [ax,ay] = path[i], [bx,by] = path[i+1];
      const len = Math.hypot(bx-ax, by-ay);
      const r = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.35), riverM);
      r.rotation.x = -Math.PI/2;
      const mx = (ax+bx)/2, my = (ay+by)/2;
      r.position.set(cx+mx, 1.225, cz+my);
      r.rotation.z = Math.atan2(by-ay, bx-ax);
      g.add(r);
    }
  });

  // radial roads (dirt) — 6 spokes from center
  for(let i=0;i<8;i++){
    const a = (i/8)*Math.PI*2;
    const len = R-1;
    const rd = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.28), dirtM);
    rd.rotation.x = -Math.PI/2;
    rd.position.set(cx + Math.cos(a)*len/2, 1.218, cz + Math.sin(a)*len/2*(Rb/R));
    rd.rotation.z = -a;
    g.add(rd);
  }

  // dense buildings (instanced) — fill the oval, avoid Hokage rock north
  const bldGeoSmall = new THREE.BoxGeometry(0.5, 1, 0.5);
  const bldGeoTall = new THREE.BoxGeometry(0.42, 1, 0.42);
  const roofGeoPyr = new THREE.ConeGeometry(0.42, 0.3, 4);
  const N = 320;
  const bldInst = new THREE.InstancedMesh(bldGeoSmall, bldM, N);
  const bldInst2 = new THREE.InstancedMesh(bldGeoTall, bldM2, N);
  const roofInst = new THREE.InstancedMesh(roofGeoPyr, roofM, N);
  const roofInst2 = new THREE.InstancedMesh(roofGeoPyr, roofM2, N);
  const dm = new THREE.Object3D();
  let n1=0, n2=0, r1=0, r2=0, guard=0;
  while((n1+n2) < N && guard < N*5){
    guard++;
    const ang = Math.random()*Math.PI*2;
    const rr = Math.sqrt(Math.random()) * 0.92;
    const dx = Math.cos(ang)*rr*(R-1.2);
    const dz = Math.sin(ang)*rr*(Rb-1.2);
    // skip area near central tower
    if(Math.hypot(dx,dz) < 1.4) continue;
    const h = 0.35 + Math.random()*0.55;
    const rotY = Math.floor(Math.random()*4) * (Math.PI/2) + (Math.random()-0.5)*0.2;
    const useTall = Math.random()>0.55;
    dm.position.set(cx+dx, 1.2+h/2, cz+dz);
    dm.rotation.set(0, rotY, 0);
    const sx = 0.85+Math.random()*0.4;
    const sz = 0.85+Math.random()*0.4;
    dm.scale.set(sx, h, sz);
    dm.updateMatrix();
    if(useTall){
      bldInst2.setMatrixAt(n2++, dm.matrix);
    } else {
      bldInst.setMatrixAt(n1++, dm.matrix);
    }
    // roof
    dm.position.y = 1.2+h+0.14;
    dm.scale.set(sx*1.08, 1, sz*1.08);
    dm.updateMatrix();
    if(Math.random()>0.4){
      roofInst.setMatrixAt(r1++, dm.matrix);
    } else {
      roofInst2.setMatrixAt(r2++, dm.matrix);
    }
  }
  bldInst.count = n1; bldInst2.count = n2; roofInst.count = r1; roofInst2.count = r2;
  bldInst.instanceMatrix.needsUpdate = true;
  bldInst2.instanceMatrix.needsUpdate = true;
  roofInst.instanceMatrix.needsUpdate = true;
  roofInst2.instanceMatrix.needsUpdate = true;
  g.add(bldInst); g.add(bldInst2); g.add(roofInst); g.add(roofInst2);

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
  const stoneL = new THREE.MeshStandardMaterial({color:0xb0b0b0, roughness:1, flatShading:true});
  const stoneM = new THREE.MeshStandardMaterial({color:0x9a9a9c, roughness:1, flatShading:true});
  const stoneD = new THREE.MeshStandardMaterial({color:0x7a7a7c, roughness:1, flatShading:true});
  const roofM  = new THREE.MeshStandardMaterial({color:0x5a5a5c, roughness:0.95, flatShading:true});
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
  const blueTower = new THREE.MeshStandardMaterial({color:0x4a7090, roughness:0.65, metalness:0.2, emissive:0x183a5a, emissiveIntensity:0.2});
  const blueDark  = new THREE.MeshStandardMaterial({color:0x2a4a68, roughness:0.7, metalness:0.25});
  const gold      = new THREE.MeshStandardMaterial({color:0xd4a838, roughness:0.55, metalness:0.5, emissive:0x6a5018, emissiveIntensity:0.35});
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
  const cloudM = new THREE.MeshStandardMaterial({color:0xfffaf0, roughness:1, transparent:true, opacity:0.82});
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
  const domeA = new THREE.MeshStandardMaterial({color:0x4a525c, roughness:0.85});
  const domeB = new THREE.MeshStandardMaterial({color:0x3a424c, roughness:0.85});
  const trimM = new THREE.MeshStandardMaterial({color:0x5a626c, roughness:0.85});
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

  // Heavy mist — dense low + mid puffs all over (canon hallmark)
  const mistA = new THREE.MeshStandardMaterial({color:0xeaeef2, roughness:1, transparent:true, opacity:0.72});
  const mistB = new THREE.MeshStandardMaterial({color:0xc0c8d0, roughness:1, transparent:true, opacity:0.5});
  for(let i=0;i<34;i++){
    const a = Math.random()*Math.PI*2;
    const r = Math.random()*5.5;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95+Math.random()*0.65, 1), Math.random()>0.5?mistA:mistB);
    m.position.set(cx+Math.cos(a)*r, 1.5+Math.random()*2.4, cz+Math.sin(a)*r);
    m.scale.set(1.5+Math.random()*0.5, 0.32+Math.random()*0.18, 1.2+Math.random()*0.4);
    g.add(m);
  }

  return g;
}

// Pays du Feu — forests AROUND Konoha (city occupies center)
scene.add(forestCluster(12, 12, 35, 7, 0x6f9054));     // NE of Konoha
scene.add(forestCluster(-18, -2, 45, 10, 0x7d9c5e));   // W of Konoha
scene.add(forestCluster(12, -4, 30, 7, 0x83a25e));     // SE of Konoha
scene.add(forestCluster(-8, -12, 35, 8, 0x76995a));    // S of Konoha
// scattered groves in Earth / Wind borders
scene.add(forestCluster(-22, 6, 22, 8, 0x8aa66a));
scene.add(forestCluster(-18, -10, 18, 6, 0x95ad78));
// Lightning country pine forests
scene.add(forestCluster(36, 18, 26, 8, 0x6d8c52));
// Water country damp groves
scene.add(forestCluster(43, -10, 20, 6, 0x6b9558));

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

// Mt Myōboku landscape — south Fire (Naruto's sennin training)
scene.add(makeMyobokuLandscape(-12, -16));

// Mountain graveyard (山岳の墓場) — north between Iron and Earth
scene.add(makeMountainGraveyard(-20, 22));

// Scattered manga peak clusters to fill empty land
scene.add(makePeakCluster(-52, -2, 8, 1.1, 'stone'));    // far west cliff range
scene.add(makePeakCluster(-50, 8, 6, 1.0, 'stone'));     // NW Earth border
scene.add(makePeakCluster(-24, 17, 5, 0.9, 'stone'));    // north-Earth/Fire border
scene.add(makePeakCluster(8, 1, 5, 0.8, 'forest'));      // east Fire coast (above bay)
scene.add(makePeakCluster(-25, -22, 6, 0.9, 'desert'));  // south-Wind arid
scene.add(makePeakCluster(-44, -10, 7, 1.0, 'stone'));   // W cliff line
scene.add(makePeakCluster(50, 24, 5, 1.0, 'stone'));     // NE Lightning peaks
scene.add(makePeakCluster(25, 26, 6, 1.1, 'stone'));     // N Lightning ridge
scene.add(makePeakCluster(40, -16, 5, 0.9, 'stone'));    // Water peninsula peaks
scene.add(makePeakCluster(33, -10, 4, 0.8, 'forest'));   // Water inner groves
scene.add(makePeakCluster(-32, 5, 5, 0.9, 'desert'));    // Wind-Earth border
scene.add(makePeakCluster(15, -10, 4, 0.8, 'forest'));   // SE Fire small ridge
// villages — episode-accurate stylizations
// showcase pedestal — frames each village as a featured landmark
// (stone dais + glowing accent rim + ground halo + lantern ring)
function makeShowcaseBase(cx, cy, r, accent, stone=0x9a8c70){
  const g = new THREE.Group();
  const cz = -cy;
  // dais (tapered cylinder, top flush with village floor ~1.2)
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(r+0.8, r+1.6, 1.2, 56),
    new THREE.MeshStandardMaterial({color:stone, roughness:0.95, transparent:true, opacity:0.32, depthWrite:false})
  );
  dais.position.set(cx, 0.68, cz);
  dais.receiveShadow = true;
  g.add(dais);
  // accent rim ring at top edge
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(r+0.82, 0.14, 10, 80),
    new THREE.MeshStandardMaterial({color:accent, roughness:0.45, emissive:accent, emissiveIntensity:0.7})
  );
  rim.position.set(cx, 1.27, cz); rim.rotation.x = Math.PI/2;
  g.add(rim);
  // glowing ground halo (two rings — inner bright + outer soft)
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(r+1.4, r+3.2, 80),
    new THREE.MeshBasicMaterial({color:accent, transparent:true, opacity:0.28,
      side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false})
  );
  halo.rotation.x = -Math.PI/2; halo.position.set(cx, 0.5, cz);
  g.add(halo);
  const halo2 = new THREE.Mesh(
    new THREE.RingGeometry(r+0.9, r+1.5, 80),
    new THREE.MeshBasicMaterial({color:accent, transparent:true, opacity:0.4,
      side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false})
  );
  halo2.rotation.x = -Math.PI/2; halo2.position.set(cx, 0.52, cz);
  g.add(halo2);
  // lantern ring — posts + glowing lamps around the rim
  const postM = new THREE.MeshStandardMaterial({color:0x4a3a2a, roughness:0.9});
  const lampM = new THREE.MeshStandardMaterial({color:accent, emissive:accent, emissiveIntensity:1.5, roughness:0.4});
  const NL = Math.max(8, Math.round(r*1.4));
  const lampGeo = new THREE.SphereGeometry(0.17, 10, 8);
  const lampInst = new THREE.InstancedMesh(lampGeo, lampM, NL);
  const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05,0.07,1.0,6), postM, NL);
  const d = new THREE.Object3D();
  for(let i=0;i<NL;i++){
    const a = (i/NL)*Math.PI*2;
    const px = cx + Math.cos(a)*(r+0.45), pz = cz + Math.sin(a)*(r+0.45);
    d.position.set(px, 1.72, pz); d.rotation.set(0,0,0); d.scale.set(1,1,1); d.updateMatrix();
    postInst.setMatrixAt(i, d.matrix);
    d.position.set(px, 2.28, pz); d.updateMatrix();
    lampInst.setMatrixAt(i, d.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  lampInst.instanceMatrix.needsUpdate = true;
  postInst.castShadow = true;
  g.add(postInst); g.add(lampInst);
  return g;
}

// bases first (render under villages), then the villages
scene.add(makeShowcaseBase(-3,  4,   9.6, 0xe06a2c, 0x7d9456)); // Konoha — fire orange, green stone
scene.add(makeShowcaseBase(-32, -15, 7.6, 0xe0b040, 0xc8a878)); // Suna — sand gold
scene.add(makeShowcaseBase(-36, 14,  5.6, 0x9a3838, 0x8a8a8c)); // Iwa — stone red
scene.add(makeShowcaseBase(35,  19,  5.4, 0xe8c248, 0x8a7660)); // Kumo — gold
scene.add(makeShowcaseBase(42,  -7,  5.6, 0x4a90b0, 0x6a7280)); // Kiri — mist blue, slate
scene.add(makeShowcaseBase(-2,  -19, 4.0, 0x6aa0c0, 0xc8b89a)); // Wave town — coastal teal, sand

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
    const wx = cx - 6, wz = cz - 1;
    const grp = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 0.7), woodM);
    counter.position.set(0, gy+0.35, 0); grp.add(counter);
    const awning = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.7, 4), roofRedM);
    awning.rotation.y = Math.PI/4; awning.scale.set(1.15, 0.4, 0.55);
    awning.position.set(0, gy+1.45, -0.2); grp.add(awning);
    [-0.9, 0.9].forEach(ox=>{
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6), woodM);
      post.position.set(ox, gy+0.95, -0.3); grp.add(post);
    });
    const noren = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), norenM);
    noren.position.set(0, gy+1.15, -0.32); grp.add(noren);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), lanternM);
    lantern.position.set(1.15, gy+1.3, -0.05); grp.add(lantern);
    grp.position.set(wx, 0, wz);
    konohaDetails.add(grp);
    addLabel(wx, gy+2.1, wz, '一楽 Ichiraku');
  }

  // --- Académie ninja — 2-story beige building, pointed roof, small courtyard ---
  {
    const wx = cx + 5.5, wz = cz - 3.2;
    const grp = new THREE.Group();
    const bld = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.0), beigeM);
    bld.position.set(0, gy+0.8, 0); grp.add(bld);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.05, 4), acadRoofM);
    roof.rotation.y = Math.PI/4;
    roof.position.set(0, gy+1.6+0.52, 0); grp.add(roof);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.6), courtM);
    court.rotation.x = -Math.PI/2; court.position.set(0, gy+0.005, 1.9); grp.add(court);
    grp.position.set(wx, 0, wz);
    konohaDetails.add(grp);
    addLabel(wx, gy+2.9, wz, '忍者アカデミー Académie');
  }

  // --- Hôpital — wide flat-roofed white/cream building with red cross ---
  {
    const wx = cx - 4, wz = cz + 4.5;
    const grp = new THREE.Group();
    const bld = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 2.2), hospM);
    bld.position.set(0, gy+0.6, 0); grp.add(bld);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.12, 2.32), hospM);
    roof.position.set(0, gy+1.2+0.06, 0); grp.add(roof);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.05), crossM);
    crossV.position.set(0, gy+1.0, 1.13); grp.add(crossV);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.05), crossM);
    crossH.position.set(0, gy+1.0, 1.13); grp.add(crossH);
    grp.position.set(wx, 0, wz);
    konohaDetails.add(grp);
    addLabel(wx, gy+2.1, wz, '病院 Hôpital');
  }

  // --- Terrain d'entraînement — three wooden posts on a dirt disc (bell test stumps) ---
  {
    const wx = cx + 4.3, wz = cz + 4.4;
    const grp = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 20), dirtM2);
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
scene.add(makeSunaVillage(-32, -15));   // Hidden Sand
scene.add(makeIwaVillage(-36, 14));     // Hidden Stone
scene.add(makeKumoVillage(35, 19));     // Hidden Cloud
scene.add(makeKiriVillage(42, -7));     // Hidden Mist

// stylized mountain icons — flat extruded pictograms (Iwa, Iron) on land only
function makeMountainIcon(cx, cz, scale=1, color=0x7a8a6a){
  const shape = new THREE.Shape();
  shape.moveTo(-1.6,0); shape.lineTo(-0.6,1.4); shape.lineTo(0.0,0.6);
  shape.lineTo(0.6,1.7); shape.lineTo(1.6,0); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {depth:0.25, bevelEnabled:false, curveSegments:1});
  geo.rotateX(Math.PI/2); geo.scale(1,1,-1);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color, roughness:0.95}));
  m.position.set(cx, 1.25, -cz);
  m.scale.setScalar(scale);
  return m;
}
// Iwa region pictogram
scene.add(makeMountainIcon(-40, 14, 1.6, 0x6f8359));
// (Iron country mountain icon removed — replaced by makeIronCountry full landmark)

// ---------- territory boundaries ----------
function makeBoundary(pts, color=0xc8a572, opacity=0.55){
  const v = pts.map(p => new THREE.Vector3(p[0], 1.6, -p[1]));
  const curve = new THREE.CatmullRomCurve3(v, false, 'catmullrom', 0.3);
  const samp = curve.getPoints(Math.max(60, pts.length*16));
  const geo = new THREE.BufferGeometry().setFromPoints(samp);
  const mat = new THREE.LineDashedMaterial({
    color, dashSize:1.4, gapSize:0.9,
    transparent:true, opacity,
    depthWrite:false,
  });
  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();
  line.renderOrder = 2;
  return line;
}

const boundaryGroup = new THREE.Group();
// Feu / Terre (NW)
boundaryGroup.add(makeBoundary([[-23,22],[-25,16],[-25,10],[-23,4],[-22,-2],[-22,-8]]));
// Feu / Vent (S)
boundaryGroup.add(makeBoundary([[-22,-8],[-15,-10],[-6,-11],[2,-10],[8,-9]]));
// Feu / Foudre & Givre (N)
boundaryGroup.add(makeBoundary([[-23,22],[-12,24],[-2,25],[8,24],[16,21],[22,16]]));
// Feu / mer (E)
boundaryGroup.add(makeBoundary([[22,16],[23,10],[22,4],[20,-2],[16,-6],[12,-9],[8,-9]]));
// Terre / Vent (W)
boundaryGroup.add(makeBoundary([[-25,4],[-32,2],[-40,-2],[-48,-4]]));
// Terre limites nord (avec neutre)
boundaryGroup.add(makeBoundary([[-23,22],[-30,21],[-38,22],[-46,20]],0xa8896c,0.4));
scene.add(boundaryGroup);

// boundary marker dots at corners for engineered feel
const boundaryPts = [[-22,-8],[-23,22],[22,16],[8,-9],[-25,10]];
boundaryPts.forEach(([x,y])=>{
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.7, 24),
    new THREE.MeshBasicMaterial({color:0xc8a572, transparent:true, opacity:0.55, side:THREE.DoubleSide})
  );
  m.rotation.x = -Math.PI/2;
  m.position.set(x, 1.55, -y);
  scene.add(m);
});

/* ---------- clouds ---------- */
/* ---------- static clouds (decorative, no movement) ---------- */
function makeStaticCloud(x, y, z, s=1){
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color:0xffffff, roughness:1,
    emissive:0xf8f8f8, emissiveIntensity:0.1,
    transparent:true, opacity:0.55,
    flatShading:false, depthWrite:false,
  });
  const n = 3 + Math.floor(Math.random()*3);
  for(let i = 0; i < n; i++){
    const r = (0.6 + Math.random()*0.5) * s;
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), mat);
    puff.position.set(
      (Math.random()-0.5) * s * 3.5,
      (Math.random()-0.3) * s * 0.4,
      (Math.random()-0.5) * s * 1.8
    );
    g.add(puff);
  }
  g.position.set(x, y, z);
  return g;
}
// scattered fixed clouds across sky
const staticClouds = [
  [-40, 22, -15, 1.2], [-10, 25, -30, 1.0], [20, 20, -20, 1.4],
  [50, 23, -10, 0.9],  [-55, 24, 5, 1.1],   [35, 26, -35, 1.0],
  [-25, 21, 20, 1.3],  [10, 28, 15, 0.8],    [60, 22, 10, 1.0],
  [-45, 27, -25, 0.7], [0, 24, -40, 1.1],    [40, 25, 20, 0.9],
];
staticClouds.forEach(([x,y,z,s]) => scene.add(makeStaticCloud(x, y, z, s)));

/* ---------- Naruto figure (chibi episode-style) ---------- */
