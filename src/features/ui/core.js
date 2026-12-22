/* The routes, the dossier, selection, controls, search, the view and the tools. */
import { NarutoPaletteSearch } from '../palette-search.js';
import { NarutoPlaceNavigation } from '../place-navigation.js';
import { NarutoViewURL } from '../view-url.js';
import * as THREE from 'three';
import gsap from 'gsap';
import { ELKANJI, LORE } from '../../data/lore.js';
import { LOCATIONS, POLY_KIRI_ISLANDS, POLY_KUMO, POLY_MAIN, POLY_MIZU, POLY_S_ISLAND, ROUTES, SASUKE_ROUTES } from '../../data/world.js';
import { NarutoMediaPolicy } from '../media-policy.js';
import { journeyState } from '../../core/journey-state.js';
import { renderState } from '../../core/render-state.js';
import { uiState } from '../../core/ui-state.js';

export function buildUiCore({ stage, terrain, actors, canonical, discovery }) {
const {
  _akas, _bijuu, applySceneQuality, BIJUU, camera, canvas, coarsePointer,
  controls, getSceneQualityTier, labelRenderer, labelsRoot, leafBurst,
  playShunshin, qualityPolicy, reducedMotion, renderer, scene,
} = stage;
const {
  landGroup,
} = terrain;
const {
  applyTransformation, emitBurst, kakashiChar, markerHits, markerObjs,
  naruto, routeGroup, sakuraChar, sasuke, triggerShake,
} = actors;
const {
  markLocationDiscovered,
} = discovery;

function pointFor(id){
  const l = LOCATIONS.find(x=>x.id===id);
  return new THREE.Vector3(l.x, 1.6, -l.z);
}

function curveBetween(a, b){
  const mid = a.clone().lerp(b, 0.5);
  const dx = b.x - a.x, dz = b.z - a.z;
  // perpendicular lift
  const arc = Math.min(8, a.distanceTo(b) * 0.22);
  mid.y += arc;
  // slight lateral offset for visual interest
  const lateral = new THREE.Vector3(-dz, 0, dx).normalize().multiplyScalar(arc * 0.25);
  mid.add(lateral);
  return new THREE.QuadraticBezierCurve3(a, mid, b);
}

const sasukeGroup = new THREE.Group();
scene.add(sasukeGroup);
function sasukePt(p){ return (typeof p === 'string') ? pointFor(p) : new THREE.Vector3(p.x, 1.6, -p.z); }
function buildSasukeRoute(phaseKey){
  sasukeGroup.clear();
  const stops = SASUKE_ROUTES[phaseKey];
  if(!stops || stops.length < 2) return null;
  const segs = [];
  for(let i=0;i<stops.length-1;i++) segs.push(curveBetween(sasukePt(stops[i]), sasukePt(stops[i+1])));
  const pts = [];
  segs.forEach((c,i)=>{ for(let k=0;k<=48;k++){ if(i>0 && k===0) continue; pts.push(c.getPoint(k/48)); } });
  const positions = new Float32Array(pts.length*3);
  pts.forEach((p,i)=>{ positions[i*3]=p.x; positions[i*3+1]=p.y; positions[i*3+2]=p.z; });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions,3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({color:0x4a90c8, transparent:true, opacity:0.9}));
  line.frustumCulled = false;
  line.geometry.setDrawRange(0,0);
  sasukeGroup.add(line);
  const curve = new THREE.CatmullRomCurve3(pts);
  return { line, total: pts.length, curve, points: pts };
}

function buildRoute(phaseKey){
  // clear old
  routeGroup.clear();
  journeyState.sasukeRoute = buildSasukeRoute(phaseKey);
  const r = ROUTES[phaseKey];
  if(!r) return null;

  const color = new THREE.Color(r.color);
  const segs = [];
  for(let i=0;i<r.stops.length-1;i++){
    const a = pointFor(r.stops[i]);
    const b = pointFor(r.stops[i+1]);
    segs.push(curveBetween(a, b));
  }

  // sample points
  const pts = [];
  segs.forEach((c, i)=>{
    const n = 48;
    for(let k=0; k<=n; k++){
      if(i>0 && k===0) continue;
      pts.push(c.getPoint(k/n));
    }
  });

  const positions = new Float32Array(pts.length * 3);
  pts.forEach((p, i)=>{
    positions[i*3] = p.x;
    positions[i*3+1] = p.y;
    positions[i*3+2] = p.z;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.LineBasicMaterial({
    color, transparent:true, opacity:0.95, linewidth:2
  });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  line.geometry.setDrawRange(0, 0);
  routeGroup.add(line);

  // dashed glow tube — second pass thinner trace
  const tubeCurve = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(tubeCurve, Math.max(64, pts.length*2), 0.12, 6, false);
  const tubeMat = new THREE.MeshBasicMaterial({color, transparent:true, opacity:0.35});
  const tube = new THREE.Mesh(tubeGeo, tubeMat);
  tube.visible = false; // shown after draw finishes
  routeGroup.add(tube);

  // milestone dots at stop indices
  const stopDots = new THREE.Group();
  r.stops.forEach((id, idx)=>{
    if(idx>0 && r.stops[idx]===r.stops[idx-1]) return;
    const p = pointFor(id);
    const d = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 12),
      new THREE.MeshBasicMaterial({color})
    );
    d.position.copy(p);
    stopDots.add(d);
  });
  routeGroup.add(stopDots);

  const curve = new THREE.CatmullRomCurve3(pts);
  return { line, tube, total: pts.length, color, data:r, curve, points: pts };
}

function startRouteAnim(){
  if(!journeyState.activeRoute) return;
  journeyState.animating = true;
  journeyState.routeStartT = performance.now();
  journeyState.activeRoute.line.geometry.setDrawRange(0, 0);
  journeyState.activeRoute.tube.visible = false;
  journeyState.t = 0;
  journeyState.previousT = 0;
  journeyState.walking = true;
  naruto.visible = true;
  // clear trail for fresh start
  trailPts.length = 0;
  // place naruto at start
  const p0 = journeyState.activeRoute.curve.getPointAt(0);
  naruto.position.set(p0.x, 1.3, p0.z);
  // Sasuke on his own divergent route
  _sasuTrail.length = 0;
  _sakuTrail.length = 0;
  _kakaTrail.length = 0;
  if(journeyState.sasukeRoute){
    journeyState.sasukeRoute.line.geometry.setDrawRange(0, 0);
    const sp0 = journeyState.sasukeRoute.curve.getPointAt(0);
    sasuke.visible = true;
    sasuke.position.set(sp0.x, 1.3, sp0.z);
  } else {
    sasuke.visible = false;
  }
  // show progress bar + minimap + distance counter
  routeFillEl.style.transform = 'scaleX(0)';
  routePctEl.textContent = '0%';
  routeLabelEl.textContent = journeyState.activeRoute.data.title.split('·')[0].trim();
  routeProgressEl.classList.add('is-visible');
  minimapEl.classList.add('is-visible');
  distCounterEl.classList.add('is-visible');
  travelledDist = 0;
  lastNarutoPos = null;
  distValEl.textContent = '0';
  // reset transformation to base form
  journeyState.form = ''; // force re-apply
  applyTransformation('base');
}

/* ---------- panels ---------- */

const $ = sel => document.querySelector(sel);

const dossier = {
  id: $('#dossier-id'),
  title: $('#dossier-title'),
  ja: $('#dossier-ja'),
  nation: $('#dossier-nation'),
  elt: $('#dossier-elt'),
  coord: $('#dossier-coord'),
  body: $('#dossier-body'),
  strip: $('#dossier-strip'),
};
const dossierEl = $('#dossier');
const villageCinematicEl = document.createElement('section');
villageCinematicEl.id = 'village-cinematic';
villageCinematicEl.className = 'village-cinematic';
villageCinematicEl.setAttribute('aria-live','polite');
villageCinematicEl.setAttribute('aria-hidden','true');
villageCinematicEl.innerHTML = `
  <div class="village-cinematic__bar village-cinematic__bar--top" aria-hidden="true"></div>
  <div class="village-cinematic__bar village-cinematic__bar--bottom" aria-hidden="true"></div>
  <button class="village-cinematic__exit" type="button" aria-label="Retour à la carte du monde">
    <span aria-hidden="true">←</span><span>Carte du monde</span>
  </button>
  <div class="village-cinematic__card">
    <span class="village-cinematic__eyebrow"></span>
    <div class="village-cinematic__heading">
      <h2 class="village-cinematic__title"></h2>
      <span class="village-cinematic__ja"></span>
    </div>
    <p class="village-cinematic__description">Choisissez un monument pour commencer la visite guidée.</p>
    <div class="village-cinematic__landmarks" role="group" aria-label="Monuments emblématiques"></div>
    <div class="village-cinematic__tour-nav">
      <button class="village-cinematic__overview" type="button">Vue générale</button>
      <div class="village-cinematic__stepper" aria-label="Navigation de la visite">
        <button class="village-cinematic__previous" type="button" aria-label="Monument précédent">←</button>
        <span class="village-cinematic__counter" aria-live="polite">Vue générale</span>
        <button class="village-cinematic__next" type="button" aria-label="Monument suivant">→</button>
      </div>
    </div>
  </div>`;
