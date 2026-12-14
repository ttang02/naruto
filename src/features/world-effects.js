/* ---------- jumping koi in the sea — ambient life with splash rings ---------- */
import { NarutoJourneyProgress } from './journey-progress.js';
import { NarutoShortcuts } from './shortcuts.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as THREE from 'three';
import gsap from 'gsap';
import { LOCATIONS, ROUTES } from '../data/world.js';
import { NarutoMediaPolicy } from './media-policy.js';
import { dayNight } from '../core/day-night.js';
import { journeyState } from '../core/journey-state.js';

export function buildWorldEffects({ stage, terrain, actors, ui }) {
const {
  _bijuu, _softTex, passiveMotionEnabled, scene, skyDome, water,
} = stage;
const {
  konohaVillage, mist, mist2, mistMat,
} = terrain;
const {
  emitBurst, naruto, sasuke, SASUKE_LAG, triggerShake,
} = actors;
const {
  flyTo, routeFillEl, routePctEl, starMat,
} = ui;

// The cinematics are built after the effects and need them, so a key or a
// button announces the request and cinematics.js answers it.
const requestCinematic = (mode, name) => window.dispatchEvent(new CustomEvent('naruto:cinematic-requested', { detail: { mode, name } }));

const KOI_SITES =[{x:12,z:-3},{x:1,z:-21},{x:8,z:-30},{x:-2,z:28},{x:24,z:4},{x:-50,z:-2}];
const NKOI = KOI_SITES.length;
const koiMat = new THREE.MeshStandardMaterial({color:0xf06a1e, roughness:0.45, metalness:0.05, emissive:0x5a1e08, emissiveIntensity:0.25});
const koiInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5,8,6), koiMat, NKOI);
koiInst.frustumCulled = false;
const _koiD = new THREE.Object3D();
const _koiSplash = [];
const _koi = [];
for(let i=0;i<NKOI;i++){
  _koi.push({...KOI_SITES[i], t:Math.random(), period:4+Math.random()*4, dir:Math.random()*Math.PI*2});
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1,0.5,18),
    new THREE.MeshBasicMaterial({color:0xcfeef5, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false}));
  ring.rotation.x = -Math.PI/2; ring.position.set(KOI_SITES[i].x, -2.2, -KOI_SITES[i].z);
  scene.add(ring); _koiSplash.push(ring);
}
if(passiveMotionEnabled) scene.add(koiInst);
function tickKoi(t, dt){
  for(let i=0;i<NKOI;i++){
    const k = _koi[i];
    k.t += dt / k.period;
    const ph = k.t % 1;            // 0..1 cycle; airborne during first 0.32
    let y, sc, splash=0;
    if(ph < 0.32){
      const a = ph/0.32;            // 0..1 arc
      y = -2.2 + Math.sin(a*Math.PI) * (1.6 + (i%3)*0.4);
      sc = 1;
      if(a < 0.12) splash = 1 - a/0.12;            // splash at launch
      else if(a > 0.88) splash = (a-0.88)/0.12;    // splash at landing
    } else { y = -3.0; sc = 0; }    // hidden underwater
    const lean = ph < 0.16 ? -1 : (ph < 0.32 ? 1 : 0); // nose up then down
    _koiD.position.set(k.x + Math.cos(k.dir)*0.4*Math.sin(ph*6.28), y, -k.z + Math.sin(k.dir)*0.4);
    _koiD.rotation.set(lean*0.9, k.dir, 0);
    _koiD.scale.set(sc*1.0, sc*0.42, sc*0.32);
    _koiD.updateMatrix(); koiInst.setMatrixAt(i, _koiD.matrix);
    const r = _koiSplash[i];
    r.material.opacity = splash * 0.55;
    const rs = 0.6 + (1-splash)*2.4;
    r.scale.set(rs, rs, rs);
  }
  koiInst.instanceMatrix.needsUpdate = true;
}

/* ---------- day-cycle clock HUD ---------- */
const clockHud = document.createElement('div');
clockHud.id = 'clock-hud';
clockHud.style.cssText='position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:8px;padding:5px 13px;border-radius:20px;background:rgba(20,16,10,.62);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.12);color:#f6eeda;font:600 12px system-ui;letter-spacing:.03em;pointer-events:none';
clockHud.innerHTML='<span id="clock-icon" style="font-size:15px">☀</span><span id="clock-label">Jour</span>';
document.body.appendChild(clockHud);
const _clkIcon = clockHud.querySelector('#clock-icon');
const _clkLabel = clockHud.querySelector('#clock-label');
let _clkLast = '';
function tickClock(t){
  const cycle = (t % 60) / 60;
  let icon, label;
  if(cycle < 0.33){ icon='☀'; label='Jour'; }
  else if(cycle < 0.45){ icon='🌇'; label='Crépuscule'; }
  else if(cycle < 0.78){ icon='🌙'; label='Nuit'; }
  else { icon='🌅'; label='Aube'; }
  const key = icon+label;
  if(key !== _clkLast){ _clkIcon.textContent=icon; _clkLabel.textContent=label; _clkLast=key; }
}

/* ---------- Naruto vs Sasuke comparator (visible when both walk) ---------- */
const duoHud = document.createElement('div');
duoHud.id = 'duo-hud';
duoHud.style.cssText='position:fixed;right:18px;top:64px;z-index:60;display:none;flex-direction:column;gap:7px;padding:12px 14px;border-radius:12px;background:rgba(20,16,10,.74);backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px);border:1px solid rgba(255,255,255,.12);color:#f6eeda;font:12px/1.25 system-ui;min-width:172px;box-shadow:0 14px 40px -16px rgba(0,0,0,.6)';
duoHud.innerHTML =
  '<div style="font-size:10px;letter-spacing:.1em;text-transform:uppercase;opacity:.6">Poursuite</div>'
  + '<div style="display:flex;align-items:center;gap:8px"><span style="width:9px;height:9px;border-radius:50%;background:#ee7a1c;box-shadow:0 0 7px #ee7a1c"></span><b>Naruto</b><span id="duo-n" style="margin-left:auto;opacity:.8;font-variant-numeric:tabular-nums">0%</span></div>'
  + '<div style="display:flex;align-items:center;gap:8px"><span style="width:9px;height:9px;border-radius:50%;background:#4a90c8;box-shadow:0 0 7px #4a90c8"></span><b>Sasuke</b><span id="duo-s" style="margin-left:auto;opacity:.8;font-variant-numeric:tabular-nums">0%</span></div>'
  + '<div style="height:1px;background:rgba(255,255,255,.12);margin:1px 0"></div>'
  + '<div style="display:flex;align-items:center;gap:6px;font-size:11px;opacity:.85">⇆ Écart <span id="duo-d" style="margin-left:auto;font-variant-numeric:tabular-nums">—</span></div>';
document.body.appendChild(duoHud);
const _duoN = duoHud.querySelector('#duo-n');
const _duoS = duoHud.querySelector('#duo-s');
const _duoD = duoHud.querySelector('#duo-d');
function tickDuo(){
  const on = naruto.visible && sasuke.visible;
  if(duoHud.style.display === 'none' && !on) return;
  duoHud.style.display = on ? 'flex' : 'none';
  if(!on) return;
  const np = Math.round(journeyState.t*100);
  _duoN.textContent = np + '%';
  _duoS.textContent = Math.max(0, Math.round((journeyState.t - SASUKE_LAG)*100)) + '%';
  const km = Math.round(naruto.position.distanceTo(sasuke.position) * 18);
  _duoD.textContent = km + ' km';
}

/* ---------- manual timeline scrubber — drag Naruto along the active route ---------- */
const scrubHud = document.createElement('div');
scrubHud.id = 'scrub-hud';
scrubHud.style.cssText='position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:62;display:none;align-items:center;gap:10px;padding:8px 16px;border-radius:22px;background:rgba(20,16,10,.72);backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px);border:1px solid rgba(255,255,255,.12);color:#f6eeda;font:600 11px system-ui;box-shadow:0 14px 40px -16px rgba(0,0,0,.6)';
scrubHud.innerHTML='<span id="scrub-step" style="opacity:.75;letter-spacing:.06em;font-size:10px;max-width:230px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Parcours</span>'
  + '<input id="scrub" type="range" aria-label="Progression du parcours" min="0" max="1" step="0.001" value="0" style="width:200px;accent-color:#ee7a1c;cursor:pointer">'
  + '<span id="scrub-pct" style="font-variant-numeric:tabular-nums;opacity:.85;min-width:34px;text-align:right">0%</span>';
document.body.appendChild(scrubHud);
const _scrub = scrubHud.querySelector('#scrub');
const _scrubPct = scrubHud.querySelector('#scrub-pct');
const _scrubStep = scrubHud.querySelector('#scrub-step');
let _scrubStepText = '';
// Names the arc the marker is on, so the scrubber reads as a story timeline.
function _syncScrubStep(progress){
  const route = (typeof ROUTES !== 'undefined') ? ROUTES[journeyState.phase] : null;
  const label = NarutoJourneyProgress.labelForProgress(route, progress) || 'Parcours';
  if(label === _scrubStepText) return;
  _scrubStepText = label;
  _scrubStep.textContent = label;
  _scrubStep.title = label;
  _scrub.setAttribute('aria-valuetext', label);
}
let _scrubbing = false;
function applyScrub(v){
  if(!journeyState.activeRoute) return;
  journeyState.animating = false;
  journeyState.t = v; journeyState.previousT = v;          // no checkpoint bursts while scrubbing
  journeyState.activeRoute.line.geometry.setDrawRange(0, Math.floor(v * journeyState.activeRoute.total));
  if(journeyState.sasukeRoute) journeyState.sasukeRoute.line.geometry.setDrawRange(0, Math.floor(v * journeyState.sasukeRoute.total));
  const pct = Math.round(v*100);
  if(routeFillEl) routeFillEl.style.transform = `scaleX(${pct / 100})`;
  if(routePctEl) routePctEl.textContent = pct + '%';
  _scrubPct.textContent = pct + '%';
}
_scrub.addEventListener('pointerdown', ()=>{ _scrubbing = true; });
window.addEventListener('pointerup', ()=>{ _scrubbing = false; });
_scrub.addEventListener('input', e=> applyScrub(parseFloat(e.target.value)));
function tickScrub(){
  const on = !!(journeyState.activeRoute && journeyState.activeRoute.curve && naruto.visible);
  scrubHud.style.display = on ? 'flex' : 'none';
  if(!on) return;
  if(!_scrubbing){                  // follow the auto-animation
    _scrub.value = journeyState.t;
    _scrubPct.textContent = Math.round(journeyState.t*100) + '%';
  }
  _syncScrubStep(_scrubbing ? parseFloat(_scrub.value) : journeyState.t);
}

