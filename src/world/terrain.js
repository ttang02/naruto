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
  const res=(w<16 && h<16)?0.38:0.58; // dense edge sampling keeps the atlas coastlines smooth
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
    vertexColors:true, roughness:0.92, metalness:0.0,
    map:atlasLandTexture,
    bumpMap:atlasBumpTexture,
    bumpScale:0.16,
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
function makeShore(pts, padding=1.0, opts={}){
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
  const mat = new THREE.MeshBasicMaterial({
    color:opts.color ?? PALETTE.shore,
    transparent:true,
    opacity:opts.opacity ?? 0.18,
    depthWrite:false,
    blending:opts.blending ?? THREE.NormalBlending,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = opts.y ?? -0.24;
  m.renderOrder = -2;
  return m;
}

// Reusable painterly grain for all land materials. It adds illustrated
// micro-relief without external assets or extra draw calls.
const atlasLandTexture = (()=>{
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(canvas.width,canvas.height);
  for(let y=0;y<canvas.height;y++){
    for(let x=0;x<canvas.width;x++){
      const i=(y*canvas.width+x)*4;
      const hash=Math.sin(x*12.9898+y*78.233)*43758.5453;
      const grain=(hash-Math.floor(hash))*2-1;
      const broad=Math.sin(x*0.075)*Math.cos(y*0.061)+Math.sin((x+y)*0.024)*0.7;
      const v=Math.max(172,Math.min(248,220+grain*14+broad*9));
      image.data[i]=v; image.data[i+1]=v; image.data[i+2]=Math.min(255,v+3); image.data[i+3]=255;
    }
  }
  ctx.putImageData(image,0,0);
  ctx.globalAlpha=0.1;
  ctx.strokeStyle='#4b4437';
  ctx.lineWidth=1;
  for(let row=0;row<20;row++){
    ctx.beginPath();
    for(let x=0;x<=384;x+=8){
      const y=row*21+Math.sin(x*0.035+row)*6+Math.sin(x*0.09-row)*2;
      if(x===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(2.4,2.4);
  texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return texture;
})();
const atlasBumpTexture=atlasLandTexture.clone();
atlasBumpTexture.colorSpace=THREE.NoColorSpace;
atlasBumpTexture.needsUpdate=true;

function makeCoastline(pts, opts={}){
  const points=pts.map(([x,y])=>new THREE.Vector3(x,opts.y ?? -0.08,-y));
  const curve=new THREE.CatmullRomCurve3(points,true,'centripetal',0.45);
  const segments=Math.max(48,Math.min(320,pts.length*2));
  const geometry=new THREE.TubeGeometry(curve,segments,opts.radius ?? 0.12,6,true);
  const material=new THREE.MeshBasicMaterial({
    color:opts.color ?? PALETTE.shore,
    transparent:true,
    opacity:opts.opacity ?? 0.42,
    depthWrite:false,
    blending:opts.blending ?? THREE.NormalBlending,
  });
  const line=new THREE.Mesh(geometry,material);
  line.renderOrder=-1;
  return line;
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

const shoreGroup = new THREE.Group();
shoreGroup.name = 'Atlas coastline glow';
scene.add(shoreGroup);

const landGroup = new THREE.Group();
landGroup.name = 'Atlas landmasses';
scene.add(landGroup);


// Precompute a small coast-distance texture once. The ocean shader then needs only
// one lookup per pixel to place shallow water and breaking foam around every island.
function buildAtlasCoastDistanceMap(specs){
  const size = 256;
  const worldMin = -128;
  const worldSpan = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#fff';

  for(const {poly} of specs){
    ctx.beginPath();
    for(let i=0;i<poly.length;i++){
      const px = ((poly[i][0] - worldMin) / worldSpan) * size;
      const py = size - ((poly[i][1] - worldMin) / worldSpan) * size;
      if(i===0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const image = ctx.getImageData(0, 0, size, size);
  const count = size * size;
  const distance = new Float32Array(count);
  const diagonal = Math.SQRT2;
  for(let i=0;i<count;i++) distance[i] = image.data[i*4] > 127 ? 0 : 1e6;

  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      const i=y*size+x;
      let d=distance[i];
      if(x>0) d=Math.min(d,distance[i-1]+1);
      if(y>0) d=Math.min(d,distance[i-size]+1);
      if(x>0&&y>0) d=Math.min(d,distance[i-size-1]+diagonal);
      if(x<size-1&&y>0) d=Math.min(d,distance[i-size+1]+diagonal);
      distance[i]=d;
    }
  }
  for(let y=size-1;y>=0;y--){
    for(let x=size-1;x>=0;x--){
      const i=y*size+x;
      let d=distance[i];
      if(x<size-1) d=Math.min(d,distance[i+1]+1);
      if(y<size-1) d=Math.min(d,distance[i+size]+1);
      if(x<size-1&&y<size-1) d=Math.min(d,distance[i+size+1]+diagonal);
      if(x>0&&y<size-1) d=Math.min(d,distance[i+size-1]+diagonal);
      distance[i]=d;
    }
  }

  const coastWidth = 4.2;
  for(let i=0;i<count;i++){
    const land = image.data[i*4] > 127;
    const coast = land ? 1 : Math.max(0, 1 - distance[i] / coastWidth);
    const value = Math.round(coast * 255);
    image.data[i*4]=value;
    image.data[i*4+1]=value;
    image.data[i*4+2]=value;
    image.data[i*4+3]=255;
  }
  ctx.putImageData(image,0,0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

const atlasCoastDistanceMap = buildAtlasCoastDistanceMap(ATLAS_LAND_SPECS);
waterMat.uniforms.uCoastMap.value = atlasCoastDistanceMap;

ATLAS_LAND_SPECS.forEach(({poly,color})=>{
  // Cartographic coast: a restrained pigment wash, a dark ink contour and a
  // narrow broken-water highlight. Normal blending prevents the former neon
  // line from clipping to white when islands overlap in the atlas view.
  shoreGroup.add(makeShore(poly,0.95,{opacity:0.055,y:-0.42,color:0x1f7774}));
  shoreGroup.add(makeCoastline(poly,{radius:0.13,opacity:0.76,y:-0.01,color:0x123d3e}));
  shoreGroup.add(makeCoastline(poly,{radius:0.042,opacity:0.58,y:0.025,color:0x72c5bb}));
  landGroup.add(makeLand(poly, color ? {fixedColor:color} : {}));
});

function makeAtlasSurfStrokes(specs){
  const transforms=[];
  specs.forEach(({poly},polyIndex)=>{
    const cx=poly.reduce((sum,p)=>sum+p[0],0)/poly.length;
    const cy=poly.reduce((sum,p)=>sum+p[1],0)/poly.length;
    const step=Math.max(2,Math.floor(poly.length/14));
    for(let i=polyIndex%step;i<poly.length;i+=step){
      const p=poly[i],next=poly[(i+1)%poly.length];
      const dx=next[0]-p[0],dz=-(next[1]-p[1]);
      const tangentLength=Math.hypot(dx,dz)||1;
      const ox=p[0]-cx,oy=p[1]-cy,outLength=Math.hypot(ox,oy)||1;
      transforms.push({
        x:p[0]+ox/outLength*0.2,
        z:-p[1]-oy/outLength*0.2,
        rotation:-Math.atan2(dz,dx),
        length:0.42+Math.min(0.9,tangentLength*0.52),
        width:0.65+(polyIndex%4)*0.08,
      });
    }
  });
  const material=new THREE.MeshBasicMaterial({
    color:0x9bd3c8,transparent:true,opacity:0.36,depthWrite:false,
    blending:THREE.NormalBlending,toneMapped:true,
  });
  const strokes=new THREE.InstancedMesh(new THREE.BoxGeometry(1,0.018,0.055),material,transforms.length);
  const dummy=new THREE.Object3D();
  transforms.forEach((item,index)=>{
    dummy.position.set(item.x,0.045,item.z);
    dummy.rotation.set(0,item.rotation,0);
    dummy.scale.set(item.length,1,item.width);
    dummy.updateMatrix(); strokes.setMatrixAt(index,dummy.matrix);
  });
  strokes.instanceMatrix.needsUpdate=true;
  strokes.name='Instanced painterly surf breaks';
  strokes.renderOrder=0; return strokes;
}
shoreGroup.add(makeAtlasSurfStrokes(ATLAS_LAND_SPECS));

// --- terrain relief (hills, plains, mountains) ---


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

// village clearings — flatten terrain to a plateau so each hidden village sits
// on clean, level ground (3D world coords; z = -call.cy)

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
  uniforms:{uTime:{value:0}, uOpacity:{value:0.12}},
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
const ALL_LANDS = ATLAS_LAND_SPECS.map(({poly})=>poly);
function onLand(x, y){
  return ALL_LANDS.some(p => pip(x, y, p));
}

// Biome-specific tree silhouettes are fused into one coloured geometry, so a
// forest remains one instanced draw call while trunks and crowns stay readable.
const ATLAS_TREE_MATERIAL=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.96,flatShading:true});
ATLAS_TREE_MATERIAL.name='Shared atlas forest pigment';

function makeAtlasTreeGeometry(style,foliageColor){
  const positions=[],colors=[];
  const trunk=new THREE.Color(0x4b3829);
  const leaf=new THREE.Color(foliageColor);
  const shade=leaf.clone().multiplyScalar(0.66);
  const light=leaf.clone().lerp(new THREE.Color(0xb9b27a),0.16);
  const addTriangle=(a,b,c,color)=>{
    positions.push(...a,...b,...c);
    for(let i=0;i<3;i++) colors.push(color.r,color.g,color.b);
  };
  const addPrism=(x,z,radius,height,sides=5)=>{
    for(let i=0;i<sides;i++){
      const a=(i/sides)*Math.PI*2,b=((i+1)/sides)*Math.PI*2;
      const p0=[x+Math.cos(a)*radius,0,z+Math.sin(a)*radius];
      const p1=[x+Math.cos(b)*radius,0,z+Math.sin(b)*radius];
      const t0=[p0[0],height,p0[2]],t1=[p1[0],height,p1[2]];
      addTriangle(p0,p1,t1,trunk); addTriangle(p0,t1,t0,trunk);
      addTriangle([x,height,z],t0,t1,trunk);
    }
  };
  const addCrown=(x,z,rings,sides=7)=>{
    for(let ring=0;ring<rings.length-1;ring++){
      const [y0,r0]=rings[ring],[y1,r1]=rings[ring+1];
      const pigment=ring%2?light:shade;
      for(let i=0;i<sides;i++){
        const a=(i/sides)*Math.PI*2,b=((i+1)/sides)*Math.PI*2;
        const p0=[x+Math.cos(a)*r0,y0,z+Math.sin(a)*r0];
        const p1=[x+Math.cos(b)*r0,y0,z+Math.sin(b)*r0];
        const t0=[x+Math.cos(a)*r1,y1,z+Math.sin(a)*r1];
        const t1=[x+Math.cos(b)*r1,y1,z+Math.sin(b)*r1];
        addTriangle(p0,p1,t1,pigment); addTriangle(p0,t1,t0,pigment);
      }
    }
  };
  const addConeTier=(baseY,topY,radius,sides,pigment)=>{
    for(let i=0;i<sides;i++){
      const a=(i/sides)*Math.PI*2,b=((i+1)/sides)*Math.PI*2;
      addTriangle([Math.cos(a)*radius,baseY,Math.sin(a)*radius],[Math.cos(b)*radius,baseY,Math.sin(b)*radius],[0,topY,0],pigment);
    }
  };

  if(style==='pine'){
    addPrism(0,0,0.065,0.62,5);
    addConeTier(0.34,0.98,0.43,6,shade);
    addConeTier(0.58,1.28,0.34,6,leaf);
    addConeTier(0.82,1.56,0.25,6,light);
  }else if(style==='cypress'){
    addPrism(0,0,0.055,0.68,5);
    addCrown(0,0,[[0.34,0.12],[0.62,0.32],[1.18,0.27],[1.58,0.035]],7);
    addCrown(-0.14,0.04,[[0.48,0.05],[0.72,0.19],[1.08,0.13],[1.3,0.02]],6);
  }else if(style==='bamboo'){
    for(const [x,z,h] of [[0,0,1.32],[-0.14,0.08,1.12],[0.15,0.04,1.2]]){
      addPrism(x,z,0.035,h,6);
      addCrown(x,z,[[h*0.68,0.04],[h*0.82,0.2],[h,0.13],[h+0.13,0.015]],6);
    }
  }else{
    addPrism(0,0,0.075,0.72,5);
    addCrown(0,0,[[0.5,0.18],[0.7,0.5],[1.02,0.56],[1.36,0.08]],8);
    addCrown(-0.25,0.02,[[0.54,0.08],[0.72,0.32],[0.96,0.35],[1.15,0.04]],7);
    addCrown(0.24,0.06,[[0.58,0.07],[0.77,0.3],[1.01,0.32],[1.2,0.04]],7);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  geometry.name=`Atlas ${style} tree silhouette`;
  return geometry;
}

function forestCluster(cx, cy, n, spread, color=0x4a6b3d, scaleBoost=1, style='broadleaf'){
  const geometry=makeAtlasTreeGeometry(style,color);
  const forest=new THREE.InstancedMesh(geometry,ATLAS_TREE_MATERIAL,n);
  const dummy=new THREE.Object3D();
  let state=(Math.imul(Math.round((cx+160)*100),73856093)^Math.imul(Math.round((cy+160)*100),19349663)^n)>>>0;
  const random=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
  let count=0,guard=0;
  while(count<n&&guard<n*8){
    guard++;
    const x=cx+(random()-0.5)*spread*2;
    const y=cy+(random()-0.5)*spread*1.4;
    if(!onLand(x,y)) continue;
    const scale=(0.56+random()*0.68)*scaleBoost;
    dummy.position.set(x,1.2,-y);
    dummy.rotation.set(0,random()*Math.PI*2,0);
    dummy.scale.set(scale*(0.9+random()*0.16),scale,scale*(0.9+random()*0.16));
    dummy.updateMatrix(); forest.setMatrixAt(count++,dummy.matrix);
  }
  forest.count=count; forest.instanceMatrix.needsUpdate=true;
  forest.name=`Atlas ${style} forest cluster`; forest.castShadow=n<=45; forest.receiveShadow=true;
  forest.userData.forestStyle=style;
  return forest;
}

// Illustrated cartography details: rivers and roads read clearly from the
// overview without competing with the village models.
const ATLAS_RIVER_MATERIAL=new THREE.MeshStandardMaterial({
  vertexColors:true,roughness:0.78,metalness:0,side:THREE.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
});
ATLAS_RIVER_MATERIAL.name='Pigment river and bank material';

function makeAtlasRiver(points,opts={}){
  const height=opts.height??1.78;
  const baseWidth=opts.width??0.42;
  const curve=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,height,-y)),false,'centripetal',0.45);
  const segments=Math.max(48,points.length*18);
  const columns=[-0.64,-0.48,0,0.48,0.64];
  const positions=new Float32Array((segments+1)*columns.length*3);
  const colors=new Float32Array((segments+1)*columns.length*3);
  const indices=[];
  const bankColor=new THREE.Color(opts.bankColor??0x686f5a);
  const edgeColor=new THREE.Color(opts.edgeColor??0x3d7475);
  const deepColor=new THREE.Color(opts.deepColor??0x326a70);
  const glintColor=new THREE.Color(opts.glintColor??0x79a9a5);
  const point=new THREE.Vector3(),tangent=new THREE.Vector3(),side=new THREE.Vector3(),pigment=new THREE.Color();
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    curve.getPoint(t,point); curve.getTangent(t,tangent);
    side.set(-tangent.z,0,tangent.x).normalize();
    const width=baseWidth*(0.76+t*0.5)*(1+Math.sin(t*17+points.length)*0.045);
    columns.forEach((column,columnIndex)=>{
      const index=(i*columns.length+columnIndex)*3;
      positions[index]=point.x+side.x*column*width;
      positions[index+1]=point.y+(columnIndex===2?0.025:columnIndex===0||columnIndex===4?-0.012:0.008);
      positions[index+2]=point.z+side.z*column*width;
      if(columnIndex===0||columnIndex===4) pigment.copy(bankColor);
      else if(columnIndex===1||columnIndex===3) pigment.copy(edgeColor);
      else pigment.copy(deepColor).lerp(glintColor,0.42+Math.sin(t*29)*0.12);
      colors[index]=pigment.r; colors[index+1]=pigment.g; colors[index+2]=pigment.b;
    });
    if(i<segments){
      const a=i*columns.length,b=(i+1)*columns.length;
      for(let strip=0;strip<columns.length-1;strip++) indices.push(a+strip,b+strip,a+strip+1,b+strip,b+strip+1,a+strip+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  const river=new THREE.Mesh(geometry,ATLAS_RIVER_MATERIAL);
  river.name='Painterly continental river'; river.receiveShadow=true; river.renderOrder=1;
  river.userData.curve=curve; river.userData.width=baseWidth; river.userData.height=height;
  return river;
}

function makeRiverSandbars(rivers){
  const transforms=[];
  rivers.forEach((river,riverIndex)=>{
    const {curve,width,height}=river.userData;
    const count=Math.max(1,Math.floor(curve.getLength()/14));
    for(let i=1;i<=count;i++){
      if((i+riverIndex)%3===0) continue;
      const t=i/(count+1);
      const point=curve.getPointAt(t),tangent=curve.getTangentAt(t);
      transforms.push({point,tangent,width:width*(0.65+t*0.35),height,variant:(i*5+riverIndex*3)%5});
    }
  });
  const material=new THREE.MeshStandardMaterial({color:0xb6a476,roughness:1,flatShading:true});
  material.name='River sandbar sediment';
  const sandbars=new THREE.InstancedMesh(new THREE.CircleGeometry(0.24,12),material,transforms.length);
  const dummy=new THREE.Object3D();
  transforms.forEach((item,index)=>{
    dummy.position.copy(item.point); dummy.position.y=item.height+0.035;
    dummy.rotation.set(-Math.PI/2,0,-Math.atan2(item.tangent.z,item.tangent.x));
    dummy.scale.set(item.width*(0.9+item.variant*0.08),0.26+item.variant*0.035,1);
    dummy.updateMatrix(); sandbars.setMatrixAt(index,dummy.matrix);
  });
  sandbars.instanceMatrix.needsUpdate=true;
  sandbars.name='Instanced river sandbars'; sandbars.receiveShadow=true; sandbars.renderOrder=2;
  return sandbars;
}

function makeAtlasRoad(points,opts={}){
  const height=opts.height??1.88;
  const width=opts.width??0.34;
  const curve=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,height,-y)));
  const segments=Math.max(36,points.length*18);
  const positions=new Float32Array((segments+1)*9);
  const colors=new Float32Array((segments+1)*9);
  const indices=[];
  const centerColor=new THREE.Color(opts.color??0xb9945d);
  const edgeColor=new THREE.Color(opts.edgeColor??0x765735);
  const point=new THREE.Vector3(),tangent=new THREE.Vector3(),side=new THREE.Vector3();
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    curve.getPoint(t,point); curve.getTangent(t,tangent);
    side.set(-tangent.z,0,tangent.x).normalize();
    for(let column=0;column<3;column++){
      const offset=(column-1)*width*0.5;
      const index=(i*3+column)*3;
      positions[index]=point.x+side.x*offset;
      positions[index+1]=point.y+(column===1?0.022:0);
      positions[index+2]=point.z+side.z*offset;
      const pigment=column===1?centerColor:edgeColor;
      colors[index]=pigment.r; colors[index+1]=pigment.g; colors[index+2]=pigment.b;
    }
    if(i<segments){
      const a=i*3,b=(i+1)*3;
      indices.push(a,b,a+1,b,b+1,a+1,a+1,b+1,a+2,b+1,b+2,a+2);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:1,metalness:0,transparent:true,opacity:opts.opacity??0.9,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:THREE.DoubleSide,
  });
  material.name='Pigment road material';
  const ribbon=new THREE.Mesh(geometry,material);
  ribbon.name='Painterly trade road ribbon'; ribbon.receiveShadow=true; ribbon.renderOrder=1;
  const group=new THREE.Group(); group.name='Cartographic trade road'; group.add(ribbon);
  group.userData.curve=curve; return group;
}

function makeRoadMilestones(roads){
  const transforms=[];
  roads.forEach((road,roadIndex)=>{
    const curve=road.userData.curve;
    const count=Math.max(3,Math.floor(curve.getLength()/4.4));
    for(let i=1;i<count;i++){
      const t=i/count;
      const point=curve.getPointAt(t),tangent=curve.getTangentAt(t);
      const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
      const direction=(i+roadIndex)%2?1:-1;
      transforms.push({
        position:point.clone().addScaledVector(side,direction*0.29),
        rotation:-Math.atan2(tangent.z,tangent.x),
        scale:0.72+((i*7+roadIndex*3)%5)*0.07,
      });
    }
  });
  const material=new THREE.MeshStandardMaterial({color:0x6b604d,roughness:1,flatShading:true});
  material.name='Roadside milestone stone';
  const milestones=new THREE.InstancedMesh(new THREE.BoxGeometry(0.32,0.12,0.16),material,transforms.length);
  const dummy=new THREE.Object3D();
  transforms.forEach((item,index)=>{
    dummy.position.copy(item.position); dummy.position.y+=0.08;
    dummy.rotation.set(0,item.rotation,0); dummy.scale.setScalar(item.scale); dummy.updateMatrix();
    milestones.setMatrixAt(index,dummy.matrix);
  });
  milestones.instanceMatrix.needsUpdate=true;
  milestones.name='Instanced roadside milestones'; milestones.receiveShadow=true; milestones.castShadow=true;
  return milestones;
}

const ATLAS_BRIDGE_MATERIALS={
  timber:new THREE.MeshStandardMaterial({color:0x8a5f3b,roughness:0.96}),
  darkTimber:new THREE.MeshStandardMaterial({color:0x3e2a22,roughness:1}),
  vermilion:new THREE.MeshStandardMaterial({color:0x9e3024,roughness:0.82}),
  stone:new THREE.MeshStandardMaterial({color:0x837c6d,roughness:1,flatShading:true}),
  stoneDark:new THREE.MeshStandardMaterial({color:0x4b4b46,roughness:1,flatShading:true}),
  sandstone:new THREE.MeshStandardMaterial({color:0xc39b62,roughness:1,flatShading:true}),
  copper:new THREE.MeshStandardMaterial({color:0x76543c,roughness:0.72,metalness:0.18}),
  stormBlue:new THREE.MeshStandardMaterial({color:0x405f70,roughness:0.78,metalness:0.12}),
  gold:new THREE.MeshStandardMaterial({color:0xb68a3f,roughness:0.62,metalness:0.28}),
  bamboo:new THREE.MeshStandardMaterial({color:0x66734b,roughness:1}),
  rope:new THREE.MeshStandardMaterial({color:0x5a4531,roughness:1}),
  windCloth:new THREE.MeshStandardMaterial({color:0x8e5431,roughness:1,side:THREE.DoubleSide}),
};

function makeAtlasBridge(cx, cy, rotation=0, scale=1, style='timber'){
  const group=new THREE.Group();
  const materials=ATLAS_BRIDGE_MATERIALS;
  const addPart=(name,geometry,material,x,y,z,rx=0,ry=0,rz=0)=>{
    const part=new THREE.Mesh(geometry,material);
    part.name=name;
    part.position.set(x,y,z);
    part.rotation.set(rx,ry,rz);
    part.castShadow=true;
    part.receiveShadow=true;
    group.add(part);
    return part;
  };
  const addRail=(material,height=2.38)=>{
    for(const z of [-0.34,0.34]){
      addPart('Bridge parapet',new THREE.BoxGeometry(2.9*scale,0.12,0.08),material,0,height,z*scale);
    }
  };

  if(style==='earth'){
    addPart('Earth bridge deck',new THREE.BoxGeometry(3*scale,0.24,0.78*scale),materials.stone,0,2.04,0);
    addRail(materials.stoneDark,2.34);
    for(const z of [-0.3,0.3]){
      addPart('Earth stone arch',new THREE.TorusGeometry(0.62*scale,0.13,7,18,Math.PI),materials.stoneDark,0,1.46,z*scale);
    }
    for(const x of [-1.08,1.08]){
      addPart('Earth bridge pier',new THREE.BoxGeometry(0.32*scale,0.74,0.68*scale),materials.stone,x*scale,1.68,0);
    }
  }else if(style==='fire'){
    addPart('Fire lacquered deck',new THREE.BoxGeometry(2.9*scale,0.18,0.66*scale),materials.darkTimber,0,2.05,0);
    addRail(materials.vermilion,2.4);
    for(const x of [-1.16,1.16]){
      for(const z of [-0.43,0.43]) addPart('Fire torii post',new THREE.CylinderGeometry(0.07,0.09,1.1,8),materials.vermilion,x*scale,2.62,z*scale);
      addPart('Fire torii beam',new THREE.BoxGeometry(0.16,0.13,1.18*scale),materials.vermilion,x*scale,3.12,0);
      addPart('Fire torii cap',new THREE.BoxGeometry(0.12,0.08,1.36*scale),materials.darkTimber,x*scale,3.23,0);
    }
  }else if(style==='wind'){
    addPart('Wind sandstone deck',new THREE.BoxGeometry(2.9*scale,0.22,0.72*scale),materials.sandstone,0,2.04,0);
    addRail(materials.copper,2.35);
    for(const x of [-1.08,1.08]){
      for(const z of [-0.41,0.41]){
        addPart('Wind bridge mast',new THREE.CylinderGeometry(0.035,0.05,0.92,6),materials.copper,x*scale,2.66,z*scale);
        addPart('Wind bridge banner',new THREE.PlaneGeometry(0.34*scale,0.24),materials.windCloth,x*scale,2.88,z*scale,0,0,z<0?0.16:-0.16);
      }
    }
  }else if(style==='lightning'){
    addPart('Lightning bridge deck',new THREE.BoxGeometry(2.9*scale,0.2,0.68*scale),materials.stormBlue,0,2.05,0);
    for(const x of [-1.18,1.18]){
      for(const z of [-0.38,0.38]) addPart('Lightning conductor',new THREE.CylinderGeometry(0.045,0.065,1.1,7),materials.gold,x*scale,2.65,z*scale);
    }
    for(const z of [-0.38,0.38]){
      addPart('Lightning catenary rail',new THREE.TorusGeometry(1.18*scale,0.035,6,24,Math.PI),materials.gold,0,2.18,z*scale);
    }
  }else if(style==='bamboo'){
    addPart('Bamboo bridge deck',new THREE.BoxGeometry(2.9*scale,0.17,0.68*scale),materials.timber,0,2.05,0);
    for(const x of [-1.16,1.16]){
      for(const z of [-0.4,0.4]) addPart('Bamboo covered post',new THREE.CylinderGeometry(0.055,0.07,0.92,7),materials.bamboo,x*scale,2.56,z*scale);
    }
    addPart('Bamboo covered roof',new THREE.BoxGeometry(2.98*scale,0.09,0.68*scale),materials.bamboo,0,3.06,-0.25*scale,-0.48);
    addPart('Bamboo covered roof',new THREE.BoxGeometry(2.98*scale,0.09,0.68*scale),materials.bamboo,0,3.06,0.25*scale,0.48);
  }else if(style==='rope'){
    addPart('Rope bridge plank deck',new THREE.BoxGeometry(2.9*scale,0.16,0.62*scale),materials.timber,0,2.03,0);
    for(const x of [-1.18,1.18]){
      for(const z of [-0.38,0.38]) addPart('Rope bridge post',new THREE.CylinderGeometry(0.045,0.06,0.94,7),materials.darkTimber,x*scale,2.55,z*scale);
    }
    for(const z of [-0.38,0.38]){
      addPart('Rope suspension cable',new THREE.TorusGeometry(1.18*scale,0.025,5,22,Math.PI),materials.rope,0,2.2,z*scale);
      for(const x of [-0.72,-0.24,0.24,0.72]) addPart('Rope vertical tie',new THREE.CylinderGeometry(0.012,0.012,0.42,5),materials.rope,x*scale,2.39,z*scale);
    }
  }else{
    addPart('Timber bridge deck',new THREE.BoxGeometry(2.8*scale,0.18,0.6*scale),materials.timber,0,2.05,0);
    addRail(materials.darkTimber);
  }

  group.name=`Atlas bridge - ${style}`;
  group.userData.bridgeStyle=style;
  group.position.set(cx,0,-cy);
  group.rotation.y=rotation;
  return group;
}

const ATLAS_WATERFALL_MATERIALS={
  water:new THREE.MeshStandardMaterial({
    color:0x86bfc3,emissive:0x173f43,emissiveIntensity:0.1,
    transparent:true,opacity:0.82,side:THREE.DoubleSide,roughness:0.48,
    depthWrite:false,vertexColors:true,
  }),
  pool:new THREE.MeshStandardMaterial({color:0x3e8588,transparent:true,opacity:0.7,roughness:0.5,depthWrite:false}),
  foam:new THREE.MeshStandardMaterial({color:0xd8e3d9,transparent:true,opacity:0.76,roughness:0.92,depthWrite:false}),
  mist:new THREE.MeshBasicMaterial({color:0xdce5df,transparent:true,opacity:0.22,depthWrite:false,side:THREE.DoubleSide}),
  mountainRock:new THREE.MeshStandardMaterial({color:0x555c59,roughness:1,flatShading:true}),
  forestRock:new THREE.MeshStandardMaterial({color:0x596052,roughness:1,flatShading:true}),
  moss:new THREE.MeshStandardMaterial({color:0x425f3b,roughness:1,flatShading:true}),
};

function makeAtlasWaterRibbon(width,height,seed=0){
  const geometry=new THREE.PlaneGeometry(width,height,4,12);
  const positions=geometry.getAttribute('position');
  const uvs=geometry.getAttribute('uv');
  const colors=new Float32Array(positions.count*3);
  const pale=new THREE.Color(0xb8d8d3),deep=new THREE.Color(0x4b969d),pigment=new THREE.Color();
  for(let i=0;i<positions.count;i++){
    const u=uvs.getX(i),v=uvs.getY(i);
    const taper=0.74+v*0.26;
    positions.setX(i,positions.getX(i)*taper+Math.sin(v*13+seed)*width*0.045);
    positions.setZ(i,Math.sin(v*18+u*5+seed)*0.045+(Math.abs(u-0.5)*0.035));
    pigment.copy(deep).lerp(pale,0.38+v*0.36+(1-Math.abs(u-0.5)*2)*0.18);
    colors[i*3]=pigment.r; colors[i*3+1]=pigment.g; colors[i*3+2]=pigment.b;
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeAtlasWaterfall(cx, cy, height=4, style='mountain'){
  const group=new THREE.Group();
  const materials=ATLAS_WATERFALL_MATERIALS;
  const isForest=style==='forest';
  const rockMaterial=isForest?materials.forestRock:materials.mountainRock;
  const rockCount=isForest?8:7;

  const rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.68,0),rockMaterial,rockCount);
  const rockDummy=new THREE.Object3D();
  for(let i=0;i<rockCount;i++){
    const side=i%2?-1:1;
    const lane=Math.floor(i/2);
    const rockHeight=height*(0.55+((i*17)%5)*0.075);
    rockDummy.scale.set(1+lane*0.1,rockHeight,0.78+((i*3)%4)*0.08);
    rockDummy.position.set(side*(0.68+lane*0.34),1.5+rockHeight*0.49,-0.2-lane*0.08);
    rockDummy.rotation.set(0.08*side,0.22*i,0.05*side);
    rockDummy.updateMatrix(); rocks.setMatrixAt(i,rockDummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate=true; rocks.name='Waterfall rock escarpment';
  rocks.castShadow=true; rocks.receiveShadow=true; group.add(rocks);

  const ribbons=isForest
    ? [{x:-0.2,y:1.74,w:0.78,h:height,seed:1.6},{x:0.58,y:1.74,w:0.3,h:height*0.72,seed:4.1}]
    : [{x:-0.42,y:1.74,w:0.34,h:height*0.9,seed:0.7},{x:0,y:1.74,w:0.48,h:height,seed:2.4},{x:0.46,y:1.74,w:0.25,h:height*0.78,seed:5.2}];
  ribbons.forEach((r,index)=>{
    const ribbon=new THREE.Mesh(makeAtlasWaterRibbon(r.w,r.h,r.seed),materials.water);
    ribbon.name='Layered waterfall ribbon';
    ribbon.position.set(r.x,r.y+r.h/2,0.1+index*0.025);
    ribbon.renderOrder=3; group.add(ribbon);
  });

  if(isForest){
    for(const [x,y,w] of [[-0.25,1.72+height*0.64,1.25],[0.5,1.72+height*0.37,0.72]]){
      const ledge=new THREE.Mesh(new THREE.BoxGeometry(w,0.18,0.72),materials.moss);
      ledge.name='Forest waterfall moss ledge'; ledge.position.set(x,y,-0.02);
      ledge.rotation.z=x*0.08; ledge.castShadow=true; group.add(ledge);
    }
  }

  const pool=new THREE.Mesh(new THREE.CircleGeometry(isForest?1.55:1.35,32),materials.pool);
  pool.name='Waterfall shaded plunge pool'; pool.rotation.x=-Math.PI/2; pool.position.set(0,1.66,0.42);
  pool.renderOrder=2; group.add(pool);
  for(const radius of [0.54,0.96]){
    const foam=new THREE.Mesh(new THREE.TorusGeometry(radius,0.035,6,28),materials.foam);
    foam.name='Waterfall plunge foam'; foam.rotation.x=Math.PI/2; foam.position.set(0,1.69,0.38);
    foam.renderOrder=4; group.add(foam);
  }

  const mistCount=isForest?10:8;
  const mist=new THREE.InstancedMesh(new THREE.CircleGeometry(0.24,10),materials.mist,mistCount);
  const dummy=new THREE.Object3D();
  for(let i=0;i<mistCount;i++){
    const angle=(i/mistCount)*Math.PI*2;
    const radius=0.25+(i%4)*0.18;
    dummy.position.set(Math.cos(angle)*radius,1.86+(i%3)*0.12,0.24+Math.sin(angle)*0.28);
    dummy.rotation.set(0,0,angle*0.23);
    dummy.scale.setScalar(0.72+(i%5)*0.13); dummy.updateMatrix(); mist.setMatrixAt(i,dummy.matrix);
  }
  mist.instanceMatrix.needsUpdate=true; mist.name='Instanced waterfall mist'; mist.renderOrder=5; group.add(mist);

  group.name=`Atlas waterfall - ${style}`;
  group.userData.waterfallStyle=style;
  group.position.set(cx,0,-cy);
  return group;
}

function makeAtlasSettlement(cx,cy,opts={}){
  const count=opts.count ?? 18;
  const scale=opts.scale ?? 1;
  const group=new THREE.Group();
  group.position.set(cx,0,-cy);
  const bodyMat=new THREE.MeshStandardMaterial({color:opts.wall ?? 0xbda777,roughness:0.95});
  const roofMat=new THREE.MeshStandardMaterial({color:opts.roof ?? 0x744a32,roughness:0.9,flatShading:true});
  const bodies=new THREE.InstancedMesh(new THREE.BoxGeometry(0.58,0.5,0.52),bodyMat,count);
  const roofs=new THREE.InstancedMesh(new THREE.ConeGeometry(0.48,0.5,4),roofMat,count);
  const d=new THREE.Object3D();
  const baseY=opts.height ?? 2.25;
  for(let i=0;i<count;i++){
    const a=(i/count)*Math.PI*2+(i%3)*0.23;
    const ring=0.8+Math.floor(i/6)*0.78+(i%2)*0.18;
    const x=Math.cos(a)*ring, z=Math.sin(a)*ring*0.72;
    const s=(0.7+((i*37)%10)/22)*scale;
    d.position.set(x,baseY,z); d.rotation.set(0,a+Math.PI/4,0); d.scale.setScalar(s); d.updateMatrix();
    bodies.setMatrixAt(i,d.matrix);
    d.position.y=baseY+0.48*s; d.rotation.y=a+Math.PI/4; d.updateMatrix();
    roofs.setMatrixAt(i,d.matrix);
  }
  bodies.instanceMatrix.needsUpdate=true;
  roofs.instanceMatrix.needsUpdate=true;
  bodies.castShadow=roofs.castShadow=true;
  bodies.receiveShadow=true;
  group.add(bodies,roofs);
  return group;
}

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

/* ---------- ambient terrain fillers ---------- */

// Stylized mountain peak cluster — fills empty land
function makePeakCluster(cx, cy, count=6, scale=1.0, palette='stone', baseY=1.2){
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
  } else if(palette === 'snow'){
    palA = new THREE.MeshStandardMaterial({color:0xc5e1e2, roughness:0.9, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x80b7bd, roughness:0.82, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0xf0f7f2, roughness:0.95, flatShading:true});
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
    peak.position.set(cx + Math.cos(a)*r, baseY+h/2, cz + Math.sin(a)*r);
    peak.rotation.y = Math.random()*Math.PI;
    g.add(peak);
    // chunky base boulder
    if(Math.random()>0.4){
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55*scale, 0), pal[(i+1)%3]);
      b.position.set(peak.position.x + (Math.random()-0.5)*1.2, baseY+0.4*scale, peak.position.z + (Math.random()-0.5)*1.2);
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

// Pays du Feu — forests AROUND Konoha (city occupies center)
scene.add(forestCluster(12, 12, 35, 7, 0x6f9054, 1, 'broadleaf'));     // NE of Konoha
scene.add(forestCluster(-18, -2, 45, 10, 0x7d9c5e, 1, 'broadleaf'));  // W of Konoha
scene.add(forestCluster(12, -4, 30, 7, 0x83a25e, 1, 'broadleaf'));    // SE of Konoha
scene.add(forestCluster(-8, -12, 35, 8, 0x76995a, 1, 'broadleaf'));   // S of Konoha
// scattered groves in Earth / Wind borders
scene.add(forestCluster(-22, 6, 22, 8, 0x8aa66a, 0.9, 'pine'));
scene.add(forestCluster(-18, -10, 18, 6, 0x95ad78, 0.86, 'broadleaf'));
// Lightning country pine forests
scene.add(forestCluster(36, 18, 26, 8, 0x6d8c52, 1.05, 'pine'));
// Water country damp groves
scene.add(forestCluster(43, -10, 20, 6, 0x6b9558, 1, 'cypress'));
// Peripheral atlas biomes
scene.add(forestCluster(20, 3, 30, 4, 0x28543a, 1, 'pine'));
scene.add(forestCluster(82, 9, 300, 15, 0x24592c, 1.3, 'bamboo'));
scene.add(forestCluster(-8, -42, 110, 7, 0x315c2c, 1.05, 'broadleaf'));
scene.add(forestCluster(31, -41, 84, 6, 0x2f5238, 1.08, 'cypress'));
scene.add(forestCluster(9, -57, 96, 7, 0x376531, 1.02, 'broadleaf'));

// Continental rivers — flat pigment ribbons with widening mouths and muddy
// banks, integrated into the terrain instead of hovering as emissive tubes.
const atlasRiverNetwork=new THREE.Group(); atlasRiverNetwork.name='Atlas painterly river network';
const atlasRivers=ATLAS_RIVER_PATHS.map((points,index)=>makeAtlasRiver(points,{
  width:index<2?0.48:0.42,
  bankColor:index===2||index===3?0x66705e:0x716d58,
  edgeColor:index>=4?0x497879:0x3d7475,
}));
atlasRiverNetwork.add(...atlasRivers,makeRiverSandbars(atlasRivers)); scene.add(atlasRiverNetwork);
globalThis.AtlasRiverNetwork=Object.freeze({group:atlasRiverNetwork,rivers:atlasRivers,sandbars:atlasRiverNetwork.getObjectByName('Instanced river sandbars')});

// Ochre trade roads and pilgrimage paths. These are flat illustrated ribbons,
// not glowing tubes, so the road network reads as part of the terrain.
const atlasRoadNetwork=new THREE.Group(); atlasRoadNetwork.name='Atlas road and pilgrimage network';
const atlasRoads=ATLAS_ROAD_PATHS.map((points,index)=>makeAtlasRoad(points,{
  width:index===5?0.42:0.34,height:1.88,color:index===6?0xb8a27d:0xbd955d,edgeColor:index===6?0x68665d:0x765735,opacity:0.92,
}));
atlasRoadNetwork.add(...atlasRoads,makeRoadMilestones(atlasRoads)); scene.add(atlasRoadNetwork);
globalThis.AtlasRoadNetwork=Object.freeze({group:atlasRoadNetwork,roads:atlasRoads,milestones:atlasRoadNetwork.getObjectByName('Instanced roadside milestones')});

  scene.add(makeAtlasBridge(-39, 6, -0.55, 0.85, 'earth'));
  scene.add(makeAtlasBridge(-13, 7, 0.12, 0.8, 'fire'));
  scene.add(makeAtlasBridge(-24, -16, -0.42, 0.82, 'wind'));
  scene.add(makeAtlasBridge(34, 20, -0.48, 0.78, 'lightning'));
  scene.add(makeAtlasBridge(82, 10, -0.52, 0.84, 'bamboo'));
  scene.add(makeAtlasBridge(-7.5, -41, 0.1, 0.72, 'rope'));
scene.add(makeAtlasWaterfall(19, 37, 5.2, 'mountain'));
scene.add(makeAtlasWaterfall(32, -39, 4.2, 'forest'));
scene.add(makeAtlasSettlement(20,3,{count:12,scale:0.72,height:2.45,roof:0x3f5034}));
scene.add(makeAtlasSettlement(74,8,{count:20,scale:0.78,height:2.8,roof:0x48602d}));
scene.add(makeAtlasSettlement(92,4,{count:14,scale:0.72,height:2.45,roof:0x5d3e2b}));
scene.add(makeAtlasSettlement(-7,-38,{count:14,scale:0.7,height:2.35,roof:0x70452d}));
scene.add(makeAtlasSettlement(8,-56,{count:16,scale:0.74,height:2.35,roof:0x6a412c}));
scene.add(makeAtlasSettlement(31,-48,{count:10,scale:0.68,height:2.7,roof:0x4c4240,wall:0xc9c3ae}));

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
scene.add(makePeakCluster(-22, 41, 15, 1.35, 'snow', 4.1));   // western polar crown
scene.add(makePeakCluster(19, 42, 17, 1.45, 'snow', 4.2));    // eastern polar crown
scene.add(makePeakCluster(-31, 42, 9, 1.0, 'snow', 3.8));
scene.add(makePeakCluster(-10, 40, 9, 1.0, 'snow', 3.8));
scene.add(makePeakCluster(10, 41, 9, 1.05, 'snow', 3.9));
scene.add(makePeakCluster(29, 39, 9, 1.0, 'snow', 3.8));
scene.add(makePeakCluster(70, 15, 9, 1.0, 'forest', 2.6));    // eastern highlands
scene.add(makePeakCluster(94, 8, 8, 0.9, 'forest', 2.5));
scene.add(makePeakCluster(78, 16, 11, 1.35, 'forest', 2.9));
scene.add(makePeakCluster(89, 14, 10, 1.25, 'forest', 2.8));
scene.add(makePeakCluster(31, -40, 10, 1.05, 'snow', 3.2));   // Frost Fang island
scene.add(makePeakCluster(-8, -44, 7, 0.9, 'forest'));   // Tea peninsula
scene.add(makePeakCluster(9, -57, 6, 0.82, 'forest'));   // Sea country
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
const sunaVillage = makeSunaVillage(-32, -15);   // Hidden Sand
const iwaVillage = makeIwaVillage(-36, 14);      // Hidden Stone
const kumoVillage = makeKumoVillage(35, 19);     // Hidden Cloud
const kiriVillage = makeKiriVillage(42, -7);     // Hidden Mist
scene.add(sunaVillage, iwaVillage, kumoVillage, kiriVillage);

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