document.body.appendChild(villageCinematicEl);

const villageCinematicUI={
  card:villageCinematicEl.querySelector('.village-cinematic__card'),
  exit:villageCinematicEl.querySelector('.village-cinematic__exit'),
  bars:[...villageCinematicEl.querySelectorAll('.village-cinematic__bar')],
  eyebrow:villageCinematicEl.querySelector('.village-cinematic__eyebrow'),
  title:villageCinematicEl.querySelector('.village-cinematic__title'),
  ja:villageCinematicEl.querySelector('.village-cinematic__ja'),
  description:villageCinematicEl.querySelector('.village-cinematic__description'),
  landmarks:villageCinematicEl.querySelector('.village-cinematic__landmarks'),
  overview:villageCinematicEl.querySelector('.village-cinematic__overview'),
  previous:villageCinematicEl.querySelector('.village-cinematic__previous'),
  next:villageCinematicEl.querySelector('.village-cinematic__next'),
  counter:villageCinematicEl.querySelector('.village-cinematic__counter'),
};
let villageFocusTimeline=null;
let villageCopyTimeline=null;
const villageTourState={loc:null,shot:null,index:-1};

function setVillageTourCopy(text){
  villageCopyTimeline?.kill();
  const duration=reducedMotion?0:0.18;
  villageCopyTimeline=gsap.timeline({defaults:{ease:'power2.out'}})
    .to(villageCinematicUI.description,{autoAlpha:0,y:6,duration},0)
    .add(()=>{ villageCinematicUI.description.textContent=text; })
    .set(villageCinematicUI.description,{y:-4})
    .to(villageCinematicUI.description,{autoAlpha:1,y:0,duration});
}

function syncVillageTourSelection(){
  const buttons=[...villageCinematicUI.landmarks.querySelectorAll('[data-landmark-index]')];
  buttons.forEach((button,index)=>{
    const active=index===villageTourState.index;
    button.classList.toggle('is-active',active);
    button.setAttribute('aria-pressed',active?'true':'false');
  });
  const total=villageTourState.shot?.presentation?.landmarks?.length || 0;
  villageCinematicUI.counter.textContent=villageTourState.index<0?'Vue générale':`${villageTourState.index+1} / ${total}`;
  villageCinematicUI.previous.disabled=villageTourState.index<0;
}

function focusVillageLandmark(index){
  const {loc,shot}=villageTourState;
  const landmarks=shot?.presentation?.landmarks || [];
  if(!loc || !landmarks.length) return;
  const normalized=(index+landmarks.length)%landmarks.length;
  const landmarkShot=canonical.focusLandmark(loc.id,normalized);
  if(!landmarkShot) return;
  villageTourState.index=normalized;
  document.body.dataset.landmarkFocus=String(normalized);
  controls.minDistance=10;
  syncVillageTourSelection();
  setVillageTourCopy(landmarkShot.description);
  flyTo(landmarkShot.target,landmarkShot.distance,landmarkShot);
}

function focusVillageOverview(){
  const {loc}=villageTourState;
  if(!loc) return;
  const shot=canonical.focusVillage(loc.id) || villageTourState.shot;
  villageTourState.shot=shot; villageTourState.index=-1;
  document.body.removeAttribute('data-landmark-focus');
  controls.minDistance=28;
  syncVillageTourSelection();
  setVillageTourCopy('Choisissez un monument pour commencer la visite guidée.');
  flyTo(new THREE.Vector3(loc.x,shot?.targetY ?? 0,-loc.z),shot?.distance ?? 52,shot || {});
}

function enterVillageFocus(loc,shot){
  if(!shot?.presentation) return;
  controls.minDistance=28;
  const copy=shot.presentation;
  villageTourState.loc=loc; villageTourState.shot=shot; villageTourState.index=-1;
  villageCinematicUI.eyebrow.textContent=copy.eyebrow;
  villageCinematicUI.title.textContent=loc.name;
  villageCinematicUI.ja.textContent=copy.ja || loc.ja || '';
  villageCinematicUI.description.textContent='Choisissez un monument pour commencer la visite guidée.';
  villageCinematicUI.landmarks.replaceChildren(...copy.landmarks.map((landmark,index)=>{
    const chip=document.createElement('button'); chip.type='button'; chip.textContent=landmark.label;
    chip.dataset.landmarkIndex=String(index); chip.dataset.step=String(index+1).padStart(2,'0'); chip.setAttribute('aria-pressed','false');
    return chip;
  }));
  syncVillageTourSelection();
  document.body.style.setProperty('--village-accent',`#${shot.color.toString(16).padStart(6,'0')}`);
  document.body.dataset.villageFocus=loc.id;
  document.body.classList.add('village-focus');
  villageCinematicEl.setAttribute('aria-hidden','false');

  villageFocusTimeline?.kill();
  const duration=reducedMotion?0:1;
  villageFocusTimeline=gsap.timeline({defaults:{ease:'power3.out'}})
    .set(villageCinematicUI.bars,{scaleX:0,transformOrigin:'center center'})
    .set(villageCinematicUI.card,{autoAlpha:0,y:24})
    .set(villageCinematicUI.exit,{autoAlpha:0,x:-14})
    .set(villageCinematicUI.landmarks.children,{autoAlpha:0,y:8})
    .to(villageCinematicUI.bars,{scaleX:1,duration:duration*0.65},0)
    .to(villageCinematicUI.card,{autoAlpha:1,y:0,duration:duration*0.75},duration*0.42)
    .to(villageCinematicUI.exit,{autoAlpha:1,x:0,duration:duration*0.55},duration*0.5)
    .to(villageCinematicUI.landmarks.children,{autoAlpha:1,y:0,duration:duration*0.38,stagger:duration*0.07},duration*0.72);
}

function exitVillageFocus(fly=true){
  const wasFocused=document.body.classList.contains('village-focus');
  controls.minDistance=92;
  villageTourState.loc=null; villageTourState.shot=null; villageTourState.index=-1;
  document.body.removeAttribute('data-landmark-focus');
  villageCopyTimeline?.kill(); villageCopyTimeline=null;
  canonical.blurVillage();
  if(wasFocused){
    villageFocusTimeline?.kill();
    const duration=reducedMotion?0:0.4;
    villageFocusTimeline=gsap.timeline({defaults:{ease:'power2.inOut'},onComplete:()=>{
      document.body.classList.remove('village-focus');
      document.body.removeAttribute('data-village-focus');
      villageCinematicEl.setAttribute('aria-hidden','true');
    }})
      .to([villageCinematicUI.card,villageCinematicUI.exit],{autoAlpha:0,y:12,duration},0)
      .to(villageCinematicUI.bars,{scaleX:0,duration:duration*0.8},0);
  }
  if(fly){
    flyTo(new THREE.Vector3(16,0,2),232,{duration:reducedMotion?0:1.75,elevation:1.23,orbit:0.18,ease:'power3.inOut'});
    try{ history.replaceState(null,'',location.pathname+location.search); }catch(_){}
  }
}

villageCinematicUI.exit.addEventListener('click',()=>exitVillageFocus(true));
villageCinematicUI.landmarks.addEventListener('click',event=>{
  const button=event.target.closest('[data-landmark-index]');
  if(button) focusVillageLandmark(Number(button.dataset.landmarkIndex));
});
villageCinematicUI.overview.addEventListener('click',focusVillageOverview);
villageCinematicUI.previous.addEventListener('click',()=>focusVillageLandmark(villageTourState.index-1));
villageCinematicUI.next.addEventListener('click',()=>focusVillageLandmark(villageTourState.index+1));
window.addEventListener('keydown',event=>{
  if(!document.body.classList.contains('village-focus')) return;
  if(event.key==='Escape') exitVillageFocus(true);
  else if(event.key==='ArrowRight'){ event.preventDefault(); focusVillageLandmark(villageTourState.index+1); }
  else if(event.key==='ArrowLeft' && villageTourState.index>=0){ event.preventDefault(); focusVillageLandmark(villageTourState.index-1); }
  else if(event.key==='Home'){ event.preventDefault(); focusVillageOverview(); }
});

/* ---------- perf HUD overlay ---------- */
const perfHud = document.createElement('div');
perfHud.id = 'perf-hud';
document.body.appendChild(perfHud);
const journey = {
  title: $('#journey-title'),
  sub: $('#journey-sub'),
  steps: $('#steps'),
  arcs: $('#stat-arcs'),
  eps: $('#stat-eps'),
  km: $('#stat-km'),
};

