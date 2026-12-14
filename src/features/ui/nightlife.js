/* The lamps, stars, kanji, lanterns, aurora, lava, rain, sand and blossom that move on the map. */
import * as THREE from 'three';
import { ELKANJI } from '../../data/lore.js';
import { LOCATIONS } from '../../data/world.js';
import { dayNight } from '../../core/day-night.js';

export function buildUiNightlife({ stage }) {
const {
  _softTex, camera, moon, moonHalo, passiveMotionEnabled, scene,
  SKY_MOON_DIR,
} = stage;


/* ---------- night life: village lamps · battle beacons · moonlit monuments ---------- */
// warm window lamps that glow after dusk over each major village
const LAMP_SITES = [
  {x:-3,z:5,r:5,n:40}, {x:-32,z:-15,r:5,n:34}, {x:-36,z:14,r:4.5,n:30},
  {x:35,z:19,r:5,n:34}, {x:42,z:-7,r:5,n:30},
];
// Round glows, not squares: they hang among the houses without being fitted to them.
const _lampGlow = document.createElement('canvas'); _lampGlow.width = _lampGlow.height = 64;
{ const g=_lampGlow.getContext('2d'), halo=g.createRadialGradient(32,32,0,32,32,32);
  halo.addColorStop(0,'#fff'); halo.addColorStop(0.22,'#fff'); halo.addColorStop(0.45,'rgba(255,255,255,.35)'); halo.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=halo; g.fillRect(0,0,64,64); }
const _lampMat = new THREE.MeshBasicMaterial({color:0xffcf7a, map:new THREE.CanvasTexture(_lampGlow), transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending});
let _lampCount = 0; LAMP_SITES.forEach(s=> _lampCount += s.n);
const lampInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34,0.34), _lampMat, _lampCount);
lampInst.frustumCulled = false;
{ let idx=0; const d=new THREE.Object3D();
  for(const s of LAMP_SITES){ for(let i=0;i<s.n;i++){
    const a=Math.random()*Math.PI*2, rr=Math.sqrt(Math.random())*s.r;
    d.position.set(s.x+Math.cos(a)*rr, 1.45+Math.random()*1.7, -s.z+Math.sin(a)*rr);
    d.scale.setScalar(0.65+Math.random()*0.7); d.updateMatrix();
    lampInst.setMatrixAt(idx++, d.matrix);
  }}
}
scene.add(lampInst);
// pulsing red beacons at battle sites
const _beacons = [];
LOCATIONS.filter(l=>l.kind==='battle').forEach(l=>{
  const ring=new THREE.Mesh(new THREE.RingGeometry(1.4,2.3,40),
    new THREE.MeshBasicMaterial({color:0xd83a2a, transparent:true, opacity:0.5, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
  ring.rotation.x=-Math.PI/2; ring.position.set(l.x,1.42,-l.z); scene.add(ring);
  _beacons.push(ring);
});
// cool moonlight on the great monuments (Konoha cliff + Valley statues)
const _moonLights = [];
[[-3,12,-9],[11,12,-11]].forEach(([x,y,z])=>{
  const pl=new THREE.PointLight(0x9fb8e8, 0, 70); pl.position.set(x,y,z); scene.add(pl); _moonLights.push(pl);
});
// warm lamp reflections shimmering on the sea around coastal villages (Kiri + Vagues)
const _lampReflMat = new THREE.MeshBasicMaterial({map:_softTex, color:0xffb050, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending});
const _lampReflSites = [{x:42,z:7,r:8,n:16},{x:1,z:21,r:6,n:10}];
let _lampReflN = 0; _lampReflSites.forEach(s=>_lampReflN+=s.n);
const lampReflInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9,0.35), _lampReflMat, _lampReflN);
lampReflInst.frustumCulled = false;
const _lampRefl = [];
{ const d=new THREE.Object3D(); let idx=0;
  for(const s of _lampReflSites){ for(let i=0;i<s.n;i++){
    const a=Math.random()*Math.PI*2, rr=(0.5+Math.sqrt(Math.random())*0.7)*s.r;
    const wx=s.x+Math.cos(a)*rr, wz=s.z+Math.sin(a)*rr;
    d.position.set(wx,-2.28,wz); d.rotation.x=-Math.PI/2; d.updateMatrix();
    lampReflInst.setMatrixAt(idx++, d.matrix);
    _lampRefl.push({ph:Math.random()*6.28});
  }}
}
scene.add(lampReflInst);

function tickNight(t){
  _lampMat.opacity = dayNight.level * (0.78 + Math.sin(t*3)*0.12);   // lamps fade in + flicker
  _lampReflMat.opacity = dayNight.level * (0.35 + Math.sin(t*2.3)*0.14); // sea reflections shimmer
  const bp = 0.32 + Math.abs(Math.sin(t*1.6))*0.5;               // beacon pulse
  for(const b of _beacons){ b.material.opacity = bp; const sc=1+Math.sin(t*1.6)*0.13; b.scale.set(sc,sc,sc); }
  for(const pl of _moonLights) pl.intensity = dayNight.level * 1.7;   // moonlight at night
}

/* ---------- night sky: starfield + occasional shooting star ---------- */
const _starGeo = new THREE.BufferGeometry();
{ const N=320, pos=new Float32Array(N*3);
  for(let i=0;i<N;i++){ const u=Math.random()*Math.PI*2, R=70+Math.random()*20;
    pos[i*3]=Math.cos(u)*R; pos[i*3+1]=32+Math.random()*42; pos[i*3+2]=Math.sin(u)*R; }
  _starGeo.setAttribute('position', new THREE.BufferAttribute(pos,3));
}
const starMat = new THREE.PointsMaterial({color:0xeaf0ff, size:0.6, transparent:true, opacity:0, depthWrite:false});
const stars = new THREE.Points(_starGeo, starMat); stars.frustumCulled=false; scene.add(stars);
const shootMat = new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending});
const shootStar = new THREE.Mesh(new THREE.PlaneGeometry(4,0.12), shootMat); shootStar.frustumCulled=false;
if(passiveMotionEnabled) scene.add(shootStar);
let _shootT = 3+Math.random()*6, _shootDur = 0;
function tickSky(t, dt){
  starMat.opacity = dayNight.level * 0.8;
  stars.position.copy(camera.position);
  moon.position.copy(camera.position).addScaledVector(SKY_MOON_DIR, 350);
  moonHalo.position.copy(moon.position);
  const moonVisibility = Math.min(1, Math.max(0, (dayNight.level - 0.08) / 0.48));
  moon.material.opacity = moonVisibility;
  moonHalo.material.opacity = moonVisibility * 0.26;
  moon.visible = moonHalo.visible = moonVisibility > 0.01;
  if(!passiveMotionEnabled) return;
  if(dayNight.level > 0.6 && _shootDur <= 0){
    _shootT -= dt;
    if(_shootT <= 0){ _shootDur = 0.9;
      shootStar.position.set(-30+Math.random()*60, 42+Math.random()*14, -20+Math.random()*40);
      shootStar.rotation.z = -0.5 - Math.random()*0.4;
      _shootT = 5 + Math.random()*9;
    }
  }
  if(_shootDur > 0){ _shootDur -= dt; shootMat.opacity = Math.sin((1-_shootDur/0.9)*Math.PI)*0.9; shootStar.position.x += dt*42; shootStar.position.y -= dt*16; }
  else shootMat.opacity = 0;
}