/* ---------- War mode — 4th Great Ninja War: armies converge on the battlefield ---------- */
const WAR_BF = {x:33, z:-18};   // battlefield world pos
const WAR_VILLAGES = [          // allied villages → world (x, -z)
  {x:-3,z:-5},{x:-32,z:15},{x:-36,z:-14},{x:35,z:-19},{x:42,z:7}
];
const warGroup = new THREE.Group(); warGroup.visible = false; scene.add(warGroup);
// converging army markers (allied = orange/blue arrowheads)
const NARMY = 30;
const armyInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.4, 1.1, 5),
  new THREE.MeshStandardMaterial({color:0x2b5f8f, roughness:0.6, emissive:0x12304a, emissiveIntensity:0.4}), NARMY);
armyInst.frustumCulled = false; warGroup.add(armyInst);
const _armyD = new THREE.Object3D();
const _army = [];
for(let i=0;i<NARMY;i++){
  const v = WAR_VILLAGES[i % WAR_VILLAGES.length];
  _army.push({sx:v.x+(Math.random()-0.5)*6, sz:v.z+(Math.random()-0.5)*6, off:(Math.random()-0.5)*5, t:Math.random(), sp:0.05+Math.random()*0.06});
}
// central battlefield beacon ring
const warRing = new THREE.Mesh(new THREE.RingGeometry(2.5, 4.5, 48),
  new THREE.MeshBasicMaterial({color:0xd83020, transparent:true, opacity:0.6, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
warRing.rotation.x = -Math.PI/2; warRing.position.set(WAR_BF.x, 1.5, WAR_BF.z); warGroup.add(warRing);
const warPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 26, 12, 1, true),
  new THREE.MeshBasicMaterial({color:0xff5a2a, transparent:true, opacity:0.16, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
warPillar.position.set(WAR_BF.x, 14, WAR_BF.z); warGroup.add(warPillar);
// DOM red vignette + banner
const warVig = document.createElement('div');
warVig.style.cssText='position:fixed;inset:0;z-index:54;pointer-events:none;opacity:0;transition:opacity .6s;background:radial-gradient(ellipse 80% 80% at 50% 45%, transparent 40%, rgba(150,10,0,.28) 100%)';
const warBanner = document.createElement('div');
warBanner.style.cssText='position:fixed;top:54px;left:50%;transform:translateX(-50%);z-index:60;pointer-events:none;opacity:0;transition:opacity .6s;font:700 13px system-ui;letter-spacing:.12em;color:#ffd9c0;text-shadow:0 2px 14px rgba(180,20,0,.7);background:rgba(40,8,0,.6);padding:6px 16px;border-radius:6px;border:1px solid rgba(220,60,30,.4)';
warBanner.textContent='⚔ 忍界大戦 · Quatrième Grande Guerre Shinobi';
document.body.appendChild(warVig); document.body.appendChild(warBanner);
// toggle button
const warBtn = document.createElement('button');
warBtn.id='war-btn'; warBtn.textContent='⚔ Guerre';
warBtn.style.cssText='position:fixed;left:170px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);letter-spacing:.02em';
document.body.appendChild(warBtn);
let warOn = false;
function toggleWar(){
  warOn = !warOn;
  warGroup.visible = warOn;
  warVig.style.opacity = warOn ? '1' : '0';
  warBanner.style.opacity = warOn ? '1' : '0';
  warBtn.style.background = warOn ? 'rgba(150,30,15,.82)' : 'rgba(20,16,10,.7)';
  warBtn.textContent = warOn ? '⚔ Guerre ✓' : '⚔ Guerre';
}
warBtn.addEventListener('click', ()=> requestCinematic('toggle', 'war'));
window.addEventListener('keydown', e=>{ if((e.key==='g'||e.key==='G') && !(e.target instanceof HTMLInputElement)) requestCinematic('toggle', 'war'); });
function tickWar(t){
  if(!warOn) return;
  for(let i=0;i<NARMY;i++){
    const a=_army[i]; a.t += a.sp*0.016; if(a.t>1) a.t-=1;
    const k=a.t;
    // perpendicular spread so columns don't overlap
    let dx=WAR_BF.x-a.sx, dz=WAR_BF.z-a.sz; const L=Math.hypot(dx,dz)||1; dx/=L; dz/=L;
    const px=-dz, pz=dx;
    const x=a.sx+(WAR_BF.x-a.sx)*k + px*a.off*(1-k);
    const z=a.sz+(WAR_BF.z-a.sz)*k + pz*a.off*(1-k);
    _armyD.position.set(x, 1.6+Math.sin(t*6+i)*0.1, z);
    _armyD.rotation.set(Math.PI/2, 0, -Math.atan2(dx,dz));
    _armyD.scale.setScalar(0.8 + (1-k)*0.3);
    _armyD.updateMatrix(); armyInst.setMatrixAt(i, _armyD.matrix);
  }
  armyInst.instanceMatrix.needsUpdate = true;
  const pulse = 0.4 + Math.abs(Math.sin(t*1.8))*0.45;
  warRing.material.opacity = pulse;
  const rs = 1 + Math.sin(t*1.8)*0.12; warRing.scale.set(rs,rs,rs);
  warPillar.material.opacity = 0.12 + Math.abs(Math.sin(t*1.4))*0.10;
}

/* ---------- Pain's assault — Shinra Tensei levels Konoha, then it is rebuilt ---------- */
const PAIN_C = {x:-3, z:-4};       // Konoha world center
const painGroup = new THREE.Group(); painGroup.visible = false; scene.add(painGroup);
// expanding Almighty-Push shockwave
const painShock = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.7, 56),
  new THREE.MeshBasicMaterial({color:0xeaf2ff, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
painShock.rotation.x = -Math.PI/2; painShock.position.set(PAIN_C.x, 1.4, PAIN_C.z); painGroup.add(painShock);
// dust dome
const painDust = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI*2, 0, Math.PI/2),
  new THREE.MeshBasicMaterial({color:0xcdbb95, transparent:true, opacity:0, depthWrite:false}));
painDust.position.set(PAIN_C.x, 1.25, PAIN_C.z); painGroup.add(painDust);
// crater floor (revealed when flattened) — dark disc + rim ring
const painCrater = new THREE.Mesh(new THREE.CircleGeometry(9.2, 56),
  new THREE.MeshStandardMaterial({color:0x5f4e36, roughness:1, transparent:true, opacity:0}));
painCrater.rotation.x = -Math.PI/2; painCrater.position.set(PAIN_C.x, 1.28, PAIN_C.z); painGroup.add(painCrater);
const painRim = new THREE.Mesh(new THREE.RingGeometry(8.6, 9.6, 56),
  new THREE.MeshStandardMaterial({color:0x4a3b28, roughness:1, transparent:true, opacity:0, side:THREE.DoubleSide}));
painRim.rotation.x = -Math.PI/2; painRim.position.set(PAIN_C.x, 1.3, PAIN_C.z); painGroup.add(painRim);
// explosion blast flash (bright sphere that expands and fades instantly)
const painFlash = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14),
  new THREE.MeshBasicMaterial({color:0xffe6b0, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending}));
painFlash.position.set(PAIN_C.x, 2.4, PAIN_C.z); painGroup.add(painFlash);
// secondary fireballs around the blast
const painFire = [];
for(let i=0;i<5;i++){
  const f = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshBasicMaterial({color:i%2?0xff7a1e:0xffb43a, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending}));
  painGroup.add(f); painFire.push({m:f, a:Math.random()*Math.PI*2, r:2+Math.random()*4, h:1.5+Math.random()*3, ph:Math.random()});
}
// flung debris chunks (analytic ballistic launch from village center)
const NPDEB = 46;
const painDebris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5,0.5,0.5),
  new THREE.MeshStandardMaterial({color:0xc4a878, roughness:0.9, flatShading:true}), NPDEB);
painDebris.frustumCulled = false; painGroup.add(painDebris);
const _painDebD = new THREE.Object3D();
const _painDeb = [];
for(let i=0;i<NPDEB;i++) _painDeb.push({x0:0,z0:0,y0:0,vx:0,vy:0,vz:0,sp:0,ax:0,ay:0,sc:1});
function launchDebris(){
  for(let i=0;i<NPDEB;i++){
    const d=_painDeb[i];
    const a=Math.random()*Math.PI*2, rr=Math.random()*3;
    d.x0=PAIN_C.x+Math.cos(a)*rr; d.z0=PAIN_C.z+Math.sin(a)*rr; d.y0=1.5+Math.random()*2.5;
    const out=4+Math.random()*7;
    d.vx=Math.cos(a)*out; d.vz=Math.sin(a)*out; d.vy=6+Math.random()*8;
    d.sp=2+Math.random()*6; d.ax=Math.random(); d.ay=Math.random();
    d.sc=0.4+Math.random()*1.1;
  }
}
// DOM status banner
const painBanner = document.createElement('div');
painBanner.style.cssText='position:fixed;top:54px;left:50%;transform:translateX(-50%);z-index:60;pointer-events:none;opacity:0;transition:opacity .4s;font:700 13px system-ui;letter-spacing:.1em;color:#e6eeff;text-shadow:0 2px 14px rgba(20,40,80,.8);background:rgba(10,14,28,.62);padding:6px 16px;border-radius:6px;border:1px solid rgba(120,150,220,.4)';
document.body.appendChild(painBanner);

