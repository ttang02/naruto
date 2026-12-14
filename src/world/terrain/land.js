/* The landmasses, their shores, the relief and its pigments, the mist banks, `onLand` and `heightAt`. */
import * as THREE from 'three';
import { ATLAS_LAND_SPECS, HEIGHT_HOTSPOTS, smoothstep, terrainNoise, VILLAGE_SITES } from '../../data/atlas-layout.js';
import { painted } from '../konoha/paint.js';
import { biomeOf, paintGround } from '../environment/pigments.js';
import { raiseShores } from '../environment/coast.js';
import { ground } from '../environment/ground.js';

export async function buildTerrainLand({ stage, breathe }) {
const {
  getSceneQualityTier, scene, territoryColor, waterMat,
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

  // Keep every face that touches the land, and pull its outer corners back onto
  // the coastline: the shore follows the polygon instead of the grid's steps.
  const idx = geo.index;
  const kept = [];
  for(let f=0; f<idx.count; f+=3){
    const face = [idx.getX(f), idx.getX(f+1), idx.getX(f+2)];
    if(!face.some((v) => mask[v])) continue;
    kept.push(...face);
    for(const v of face){
      if(mask[v] || arr[v*3+1] > -1) continue;
      const [px, py] = nearestOnEdge(arr[v*3], -arr[v*3+2], pts);
      arr[v*3] = px; arr[v*3+1] = 0.08; arr[v*3+2] = -py;
      const col = opts.fixedColor ? new THREE.Color(opts.fixedColor) : territoryColor(px, -py);
      colors[v*3]=col.r; colors[v*3+1]=col.g; colors[v*3+2]=col.b;
    }
  }
  geo.setIndex(kept);

  geo.setAttribute('color', new THREE.BufferAttribute(colors,3));
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const m = new THREE.Mesh(geo, landMaterial);
  m.receiveShadow = true;
  m.castShadow = true;
  m.position.y = opts.y ?? 0;
  m.userData.pts = pts; // store for terrain displacement edge-fade
  m.userData.grid = { mnX, mxY, w, h, segsX, segsY };
  return m;
}

const landMaterial = painted({ brush: 0.15, scale: 1.5, boost: 1.34, side: THREE.DoubleSide });
landMaterial.name = 'Atlas painted ground';

const shoreGroup = new THREE.Group();
shoreGroup.name = 'Atlas shores';
scene.add(shoreGroup);

const landGroup = new THREE.Group();
landGroup.name = 'Atlas landmasses';
scene.add(landGroup);


const COAST_REACH = 7;   // world units, as the ocean shader reads it
// Precompute a coast-distance texture once. The ocean shader then needs only
// one lookup per pixel to place shallow water and breaking foam around every island.
function buildAtlasCoastDistanceMap(specs){
  const size = getSceneQualityTier() === 'eco' ? 512 : 1024;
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

  const coastWidth = COAST_REACH * size / worldSpan;   // in texels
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

const shores = [];
for(const {poly,color} of ATLAS_LAND_SPECS){
  landGroup.add(makeLand(poly, color ? {fixedColor:color} : {}));
  const cx = poly.reduce((sum,p) => sum+p[0], 0)/poly.length, cy = poly.reduce((sum,p) => sum+p[1], 0)/poly.length;
  // The main continent has no colour of its own: its shore takes the grass one.
  shores.push({ poly, biome: color ? biomeOf(new THREE.Color(color)) : biomeOf(territoryColor(cx, -cy)) });
  await breathe();   // one landmass at a time: this is the first long stretch of the build
}
raiseShores(shoreGroup, shores);
await breathe();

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

  const shoreDistance = new Float32Array(pos.count);
  for(let i=0; i<pos.count; i++){
    const vx=arr[i*3], vy=arr[i*3+1], vz=arr[i*3+2];
    if(vy < -1) continue; // skip underwater verts

    // edge fade: 0 at coast, 1 toward interior
    const eDist = distToEdge(vx, -vz, pts);
    shoreDistance[i] = eDist;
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

    // flatten village clearings into level plateaus (blend out mountains);
    // where two overlap, the level is shared by how much each one claims
    let clear = 0, claimed = 0, level = 0;
    for(const vs of VILLAGE_SITES){
      const claim = 1 - smoothstep(vs.r * 0.62, vs.r, Math.hypot(vx - vs.x, vz - vs.z));
      if(claim > clear) clear = claim;
      claimed += claim * claim; level += claim * claim * vs.level;
    }
    if(clear > 0) finalBump = finalBump * (1 - clear) + (level / claimed) * clear;

    arr[i*3+1] += finalBump;
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  paintGround(mesh.geometry, shoreDistance);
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

function nearestOnEdge(px, py, poly){
  let best = poly[0], reach = Infinity;
  for(let i=0, j=poly.length-1; i<poly.length; j=i++){
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    const dx = bx-ax, dy = by-ay, length = dx*dx+dy*dy;
    const t = length > 0 ? Math.max(0, Math.min(1, ((px-ax)*dx+(py-ay)*dy)/length)) : 0;
    const x = ax+t*dx, y = ay+t*dy, d = Math.hypot(px-x, py-y);
    if(d < reach){ reach = d; best = [x, y]; }
  }
  return best;
}

/* The height of the ground at a point of the world, read from the very
   triangles that draw it. Off the land it is the height of the shore's lip. */
function heightAt(x, z){
  for(const mesh of landGroup.children){
    const { mnX, mxY, w, h, segsX, segsY } = mesh.userData.grid;
    const gx = (x - mnX)/w*segsX, gz = (z + mxY)/h*segsY;
    if(gx < 0 || gz < 0 || gx >= segsX || gz >= segsY) continue;
    const ix = Math.floor(gx), iz = Math.floor(gz), u = gx-ix, v = gz-iz;
    const at = mesh.geometry.attributes.position;
    const y = (i, j) => at.getY(i + (segsX+1)*j);
    const a = y(ix, iz), b = y(ix, iz+1), c = y(ix+1, iz+1), d = y(ix+1, iz);
    const corners = u+v <= 1 ? [a, b, d] : [b, c, d];
    if(corners.some((value) => value < -1)) continue;
    return u+v <= 1 ? a + (d-a)*u + (b-a)*v : c + (b-c)*(1-u) + (d-c)*(1-v);
  }
  return 0.1;
}

ground.heightAt = heightAt;
ground.lite = getSceneQualityTier() === 'eco';

// What the parts after this one read from it.
return {
  landGroup,
  mist2, mistMat, onLand,
};
}