/* ---------- floating element kanji over the great nations ---------- */
function _kanjiTex(ch, hex){
  const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
  g.font='bold 104px serif'; g.textAlign='center'; g.textBaseline='middle';
  g.lineWidth=10; g.strokeStyle='rgba(20,16,10,0.5)'; g.strokeText(ch,64,72);
  g.fillStyle=hex; g.fillText(ch,64,72);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
const _natKanji = [];
LOCATIONS.filter(l=>l.kind==='major' && ELKANJI[l.elt]).forEach(l=>{
  const e=ELKANJI[l.elt];
  const m=new THREE.Mesh(new THREE.PlaneGeometry(3,3), new THREE.MeshBasicMaterial({map:_kanjiTex(e.k,e.c), transparent:true, opacity:0.5, depthWrite:false}));
  m.position.set(l.x, 8.5, -l.z); scene.add(m);
  _natKanji.push({m, base:8.5, ph:Math.random()*6});
});
function tickKanji(t){
  for(const k of _natKanji){ k.m.position.y = k.base + Math.sin(t*0.8+k.ph)*0.5; k.m.quaternion.copy(camera.quaternion); k.m.material.opacity = 0.4 + Math.sin(t*1.3+k.ph)*0.12; }
}
// toggle nation kanji with the « k » key
let kanjiVisible = true;
window.addEventListener('keydown', e=>{
  if((e.key==='k'||e.key==='K') && !(e.target instanceof HTMLInputElement)){
    kanjiVisible = !kanjiVisible; _natKanji.forEach(o=>{ o.m.visible = kanjiVisible; });
  }
});

/* ---------- festival sky lanterns rising over Konoha at night ---------- */
const LANT = {x:-3, z:5};
const lanternMat = new THREE.MeshStandardMaterial({color:0xffb04a, emissive:0xff8a1a, emissiveIntensity:1.2, transparent:true, opacity:0, roughness:0.5, depthWrite:false});
const NLANT = 26;
const lanternInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16,0.12,0.34,8), lanternMat, NLANT);
lanternInst.frustumCulled = false;
const _lantD = new THREE.Object3D();
const _lant = [];
for(let i=0;i<NLANT;i++) _lant.push({x:LANT.x+(Math.random()-0.5)*9, z:-LANT.z+(Math.random()-0.5)*9, y:1.6+Math.random()*9, sp:0.45+Math.random()*0.6, sw:Math.random()*6});
if(passiveMotionEnabled) scene.add(lanternInst);
function tickLanterns(t, dt){
  if(dayNight.level <= 0.05){ if(lanternMat.opacity!==0) lanternMat.opacity = 0; return; }
  lanternMat.opacity = dayNight.level * 0.95;
  for(let i=0;i<NLANT;i++){
    const p=_lant[i]; p.y += p.sp*dt; if(p.y > 12.5) p.y = 1.6;
    _lantD.position.set(p.x + Math.sin(t*0.5+p.sw)*0.3, p.y, p.z + Math.cos(t*0.4+p.sw)*0.3);
    _lantD.scale.setScalar(0.8 + 0.25*Math.sin(t+p.sw)); _lantD.updateMatrix();
    lanternInst.setMatrixAt(i, _lantD.matrix);
  }
  lanternInst.instanceMatrix.needsUpdate = true;
}