const PAIN_DESTRUCT = 2200, PAIN_HOLD = 1000, PAIN_REBUILD = 2800;
const PAIN_TOTAL = PAIN_DESTRUCT + PAIN_HOLD + PAIN_REBUILD;
let painTL = null, painActive = false, _painDebStart = 0;
function startPain(){
  if(painActive) return;            // already running
  painActive = true;
  painGroup.visible = true;
  launchDebris();
  _painDebStart = performance.now();
  const shake = (amt)=>{ if(typeof triggerShake === 'function') triggerShake(amt); };
  if(typeof emitBurst === 'function'){
    for(let i=0;i<8;i++){ const a=Math.random()*Math.PI*2, r=2+Math.random()*6;
      emitBurst(new THREE.Vector3(PAIN_C.x+Math.cos(a)*r, 2+Math.random()*2, PAIN_C.z+Math.sin(a)*r), 0xcdbb95); }
  }
  // reset visual state before the timeline plays
  painShock.material.opacity = 0; painDust.material.opacity = 0;
  painCrater.material.opacity = 0; painRim.material.opacity = 0; painFlash.material.opacity = 0;
  painFire.forEach(f=> f.m.material.opacity = 0);

  // ---- GSAP timeline: Shinra Tensei → flatten → crater → rebuild ----
  painTL = gsap.timeline({ defaults:{ ease:'none' }, onComplete:()=>{
    konohaVillage.scale.y = 1; painGroup.visible = false; painBanner.style.opacity = '0';
    painActive = false; painTL = null;
  }});
  painTL.addLabel('destruct', 0).addLabel('hold', 2.2).addLabel('rebuild', 3.2);
  // beat — Almighty Push
  painTL.call(()=>{ shake(1.1); painBanner.textContent='神 羅 天 征 · Shinra Tensei'; painBanner.style.color='#dce6ff'; painBanner.style.opacity='1'; }, null, 'destruct');
  // village flattens
  painTL.to(konohaVillage.scale, { y:0.04, duration:2.2, ease:'power2.in' }, 'destruct');
  // shockwave ring
  painTL.fromTo(painShock.scale, {x:1,y:1,z:1}, {x:14,y:14,z:14, duration:2.2}, 'destruct')
        .fromTo(painShock.material, {opacity:0.9}, {opacity:0, duration:2.2}, 'destruct');
  // dust dome (bloom then settle)
  painTL.fromTo(painDust.scale, {x:1,y:0.7,z:1}, {x:16,y:11,z:16, duration:2.2, ease:'power1.out'}, 'destruct')
        .fromTo(painDust.material, {opacity:0}, {opacity:0.5, duration:1.1, ease:'sine.out'}, 'destruct')
        .to(painDust.material, {opacity:0, duration:1.1, ease:'sine.in'}, 'destruct+=1.1');
  // crater reveal
  painTL.fromTo([painCrater.material, painRim.material], {opacity:0}, {opacity:0.88, duration:2.2, ease:'power2.in'}, 'destruct');
  // blast flash
  painTL.fromTo(painFlash.scale, {x:1,y:1,z:1}, {x:24,y:24,z:24, duration:0.5, ease:'power2.out'}, 'destruct')
        .fromTo(painFlash.material, {opacity:0.95}, {opacity:0, duration:0.5, ease:'power2.in'}, 'destruct');
  // fireballs bloom outward
  painFire.forEach(f=>{
    const tx=PAIN_C.x+Math.cos(f.a)*f.r, ty=1.4+f.h, tz=PAIN_C.z+Math.sin(f.a)*f.r, t0=f.ph*0.2;
    painTL.fromTo(f.m.position, {x:PAIN_C.x,y:1.4,z:PAIN_C.z}, {x:tx,y:ty,z:tz, duration:0.9, ease:'power2.out'}, t0)
          .fromTo(f.m.scale, {x:1,y:1,z:1}, {x:4.6,y:4.6,z:4.6, duration:0.9, ease:'power1.out'}, t0)
          .fromTo(f.m.material, {opacity:0}, {opacity:0.7, duration:0.45, ease:'sine.out'}, t0)
          .to(f.m.material, {opacity:0, duration:0.45, ease:'sine.in'}, t0+0.45);
  });
  // aftershocks
  painTL.call(()=>shake(0.4), null, 0.8).call(()=>shake(0.3), null, 1.4);
  // banners
  painTL.call(()=>{ painBanner.textContent='木ノ葉 壊滅 · Konoha rasé'; }, null, 'hold');
  painTL.call(()=>{ painBanner.textContent='再 建 · Reconstruction du village'; painBanner.style.color='#cfe8c0'; }, null, 'rebuild');
  // village rebuilds + crater fades
  painTL.to(konohaVillage.scale, { y:1, duration:2.8, ease:'power2.out' }, 'rebuild')
        .to([painCrater.material, painRim.material], { opacity:0, duration:2.8, ease:'power2.out' }, 'rebuild');
}
function stopPain(){
  if(painTL){ painTL.kill(); painTL = null; }
  konohaVillage.scale.y = 1;
  painGroup.visible = false;
  painBanner.style.opacity = '0';
  painActive = false;
}
// instanced debris can't be GSAP-tweened (InstancedMesh) → analytic ballistics per frame, gated by painActive
function tickPain(){
  if(!painActive) return;
  const e = performance.now() - _painDebStart;
  const te = e/1000;
  const debFade = e > (PAIN_DESTRUCT+PAIN_HOLD)
    ? Math.max(0, 1 - (e-PAIN_DESTRUCT-PAIN_HOLD)/PAIN_REBUILD) : 1;
  for(let i=0;i<NPDEB;i++){
    const d=_painDeb[i];
    const disc = d.vy*d.vy + 19.6*(d.y0-1.3);
    const tLand = (d.vy + Math.sqrt(Math.max(0,disc)))/9.8;   // time to hit ground
    const tc = Math.min(te, tLand);
    const x = d.x0 + d.vx*tc, z = d.z0 + d.vz*tc;
    const y = d.y0 + d.vy*tc - 4.9*tc*tc;
    const rt = Math.min(te, tLand+0.25);
    _painDebD.position.set(x, y, z);
    _painDebD.rotation.set(d.ax+rt*d.sp, d.ay+rt*d.sp*0.7, rt*d.sp*0.5);
    _painDebD.scale.setScalar(d.sc*debFade);
    _painDebD.updateMatrix(); painDebris.setMatrixAt(i, _painDebD.matrix);
  }
  painDebris.instanceMatrix.needsUpdate = true;
}
// toggle button + key
const painBtn = document.createElement('button');
painBtn.id = 'pain-btn'; painBtn.textContent = '🌀 Pain';
painBtn.style.cssText='position:fixed;left:270px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);letter-spacing:.02em';
painBtn.addEventListener('click', ()=> requestCinematic('activate', 'pain'));
document.body.appendChild(painBtn);
window.addEventListener('keydown', e=>{ if((e.key==='x'||e.key==='X') && !(e.target instanceof HTMLInputElement)) requestCinematic('activate', 'pain'); });

/* ---------- Rasengan vs Chidori clash at the Valley of the End ---------- */
const CLASH_C = {x:11, y:5.4, z:-11};   // valley world center, above the falls
const clashGroup = new THREE.Group(); clashGroup.visible = false; scene.add(clashGroup);
// Rasengan — blue spiralling orb
const rasenMat = new THREE.MeshBasicMaterial({color:0x49b6f0, transparent:true, opacity:0.9, depthWrite:false, blending:THREE.AdditiveBlending});
const rasen = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 14), rasenMat); clashGroup.add(rasen);
const rasenRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 8, 28),
  new THREE.MeshBasicMaterial({color:0x8fe0ff, transparent:true, opacity:0.7, depthWrite:false, blending:THREE.AdditiveBlending}));
clashGroup.add(rasenRing);
// Chidori — white-blue crackling orb
const chidoMat = new THREE.MeshBasicMaterial({color:0xeaf4ff, transparent:true, opacity:0.9, depthWrite:false, blending:THREE.AdditiveBlending});
const chido = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), chidoMat); clashGroup.add(chido);
const chidoSpikes = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 0),
  new THREE.MeshBasicMaterial({color:0x9fd0ff, wireframe:true, transparent:true, opacity:0.8, depthWrite:false, blending:THREE.AdditiveBlending}));
clashGroup.add(chidoSpikes);
// collision shock dome + ring
const clashDome = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12),
  new THREE.MeshBasicMaterial({color:0xcfeeff, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending}));
clashDome.position.set(CLASH_C.x, CLASH_C.y, CLASH_C.z); clashGroup.add(clashDome);
const clashRing = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.0, 40),
  new THREE.MeshBasicMaterial({color:0xcfeeff, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
clashRing.position.set(CLASH_C.x, CLASH_C.y, CLASH_C.z); clashGroup.add(clashRing);
let clashOn = false, _clashT = 0, _clashPrevP = 0;
function toggleClash(){
  clashOn = !clashOn; clashGroup.visible = clashOn; _clashT = 0; _clashPrevP = 0;
  clashBtn.style.background = clashOn ? 'rgba(40,90,150,.82)' : 'rgba(20,16,10,.7)';
  clashBtn.textContent = clashOn ? '⚡ Vallée ✓' : '⚡ Vallée';
}
function tickClash(t, dt){
  if(!clashOn) return;
  _clashT += dt * 0.45;
  const p = _clashT % 1;                    // 0..1 loop
  const reach = 3.4 * (p < 0.5 ? (1 - p/0.5) : (p-0.5)/0.5);  // approach then recoil
  rasen.position.set(CLASH_C.x - reach, CLASH_C.y, CLASH_C.z);
  rasenRing.position.copy(rasen.position);
  rasenRing.rotation.x = t*4; rasenRing.rotation.y = t*5;
  rasen.scale.setScalar(1 + Math.sin(t*20)*0.06);
  chido.position.set(CLASH_C.x + reach, CLASH_C.y, CLASH_C.z);
  chidoSpikes.position.copy(chido.position);
  chidoSpikes.rotation.set(t*7, t*6, 0);
  chidoSpikes.scale.setScalar(1 + Math.sin(t*30)*0.12);
  // collision flash when p crosses 0.5
  const collide = (_clashPrevP < 0.5 && p >= 0.5);
  _clashPrevP = p;
  if(collide && typeof emitBurst === 'function'){
    const c = new THREE.Vector3(CLASH_C.x, CLASH_C.y, CLASH_C.z);
    emitBurst(c, 0x8fd0ff); emitBurst(c, 0xffffff);
    if(typeof triggerShake === 'function') triggerShake(0.4);
  }
  // shock dome/ring pulse strongest right after collision (p just over 0.5)
  const cp = (p >= 0.5) ? (p-0.5)/0.5 : 0;
  clashDome.material.opacity = (1-cp) * 0.5 * (p>=0.5?1:0);
  clashDome.scale.setScalar(1 + cp*5);
  clashRing.material.opacity = (1-cp) * 0.7 * (p>=0.5?1:0);
  const rs = 1 + cp*7; clashRing.scale.set(rs, rs, rs);
  clashRing.rotation.x = -Math.PI/2;
}
const clashBtn = document.createElement('button');
clashBtn.id = 'clash-btn'; clashBtn.textContent = '⚡ Vallée';
clashBtn.style.cssText='position:fixed;left:360px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);letter-spacing:.02em';
clashBtn.addEventListener('click', ()=> requestCinematic('toggle', 'clash'));
document.body.appendChild(clashBtn);
window.addEventListener('keydown', e=>{ if((e.key==='c'||e.key==='C') && !(e.target instanceof HTMLInputElement)) requestCinematic('toggle', 'clash'); });

/* ---------- Bijūdama (Tailed Beast Bomb) fired on bijū click ---------- */
const bijudamaGroup = new THREE.Group(); scene.add(bijudamaGroup);
const _bijudama = [];
/* Clicking a tailed beast is noticed by the interface; the blast belongs
   here. Listening rather than being called was the last edge of the cycle
   (docs/modules-es.md). */
// The GLB export below offers the last one struck, so it is remembered here.
let lastBijuu = null;
window.addEventListener('naruto:bijuu-struck', event => {
  const bijuu = event.detail?.bijuu;
  if (!bijuu) return;
  lastBijuu = bijuu;
  fireBijudama(bijuu);
});

function fireBijudama(b){
  if(_bijudama.length > 6) return;        // cap concurrent bombs
  const col = new THREE.Color(b.data.c);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.5,16,12),
    new THREE.MeshBasicMaterial({color:0x0e0e16}));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.64,16,12),
    new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:0.75, depthWrite:false, blending:THREE.AdditiveBlending}));
  core.add(glow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5,0.85,36),
    new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
  ring.rotation.x = -Math.PI/2;
  bijudamaGroup.add(core); bijudamaGroup.add(ring);
  const p = b.m.position;
  _bijudama.push({core, glow, ring, t:0, dt0:0, x:p.x, y:p.y+1.4, z:p.z,
    vy:7+Math.random()*2, vx:(Math.random()-0.5)*2.5, vz:(Math.random()-0.5)*2.5, det:false, col});
}
function tickBijudama(dt){
  for(let i=_bijudama.length-1;i>=0;i--){
    const d=_bijudama[i]; d.t += dt;
    if(!d.det){
      const ch = Math.min(1, d.t/0.4);             // charge in place, then launch
      d.core.scale.setScalar(0.3 + ch*1.0);
      if(d.t > 0.4){
        const te = d.t - 0.4;
        d.core.position.set(d.x + d.vx*te, d.y + d.vy*te - 4.9*te*te, d.z + d.vz*te);
      } else d.core.position.set(d.x, d.y, d.z);
      d.glow.material.opacity = 0.6 + Math.sin(d.t*30)*0.2;
      if(d.t > 1.5 || d.core.position.y < 1.5){      // detonate at apex/descent
        d.det = true; d.dt0 = d.t; d.ring.position.copy(d.core.position);
        if(typeof emitBurst === 'function'){ emitBurst(d.core.position.clone(), d.col.getHex()); emitBurst(d.core.position.clone(), 0xffffff); }
        if(typeof triggerShake === 'function') triggerShake(0.3);
      }
    } else {
      const k = (d.t - d.dt0)/0.6;
      d.core.visible = false;
      d.ring.material.opacity = Math.max(0, 1-k) * 0.85;
      const rs = 1 + k*9; d.ring.scale.set(rs, rs, rs);
      if(k >= 1){
        bijudamaGroup.remove(d.core); bijudamaGroup.remove(d.ring);
        d.core.geometry.dispose(); d.glow.geometry.dispose(); d.ring.geometry.dispose();
        d.core.material.dispose(); d.glow.material.dispose(); d.ring.material.dispose();
        _bijudama.splice(i,1);
      }
    }
  }
}