function renderJourney(phase){
  const r = ROUTES[phase] || ROUTES.p1;
  journey.title.textContent = r.title;
  journey.sub.textContent = r.sub;
  journey.arcs.textContent = r.stat.arcs;
  journey.eps.textContent = r.stat.eps;
  journey.km.textContent = r.stat.km;
  journey.steps.innerHTML = '';
  r.steps.forEach((s, i)=>{
    const li = document.createElement('li');
    li.className = 'step';
    li.dataset.id = s.id;
    li.dataset.idx = i;
    li.innerHTML = `
      <span class="step__num">${s.n}</span>
      <span class="step__body">
        <span class="step__title">${s.t}</span>
        <span class="step__loc">${s.l}</span>
      </span>
      <span class="step__ep">${s.ep}</span>
    `;
    li.addEventListener('click', ()=>{
      [...journey.steps.children].forEach(c=>c.classList.remove('is-active'));
      li.classList.add('is-active');
      selectLocation(s.id, true);
    });
    journey.steps.appendChild(li);
  });
  if(stepCursor){ stepCursor.classList.remove('is-on'); journey.steps.appendChild(stepCursor); }
}

// animated chakra cursor sliding along the journey rail
const stepCursor = (()=>{
  if(!journey.steps) return null;
  const c = document.createElement('span');
  c.id = 'step-cursor';
  journey.steps.appendChild(c);
  return c;
})();
function moveStepCursor(li){
  if(!stepCursor || !li) return;
  const dotY = 22; // step padding-top(14) + dot center(~8)
  stepCursor.style.top = (li.offsetTop + dotY) + 'px';
  stepCursor.classList.add('is-on');
}

let selectedId = null;

let _dossierSwapTimer = null;
// Matches the CSS fade on .dossier.is-swapping; a mismatch swaps the text
// mid-fade and the panel never reaches full opacity.
const DOSSIER_SWAP_MS = 150;
let _lastDossierSwap = 0;
function selectLocation(id, fly=false, { discover = true, camera: sharedCamera = null } = {}){
  const loc = LOCATIONS.find(l=>l.id===id);
  if(!loc) return;
  // guard against rapid re-entry: same id while a swap is pending -> skip
  if(_dossierSwapTimer && selectedId === id) return;
  selectedId = id;
  try{ localStorage.setItem('naruto.loc', id); }catch(_){}
  if(discover) markLocationDiscovered(id);
  window.dispatchEvent(new CustomEvent('naruto:location-selected', { detail: { id } }));

  // marker active state
  markerObjs.forEach((m, k)=> m.dom.classList.toggle('is-active', k===id));

  // mark active step + slide chakra cursor to it
  let _activeStep = null;
  [...journey.steps.children].forEach(c=>{
    const on = c.dataset.id===id;
    c.classList.toggle('is-active', on);
    if(on) _activeStep = c;
  });
  moveStepCursor(_activeStep);

  if(fly && sharedCamera){
    // A shared link names the exact shot, so it replaces the place's own.
    exitVillageFocus(false);
    // The shot may be closer than the orbit allows by default, as a place's own
    // close shot is; without room the controls would push it back out.
    controls.minDistance=Math.min(92,Math.max(18,sharedCamera.d*0.48));
    flyTo(new THREE.Vector3(sharedCamera.x, sharedCamera.y, sharedCamera.z), sharedCamera.d, {
      elevation: sharedCamera.el * Math.PI / 180, orbit: sharedCamera.az * Math.PI / 180, duration: 0,
    });
  } else if(fly){
    // Major villages and authored secondary landmarks use their own readable shot.
    // Unauthored route stops keep the current zoom so navigation remains predictable.
    const villageShot = loc.kind === 'major' ? canonical.focusVillage(id) : null;
    const locationShot = villageShot || loc.camera || null;
    const focusDistance = locationShot?.distance ?? (loc.kind === 'major' ? 98 : undefined);
    if(villageShot){
      enterVillageFocus(loc,villageShot);
    } else {
      exitVillageFocus(false);
      if(locationShot) controls.minDistance=Math.max(18,focusDistance*0.48);
    }
    flyTo(new THREE.Vector3(loc.x, locationShot?.targetY ?? 0, -loc.z), focusDistance, locationShot || {});
    leafBurst(loc.x, -loc.z);
    // The address bar is written by view-url.js, which listens for the
    // selection event and keeps the phase and the Center view alongside it.
  }

  // dossier crossfade: fade content out, swap, fade in
  const fillDossier = ()=>{
    const idx = String(LOCATIONS.findIndex(l=>l.id===id)+1).padStart(3,'0');
    dossier.id.textContent = idx;
    dossier.title.textContent = loc.name || loc.ja;
    dossier.ja.textContent = loc.ja || '';
    dossier.nation.textContent = loc.nation || '—';
    dossier.elt.textContent = loc.elt || '—';
    dossier.coord.textContent = `${loc.x.toFixed(2)} · ${(-loc.z).toFixed(2)}`;
    dossier.body.textContent = loc.body || '';
    const lore = LORE[id];
    const extra = lore ? [['Jutsu', lore.jutsu], ['Emblème', lore.hero]] : [];
    dossier.strip.innerHTML = [...(loc.strip || []), ...extra].map(([k,v])=>`<div class="row"><span>${k}</span><b>${v}</b></div>`).join('');
    // Kage medallion (element kanji + Kage title)
    let badge = document.getElementById('dossier-badge');
    if(!badge && dossierEl){ badge = document.createElement('div'); badge.id = 'dossier-badge';
      const head = dossierEl.querySelector('.dossier__head'); if(head) head.insertBefore(badge, head.firstChild); }
    if(badge){
      const el = ELKANJI[loc.elt];
      const kageRow = (loc.strip || []).find(s=>s[0]==='Kage');
      if(el){ badge.style.display='flex'; badge.style.setProperty('--mc', el.c);
        badge.innerHTML = `<span class="db__kanji">${el.k}</span><span class="db__role">${kageRow?kageRow[1]:loc.elt}</span>`; }
      else badge.style.display='none';
    }
    // parchment unroll — retrigger the reveal animation
    const body = dossier.body;
    if(body){ body.style.animation='none'; void body.offsetWidth; body.style.animation=''; }
  };
  if(_dossierSwapTimer){ clearTimeout(_dossierSwapTimer); _dossierSwapTimer = null; }
  // A route fires a selection at every checkpoint, faster than the crossfade
  // takes. Restarting the fade each time left the dossier permanently
  // half-transparent, so a swap that lands inside the previous one replaces the
  // content outright instead of fading again.
  const _swapNow = performance.now();
  const _tooSoon = _swapNow - _lastDossierSwap < DOSSIER_SWAP_MS * 2;
  _lastDossierSwap = _swapNow;
  if(dossierEl && !_tooSoon){
    dossierEl.classList.add('is-swapping');
    _dossierSwapTimer = setTimeout(()=>{
      fillDossier();
      dossierEl.classList.remove('is-swapping');
      _dossierSwapTimer = null;
    }, DOSSIER_SWAP_MS);
  } else {
    dossierEl?.classList.remove('is-swapping');
    fillDossier();
  }
}

/* ---------- camera fly ---------- */

let flyTimeline = null;
function flyTo(targetPos, dist, options={}){
  const endTarget = targetPos.clone();
  const distance = dist ?? camera.position.distanceTo(controls.target);
  const dir = new THREE.Vector3();
  if(Number.isFinite(options?.elevation)){
    const elevation=THREE.MathUtils.clamp(options.elevation,0.08,Math.PI*0.49);
    const orbit=options.orbit ?? 0;
    const horizontal=Math.cos(elevation)*distance;
    dir.set(Math.sin(orbit)*horizontal,Math.sin(elevation)*distance,Math.cos(orbit)*horizontal);
  } else {
    dir.subVectors(camera.position,controls.target).normalize().multiplyScalar(distance);
    if(options?.azimuth) dir.applyAxisAngle(new THREE.Vector3(0,1,0),options.azimuth);
  }
  const endPos = endTarget.clone().add(dir);
  flyTimeline?.kill();
  const duration=reducedMotion?0:(options?.duration ?? 1.1), ease=options?.ease ?? 'power3.inOut';
  flyTimeline=gsap.timeline({defaults:{duration,ease,overwrite:'auto'}})
    .to(camera.position,{x:endPos.x,y:endPos.y,z:endPos.z},0)
    .to(controls.target,{x:endTarget.x,y:endTarget.y,z:endTarget.z},0);
  return flyTimeline;
}

/* ---------- tooltip ---------- */
const tipEl = $('#tip');
const tipJa = $('#tip-ja');
const tipFr = $('#tip-fr');
function showTip(loc){
  tipJa.textContent = loc.ja || '';
  tipFr.textContent = loc.name || '';
  tipEl.hidden = false;
}
function hideTip(){ tipEl.hidden = true; }

/* The map markers announce rather than call, so this file can load after the
   one that builds them without either having to know about the other. */