/* ---------- aurora over Kumo (Land of Lightning) at night ---------- */
const _aurora = [];
{ const AUR={x:35,z:19}; const cols=[0x4fe0a0,0x49b0e0,0x8a7ce0];
  for(let r=0;r<3;r++){
    const geo=new THREE.PlaneGeometry(26,7,24,1); const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){ const px=pos.getX(i); pos.setZ(i, Math.sin(px*0.35+r)*1.4); pos.setY(i, pos.getY(i)+Math.sin(px*0.2)*0.6); }
    geo.computeVertexNormals();
    const m=new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color:cols[r], transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
    m.position.set(AUR.x, 16+r*1.6, -AUR.z-4); m.rotation.x=-0.5; if(passiveMotionEnabled) scene.add(m); _aurora.push({m, ph:r*1.3});
  }
}
function tickAurora(t){
  for(const a of _aurora){
    a.m.material.opacity = dayNight.level*(0.18 + 0.12*Math.sin(t*0.6+a.ph));
    a.m.position.x = 35 + Math.sin(t*0.15+a.ph)*1.5;
    a.m.rotation.z = Math.sin(t*0.2+a.ph)*0.08;
  }
}

/* ---------- Iwa volcanic cracks — Land of Earth lava fissures ---------- */
// Iwagakure world pos: (-36, y, -14)
const _iwaLava = [];
for(let i=0;i<7;i++){
  const mat=new THREE.MeshBasicMaterial({color:0xff6800, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending});
  const ck=new THREE.Mesh(new THREE.PlaneGeometry(0.09+Math.random()*0.11, 1.3+Math.random()*2.6), mat);
  ck.rotation.x=-Math.PI/2; ck.rotation.z=Math.random()*Math.PI;
  ck.position.set(-36+(Math.random()-0.5)*9, 0.09, -14+(Math.random()-0.5)*9);
  if(passiveMotionEnabled) scene.add(ck); _iwaLava.push({mat, ph:Math.random()*6.28, sp:0.7+Math.random()*0.9});
}
function tickIwaLava(t){
  for(const c of _iwaLava) c.mat.opacity=0.13+Math.sin(t*c.sp+c.ph)*0.08;
}