/* ---------- Cinematic: Kurama's Attack on Konoha (Nine-Tails rampage) ---------- */
const KUR_C = {x:-3, z:-4};
const kuramaSceneGroup = new THREE.Group(); kuramaSceneGroup.visible = false; scene.add(kuramaSceneGroup);
const kurMass = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16, 0, Math.PI*2, 0, Math.PI*0.55),
  new THREE.MeshBasicMaterial({color:0xff6a16, transparent:true, opacity:0.3, depthWrite:false, blending:THREE.AdditiveBlending}));
kurMass.position.set(KUR_C.x, 1.4, KUR_C.z); kuramaSceneGroup.add(kurMass);
const kurTails = [];
for(let i=0;i<9;i++){
  const tl = new THREE.Mesh(new THREE.ConeGeometry(0.7, 9, 7),
    new THREE.MeshBasicMaterial({color:0xff7a1e, transparent:true, opacity:0.5, depthWrite:false, blending:THREE.AdditiveBlending}));
  kuramaSceneGroup.add(tl); kurTails.push(tl);
}
const kurRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.7, 48),
  new THREE.MeshBasicMaterial({color:0xffd49a, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
kurRing.rotation.x = -Math.PI/2; kurRing.position.set(KUR_C.x, 2, KUR_C.z); kuramaSceneGroup.add(kurRing);
const kuramaBanner = document.createElement('div');
kuramaBanner.style.cssText='position:fixed;top:54px;left:50%;transform:translateX(-50%);z-index:60;pointer-events:none;opacity:0;transition:opacity .5s;font:700 13px system-ui;letter-spacing:.1em;color:#ffd9b0;text-shadow:0 2px 14px rgba(180,50,0,.8);background:rgba(40,12,0,.6);padding:6px 16px;border-radius:6px;border:1px solid rgba(230,90,30,.45)';
kuramaBanner.textContent='九尾 襲撃 · L\'assaut de Kurama'; document.body.appendChild(kuramaBanner);
let kuramaOn=false, _kurRoar=0, _kurRingT=99;
function toggleKurama(){
  kuramaOn=!kuramaOn; kuramaSceneGroup.visible=kuramaOn; kuramaBanner.style.opacity=kuramaOn?'1':'0';
  kuramaBtn.style.background = kuramaOn?'rgba(170,60,15,.85)':'rgba(20,16,10,.7)';
  kuramaBtn.textContent = kuramaOn?'🦊 Kurama ✓':'🦊 Kurama';
}
function tickKurama(t, dt){
  if(!kuramaOn) return;
  kurMass.scale.set(1+Math.sin(t*2)*0.05, 1+Math.sin(t*3)*0.09, 1+Math.sin(t*2)*0.05);
  kurMass.material.opacity = 0.26 + Math.sin(t*4)*0.07;
  for(let i=0;i<9;i++){
    const a=(i/9)*Math.PI*2 + t*0.25, tl=kurTails[i];
    tl.position.set(KUR_C.x+Math.cos(a)*5.2, 5.5+Math.sin(t*2+i)*1.3, KUR_C.z+Math.sin(a)*5.2);
    tl.rotation.set(-0.7, a, Math.sin(t+i)*0.3);
    tl.material.opacity = 0.4 + Math.sin(t*3+i)*0.15;
  }
  _kurRoar -= dt;
  if(_kurRoar <= 0){ _kurRoar = 2.4+Math.random()*1.8; _kurRingT = 0;
    if(typeof emitBurst==='function') emitBurst(new THREE.Vector3(KUR_C.x, 3, KUR_C.z), 0xff7a1e);
    if(typeof triggerShake==='function') triggerShake(0.6);
  }
  _kurRingT += dt;
  const rk = Math.min(1, _kurRingT/1.1);
  kurRing.material.opacity = Math.max(0, 1-rk)*0.7;
  const rs = 1 + rk*12; kurRing.scale.set(rs, rs, rs);
}

/* ---------- Cinematic: Madara vs the Allied Shinobi Forces ---------- */
const MAD_C = {x:33, z:-18};
const madaraGroup = new THREE.Group(); madaraGroup.visible = false; scene.add(madaraGroup);
const susanoo = new THREE.Mesh(new THREE.ConeGeometry(6, 17, 6),
  new THREE.MeshBasicMaterial({color:0x9a5ce0, transparent:true, opacity:0.24, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending}));
susanoo.position.set(MAD_C.x, 9.5, MAD_C.z); madaraGroup.add(susanoo);
const susRibs = new THREE.Mesh(new THREE.IcosahedronGeometry(5, 1),
  new THREE.MeshBasicMaterial({color:0xc09cf4, wireframe:true, transparent:true, opacity:0.5, depthWrite:false, blending:THREE.AdditiveBlending}));
susRibs.position.set(MAD_C.x, 8.5, MAD_C.z); susRibs.scale.set(1, 1.6, 1); madaraGroup.add(susRibs);
const meteor = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 0),
  new THREE.MeshStandardMaterial({color:0x6b4a2e, roughness:1, emissive:0xff5a1e, emissiveIntensity:0.55, flatShading:true}));
madaraGroup.add(meteor);
const madaraBanner = document.createElement('div');
madaraBanner.style.cssText='position:fixed;top:54px;left:50%;transform:translateX(-50%);z-index:60;pointer-events:none;opacity:0;transition:opacity .5s;font:700 13px system-ui;letter-spacing:.1em;color:#e6d6ff;text-shadow:0 2px 14px rgba(80,30,140,.8);background:rgba(24,8,40,.62);padding:6px 16px;border-radius:6px;border:1px solid rgba(150,100,220,.45)';
madaraBanner.textContent='うちは マダラ · Madara contre l\'Alliance'; document.body.appendChild(madaraBanner);
let madaraOn=false, _madT=0, _madPrev=0;
function toggleMadara(){
  madaraOn=!madaraOn; madaraGroup.visible=madaraOn; madaraBanner.style.opacity=madaraOn?'1':'0';
  madaraBtn.style.background = madaraOn?'rgba(90,50,150,.85)':'rgba(20,16,10,.7)';
  madaraBtn.textContent = madaraOn?'👁 Madara ✓':'👁 Madara';
}
function tickMadara(t, dt){
  if(!madaraOn) return;
  _madT += dt;
  susRibs.rotation.y = t*0.3; susanoo.rotation.y = t*0.3;
  susanoo.material.opacity = 0.2 + Math.sin(t*2)*0.05;
  susanoo.scale.setScalar(1 + Math.sin(t*1.5)*0.03);
  const mp = (_madT % 6)/6;                       // meteor falls every 6s (Tengai Shinsei)
  const my = 42 - mp*40;
  meteor.position.set(MAD_C.x+9, my, MAD_C.z-7);
  meteor.rotation.set(t*1.5, t*1.2, 0);
  meteor.visible = my > 2.5;
  if(_madPrev > mp && typeof emitBurst==='function'){   // wrapped → impact
    emitBurst(new THREE.Vector3(MAD_C.x+9, 2.5, MAD_C.z-7), 0xff7a1e);
    if(typeof triggerShake==='function') triggerShake(0.7);
  }
  _madPrev = mp;
}