window.addEventListener('naruto:place-activated', event => {
  const id = event.detail?.id;
  if (id) selectLocation(id, true);
});
window.addEventListener('naruto:place-entered', event => {
  const loc = LOCATIONS.find(l => l.id === event.detail?.id);
  if (loc) showTip(loc);
});
window.addEventListener('naruto:place-left', () => hideTip());
window.addEventListener('pointermove', e=>{
  if(tipEl.hidden) return;
  tipEl.style.left = e.clientX + 'px';
  tipEl.style.top = e.clientY + 'px';
});

/* ---------- bijū info toast ---------- */
const bijuuToast = document.createElement('div');
bijuuToast.id = 'bijuu-toast';
bijuuToast.style.cssText = 'position:fixed;left:50%;top:24px;transform:translateX(-50%) translateY(-12px);z-index:70;pointer-events:none;opacity:0;transition:opacity .35s,transform .35s;display:flex;align-items:center;gap:12px;padding:10px 18px;border-radius:14px;background:rgba(20,16,10,0.82);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.12);box-shadow:0 14px 40px -16px rgba(0,0,0,0.6);font-family:var(--ja),system-ui,sans-serif;color:#f6eeda';
document.body.appendChild(bijuuToast);
let _bijuuToastT = null;
function showBijuuToast(b, no){
  const d = b.data;
  const hex = '#' + d.c.toString(16).padStart(6,'0');
  bijuuToast.innerHTML =
    '<span style="width:30px;height:30px;border-radius:50%;flex:none;background:radial-gradient(circle at 35% 30%, #fff8 0%, '+hex+' 70%);box-shadow:0 0 12px 2px '+hex+'aa;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;color:#fff;font-family:var(--mono),monospace">'+no+'</span>'
    + '<span style="display:flex;flex-direction:column;line-height:1.25"><b style="font-size:15px">'+d.nm+'</b><span style="font-size:11px;opacity:.7">'+(d.ja||'')+' · '+no+(no>1?' queues':' queue')+'</span>'
    + (d.jin ? '<span style="font-size:11px;opacity:.85;margin-top:2px">⛩ Jinchūriki : <b>'+d.jin+'</b> · '+d.vil+'</span>' : '')
    + (d.nat ? '<span style="font-size:11px;opacity:.85;margin-top:2px">⚡ Nature : <b>'+d.nat+'</b></span>' : '')
    + '</span>';
  bijuuToast.style.opacity = '1';
  bijuuToast.style.transform = 'translateX(-50%) translateY(0)';
  clearTimeout(_bijuuToastT);
  _bijuuToastT = setTimeout(()=>{ bijuuToast.style.opacity='0'; bijuuToast.style.transform='translateX(-50%) translateY(-12px)'; }, 4200);
}

/* ---------- raycaster click ---------- */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
canvas.addEventListener('click', e=>{
  if(document.body.classList.contains('village-focus')) return;
  const r = canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - r.left)/r.width)*2 - 1;
  ndc.y = -((e.clientY - r.top)/r.height)*2 + 1;
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(markerHits, false);
  if(hits.length){
    selectLocation(hits[0].object.userData.id, true);
    return;
  }
  // bijū chibi click → zoom in + name toast
  const bHits = ray.intersectObjects(_bijuu.flatMap(b=>[b.m,b.overviewProxy].filter(Boolean)), true);
  if(bHits.length){
    let o = bHits[0].object;
    while(o && !_bijuu.some(b=>b.m===o||b.overviewProxy===o)) o = o.parent;
    const hit = _bijuu.find(b=>b.m===o||b.overviewProxy===o);
    if(hit){ flyTo(hit.m.position.clone(), 24); showBijuuToast(hit, hit.no); window.dispatchEvent(new CustomEvent('naruto:bijuu-struck', { detail: { bijuu: hit } })); questFound(hit.no); return; }
  }
  // Akatsuki cloud click → open that battle-site dossier
  const aHits = ray.intersectObjects(_akas.filter(a=>a.m.visible).map(a=>a.m), false);
  if(aHits.length){
    const idx = _akas.findIndex(a=>a.m === aHits[0].object);
    const battles = LOCATIONS.filter(l=>l.kind==='battle');
    if(battles[idx]) selectLocation(battles[idx].id, true);
  }
});

/* ---------- phase nav ---------- */

const phaseBtns = document.querySelectorAll('.chip');

let _phaseFlashEl = null, _phaseInit = false;
function phaseFlash(){
  if(!_phaseInit){ _phaseInit = true; return; }  // skip initial load
  // A near-white wash over the whole viewport at 0.85. The global CSS
  // reduced-motion rule would only make it snap on and off, which is worse.
  if(reducedMotion) return;
  if(!_phaseFlashEl){
    _phaseFlashEl = document.createElement('div');
    _phaseFlashEl.style.cssText='position:fixed;inset:0;z-index:90;background:#f6eeda;opacity:0;pointer-events:none;transition:opacity 120ms ease-in';
    document.body.appendChild(_phaseFlashEl);
  }
  const el = _phaseFlashEl;
  el.style.transition='opacity 120ms ease-in'; el.style.opacity='0.85';
  setTimeout(()=>{ el.style.transition='opacity 600ms ease-out'; el.style.opacity='0'; }, 130);
}
function applyPhase(p){
  journeyState.phase = p;
  window.dispatchEvent(new CustomEvent('naruto:phase-selected', { detail: { phase:p } }));
  try{ localStorage.setItem('naruto.phase', p); }catch(_){}
  phaseFlash();
  playShunshin();
  phaseBtns.forEach(b=>{
    const on = b.dataset.phase === p;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', on ? 'true':'false');
  });

  if(p === 'all'){
    // build a composite by stacking — render all three sequentially
    routeGroup.clear();
    ['p1','p2','p3'].forEach(k=>{
      const r = ROUTES[k];
      const color = new THREE.Color(r.color);
      const segs = [];
      for(let i=0;i<r.stops.length-1;i++) segs.push(curveBetween(pointFor(r.stops[i]), pointFor(r.stops[i+1])));
      const pts = [];
      segs.forEach((c,i)=>{
        for(let k=0;k<=40;k++){ if(i>0 && k===0) continue; pts.push(c.getPoint(k/40)); }
      });
      const positions = new Float32Array(pts.length*3);
      pts.forEach((q,i)=>{ positions[i*3]=q.x; positions[i*3+1]=q.y; positions[i*3+2]=q.z; });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions,3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({color, transparent:true, opacity:0.7}));
      line.frustumCulled = false;
      routeGroup.add(line);
    });
    renderJourney('p1');
    journeyState.activeRoute = null;
    naruto.visible = false;
    sasuke.visible = false;
    sasukeGroup.clear();
    journeyState.sasukeRoute = null;
    return;
  }

  journeyState.activeRoute = buildRoute(p);
  renderJourney(p);
  startRouteAnim();
  // select first stop's first dossier entry
  const first = ROUTES[p].steps[0];
  selectLocation(first.id, false);
}

phaseBtns.forEach(b=> b.addEventListener('click', ()=> applyPhase(b.dataset.phase)));

$('#btn-play').addEventListener('click', ()=>{
  if(journeyState.activeRoute) startRouteAnim();
});
$('#btn-recenter').addEventListener('click', ()=>{
  exitVillageFocus(true);
});
const btnLabels = $('#btn-labels');
btnLabels.addEventListener('click', ()=>{
  uiState.labelsOn = !uiState.labelsOn;
  btnLabels.setAttribute('aria-pressed', uiState.labelsOn ? 'true':'false');
  labelsRoot.style.opacity = uiState.labelsOn ? '1' : '0';
  labelsRoot.style.pointerEvents = uiState.labelsOn ? 'auto' : 'none';
});

/* ---------- share the view ---------- */
let _shareToast = null, _shareToastT = null;
function flashToast(text, { ms = 2200, selectable = false } = {}){
  if(!_shareToast){
    _shareToast = document.createElement('div');
    _shareToast.id = 'share-toast';
    _shareToast.setAttribute('role', 'status');
    _shareToast.style.cssText = 'position:fixed;top:22px;left:50%;transform:translateX(-50%);z-index:130;max-width:min(92vw,720px);background:rgba(20,16,10,.9);color:#f6eeda;font:600 12px system-ui;padding:7px 16px;border-radius:20px;border:1px solid rgba(255,255,255,.15);letter-spacing:.03em;overflow-wrap:anywhere;transition:opacity .35s';
    document.body.appendChild(_shareToast);
  }
  _shareToast.textContent = text;
  _shareToast.style.userSelect = selectable ? 'text' : 'none';
  _shareToast.style.pointerEvents = selectable ? 'auto' : 'none';
  _shareToast.style.opacity = '1';
  clearTimeout(_shareToastT);
  _shareToastT = setTimeout(()=>{ _shareToast.style.opacity = '0'; _shareToast.style.pointerEvents = 'none'; }, ms);
}
/* The link opens on the same phase and place, and on the same camera — unless
   a village is open close up, whose own view the place already restores. */