/* ---------- Kiri drizzle — Bloody Mist extra rain layer ---------- */
// Kiri world pos: (42, y, 7) — supplements existing Kiri fog
const NKRAIN = 110;
const kiriRainMat = new THREE.MeshBasicMaterial({color:0xa8ccdc, transparent:true, opacity:0.45, depthWrite:false});
const kiriRainInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.028,0.52,0.028), kiriRainMat, NKRAIN);
kiriRainInst.frustumCulled = false;
const _kiriRainD = new THREE.Object3D();
const _kiriRain = [];
for(let i=0;i<NKRAIN;i++){
  const a=Math.random()*Math.PI*2, r=Math.sqrt(Math.random())*11;
  _kiriRain.push({wx:42+Math.cos(a)*r, wz:7+Math.sin(a)*r, y:6+Math.random()*10, sp:4.5+Math.random()*3.5});
}
if(passiveMotionEnabled) scene.add(kiriRainInst);
function tickKiriRain(dt){
  for(let i=0;i<NKRAIN;i++){
    const p=_kiriRain[i]; p.y -= p.sp*dt;
    if(p.y < 0.1){ const a=Math.random()*Math.PI*2, r=Math.sqrt(Math.random())*11; p.wx=42+Math.cos(a)*r; p.wz=7+Math.sin(a)*r; p.y=8+Math.random()*7; }
    _kiriRainD.position.set(p.wx, p.y, p.wz); _kiriRainD.rotation.z=0.1; _kiriRainD.updateMatrix();
    kiriRainInst.setMatrixAt(i, _kiriRainD.matrix);
  }
  kiriRainInst.instanceMatrix.needsUpdate = true;
}

/* ---------- Suna sand swirl — Wind Country desert ---------- */
// Suna world pos: (-32, y, 15)
const NSAND = 90;
const sandMat = new THREE.MeshBasicMaterial({color:0xd4a840, transparent:true, opacity:0.35, depthWrite:false, blending:THREE.AdditiveBlending});
const sandInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09,4,4), sandMat, NSAND);
sandInst.frustumCulled = false;
const _sandD = new THREE.Object3D();
const _sand = [];
for(let i=0;i<NSAND;i++) _sand.push({r:1.5+Math.random()*8, a:Math.random()*Math.PI*2, y:0.3+Math.random()*4, sp:0.22+Math.random()*0.52, ph:Math.random()*6});
if(passiveMotionEnabled) scene.add(sandInst);
function tickSand(t){
  for(let i=0;i<NSAND;i++){
    const p=_sand[i]; p.a += p.sp*0.016;
    _sandD.position.set(-32+Math.cos(p.a)*p.r, p.y+Math.sin(t*0.55+p.ph)*0.4, 15+Math.sin(p.a)*p.r);
    _sandD.scale.setScalar(0.5+Math.abs(Math.sin(t*0.75+p.ph))*0.8); _sandD.updateMatrix();
    sandInst.setMatrixAt(i, _sandD.matrix);
  }
  sandInst.instanceMatrix.needsUpdate = true;
}

/* ---------- sakura petals drifting over Konoha ---------- */
// Konoha world pos: (-3, y, -5)
const NSAKURA = 65;
const sakuraMat = new THREE.MeshBasicMaterial({color:0xf09ab2, transparent:true, opacity:0.78, side:THREE.DoubleSide, depthWrite:false});
const sakuraInst = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13,5), sakuraMat, NSAKURA);
sakuraInst.frustumCulled=false;
const _sakuraD = new THREE.Object3D();
const _sakura = [];
for(let i=0;i<NSAKURA;i++) _sakura.push({wx:-3+(Math.random()-0.5)*11, wz:-5+(Math.random()-0.5)*11, y:1+Math.random()*11, sp:0.18+Math.random()*0.42, sw:Math.random()*Math.PI*2, ph:Math.random()*6, ry:Math.random()*Math.PI*2});
if(passiveMotionEnabled) scene.add(sakuraInst);
function tickSakura(t, dt){
  for(let i=0;i<NSAKURA;i++){
    const p=_sakura[i]; p.y-=p.sp*dt; p.sw+=dt*0.85; p.ry+=dt*(0.7+Math.sin(t+p.ph)*0.35);
    if(p.y < 0.1){ p.y=9+Math.random()*7; p.wx=-3+(Math.random()-0.5)*11; p.wz=-5+(Math.random()-0.5)*11; }
    _sakuraD.position.set(p.wx+Math.sin(p.sw)*0.65, p.y, p.wz+Math.cos(p.sw*0.65)*0.4);
    _sakuraD.rotation.set(p.ph, p.ry, t*0.28+p.ph); _sakuraD.scale.setScalar(0.75+Math.sin(t*1.1+p.ph)*0.22);
    _sakuraD.updateMatrix(); sakuraInst.setMatrixAt(i, _sakuraD.matrix);
  }
  sakuraInst.instanceMatrix.needsUpdate=true;
}

// What the parts after this one read from it.
return {
  starMat, tickKanji, tickNight, tickSky,
};
}