/* ---------- Great Ninja Wars — interactive historical panel ---------- */
const WARS = [
  {n:'I',   t:"Première Guerre Shinobi", ja:'第一次忍界大戦', era:"Après la fondation des villages", x:-3, z:-4,
    body:"Au lendemain de la création des villages cachés, les grandes nations s'affrontent pour les ressources et la suprématie. Les frontières se dessinent dans le sang."},
  {n:'II',  t:"Deuxième Guerre Shinobi", ja:'第二次忍界大戦', era:"Ère des Sannin · Amegakure", x:-24, z:1,
    body:"Le conflit ravage le Pays de la Pluie. Jiraiya, Tsunade et Orochimaru y gagnent le titre de Sannin face à Hanzō de la Salamandre ; Nagato y perd les siens."},
  {n:'III', t:"Troisième Guerre Shinobi", ja:'第三次忍界大戦', era:"Minato · Pont Kannabi", x:-22, z:9,
    body:"Guerre totale entre les cinq nations. Le Éclair Jaune Minato décime des armées ; Kakashi obtient le Sharingan d'Obito, présumé mort, au pont Kannabi."},
  {n:'IV',  t:"Quatrième Guerre Shinobi", ja:'第四次忍界大戦', era:"Alliance vs Madara · Obito · Kaguya", x:33, z:18,
    body:"L'Alliance Shinobi unifiée affronte l'armée de Zetsu, les jinchūriki ressuscités, puis Madara, Obito et enfin Kaguya. Naruto et Sasuke y scellent la victoire."},
];
const warsPanel = document.createElement('div'); warsPanel.id='wars-panel';
warsPanel.style.cssText='position:fixed;left:18px;top:64px;z-index:67;display:none;flex-direction:column;gap:6px;width:248px;padding:12px;border-radius:12px;background:rgba(20,16,10,.86);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);color:#f6eeda;font:12px/1.3 system-ui;box-shadow:0 14px 40px -16px rgba(0,0,0,.6)';
let _warsHtml = '<b style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.7">⚔ Grandes Guerres Shinobi</b>';
WARS.forEach((w,i)=>{ _warsHtml += '<button data-wi="'+i+'" style="text-align:left;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);color:#f6eeda;border-radius:8px;padding:6px 9px;cursor:pointer;font:600 12px system-ui"><span style="color:#e8a36a">'+w.n+'</span> · '+w.t+'<br><span style="font-size:10px;opacity:.6;font-weight:400">'+w.era+'</span></button>'; });
_warsHtml += '<div id="wars-body" style="font-size:11px;opacity:.85;line-height:1.4;margin-top:2px"></div>';
warsPanel.innerHTML = _warsHtml; document.body.appendChild(warsPanel);
const _warsBody = warsPanel.querySelector('#wars-body');
warsPanel.querySelectorAll('button[data-wi]').forEach(b=>{
  b.addEventListener('click', ()=>{
    const w = WARS[+b.dataset.wi];
    flyTo(new THREE.Vector3(w.x, 1.6, -w.z), 60);
    _warsBody.innerHTML = '<b>'+w.ja+'</b><br>'+w.body;
  });
});
const warsBtn = document.createElement('button'); warsBtn.id='wars-btn'; warsBtn.textContent='📜 Guerres';
warsBtn.style.cssText='position:fixed;left:18px;top:18px;z-index:67;padding:7px 13px;border-radius:18px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
warsBtn.addEventListener('click', ()=>{ warsPanel.style.display = warsPanel.style.display==='none'?'flex':'none'; });
document.body.appendChild(warsBtn);

/* ---------- Geopolitical mode — alliance status per era ---------- */
const GEO_STATUS = {
  p1:  {konoha:'A', suna:'H', iwa:'H', kumo:'N', kiri:'H'},   // Part I — rivalries
  p2:  {konoha:'L', suna:'L', iwa:'L', kumo:'L', kiri:'L'},   // Shippūden — Shinobi Alliance
  p3:  {konoha:'P', suna:'P', iwa:'P', kumo:'P', kiri:'P'},   // Boruto — lasting peace
  all: {konoha:'N', suna:'N', iwa:'N', kumo:'N', kiri:'N'},
};
const GEO_COL = {A:0x46c46e, H:0xd83a2a, N:0xe0a040, L:0x49a0e0, P:0x46c46e};
const GEO_LAB = {A:'Allié', H:'Hostile', N:'Neutre', L:'Alliance', P:'Paix'};
const geoGroup = new THREE.Group(); geoGroup.visible = false; scene.add(geoGroup);
const _geoRings = [];
LOCATIONS.filter(l=>l.kind==='major').forEach(l=>{
  const ring = new THREE.Mesh(new THREE.RingGeometry(5, 6.6, 44),
    new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending}));
  ring.rotation.x = -Math.PI/2; ring.position.set(l.x, 0.25, -l.z);
  geoGroup.add(ring); _geoRings.push({ring, id:l.id});
});
const geoLegend = document.createElement('div');
geoLegend.style.cssText='position:fixed;right:18px;bottom:18px;z-index:60;display:none;flex-direction:column;gap:4px;padding:10px 12px;border-radius:10px;background:rgba(20,16,10,.8);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.12);color:#f6eeda;font:11px/1.3 system-ui';
geoLegend.innerHTML='<b style="font-size:10px;letter-spacing:.08em;text-transform:uppercase;opacity:.7">Statut diplomatique</b>'
  + [['#d83a2a','Hostile'],['#e0a040','Neutre'],['#49a0e0','Alliance'],['#46c46e','Allié / Paix']].map(([c,t])=>'<div style="display:flex;align-items:center;gap:7px"><span style="width:10px;height:10px;border-radius:50%;background:'+c+'"></span>'+t+'</div>').join('');
document.body.appendChild(geoLegend);
let geoOn = false;
function toggleGeo(){
  geoOn = !geoOn; geoGroup.visible = geoOn; geoLegend.style.display = geoOn?'flex':'none';
  geoBtn.style.background = geoOn?'rgba(40,90,150,.82)':'rgba(20,16,10,.7)';
}
function tickGeo(t){
  if(!geoOn) return;
  const map = GEO_STATUS[journeyState.phase] || GEO_STATUS.all;
  const pulse = 0.4 + Math.abs(Math.sin(t*1.4))*0.35;
  for(const g of _geoRings){
    const st = map[g.id] || 'N';
    g.ring.material.color.setHex(GEO_COL[st]);
    g.ring.material.opacity = pulse;
  }
}
const geoBtn = document.createElement('button'); geoBtn.id='geo-btn'; geoBtn.textContent='🗺 Géopolitique';
geoBtn.style.cssText='position:fixed;left:120px;top:18px;z-index:67;padding:7px 13px;border-radius:18px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
geoBtn.addEventListener('click', toggleGeo); document.body.appendChild(geoBtn);
window.addEventListener('keydown', e=>{ if((e.key==='j'||e.key==='J') && !(e.target instanceof HTMLInputElement)) toggleGeo(); });

// cinematic toggle buttons (collected into the Scènes menu below)
const kuramaBtn = document.createElement('button');
kuramaBtn.id='kurama-btn'; kuramaBtn.textContent='🦊 Kurama';
kuramaBtn.style.cssText='position:fixed;left:450px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;letter-spacing:.02em';
kuramaBtn.addEventListener('click', ()=> requestCinematic('toggle', 'kurama')); document.body.appendChild(kuramaBtn);
const madaraBtn = document.createElement('button');
madaraBtn.id='madara-btn'; madaraBtn.textContent='👁 Madara';
madaraBtn.style.cssText='position:fixed;left:550px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;letter-spacing:.02em';
madaraBtn.addEventListener('click', ()=> requestCinematic('toggle', 'madara')); document.body.appendChild(madaraBtn);