function shareLink(){
  const cam = document.body.classList.contains('village-focus')
    ? null : NarutoViewURL.sampleCamera(camera.position, controls.target);
  return NarutoViewURL.shareableLink(cam ? { cam } : {});
}
$('#btn-share').addEventListener('click', async ()=>{
  const link = shareLink();
  try{
    await navigator.clipboard.writeText(link);
    flashToast('Lien copié : il rouvre cette vue à l’identique');
  }catch(_){
    // Clipboard access can be refused; leaving the link on screen lets it be
    // copied by hand.
    flashToast(link, { ms: 9000, selectable: true });
  }
});
/* A picture of the view with the name of the place under it, handed to the
   system share sheet when there is one and saved otherwise. */
function captureCard(){
  renderer.render(scene, camera);
  const source = renderer.domElement;
  const w = source.width, h = source.height;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  if(!g) return;
  g.drawImage(source, 0, 0, w, h);
  const unit = Math.max(0.6, Math.min(w, h * 1.6) / 900);
  const band = Math.round(150 * unit), pad = Math.round(28 * unit);
  const fade = g.createLinearGradient(0, h - band, 0, h);
  fade.addColorStop(0, 'rgba(12,9,6,0)');
  fade.addColorStop(1, 'rgba(12,9,6,0.88)');
  g.fillStyle = fade;
  g.fillRect(0, h - band, w, band);
  const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  const name = dossier.title.textContent || '', ja = dossier.ja.textContent || '', nation = dossier.nation.textContent || '';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#f6eeda';
  g.font = `700 ${Math.round(36 * unit)}px ${family}`;
  g.fillText(name, pad, h - pad - Math.round(26 * unit));
  g.fillStyle = 'rgba(246,238,218,0.74)';
  g.font = `500 ${Math.round(16 * unit)}px ${family}`;
  g.fillText([ja, nation && nation !== '—' ? nation : ''].filter(Boolean).join('  ·  '), pad, h - pad);
  g.textAlign = 'right';
  g.fillText('Odyssée Uzumaki · Carte du Monde Ninja', w - pad, h - pad);
  canvas.toBlob(async (blob)=>{
    if(!blob){ flashToast('La carte n’a pas pu être créée'); return; }
    const fileName = NarutoMediaPolicy.fileName('odyssee-' + (selectedId || 'carte'), 'png');
    const file = new File([blob], fileName, { type: 'image/png' });
    const data = { files: [file], title: name, text: `${name} · Odyssée Uzumaki`, url: shareLink() };
    try{
      if(navigator.canShare?.(data)){ await navigator.share(data); flashToast('Carte partagée'); return; }
    }catch(err){
      if(err?.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName; a.click();
    setTimeout(()=>URL.revokeObjectURL(url), 4000);
    flashToast('Carte enregistrée');
  }, 'image/png');
}
window.addEventListener('naruto:share-card', captureCard);

const btnFollow = $('#btn-follow');
btnFollow.addEventListener('click', ()=>{
  journeyState.following = !journeyState.following;
  btnFollow.setAttribute('aria-pressed', journeyState.following ? 'true':'false');
});

/* ---------- ambient sound (Web Audio synth — no assets) ---------- */
const btnSound = $('#btn-sound');
let soundNodes = null;
function startAmbience(){
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const buf = ctx.createBuffer(1, 2*ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0);
  for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;          // white noise
  const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = 0.7;
  const windGain = ctx.createGain(); windGain.gain.value = 0.12;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.06;
  lfo.connect(lfoGain); lfoGain.connect(windGain.gain);
  noise.connect(bp); bp.connect(windGain);
  const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 68; // low drone
  const humGain = ctx.createGain(); humGain.gain.value = 0.05;
  osc.connect(humGain);
  const master = ctx.createGain(); master.gain.value = 0.0;
  windGain.connect(master); humGain.connect(master); master.connect(ctx.destination);
  noise.start(); lfo.start(); osc.start();
  master.gain.linearRampToValueAtTime(0.6, ctx.currentTime + 1.5);
  soundNodes = {ctx, master, bp, windGain, osc, humGain};
}
function setSound(on){
  uiState.soundOn = on;
  if(btnSound) btnSound.setAttribute('aria-pressed', on ? 'true':'false');
  if(on){
    if(!soundNodes) startAmbience();
    else { soundNodes.ctx.resume(); soundNodes.master.gain.linearRampToValueAtTime(0.6, soundNodes.ctx.currentTime+0.6); }
  } else if(soundNodes){
    soundNodes.master.gain.linearRampToValueAtTime(0.0, soundNodes.ctx.currentTime+0.5);
  }
}
if(btnSound) btnSound.addEventListener('click', ()=> setSound(!uiState.soundOn));

/* ---------- regional ambience — filter/wind/drone vary with camera target region ---------- */
const AMBIENCE_REGIONS = [
  {id:'konoha', x:-3,  z:-4,  label:'forêt de Konoha',      filterHz:700,  windGain:0.10, droneHz:70, droneGain:0.05},
  {id:'suna',   x:-32, z:15,  label:'désert de Suna',        filterHz:1400, windGain:0.20, droneHz:50, droneGain:0.03},
  {id:'kiri',   x:42,  z:7,   label:'brumes de Kirigakure',  filterHz:380,  windGain:0.16, droneHz:55, droneGain:0.06},
  {id:'kumo',   x:35,  z:-19, label:'montagnes de Kumo',     filterHz:500,  windGain:0.13, droneHz:45, droneGain:0.09},
  {id:'iwa',    x:-36, z:-14, label:'roches d’Iwa',     filterHz:300,  windGain:0.08, droneHz:40, droneGain:0.08},
];
let _currentAmbienceRegion = null;
let _ambienceTimer = 0;
function tickAmbience(){
  if(!uiState.soundOn || !soundNodes) return;
  const now = performance.now();
  if(now - _ambienceTimer < 1000) return;
  _ambienceTimer = now;
  const tx = controls.target.x, tz = controls.target.z;
  let nearest = AMBIENCE_REGIONS[0], best = Infinity;
  for(const r of AMBIENCE_REGIONS){
    const d = (r.x-tx)*(r.x-tx) + (r.z-tz)*(r.z-tz);
    if(d < best){ best = d; nearest = r; }
  }
  if(nearest.id === _currentAmbienceRegion) return;
  _currentAmbienceRegion = nearest.id;
  const ctx = soundNodes.ctx, tc = ctx.currentTime;
  const timeConst = 0.65; // ~2s smooth settle (3*timeConstant)
  soundNodes.bp.frequency.setTargetAtTime(nearest.filterHz, tc, timeConst);
  soundNodes.windGain.gain.setTargetAtTime(nearest.windGain, tc, timeConst);
  soundNodes.osc.frequency.setTargetAtTime(nearest.droneHz, tc, timeConst);
  soundNodes.humGain.gain.setTargetAtTime(nearest.droneGain, tc, timeConst);
  if(btnSound) btnSound.title = 'Ambiance : ' + nearest.label;
}


/* ---------- photo mode · sharingan vision · shareable link ---------- */
function togglePhoto(){ document.body.classList.toggle('photo-mode'); }
function toggleSharingan(){ document.body.classList.toggle('sharingan'); }
function toggleMemoir(){ document.body.classList.toggle('memoir'); }  // sepia flashback / vieux rouleau
function capturePhoto(){
  // white flash overlay
  const fl=document.createElement('div');
  fl.style.cssText='position:fixed;inset:0;z-index:999;background:#fff;opacity:0;pointer-events:none;transition:opacity 70ms ease-in';
  document.body.appendChild(fl);
  requestAnimationFrame(()=>{ fl.style.opacity='1';
    setTimeout(()=>{ fl.style.transition='opacity 380ms ease-out'; fl.style.opacity='0'; setTimeout(()=>fl.remove(),420); },80);
  });
  renderer.render(scene, camera);
  try{
    const url = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url; a.download = NarutoMediaPolicy.fileName('odyssee-uzumaki', 'png'); a.click();
    // toast confirmation
    const tk=document.createElement('div');
    tk.style.cssText='position:fixed;top:22px;left:50%;transform:translateX(-50%);z-index:98;background:rgba(20,16,10,.88);color:#f6eeda;font:600 12px system-ui;padding:7px 16px;border-radius:20px;pointer-events:none;border:1px solid rgba(255,255,255,.15);letter-spacing:.03em';
    tk.textContent='📸 Capturé'; document.body.appendChild(tk);
    setTimeout(()=>{ tk.style.transition='opacity .4s'; tk.style.opacity='0'; setTimeout(()=>tk.remove(),450); },1800);
  }catch(err){}
}
// deep-link: open #loc=<id> on load (shareable URL)
const initialMapLocation = (() => {
  const m = (location.hash||'').match(/loc=([\w-]+)/);
  // The render loop consumes this only after every chunk has loaded and the
  // opening camera sweep has finished.
  return m && LOCATIONS.some(l=>l.id===m[1]) ? m[1] : '';
})();

const routeProgressEl = document.getElementById('route-progress');
const routeFillEl = document.getElementById('route-fill');
const routeLabelEl = document.getElementById('route-label');
const routePctEl = document.getElementById('route-pct');

const speedSlider = document.getElementById('speed-slider');
if(speedSlider){
  speedSlider.addEventListener('input', e=>{
    journeyState.speed = parseFloat(e.target.value);
  });
}

/* keyboard shortcuts */
window.addEventListener('keydown', e=>{
  // Ctrl/Cmd+K reaches the palette even while a field has focus.
  if((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')){ e.preventDefault(); openCmdk(); return; }
  if(e.target instanceof HTMLInputElement) return;
  const map = {'1':'p1','2':'p2','3':'p3','0':'all'};
  if(map[e.key]) applyPhase(map[e.key]);
  if(e.key === ' '){ e.preventDefault(); if(journeyState.activeRoute) startRouteAnim(); }
  if(e.key === 'f' || e.key === 'F') $('#btn-follow').click();
  if(e.key === '`' || e.key === '~'){   // perf HUD toggle (FPS · draw calls)
    uiState.perfVisible = !uiState.perfVisible;
    perfHud.classList.toggle('is-visible', uiState.perfVisible);
  }
  if(e.key === 'l' || e.key === 'L') btnLabels.click();
  if(e.key === 'r' || e.key === 'R') $('#btn-recenter').click();
  if(e.key === '/'){ e.preventDefault(); openCmdk(); }
  if(e.key === 'p' || e.key === 'P') togglePhoto();
  if(e.key === 'v' || e.key === 'V') toggleSharingan();
  if(e.key === 'm' || e.key === 'M') toggleMemoir();
  if(e.key === 'Enter' && document.body.classList.contains('photo-mode')) capturePhoto();
});

/* Arrow keys: from the place open (or the middle of the view) to the nearest one in
   that direction, as the map looks on screen. A button other than a place marker keeps
   its arrows; the village views keep theirs for their landmarks. */
const PLACE_KINDS = ['major','minor','battle'];
const ARROW_KEYS = { 'ArrowUp':1, 'ArrowDown':1, 'ArrowLeft':1, 'ArrowRight':1 };
window.addEventListener('keydown', e=>{
  if(e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  if(!(e.key in ARROW_KEYS)) return;
  if(document.body.classList.contains('village-focus') || document.body.classList.contains('photo-mode')) return;
  const t = e.target;
  if(t !== document.body && t !== canvas && !(t instanceof Element && t.classList.contains('wmark'))) return;
  const forward = { x: controls.target.x - camera.position.x, z: controls.target.z - camera.position.z };
  const dir = NarutoPlaceNavigation.arrowDirection(e.key, forward);
  if(!dir) return;
  const here = LOCATIONS.find(l=>l.id===selectedId);
  const from = here && Number.isFinite(here.x) && Number.isFinite(here.z)
    ? { x: here.x, z: -here.z } : { x: controls.target.x, z: controls.target.z };
  const places = LOCATIONS.filter(l=>PLACE_KINDS.includes(l.kind) && Number.isFinite(l.x) && Number.isFinite(l.z))
    .map(l=>({ id: l.id, x: l.x, z: -l.z }));
  const id = NarutoPlaceNavigation.neighbour({ places, from, dir, exclude: selectedId });
  e.preventDefault();
  if(!id) return;
  // The reader has taken the wheel: a tour that was running holds where it is.
  window.dispatchEvent(new CustomEvent('naruto:place-step'));
  selectLocation(id, true);
});

/* ---------- command palette (search) ---------- */
const cmdkEl = $('#cmdk'), cmdkInput = $('#cmdk-input'), cmdkList = $('#cmdk-list');
let cmdkResults = [], cmdkActive = 0;
const SEARCHABLE = LOCATIONS.filter(l => l.name && l.id);
const CENTER_VIEW_LABELS = {
  explorer:'Explorer', missions:'Missions', scenes:'Scènes',
  create:'Créer', world:'Monde', journal:'Carnet de voyage',
};
const CMDK_KIND_LABELS = { place:'Lieu', action:'Commande', view:'Vue' };

/* The palette searches the world and the Shinobi Center together: the
   twenty-five commands used to be reachable only by opening the right drawer.
   Built on each keystroke because the registry's labels change with state. */
// The actions are built after this layer and list things from it, so the
// palette gets their registry once it exists (build-world.js hands it over).
let actionRegistry = null;
function connectActions(registry){ actionRegistry = registry; }

function cmdkEntries(){
  const entries = SEARCHABLE.map((l,index)=>({
    kind:'place', id:l.id, label:l.name, hint:l.ja || l.nation || '',
    terms:[l.name, l.ja, l.nation].filter(Boolean),
    featured:index < 5,
  }));
  for(const view of Object.keys(CENTER_VIEW_LABELS)){
    entries.push({
      kind:'view', id:view, label:CENTER_VIEW_LABELS[view], hint:'Centre shinobi',
      terms:[CENTER_VIEW_LABELS[view], 'Centre shinobi'],
    });
  }
  for(const action of actionRegistry?.all?.() || []){
    entries.push({
      kind:'action', id:action.id, label:action.label, hint:action.description || '',
      terms:[action.label, action.description].filter(Boolean),
    });
  }
  return entries;
}

function openCmdk(){ if(!cmdkEl) return; cmdkEl.classList.add('is-open'); cmdkInput.value=''; renderCmdk(''); cmdkInput.focus(); }
function closeCmdk(){ if(!cmdkEl) return; cmdkEl.classList.remove('is-open'); cmdkInput.blur(); }
function renderCmdk(q){
  cmdkResults = NarutoPaletteSearch.search(q, cmdkEntries());
  cmdkActive = 0;
  cmdkList.innerHTML = cmdkResults.map((entry,i)=>
    `<li class="${i===0?'is-active':''}" data-id="${entry.id}" data-kind="${entry.kind}" role="option" aria-selected="${i===0}">`
    + `<span class="cmdk__name">${entry.label}</span>`
    + `<span class="cmdk__ja">${entry.hint}</span>`
    + `<span class="cmdk__kind">${CMDK_KIND_LABELS[entry.kind]}</span></li>`).join('');
}
function updCmdkActive(){
  [...cmdkList.children].forEach((li,i)=>{
    li.classList.toggle('is-active', i===cmdkActive);
    li.setAttribute('aria-selected', String(i===cmdkActive));
  });
}
function chooseCmdk(id, kind){
  if(!id) return;
  closeCmdk();
  if(kind === 'action'){ actionRegistry?.execute(id); return; }
  if(kind === 'view'){ window.dispatchEvent(new CustomEvent('naruto:center-open', { detail: { view: id } })); return; }
  selectLocation(id, true);
}
if(cmdkEl){
  cmdkInput.addEventListener('input', e=> renderCmdk(e.target.value));
  cmdkInput.addEventListener('keydown', e=>{
    if(e.key==='Escape') closeCmdk();
    else if(e.key==='Enter'){ const r = cmdkResults[cmdkActive] || cmdkResults[0]; if(r) chooseCmdk(r.id, r.kind); }
    else if(e.key==='ArrowDown'){ e.preventDefault(); cmdkActive=Math.min(cmdkResults.length-1,cmdkActive+1); updCmdkActive(); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); cmdkActive=Math.max(0,cmdkActive-1); updCmdkActive(); }
  });
  cmdkList.addEventListener('click', e=>{ const li=e.target.closest('li'); if(li) chooseCmdk(li.dataset.id, li.dataset.kind); });
  cmdkEl.addEventListener('click', e=>{ if(e.target===cmdkEl) closeCmdk(); });
}

/* ---------- ancien encart d'aide "#onboard" retiré : remplacé par le tour guidé (startTour, plus bas) ---------- */

/* ---------- nation hover (reuse #tip) ---------- */
const hoverRay = new THREE.Raycaster();
const hoverNdc = new THREE.Vector2();
const MAJORS = LOCATIONS.filter(l => l.kind === 'major');
let _lastHover = 0;
canvas.addEventListener('pointermove', e=>{
  const now = performance.now();
  if(now - _lastHover < 120) return;
  _lastHover = now;
  const r = canvas.getBoundingClientRect();
  hoverNdc.x = ((e.clientX-r.left)/r.width)*2 - 1;
  hoverNdc.y = -((e.clientY-r.top)/r.height)*2 + 1;
  hoverRay.setFromCamera(hoverNdc, camera);
  const hits = hoverRay.intersectObjects(landGroup.children, false);
  if(hits.length){
    const p = hits[0].point;
    let best=null, bd=Infinity;
    for(const m of MAJORS){ const d=Math.hypot(p.x-m.x, p.z + m.z); if(d<bd){ bd=d; best=m; } }
    if(best && tipEl){ showTip(best); tipEl.style.left=e.clientX+'px'; tipEl.style.top=e.clientY+'px'; }
  } else hideTip();
});

/* ---------- trail ribbon behind Naruto ---------- */
const TRAIL_MAX = 60;
const trailPts = [];
const trailGeo = new THREE.BufferGeometry();
const trailPositions = new Float32Array(TRAIL_MAX * 3);
const trailAlphas = new Float32Array(TRAIL_MAX);
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
trailGeo.setAttribute('alpha', new THREE.BufferAttribute(trailAlphas, 1));
const trailMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader:`
    attribute float alpha;
    varying float vAlpha;
    void main(){
      vAlpha = alpha;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = 5.0 * (1.0 - (1.0 - alpha)*0.6);
    }
  `,
  fragmentShader:`
    varying float vAlpha;
    void main(){
      float d = length(gl_PointCoord - 0.5)*2.0;
      if(d > 1.0) discard;
      float soft = 1.0 - smoothstep(0.3, 1.0, d);
      gl_FragColor = vec4(0.93, 0.48, 0.11, vAlpha * soft * 0.7);
    }
  `
});
const trail = new THREE.Points(trailGeo, trailMat);
trail.frustumCulled = false;
scene.add(trail);

let trailTimer = 0;
function updateTrail(narutoPos, walking, dt){
  trailTimer += dt;
  if(walking && trailTimer > 0.03){
    trailTimer = 0;
    trailPts.push(narutoPos.clone());
    if(trailPts.length > TRAIL_MAX) trailPts.shift();
  }
  if(!walking && trailPts.length > 0){
    trailPts.shift(); // fade out when stopped
  }
  for(let i = 0; i < TRAIL_MAX; i++){
    if(i < trailPts.length){
      trailPositions[i*3]   = trailPts[i].x;
      trailPositions[i*3+1] = trailPts[i].y + 0.3;
      trailPositions[i*3+2] = trailPts[i].z;
      trailAlphas[i] = (i / trailPts.length); // older = more transparent
    } else {
      trailPositions[i*3]   = 0;
      trailPositions[i*3+1] = -100; // hidden
      trailPositions[i*3+2] = 0;
      trailAlphas[i] = 0;
    }
  }
  trailGeo.attributes.position.needsUpdate = true;
  trailGeo.attributes.alpha.needsUpdate = true;
  trailGeo.setDrawRange(0, trailPts.length);
}

/* (ambient particles + lightning removed — cleaner map) */

/* ---------- compass ---------- */
const compassRose = document.getElementById('compass-rose');
function updateCompass(){
  // camera azimuth around Y
  const az = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
  compassRose.style.transform = `rotate(${-az}rad)`;
  compassRose.style.transformOrigin = '32px 32px';
}

/* ---------- resize ---------- */
function resize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  labelRenderer.setSize(w, h);
  if(stage.composer) stage.composer.setSize(w, h);
  camera.aspect = w/h;
  // Preserve the complete atlas composition on squarer screens instead of
  // cropping both continents as a fixed perspective FOV would do.
  camera.fov = THREE.MathUtils.clamp(26 + (1.5 - camera.aspect) * 16, 26, 35);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

/* ---------- minimap ---------- */
const minimapEl = document.getElementById('minimap');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');
const MINI_W = 160, MINI_H = 120;
const MINI_SCALE = 1.3; // world units → px

let _miniTick = 0;
let _naruTrail = [];
let _sasuTrail = [];
let _sakuTrail = [];
let _kakaTrail = [];
function drawMinimap(){
  // skip when hidden, and redraw at ~20fps instead of every frame (perf)
  if(!minimapEl.classList.contains('is-visible')) return;
  if((_miniTick++ % 3) !== 0) return;
  const ctx = minimapCtx;
  ctx.clearRect(0, 0, MINI_W, MINI_H);

  // background (water)
  ctx.fillStyle = '#6ec4d4';
  ctx.fillRect(0, 0, MINI_W, MINI_H);

  // draw land polygons
  function drawPoly(pts, color){
    ctx.fillStyle = color;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const px = MINI_W/2 + x * MINI_SCALE;
      const py = MINI_H/2 - y * MINI_SCALE;
      if(i===0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
  }
  drawPoly(POLY_MAIN, '#a8b888');
  drawPoly(POLY_KUMO, '#a8b888');
  drawPoly(POLY_MIZU, '#a8b888');
  POLY_KIRI_ISLANDS.forEach(p => drawPoly(p, '#98a878'));
  drawPoly(POLY_S_ISLAND, '#98a878');

  // draw village crests — element-colored dot + kanji glyph
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  LOCATIONS.filter(l => l.kind === 'major').forEach(loc => {
    const px = MINI_W/2 + loc.x * MINI_SCALE;
    const py = MINI_H/2 - loc.z * MINI_SCALE;
    const el = ELKANJI[loc.elt];
    const col = el ? el.c : '#c15a2c';
    // halo ring
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI*2); ctx.stroke();
    ctx.globalAlpha = 1;
    // dot
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI*2); ctx.fill();
    // element kanji crest above the dot
    if(el){
      ctx.font = '600 8px ' + (getComputedStyle(document.body).getPropertyValue('--ja') || 'serif');
      ctx.fillStyle = col;
      ctx.fillText(el.k, px, py - 8);
    }
  });

  // draw route if active
  if(journeyState.activeRoute && journeyState.activeRoute.points){
    ctx.strokeStyle = 'rgba(217,117,72,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const drawn = Math.floor(journeyState.t * journeyState.activeRoute.points.length);
    for(let i = 0; i < drawn; i++){
      const p = journeyState.activeRoute.points[i];
      const px = MINI_W/2 + p.x * MINI_SCALE;
      const py = MINI_H/2 + p.z * MINI_SCALE; // z is already -y in world
      if(i===0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Naruto blip
  if(naruto.visible){
    const px = MINI_W/2 + naruto.position.x * MINI_SCALE;
    const py = MINI_H/2 + naruto.position.z * MINI_SCALE;
    // chakra trail — fading tail of recent positions
    _naruTrail.push([px, py]);
    if(_naruTrail.length > 16) _naruTrail.shift();
    for(let i = 0; i < _naruTrail.length - 1; i++){
      const a = _naruTrail[i], b = _naruTrail[i+1];
      const f = i / _naruTrail.length; // older = lower
      ctx.strokeStyle = 'rgba(238,140,40,' + (f * 0.5).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + f * 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    // pulsing dot
    const pulse = 2.5 + Math.sin(performance.now()*0.006) * 1.0;
    ctx.fillStyle = 'rgba(238,122,28,0.35)';
    ctx.beginPath();
    ctx.arc(px, py, pulse + 2, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#ee7a1c';
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI*2);
    ctx.fill();
  } else if(_naruTrail.length){
    _naruTrail.length = 0; // reset tail when Naruto hidden
  }

  // Sasuke blip — blue chakra trail
  if(sasuke.visible){
    const px = MINI_W/2 + sasuke.position.x * MINI_SCALE;
    const py = MINI_H/2 + sasuke.position.z * MINI_SCALE;
    _sasuTrail.push([px, py]);
    if(_sasuTrail.length > 16) _sasuTrail.shift();
    for(let i = 0; i < _sasuTrail.length - 1; i++){
      const a = _sasuTrail[i], b = _sasuTrail[i+1];
      const f = i / _sasuTrail.length;
      ctx.strokeStyle = 'rgba(74,144,200,' + (f * 0.5).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + f * 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    const pulse = 2.2 + Math.sin(performance.now()*0.006 + 1.0) * 1.0;
    ctx.fillStyle = 'rgba(74,144,200,0.35)';
    ctx.beginPath(); ctx.arc(px, py, pulse + 2, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#4a90c8';
    ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI*2); ctx.fill();
  } else if(_sasuTrail.length){
    _sasuTrail.length = 0;
  }

  // Sakura blip — pink chakra trail
  if(sakuraChar.visible){
    const px = MINI_W/2 + sakuraChar.position.x * MINI_SCALE;
    const py = MINI_H/2 + sakuraChar.position.z * MINI_SCALE;
    _sakuTrail.push([px, py]);
    if(_sakuTrail.length > 16) _sakuTrail.shift();
    for(let i = 0; i < _sakuTrail.length - 1; i++){
      const a = _sakuTrail[i], b = _sakuTrail[i+1];
      const f = i / _sakuTrail.length;
      ctx.strokeStyle = 'rgba(240,135,159,' + (f * 0.5).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + f * 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    const pulse = 2.2 + Math.sin(performance.now()*0.006 + 2.0) * 1.0;
    ctx.fillStyle = 'rgba(240,135,159,0.35)';
    ctx.beginPath(); ctx.arc(px, py, pulse + 2, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#f0879f';
    ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI*2); ctx.fill();
  } else if(_sakuTrail.length){
    _sakuTrail.length = 0;
  }

  // Kakashi blip — grey-blue chakra trail
  if(kakashiChar.visible){
    const px = MINI_W/2 + kakashiChar.position.x * MINI_SCALE;
    const py = MINI_H/2 + kakashiChar.position.z * MINI_SCALE;
    _kakaTrail.push([px, py]);
    if(_kakaTrail.length > 16) _kakaTrail.shift();
    for(let i = 0; i < _kakaTrail.length - 1; i++){
      const a = _kakaTrail[i], b = _kakaTrail[i+1];
      const f = i / _kakaTrail.length;
      ctx.strokeStyle = 'rgba(120,140,170,' + (f * 0.5).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + f * 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    const pulse = 2.2 + Math.sin(performance.now()*0.006 + 3.0) * 1.0;
    ctx.fillStyle = 'rgba(120,140,170,0.35)';
    ctx.beginPath(); ctx.arc(px, py, pulse + 2, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#788caa';
    ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI*2); ctx.fill();
  } else if(_kakaTrail.length){
    _kakaTrail.length = 0;
  }
}

/* (dust puffs removed) */

/* ---------- proximity glow on markers ---------- */
function tickProximityGlow(){
  if(!naruto.visible) return;
  const nx = naruto.position.x, nz = naruto.position.z;
  markerObjs.forEach((entry) => {
    const loc = entry.data;
    const dx = loc.x - nx, dz = (-loc.z) - nz;
    const dist = Math.hypot(dx, dz);
    const glow = dist < 8;
    entry.dom.classList.toggle('is-near', glow);
  });
}

/* ---------- live distance counter ---------- */
const distCounterEl = document.getElementById('dist-counter');
const distValEl = document.getElementById('dist-val');
let travelledDist = 0;
let lastNarutoPos = null;

function tickDistCounter(){
  if(!naruto.visible || !journeyState.walking){
    lastNarutoPos = null;
    return;
  }
  if(lastNarutoPos){
    const d = naruto.position.distanceTo(lastNarutoPos);
    if(d < 2) travelledDist += d * 18; // scale to "units"
  }
  lastNarutoPos = naruto.position.clone();
  distValEl.textContent = Math.round(travelledDist);
}

/* ---------- Quest of the 9 tailed beasts ---------- */
const questPanel = document.createElement('div');
questPanel.id = 'quest-panel';
questPanel.style.cssText = 'position:fixed;left:18px;top:64px;z-index:67;display:none;flex-direction:column;gap:6px;width:236px;padding:12px;border-radius:12px;background:rgba(20,16,10,.86);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);color:#f6eeda;font:12px/1.3 system-ui;box-shadow:0 14px 40px -16px rgba(0,0,0,.6)';
document.body.appendChild(questPanel);
try{
  const saved = JSON.parse(localStorage.getItem('naruto.quest') || '[]');
  if(Array.isArray(saved)) uiState.questFound = saved.filter(n=>Number.isInteger(n));
}catch(_){}
function _questSave(){
  try{ localStorage.setItem('naruto.quest', JSON.stringify(uiState.questFound)); }catch(_){}
}
function renderQuestPanel(){
  let html = '<div style="display:flex;align-items:center;gap:8px"><b style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.7">🏆 Quête des 9 Bijū</b>'
    + '<button id="quest-reset" title="Réinitialiser" style="margin-left:auto;background:rgba(255,255,255,.08);border:none;color:#f6eeda;width:22px;height:22px;border-radius:7px;cursor:pointer;font-size:12px;opacity:.75">↺</button></div>';
  html += '<div style="font-size:10px;opacity:.65;margin:-2px 0 2px">'+uiState.questFound.length+' / 9 trouvés</div>';
  html += '<div style="display:flex;flex-direction:column;gap:4px">';
  BIJUU.forEach((b,i)=>{
    const no = i+1;
    const found = uiState.questFound.includes(no);
    html += '<div style="display:flex;align-items:center;gap:8px;padding:5px 7px;border-radius:8px;background:rgba(255,255,255,.05);opacity:'+(found?'1':'.45')+'">'
      + '<span style="width:18px;height:18px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font:700 10px var(--mono,monospace);background:rgba(255,255,255,.12)">'+no+'</span>'
      + '<span style="flex:1">'+(found ? b.nm : '?')+'</span>'
      + '<span>'+(found ? '✓' : '')+'</span>'
      + '</div>';
  });
  html += '</div>';
  questPanel.innerHTML = html;
  const resetBtn = questPanel.querySelector('#quest-reset');
  if(resetBtn) resetBtn.addEventListener('click', ()=>{
    uiState.questFound = [];
    _questSave();
    renderQuestPanel();
  });
}
function questFound(no){
  if(uiState.questFound.includes(no)) { renderQuestPanel(); return; }
  uiState.questFound.push(no);
  _questSave();
  renderQuestPanel();
  if(uiState.questFound.length === 9){
    _showBijuuMasterBanner();
  }
}
function _showBijuuMasterBanner(){
  const banner = document.createElement('div');
  banner.style.cssText = 'position:fixed;left:50%;top:38%;transform:translate(-50%,-50%) scale(0.9);z-index:96;padding:22px 34px;border-radius:18px;background:rgba(20,16,10,.92);color:#ffd89a;font:700 20px var(--ja,system-ui),system-ui;text-align:center;box-shadow:0 24px 70px -18px rgba(0,0,0,.7);border:1px solid rgba(255,216,154,.4);opacity:0;transition:opacity .4s,transform .4s';
  banner.innerHTML = '🎉 Bijū Master · 尾獣マスター';
  document.body.appendChild(banner);
  requestAnimationFrame(()=>{
    banner.style.opacity = '1';
    banner.style.transform = 'translate(-50%,-50%) scale(1)';
  });
  const mapCenter = new THREE.Vector3(0, 4, 0);
  const colors = [0xffd166, 0x4a90c8, 0xff5a5a];
  colors.forEach((hex, i)=>{
    setTimeout(()=>{ emitBurst(mapCenter, hex); }, i*180);
  });
  triggerShake(0.5);
  setTimeout(()=>{
    banner.style.opacity = '0';
    banner.style.transform = 'translate(-50%,-50%) scale(0.9)';
    setTimeout(()=> banner.remove(), 450);
  }, 4000);
}
const questBtn = document.createElement('button');
questBtn.id = 'quest-btn';
questBtn.textContent = '🏆 Quête';
questBtn.setAttribute('aria-label', 'Quête des 9 bijū');
questBtn.style.cssText = 'position:fixed;left:538px;top:18px;z-index:67;padding:7px 13px;border-radius:18px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
questBtn.addEventListener('click', ()=>{
  const willShow = questPanel.style.display === 'none' || !questPanel.style.display;
  if(willShow) renderQuestPanel();
  questPanel.style.display = willShow ? 'flex' : 'none';
});
document.body.appendChild(questBtn);
renderQuestPanel();

/* ---------- adaptive quality control ---------- */
const QUALITY_MODES = ['auto', 'hd', 'eco'];
const qualityControl = document.getElementById('quality-control');
const qualityButtons = [...qualityControl.querySelectorAll('[data-quality]')];

function syncQualityUI(){
  const resolved = getSceneQualityTier().toUpperCase();
  qualityButtons.forEach(button => {
    const selected = button.dataset.quality === renderState.quality;
    button.setAttribute('aria-pressed', String(selected));
    button.title = selected && renderState.quality === 'auto' ? `AUTO · ${resolved}` : '';
  });
  qualityControl.dataset.resolved = resolved;
}

function setQualityMode(mode, { persist = true } = {}){
  renderState.quality = qualityPolicy.normalizeMode(mode);
  if(persist){
    try { localStorage.setItem('naruto.quality', renderState.quality); } catch (_) {}
  }
  const tier = qualityPolicy.selectInitialTier({
    mode: renderState.quality,
    width: innerWidth,
    coarsePointer,
    devicePixelRatio,
  });
  renderState.adaptive = qualityPolicy.createAdaptiveState({ mode: renderState.quality, initialTier: tier });
  applySceneQuality(tier);
  syncQualityUI();
}

qualityButtons.forEach(button => {
  button.addEventListener('click', () => setQualityMode(button.dataset.quality));
});
setQualityMode(QUALITY_MODES.includes(renderState.quality) ? renderState.quality : 'auto', { persist: false });

// What the parts after this one read from it.
return {
  applyPhase, btnLabels, capturePhoto, connectActions, distCounterEl,
  drawMinimap, flyTo, initialMapLocation, minimapEl, perfHud, questPanel,
  renderJourney, renderQuestPanel, routeFillEl, routePctEl, routeProgressEl,
  selectLocation, setQualityMode, setSound,
  syncQualityUI,
  tickAmbience, tickDistCounter, tickProximityGlow, togglePhoto,
  updateCompass, updateTrail,
};
}
