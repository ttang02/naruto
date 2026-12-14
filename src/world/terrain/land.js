/* The landmasses, their coasts and shore glow, the relief, the mist banks and `onLand`. */
import * as THREE from 'three';
import { ATLAS_LAND_SPECS, HEIGHT_HOTSPOTS, smoothstep, terrainNoise, VILLAGE_SITES } from '../../data/atlas-layout.js';
import { PALETTE } from '../../data/world.js';

export async function buildTerrainLand({ stage, breathe }) {
const {
  canvas, renderer, scene, territoryColor, waterMat,
} = stage;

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

for(const {poly,color} of ATLAS_LAND_SPECS){
  // Cartographic coast: a restrained pigment wash, a dark ink contour and a
  // narrow broken-water highlight. Normal blending prevents the former neon
  // line from clipping to white when islands overlap in the atlas view.
  shoreGroup.add(makeShore(poly,0.95,{opacity:0.055,y:-0.42,color:0x1f7774}));
  shoreGroup.add(makeCoastline(poly,{radius:0.13,opacity:0.76,y:-0.01,color:0x123d3e}));
  shoreGroup.add(makeCoastline(poly,{radius:0.042,opacity:0.58,y:0.025,color:0x72c5bb}));
  landGroup.add(makeLand(poly, color ? {fixedColor:color} : {}));
  await breathe();   // one landmass at a time: this is the first long stretch of the build
}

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
for(const mesh of [...landGroup.children]){
  if(!mesh.userData.pts) continue; // skip shore halos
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
  await breathe();   // the relief of one landmass is the heaviest single step
}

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

// What the parts after this one read from it.
return {
  atlasBumpTexture, atlasLandTexture, landGroup, makeLandDisc, mist,
  mist2, mistMat, onLand,
};
}