// GLB export — downloads the most recently clicked bijū chibi (defaults to Kurama)
const glbBtn = document.createElement('button');
glbBtn.id='glb-btn'; glbBtn.textContent='⬇ GLB';
glbBtn.style.cssText='position:fixed;left:650px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;letter-spacing:.02em';
function exportSelectedBijuu(){
  const target = lastBijuu || _bijuu[8];
  if(!target || !target.m) return Promise.resolve(false);
  return new Promise(resolve=>{
    new GLTFExporter().parse(
      target.m,
      (result)=>{
        const blob = new Blob([result], {type:'application/octet-stream'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = NarutoMediaPolicy.fileName(target.data?.nm || 'bijuu', 'glb');
        document.body.appendChild(a);
        a.click();
        a.remove();
        NarutoMediaPolicy.deferRevoke(url);
        resolve(true);
      },
      (err)=>{ console.error('GLB export failed', err); resolve(false); },
      {binary:true}
    );
  });
}
glbBtn.addEventListener('click', exportSelectedBijuu);
document.body.appendChild(glbBtn);
window.addEventListener('keydown', e=>{ if(e.target instanceof HTMLInputElement) return;
  if(e.key==='b'||e.key==='B') requestCinematic('toggle', 'kurama');
  if(e.key==='n'||e.key==='N') requestCinematic('toggle', 'madara');
});

/* ---------- Encyclopedia — characters / clans / jutsu ---------- */
const ENC = {
  'Personnages':[
    ['Naruto Uzumaki','うずまきナルト',"Jinchūriki de Kurama, paria devenu Septième Hokage. Maître du Rasengan et du mode Ermite des Six Chemins."],
    ['Sasuke Uchiha','うちはサスケ',"Dernier vengeur Uchiha. Sharingan puis Rinnegan ; rival éternel et frère d'armes de Naruto."],
    ['Sakura Haruno','春野サクラ',"Kunoichi médecin, élève de Tsunade, force surhumaine et contrôle parfait du chakra."],
    ['Kakashi Hatake','はたけカカシ',"Le Ninja Copieur au Sharingan, sensei de l'équipe 7, Sixième Hokage."],
    ['Itachi Uchiha','うちはイタチ',"Génie qui massacra son clan sur ordre, agent double tragique. Maître du Mangekyō (Amaterasu, Tsukuyomi)."],
    ['Jiraiya','自来也',"Sannin crapaud, parrain et maître de Naruto, auteur et espion légendaire."],
    ['Nagato / Pain','長門・ペイン',"Porteur du Rinnegan, chef de l'Akatsuki ; six corps. Ravage Konoha avant d'être rédimé par Naruto."],
    ['Madara Uchiha','うちはマダラ',"Cofondateur de Konoha, antagoniste du Projet Œil de Lune, ressuscité durant la 4ᵉ Guerre."],
  ],
  'Clans':[
    ['Uchiha','うちは一族',"Détenteurs du Sharingan, descendants d'Indra. Réputés pour leur puissance et leur tragédie."],
    ['Senju','千手一族',"« Clan aux mille mains », descendants d'Ashura. Fondateurs de Konoha avec Hashirama."],
    ['Hyūga','日向一族',"Porteurs du Byakugan et du Poing Souple ; familles principale et secondaire."],
    ['Uzumaki','うずまき一族',"Maîtres du fūinjutsu et de longévité, d'Uzushiogakure. Vitalité exceptionnelle."],
    ['Nara','奈良一族',"Manipulation des ombres, esprits stratèges (Shikamaru)."],
    ['Aburame','油女一族',"Symbiose avec des insectes kikaichū dès la naissance (Shino)."],
  ],
  'Jutsu':[
    ['Rasengan','螺旋丸',"Sphère de chakra tournoyant créée par Minato ; ne requiert pas de signes."],
    ['Chidori','千鳥',"Lame de foudre concentrée de Kakashi, vitesse de pointe ; évolue en Raikiri."],
    ['Multiclonage','多重影分身の術',"Crée des centaines de clones solides ; technique signature de Naruto."],
    ['Amaterasu','天照',"Flammes noires inextinguibles du Mangekyō Sharingan."],
    ['Susanoo','須佐能乎',"Avatar de chakra géant cuirassé, summum du Mangekyō."],
    ['Edo Tensei','穢土転生',"Réincarnation des morts en soldats quasi immortels."],
    ['Hiraishin','飛雷神の術',"Téléportation instantanée vers un sceau ; le « Éclair Jaune »."],
    ['Bijūdama','尾獣玉',"Boule de Puissance : déflagration concentrée des bijū et jinchūriki."],
  ],
};
const encModal = document.createElement('div'); encModal.id='enc-modal';
encModal.style.cssText='position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;background:rgba(8,6,4,.6);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)';
const encCard = document.createElement('div');
encCard.style.cssText='width:min(92vw,580px);max-height:82vh;display:flex;flex-direction:column;background:rgba(24,20,14,.96);border:1px solid rgba(255,255,255,.14);border-radius:16px;box-shadow:0 30px 80px -20px rgba(0,0,0,.7);overflow:hidden;color:#f6eeda;font:13px/1.45 system-ui';
encModal.appendChild(encCard); document.body.appendChild(encModal);
let _encTab = 'Personnages';
function renderEnc(){
  const tabs = Object.keys(ENC);
  encCard.innerHTML =
    '<div style="display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid rgba(255,255,255,.1)">'
    + '<b style="font-size:15px;letter-spacing:.04em">📖 Encyclopédie</b>'
    + '<button id="enc-close" style="margin-left:auto;background:rgba(255,255,255,.1);border:none;color:#f6eeda;width:28px;height:28px;border-radius:8px;cursor:pointer;font-size:15px">✕</button></div>'
    + '<div style="display:flex;gap:6px;padding:10px 16px 0">'
    + tabs.map(tb=>'<button data-tab="'+tb+'" style="flex:1;padding:7px;border-radius:8px;cursor:pointer;font:600 12px system-ui;border:1px solid rgba(255,255,255,.12);background:'+(tb===_encTab?'rgba(225,140,70,.85)':'rgba(255,255,255,.06)')+';color:#f6eeda">'+tb+'</button>').join('')
    + '</div>'
    + '<div style="overflow:auto;padding:12px 16px 18px;display:flex;flex-direction:column;gap:10px">'
    + ENC[_encTab].map(([n,ja,d])=>'<div style="border-bottom:1px solid rgba(255,255,255,.07);padding-bottom:9px"><div style="display:flex;align-items:baseline;gap:8px"><b style="font-size:14px">'+n+'</b><span style="font-size:11px;opacity:.6">'+ja+'</span></div><div style="font-size:12px;opacity:.85;margin-top:2px">'+d+'</div></div>').join('')
    + '</div>';
  encCard.querySelector('#enc-close').addEventListener('click', ()=>{ encModal.style.display='none'; });
  encCard.querySelectorAll('button[data-tab]').forEach(b=> b.addEventListener('click', ()=>{ _encTab=b.dataset.tab; renderEnc(); }));
}
encModal.addEventListener('click', e=>{ if(e.target===encModal) encModal.style.display='none'; });
const encBtn = document.createElement('button'); encBtn.id='enc-btn'; encBtn.textContent='📖 Encyclopédie';
encBtn.style.cssText='position:fixed;left:255px;top:18px;z-index:67;padding:7px 13px;border-radius:18px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
encBtn.addEventListener('click', ()=>{ renderEnc(); encModal.style.display='flex'; });
document.body.appendChild(encBtn);

/* ====================== ICONIC LANDMARKS ====================== */
const landmarkGroup = new THREE.Group(); scene.add(landmarkGroup);

// Mont Myōboku — giant toad, sacred oil pool, mushroom rocks, toad elders
function makeMyoboku(){
  const g = new THREE.Group();
  const rockM = new THREE.MeshStandardMaterial({color:0x7a8a5a, roughness:1, flatShading:true});
  const toadM = new THREE.MeshStandardMaterial({color:0xb5532e, roughness:0.8});
  const toadBelly = new THREE.MeshStandardMaterial({color:0xe0c27a, roughness:0.8});
  g.add(new THREE.Mesh(new THREE.SphereGeometry(3.6,16,12,0,Math.PI*2,0,Math.PI/2), rockM));
  // giant toad (Gamabunta-like)
  const toad = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.8,16,12), toadM); body.scale.set(1.2,0.9,1.1); body.position.y=1.4; toad.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1.4,14,10), toadBelly); belly.scale.set(1.1,0.7,0.9); belly.position.set(0,0.9,0.7); toad.add(belly);
  for(const sx of [-0.8,0.8]){
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.5,12,10), new THREE.MeshStandardMaterial({color:0xf4e9c0})); eye.position.set(sx,2.7,0.5); toad.add(eye);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.2,8,6), new THREE.MeshStandardMaterial({color:0x161616})); pup.position.set(sx,2.7,0.9); toad.add(pup);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(2.6,0.16,0.3), new THREE.MeshStandardMaterial({color:0x6e2f1a})); mouth.position.set(0,1.0,1.55); toad.add(mouth);
  toad.position.set(0,0.4,0); g.add(toad);
  // two toad elders (Fukasaku green / Shima purple)
  [[-2.6,0x6a8a3a],[2.6,0x9a6aa0]].forEach(([ex,c])=>{
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.5,12,9), new THREE.MeshStandardMaterial({color:c, roughness:0.8}));
    e.scale.set(1,0.85,1); e.position.set(ex,0.7,2.4); g.add(e);
  });
  // sacred oil pool (amber, glowing)
  const oil = new THREE.Mesh(new THREE.CircleGeometry(2.0,28), new THREE.MeshStandardMaterial({color:0xd99a2a, roughness:0.3, metalness:0.2, emissive:0x6a4410, emissiveIntensity:0.4}));
  oil.rotation.x=-Math.PI/2; oil.position.set(-3.5,0.06,2.2); g.add(oil);
  // mushroom rocks
  [[4,1.5,2.2],[5.2,-2,1.6],[-4.6,-3,1.8]].forEach(([mx,mz,h])=>{
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.55,h,8), new THREE.MeshStandardMaterial({color:0xe6dcc4, roughness:1})); stem.position.set(mx,h/2,mz); g.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.1,14,8,0,Math.PI*2,0,Math.PI/2), new THREE.MeshStandardMaterial({color:0xc0492e, roughness:0.85})); cap.scale.set(1,0.55,1); cap.position.set(mx,h,mz); g.add(cap);
  });
  return g;
}
// Grotte Ryūchi — dark snake cave, coiled serpent, natural-energy glow
function makeRyuchi(){
  const g = new THREE.Group();
  const darkM = new THREE.MeshStandardMaterial({color:0x3a3640, roughness:1, flatShading:true});
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.2,16,12,0,Math.PI*2,0,Math.PI/2), darkM); g.add(dome);
  // cave mouth (recessed black)
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(1.6,20), new THREE.MeshBasicMaterial({color:0x05060a}));
  mouth.position.set(0,1.6,3.9); g.add(mouth);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.7,0.35,8,20,Math.PI), darkM); arch.position.set(0,1.6,3.8); g.add(arch);
  // coiled serpent (stacked tapering tori) + head
  const snakeM = new THREE.MeshStandardMaterial({color:0x5a7a4a, roughness:0.6, emissive:0x12200f, emissiveIntensity:0.2});
  for(let i=0;i<4;i++){ const tr = new THREE.Mesh(new THREE.TorusGeometry(1.5-i*0.32,0.28,8,22), snakeM); tr.rotation.x=Math.PI/2; tr.position.set(2.6,0.4+i*0.5,-1.5); g.add(tr); }
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.5,1.2,8), snakeM); head.rotation.x=-0.5; head.position.set(2.6,2.6,-0.9); g.add(head);
  // natural-energy glow
  const glow = new THREE.Mesh(new THREE.SphereGeometry(2.0,16,12), new THREE.MeshBasicMaterial({color:0x6ad06a, transparent:true, opacity:0.12, depthWrite:false, blending:THREE.AdditiveBlending}));
  glow.position.set(0,2,1); g.add(glow);
  return g;
}
// Forêt de Shikkotsu — misty grove, giant slug
function makeShikkotsu(){
  const g = new THREE.Group();
  const trunkM = new THREE.MeshStandardMaterial({color:0x5a4a38, roughness:1});
  const folM = new THREE.MeshStandardMaterial({color:0x4a6a64, roughness:1, flatShading:true});
  [[-3,0,5.5],[3.2,1.5,6],[-1.5,3,5],[4,-2.5,4.5],[-4,2,4.8]].forEach(([tx,tz,h])=>{
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.45,h,7), trunkM); tr.position.set(tx,h/2,tz); g.add(tr);
    const fol = new THREE.Mesh(new THREE.ConeGeometry(1.6,3,8), folM); fol.position.set(tx,h+0.8,tz); g.add(fol);
  });
  // giant slug (Katsuyu) — white body + eye stalks + blue patches
  const slugM = new THREE.MeshStandardMaterial({color:0xeef0ea, roughness:0.7});
  const sbody = new THREE.Mesh(new THREE.SphereGeometry(1.6,16,12), slugM); sbody.scale.set(2.0,0.8,1.0); sbody.position.set(0,0.7,0.5); g.add(sbody);
  for(const sx of [-0.4,0.4]){
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.1,1.0,6), slugM); stalk.position.set(1.6+sx*0.2,1.5,0.9); g.add(stalk);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16,8,6), new THREE.MeshStandardMaterial({color:0x2a2a30})); tip.position.set(1.6+sx*0.2,2.0,0.9); g.add(tip);
  }
  [[-1.6,0x6aa0c8],[0,0x6aa0c8],[1.0,0x6aa0c8]].forEach(([px,c])=>{ const p=new THREE.Mesh(new THREE.SphereGeometry(0.35,10,8), new THREE.MeshStandardMaterial({color:c, roughness:0.6})); p.scale.set(1,0.4,1); p.position.set(px,1.35,0.5); g.add(p); });
  // ground mist
  const mist = new THREE.Mesh(new THREE.CircleGeometry(7,28), new THREE.MeshBasicMaterial({map:_softTex, color:0xd8e4e2, transparent:true, opacity:0.3, depthWrite:false}));
  mist.rotation.x=-Math.PI/2; mist.position.y=0.5; g.add(mist);
  return g;
}
// Temple du Feu — pagoda + buddha statue + monk pillars
function makeFireTemple(){
  const g = new THREE.Group();
  const stoneM = new THREE.MeshStandardMaterial({color:0xcfc4a8, roughness:0.95});
  const roofM = new THREE.MeshStandardMaterial({color:0xa83828, roughness:0.8, flatShading:true});
  const goldM = new THREE.MeshStandardMaterial({color:0xc9a23a, roughness:0.4, metalness:0.5, emissive:0x5a4410, emissiveIntensity:0.2});
  const tbase = new THREE.Mesh(new THREE.CylinderGeometry(4.2,4.6,0.6,24), stoneM); tbase.position.set(0,0.3,0); g.add(tbase);
  // 3-tier pagoda
  let by=0.6;
  for(let i=0;i<3;i++){
    const w=2.6-i*0.6;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w,1.0,w), new THREE.MeshStandardMaterial({color:0xe6dac0, roughness:0.9})); wall.position.set(-1.8,by+0.5,1.5); g.add(wall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w*0.95,0.7,4), roofM); roof.rotation.y=Math.PI/4; roof.position.set(-1.8,by+1.35,1.5); g.add(roof);
    by += 1.5;
  }
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22,8,6), goldM); finial.position.set(-1.8,by+0.2,1.5); g.add(finial);
  // seated buddha statue
  const bbase = new THREE.Mesh(new THREE.CylinderGeometry(1.3,1.5,0.5,16), stoneM); bbase.position.set(2.2,0.85,-1); g.add(bbase);
  const bbody = new THREE.Mesh(new THREE.ConeGeometry(1.2,2.0,12), goldM); bbody.position.set(2.2,2.0,-1); g.add(bbody);
  const bhead = new THREE.Mesh(new THREE.SphereGeometry(0.6,14,12), goldM); bhead.position.set(2.2,3.2,-1); g.add(bhead);
  // monk pillars (red columns)
  [[-3.4,3],[3.4,3],[-3.4,-3.2],[3.4,-3.2]].forEach(([px,pz])=>{ const c=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.26,2.4,8), roofM); c.position.set(px,1.5,pz); g.add(c); });
  return g;
}
// Akatsuki hideout — secret boulder cave + red-cloud accents
function makeAkatsukiHideout(){
  const g = new THREE.Group();
  const rockM = new THREE.MeshStandardMaterial({color:0x4e4a52, roughness:1, flatShading:true});
  const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4,0), rockM); boulder.scale.set(1.3,1.0,1.1); boulder.position.y=1.2; g.add(boulder);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.9,18), new THREE.MeshBasicMaterial({color:0x04050a})); mouth.position.set(0,1.0,2.0); g.add(mouth);
  // red cloud accents
  const redM = new THREE.MeshStandardMaterial({color:0xb02a2a, roughness:0.7, emissive:0x3a0808, emissiveIntensity:0.3});
  [[-0.8,2.3,1.1],[0.6,2.6,0.9],[1.4,2.2,0.6]].forEach(([cx,cy,cz])=>{ const cl=new THREE.Mesh(new THREE.SphereGeometry(0.45,10,8), redM); cl.position.set(cx,cy,cz); g.add(cl); });
  return g;
}
const _placeLandmark = (mk, wx, wz)=>{
  const g=mk; g.position.set(wx,1.2,wz); landmarkGroup.add(g);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.4,28),
    new THREE.MeshBasicMaterial({color:0x1c1812, transparent:true, opacity:0.22, depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.set(wx, 0.14, wz);
  landmarkGroup.add(shadow);
};
_placeLandmark(makeMyoboku(),   -12, 17);   // location (-12,-17)
_placeLandmark(makeRyuchi(),    -46, 22);   // location (-46,-22)
_placeLandmark(makeShikkotsu(), -54, -14);  // location (-54,14)
_placeLandmark(makeFireTemple(), -9, 11);   // location (-9,-11)
[[-24,1],[-50,-8],[8,-24]].forEach(([x,z])=>_placeLandmark(makeAkatsukiHideout(), x, z));  // secret Akatsuki caves

/* ====================== LIVING OCEAN ====================== */
const oceanGroup = new THREE.Group();
oceanGroup.visible = false;
const SEA_Y = -2.0;

// --- ships (merchant + Kiri patrol) ---
function makeShip(hullCol, sailCol, scale){
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.0,0.5,0.8),
    new THREE.MeshStandardMaterial({color:hullCol, roughness:0.9})); hull.position.y=0.25; g.add(hull);
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.4,0.9,4),
    new THREE.MeshStandardMaterial({color:hullCol, roughness:0.9})); prow.rotation.z=-Math.PI/2; prow.position.set(1.3,0.25,0); g.add(prow);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,1.5,6),
    new THREE.MeshStandardMaterial({color:0x5a4530, roughness:1})); mast.position.y=1.0; g.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.0,1.1),
    new THREE.MeshStandardMaterial({color:sailCol, roughness:0.9, side:THREE.DoubleSide})); sail.position.set(0,1.05,0); g.add(sail);
  g.scale.setScalar(scale);
  return g;
}
const _ships = [];
[ // merchant routes in open water (cx,cz world, radius, speed, phase)
  {cx:22,cz:4,R:7,sp:0.10,ph:0,  hull:0x6a4a2e, sail:0xe8e0c8, s:1.0},
  {cx:-50,cz:-2,R:6,sp:0.12,ph:2, hull:0x6a4a2e, sail:0xe2d8b8, s:0.9},
  {cx:6,cz:-32,R:5,sp:0.13,ph:4, hull:0x715233, sail:0xeee6cf, s:0.95},
  // Kiri patrol vessels near the Water Country (42,-7)→world(42,7)
  {cx:50,cz:6,R:4,sp:0.16,ph:1, hull:0x33414e, sail:0x3a78a8, s:0.85},
  {cx:38,cz:14,R:3.5,sp:0.18,ph:3, hull:0x2d3a45, sail:0x35608c, s:0.85},
].forEach(b=>{ const g=makeShip(b.hull,b.sail,b.s); g.position.y=SEA_Y; oceanGroup.add(g); _ships.push({g,...b}); });

// --- giant whales (breach + spout) ---
const _whales = [];
[{cx:26,cz:2,R:9,sp:0.05,ph:0},{cx:-46,cz:5,R:7,sp:0.06,ph:2.5},{cx:4,cz:-30,R:6,sp:0.07,ph:4.5}].forEach(w=>{
  const g = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({color:0x3a4a5a, roughness:0.7});
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.4,16,12), bodyM); body.scale.set(2.6,1.0,1.1); g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1.2,14,10), new THREE.MeshStandardMaterial({color:0x8aa0ad, roughness:0.7}));
  belly.scale.set(2.2,0.5,0.9); belly.position.y=-0.45; g.add(belly);
  const fluke = new THREE.Mesh(new THREE.ConeGeometry(1.1,1.0,4), bodyM); fluke.scale.set(1,0.25,1); fluke.rotation.x=Math.PI/2; fluke.position.set(-3.2,0.1,0); g.add(fluke);
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.4,2.2,8),
    new THREE.MeshBasicMaterial({color:0xdfeef5, transparent:true, opacity:0, depthWrite:false})); spout.position.set(1.6,1.6,0); g.add(spout);
  g.position.y = SEA_Y-2.5; oceanGroup.add(g); _whales.push({g, spout, ...w});
});

// --- fish schools (instanced darting cones) ---
const _schools = [];
[{cx:18,cz:8,R:4},{cx:-44,cz:-4,R:3.5},{cx:30,cz:-6,R:3}].forEach(s=>{
  const inst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12,0.5,5),
    new THREE.MeshStandardMaterial({color:0xb8c4cc, roughness:0.6, metalness:0.2}), 22);
  inst.frustumCulled=false; oceanGroup.add(inst);
  const off=[]; for(let i=0;i<22;i++) off.push({a:Math.random()*6.28, r:0.4+Math.random()*1.6, h:(Math.random()-0.5)*0.8, ph:Math.random()*6.28});
  _schools.push({inst, off, ...s, dir:Math.random()*6.28});
});
const _fishD = new THREE.Object3D();

// --- secondary whirlpools ---
const _whirls2 = [];
[{x:20,z:-2},{x:-46,z:0},{x:36,z:10}].forEach(p=>{
  const r = new THREE.Mesh(new THREE.RingGeometry(0.8,2.6,32),
    new THREE.MeshBasicMaterial({color:0x2f6f80, transparent:true, opacity:0.35, side:THREE.DoubleSide, depthWrite:false}));
  r.rotation.x=-Math.PI/2; r.position.set(p.x, SEA_Y+0.15, -p.z); oceanGroup.add(r); _whirls2.push(r);
});

// --- roaming ocean storm cell ---
const stormGroup = new THREE.Group(); oceanGroup.add(stormGroup);
const stormCloud = new THREE.Mesh(new THREE.CircleGeometry(9,32),
  new THREE.MeshBasicMaterial({color:0x3a4452, transparent:true, opacity:0.42, depthWrite:false}));
stormCloud.rotation.x=-Math.PI/2; stormCloud.position.y=12; stormGroup.add(stormCloud);
const STORM_NRAIN=80;
const stormRain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03,0.7,0.03),
  new THREE.MeshBasicMaterial({color:0x9fb2c2, transparent:true, opacity:0.5, depthWrite:false}), STORM_NRAIN);
stormRain.frustumCulled=false; stormGroup.add(stormRain);
const _stormRainP=[]; for(let i=0;i<STORM_NRAIN;i++){ const a=Math.random()*6.28,r=Math.sqrt(Math.random())*8.5; _stormRainP.push({rx:Math.cos(a)*r, rz:Math.sin(a)*r, y:2+Math.random()*9, sp:6+Math.random()*4}); }
const _stormD=new THREE.Object3D();
const stormBolt = new THREE.Mesh(new THREE.PlaneGeometry(0.9,12),
  new THREE.MeshBasicMaterial({color:0xeaf2ff, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending}));
stormGroup.add(stormBolt);
const stormLight2 = new THREE.PointLight(0xbfd8ff, 0, 45); stormGroup.add(stormLight2);
let _stormBolt=2+Math.random()*4, _stormFlash=0;

function tickOcean(t, dt){
  // ships glide along circular routes, nose into travel direction
  for(const b of _ships){
    const a=t*b.sp+b.ph;
    b.g.position.set(b.cx+Math.cos(a)*b.R, SEA_Y+Math.sin(t*1.5+b.ph)*0.06, -b.cz+Math.sin(a)*b.R);
    b.g.rotation.y = -a + Math.PI/2;
    b.g.rotation.z = Math.sin(t*1.2+b.ph)*0.05;
  }
  // whales swim + periodic breach + spout
  for(const w of _whales){
    const a=t*w.sp+w.ph;
    const cycle = (t*0.12 + w.ph) % 1;
    const breach = cycle < 0.2 ? Math.sin(cycle/0.2*Math.PI) : 0;   // surface briefly
    w.g.position.set(w.cx+Math.cos(a)*w.R, SEA_Y-2.4 + breach*3.2, -w.cz+Math.sin(a)*w.R);
    w.g.rotation.y = -a + Math.PI/2;
    w.g.rotation.z = breach*0.3;
    w.spout.material.opacity = (breach>0.6) ? (breach-0.6)/0.4*0.6 : 0;
    w.spout.scale.y = 0.5 + breach;
  }
  // fish schools dart around a moving center
  for(const s of _schools){
    s.dir += (Math.sin(t*0.4+s.cx)*0.5)*dt;
    const ccx = s.cx + Math.cos(t*0.25+s.cz)*s.R;
    const ccz = -s.cz + Math.sin(t*0.25+s.cx)*s.R;
    for(let i=0;i<22;i++){
      const o=s.off[i];
      const fx = ccx + Math.cos(o.a+t*0.8)*o.r;
      const fz = ccz + Math.sin(o.a+t*0.8)*o.r;
      _fishD.position.set(fx, SEA_Y-0.3+o.h+Math.sin(t*2+o.ph)*0.12, fz);
      _fishD.rotation.set(0, s.dir + t*0.8, Math.PI/2);
      _fishD.updateMatrix(); s.inst.setMatrixAt(i, _fishD.matrix);
    }
    s.inst.instanceMatrix.needsUpdate = true;
  }
  // secondary whirlpools spin + pulse
  for(let i=0;i<_whirls2.length;i++){ const r=_whirls2[i]; r.rotation.z += dt*(0.6+i*0.2); const sc=1+Math.sin(t*1.1+i)*0.12; r.scale.set(sc,sc,1); }
  // roaming storm cell
  const sa = t*0.04;
  const scx = Math.cos(sa)*40, scz = Math.sin(sa)*30;
  stormGroup.position.set(scx, 0, scz);
  stormRain.visible = true;
  for(let i=0;i<STORM_NRAIN;i++){ const p=_stormRainP[i]; p.y-=p.sp*dt; if(p.y<1){ const a=Math.random()*6.28,r=Math.sqrt(Math.random())*8.5; p.rx=Math.cos(a)*r; p.rz=Math.sin(a)*r; p.y=9+Math.random()*3; }
    _stormD.position.set(p.rx, p.y, p.rz); _stormD.updateMatrix(); stormRain.setMatrixAt(i,_stormD.matrix); }
  stormRain.instanceMatrix.needsUpdate = true;
  _stormBolt -= dt;
  if(_stormBolt<=0){ _stormBolt=3+Math.random()*5; _stormFlash=0.18; stormBolt.position.set((Math.random()-0.5)*8, 6, (Math.random()-0.5)*8); }
  if(_stormFlash>0){ _stormFlash-=dt; const f=Math.max(0,_stormFlash/0.18); stormBolt.material.opacity=f; stormLight2.intensity=f*4; stormLight2.position.set(stormBolt.position.x,8,stormBolt.position.z); }
  else { stormBolt.material.opacity=0; stormLight2.intensity=0; }
}

/* ---------- keyboard shortcuts legend (collapsible) ---------- */
(function(){
  const items=NarutoShortcuts.SHORTCUTS.map(s=>[s.display,s.label]);
  const btn=document.createElement('button'); btn.id='kbd-toggle'; btn.textContent='?';
  btn.setAttribute('aria-label','Raccourcis clavier');
  btn.style.cssText='position:fixed;left:18px;bottom:18px;z-index:65;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 15px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
  const panel=document.createElement('div'); panel.id='kbd-panel';
  panel.style.cssText='position:fixed;left:18px;bottom:60px;z-index:65;display:none;flex-direction:column;gap:6px;padding:14px 16px;border-radius:12px;background:rgba(20,16,10,.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);color:#f6eeda;font:12px/1.3 system-ui;box-shadow:0 14px 40px -16px rgba(0,0,0,.6)';
  panel.innerHTML='<b style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.7;margin-bottom:4px">Raccourcis</b>'+items.map(([k,v])=>'<div style="display:flex;gap:14px;justify-content:space-between"><kbd style="font-family:monospace;background:rgba(255,255,255,.12);padding:1px 7px;border-radius:5px">'+k+'</kbd><span style="opacity:.85">'+v+'</span></div>').join('');
  document.body.appendChild(btn); document.body.appendChild(panel);
  const toggle=()=>{ panel.style.display = panel.style.display==='none'?'flex':'none'; };
  btn.addEventListener('click', toggle);
  window.addEventListener('keydown', e=>{ if((e.key==='?'||e.key==='h'||e.key==='H') && !(e.target instanceof HTMLInputElement)) toggle(); });
})();


/* (cherry blossoms, stars removed — no moving particles) */

/* ---------- whirlpool at Uzushio bay ---------- */
const whirlGeo = new THREE.RingGeometry(1.2, 4.5, 48, 1);
const whirlMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false, side:THREE.DoubleSide,
  uniforms:{ uTime:{value:0} },
  vertexShader:`
    varying vec2 vUv;
    void main(){
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }
  `,
  fragmentShader:`
    varying vec2 vUv;
    uniform float uTime;
    void main(){
      vec2 c = vUv - 0.5;
      float angle = atan(c.y, c.x);
      float r = length(c);
      float spiral = sin(angle * 3.0 - r * 12.0 + uTime * 2.5);
      float alpha = smoothstep(0.0, 0.15, r) * (1.0 - smoothstep(0.35, 0.5, r));
      alpha *= (0.3 + spiral * 0.15);
      gl_FragColor = vec4(0.35, 0.72, 0.78, alpha * 0.5);
    }
  `
});
const whirlpool = new THREE.Mesh(whirlGeo, whirlMat);
whirlpool.rotation.x = -Math.PI/2;
whirlpool.position.set(12, 0.05, -3); // Uzu bay area
scene.add(whirlpool);

function tickWhirlpool(t){
  whirlMat.uniforms.uTime.value = t;
  whirlpool.rotation.z = t * 0.3;
}

function tickMist(t){
  if(mistMat.uniforms) mistMat.uniforms.uTime.value = t;
  if(mist2.material.uniforms) mist2.material.uniforms.uTime.value = t;
}

/* ---------- truth-seeking orbs (rikudo mode) ---------- */
const TSO_COUNT = 6;
const tsoGroup = new THREE.Group();
const tsoMat = new THREE.MeshStandardMaterial({
  color:0x111111, roughness:0.2, metalness:0.8,
  emissive:0x222222, emissiveIntensity:0.3
});
const tsoGeo = new THREE.SphereGeometry(0.12, 12, 8);
const tsoOrbs = [];
for(let i = 0; i < TSO_COUNT; i++){
  const orb = new THREE.Mesh(tsoGeo, tsoMat);
  tsoGroup.add(orb);
  tsoOrbs.push(orb);
}
// Each orb is placed individually every frame, so the static batcher must not
// weld them into one buffer. Declaring them here is how it knows.
tsoGroup.userData.orbs = tsoOrbs;
scene.add(tsoGroup);
tsoGroup.visible = false;

function tickTSO(t){
  if(journeyState.form !== 'rikudo'){
    tsoGroup.visible = false;
    return;
  }
  tsoGroup.visible = naruto.visible;
  if(!naruto.visible) return;
  const cx = naruto.position.x, cy = naruto.position.y + 1.6, cz = naruto.position.z;
  for(let i = 0; i < TSO_COUNT; i++){
    const angle = (i/TSO_COUNT) * Math.PI * 2 + t * 1.2;
    const r = 1.1;
    const bobY = Math.sin(t*2 + i*1.1) * 0.12;
    tsoOrbs[i].position.set(
      cx + Math.cos(angle) * r,
      cy + bobY,
      cz + Math.sin(angle) * r
    );
  }
}

/* (birds + shore foam removed) */

/* ---------- night sky constellations ---------- */
const constellationGroup = new THREE.Group();
scene.add(constellationGroup);
const constStarGeo = new THREE.SphereGeometry(0.35, 8, 6);

function _buildConstellation(points){
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const grp = new THREE.Group();
  points.forEach(p=>{
    const star = new THREE.Mesh(constStarGeo, starMat);
    star.position.set(p[0], p[1], p[2]);
    grp.add(star);
  });
  const positions = new Float32Array(points.length * 3);
  points.forEach((p,i)=>{ positions[i*3]=p[0]; positions[i*3+1]=p[1]; positions[i*3+2]=p[2]; });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const line = new THREE.Line(geo, lineMat);
  line.frustumCulled = false;
  grp.add(line);
  return { grp, starMat, lineMat };
}

// constellation A — free-form (dipper-like) shape, high above the western half
const CONST_A_PTS = [
  [-62, 58, -10], [-50, 62, -18], [-38, 60, -14], [-30, 64, -22], [-22, 61, -30], [-16, 66, -34],
];
// constellation B — free-form scatter, high above the eastern half
const CONST_B_PTS = [
  [40, 65, 20], [50, 60, 12], [58, 68, 6], [48, 70, -4], [36, 63, -8], [30, 67, 4], [42, 72, 14],
];
// constellation C — Uzumaki spiral motif, 6 points spiraling inward, centered high above the map
const CONST_C_PTS = (()=>{
  const pts = [];
  const cx = 0, cz = -40, cy = 68;
  const n = 6;
  for(let i=0;i<n;i++){
    const a = i * 1.35;               // spiral angle step
    const r = 22 - i * 3.4;           // shrinking radius
    pts.push([cx + Math.cos(a) * r, cy + i * 0.6, cz + Math.sin(a) * r]);
  }
  return pts;
})();

const _constellations = [
  { ..._buildConstellation(CONST_A_PTS), phase: 0.0 },
  { ..._buildConstellation(CONST_B_PTS), phase: 2.1 },
  { ..._buildConstellation(CONST_C_PTS), phase: 4.2 },
];
_constellations.forEach(c => constellationGroup.add(c.grp));

function tickConstellations(t){
  for(const c of _constellations){
    const twinkle = dayNight.level * (0.5 + 0.3 * Math.sin(t*2 + c.phase));
    c.starMat.opacity = Math.max(0, Math.min(1, twinkle));
    c.lineMat.opacity = Math.max(0, Math.min(0.35, dayNight.level * 0.35));
  }
}

/* ---------- loop ---------- */

// enable shadow casting on all 3D props (mountains, trees, villages, biomes)
// skip the water plane and the shore halos (flat, would self-shadow oddly)
scene.traverse(o=>{
  if((o.isMesh || o.isInstancedMesh) && o !== water && o !== skyDome){
    if(o.material && o.material.transparent && o.material.opacity < 0.5) return; // mist/foam
    o.castShadow = true;
    o.receiveShadow = true;
  }
});

// What the builders after this one read from it.
return {
  get clashOn() { return clashOn; }, encModal, exportSelectedBijuu,
  get geoOn() { return geoOn; }, get kuramaOn() { return kuramaOn; },
  get madaraOn() { return madaraOn; },
  get painActive() { return painActive; }, renderEnc, startPain,
  stopPain, tickBijudama, tickClash, tickClock, tickConstellations,
  tickDuo, tickGeo, tickKurama, tickMadara, tickPain, tickScrub, tickTSO,
  tickWar, tickWhirlpool, toggleClash, toggleGeo, toggleKurama,
  toggleMadara, toggleWar, get warOn() { return warOn; }, warsPanel,
};
}
