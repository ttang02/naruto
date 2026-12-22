/* The frame clock and the frame counter belong to the loop that reads them.
   They were declared in world-effects.js, which made the first chunk of the
   boot depend on the last one for a visibilitychange handler — the shortest
   edge in the five-file cycle, and the easiest to cut (docs/modules-es.md). */
import { NarutoViewURL } from '../features/view-url.js';
import * as THREE from 'three';
import gsap from 'gsap';
import { LOCATIONS } from '../data/world.js';
import { journeyState } from './journey-state.js';
import { renderState } from './render-state.js';
import { uiState } from './ui-state.js';

export async function buildRenderLoop({ stage, terrain, actors, ui, effects, cinematics, atlas, canonical, secondary, reference, story, breathe }) {
const {
  applySceneQuality, camera, controls, labelRenderer, reducedMotion,
  renderer, scene, skyDome, skyMat, tickBijuu, tickLore, tickLore2,
  trailHiddenPoint, waterMat,
} = stage;
const {
  konohaDetailLabels, konohaDetailPos, konohaDetails,
} = terrain;
const {
  applyTransformation, burstGroup, bursts, emitBurst, emitPulse,
  kakashiChar, naruto, sakuraChar, sasuke, tickAura, tickPulseRings,
  tickShake, TRANSFORM_MAP, triggerShake,
} = actors;
const {
  applyPhase, distCounterEl, drawMinimap, initialMapLocation, minimapEl, perfHud,
  renderJourney, routeFillEl, routePctEl, routeProgressEl,
  selectLocation, syncQualityUI, tickAmbience, tickDayNight,
  tickDistCounter, tickKanji, tickNight, tickProximityGlow, tickSky,
  updateCompass, updateTrail,
} = ui;
const {
  tickClock, tickConstellations, tickDuo, tickGeo, tickScrub, tickTSO,
  tickWhirlpool,
} = effects;
const {
  cinematicController,
} = cinematics;

const clock = new THREE.Clock();
let prevTime = 0;
let _frame = 0;

/* Coming back to a backgrounded tab must not hand the loop a delta covering
   the whole time it was away. */
document.addEventListener('visibilitychange', () => {
  prevTime = clock.getElapsedTime();
});

// vecteur de travail réutilisé chaque frame (évite deux allocations par frame dans le chemin chaud)
const _perpVec = new THREE.Vector3();

function tick(){
  requestAnimationFrame(tick);
  if(document.hidden || stage.webglContextLost){
    prevTime = clock.getElapsedTime();
    return;
  }
  const t = clock.getElapsedTime();
  const dt = Math.min(0.05, Math.max(0, t - prevTime));
  prevTime = t;
  const frameNow = performance.now();
  waterMat.uniforms.uTime.value = t;
  waterMat.uniforms.uCamPos.value.copy(camera.position);
  skyMat.uniforms.uTime.value = t;
  skyDome.position.copy(camera.position);

  if(renderState.quality === 'auto' && _frame > 120){
    const nextTier = renderState.adaptive.pushFrame(dt * 1000);
    if(nextTier){
      applySceneQuality(nextTier);
      syncQualityUI();
    }
  }

  // dynamic shadow only while naruto is actively walking / route animating
  if(journeyState.animating || journeyState.walking){
    renderer.shadowMap.needsUpdate = true;
  }

  // route draw
  if(journeyState.animating && journeyState.activeRoute){
    const elapsed = frameNow - journeyState.routeStartT;
    const dur = 8500 / journeyState.speed;
    const k = Math.min(1, elapsed/dur);
    const eased = 1 - Math.pow(1 - k, 3);
    const count = Math.floor(eased * journeyState.activeRoute.total);
    journeyState.activeRoute.line.geometry.setDrawRange(0, count);
    if(journeyState.sasukeRoute) journeyState.sasukeRoute.line.geometry.setDrawRange(0, Math.floor(eased * journeyState.sasukeRoute.total));
    journeyState.t = eased;
    // update progress bar
    const pct = Math.round(eased * 100);
    routeFillEl.style.transform = `scaleX(${eased})`;
    routePctEl.textContent = pct + '%';
    if(k >= 1){
      journeyState.animating = false;
      journeyState.walking = false;
      // hide HUD after completion
      setTimeout(()=>{
        routeProgressEl.classList.remove('is-visible');
        minimapEl.classList.remove('is-visible');
        distCounterEl.classList.remove('is-visible');
      }, 1200);
      journeyState.activeRoute.tube.visible = true;
      journeyState.activeRoute.tube.material.opacity = 0;
      const start = performance.now();
      const fade = ()=>{
        const tt = (performance.now() - start)/500;
        journeyState.activeRoute.tube.material.opacity = Math.min(0.35, tt*0.35);
        if(tt < 1) requestAnimationFrame(fade);
      };
      fade();
    }
  }

  // checkpoint bursts + auto step highlighting
  if(journeyState.activeRoute && journeyState.activeRoute.data && journeyState.activeRoute.data.stops){
    const stops = journeyState.activeRoute.data.stops.length;
    for(let i=1;i<stops;i++){
      const f = i/(stops-1);
      if(journeyState.previousT < f && journeyState.t >= f){
        const pp = journeyState.activeRoute.curve.getPointAt(Math.min(0.999, f));
        emitBurst(pp, journeyState.activeRoute.color.getHex());
        emitPulse(pp, journeyState.activeRoute.color.getHex());
        // auto-highlight current step in journey panel
        const stepId = journeyState.activeRoute.data.stops[i];
        const stepEls = [...document.querySelectorAll('#steps .step')];
        stepEls.forEach(el => el.classList.remove('is-active'));
        const match = stepEls.find(el => el.dataset.id === stepId);
        if(match){
          match.classList.add('is-active');
          match.scrollIntoView({behavior:'smooth', block:'nearest'});
        }
        // update dossier with current location
        selectLocation(stepId, false);
        // trigger transformation if mapped
        if(TRANSFORM_MAP[stepId]) applyTransformation(TRANSFORM_MAP[stepId]);
        // camera shake on checkpoint
        triggerShake(0.3);
      }
    }
    journeyState.previousT = journeyState.t;
  }

  // burst particle animation
  const nowMs = frameNow;
  for(let i=bursts.length-1;i>=0;i--){
    const b = bursts[i];
    const k = (nowMs - b.t0)/b.dur;
    if(k >= 1){
      burstGroup.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mesh.material.dispose();
      bursts.splice(i,1);
      continue;
    }
    b.mesh.position.x += b.vel.x;
    b.mesh.position.y += b.vel.y - k*0.004;
    b.mesh.position.z += b.vel.z;
    b.mesh.material.opacity = 1 - k;
    b.mesh.scale.setScalar(Math.max(0.2, 1 - k*0.5));
  }

  // naruto motion along curve
  if(journeyState.activeRoute && journeyState.activeRoute.curve){
    const tt = Math.min(0.999, Math.max(0.001, journeyState.t));
    const p = journeyState.activeRoute.curve.getPointAt(tt);
    const tan = journeyState.activeRoute.curve.getTangentAt(tt);
    naruto.rotation.y = Math.atan2(tan.x, tan.z);
    const bob = journeyState.walking ? Math.sin(t*7)*0.10 : Math.sin(t*2.4)*0.04;
    naruto.position.set(p.x, 1.3 + bob, p.z);
    // update trail
    updateTrail(naruto.position, journeyState.walking, dt);
    // Sasuke walks his OWN divergent route (synced progress)
    if(sasuke.visible && journeyState.sasukeRoute){
      const st = Math.min(0.999, Math.max(0.001, journeyState.t));
      const sp = journeyState.sasukeRoute.curve.getPointAt(st);
      const stan = journeyState.sasukeRoute.curve.getTangentAt(st);
      const sbob = journeyState.walking ? Math.sin(t*7 + 1.0)*0.10 : Math.sin(t*2.4 + 1.0)*0.04;
      sasuke.rotation.y = Math.atan2(stan.x, stan.z);
      sasuke.position.set(sp.x, 1.3 + sbob, sp.z);
      if(sasuke.userData.armL && sasuke.userData.armR){
        const sw = journeyState.walking ? Math.sin(t*7 + 1.0)*0.55 : Math.sin(t*1.8)*0.05;
        sasuke.userData.armL.rotation.x = sw;
        sasuke.userData.armR.rotation.x = -sw;
        sasuke.userData.armL.rotation.z = 0.18;
        sasuke.userData.armR.rotation.z = -0.18;
      }
    }
    // Sakura & Kakashi (Team 7 companions) — trail Naruto's own route, offset sideways
    sakuraChar.visible = naruto.visible && actors.team7Enabled;
    kakashiChar.visible = naruto.visible && actors.team7Enabled;
    if(sakuraChar.visible){
      const kt = Math.min(0.999, Math.max(0.001, journeyState.t - 0.012));
      const kp = journeyState.activeRoute.curve.getPointAt(kt);
      const ktan = journeyState.activeRoute.curve.getTangentAt(kt);
      const perp = _perpVec.set(ktan.z, 0, -ktan.x);
      if(perp.lengthSq() > 1e-8) perp.normalize();
      const kbob = journeyState.walking ? Math.sin(t*7 + 0.6)*0.10 : Math.sin(t*2.4 + 0.6)*0.04;
      sakuraChar.rotation.y = Math.atan2(ktan.x, ktan.z);
      sakuraChar.position.set(kp.x + perp.x*-1.6, 1.3 + kbob, kp.z + perp.z*-1.6);
      if(sakuraChar.userData.armL && sakuraChar.userData.armR){
        const sw = journeyState.walking ? Math.sin(t*7 + 0.6)*0.55 : Math.sin(t*1.8 + 0.6)*0.05;
        sakuraChar.userData.armL.rotation.x = sw;
        sakuraChar.userData.armR.rotation.x = -sw;
        sakuraChar.userData.armL.rotation.z = 0.18;
        sakuraChar.userData.armR.rotation.z = -0.18;
      }
    }
    if(kakashiChar.visible){
      const kt = Math.min(0.999, Math.max(0.001, journeyState.t - 0.024));
      const kp = journeyState.activeRoute.curve.getPointAt(kt);
      const ktan = journeyState.activeRoute.curve.getTangentAt(kt);
      const perp = _perpVec.set(ktan.z, 0, -ktan.x);
      if(perp.lengthSq() > 1e-8) perp.normalize();
      const kbob = journeyState.walking ? Math.sin(t*7 + 1.4)*0.10 : Math.sin(t*2.4 + 1.4)*0.04;
      kakashiChar.rotation.y = Math.atan2(ktan.x, ktan.z);
      kakashiChar.position.set(kp.x + perp.x*1.6, 1.3 + kbob, kp.z + perp.z*1.6);
      if(kakashiChar.userData.armL && kakashiChar.userData.armR){
        const sw = journeyState.walking ? Math.sin(t*7 + 1.4)*0.55 : Math.sin(t*1.8 + 1.4)*0.05;
        kakashiChar.userData.armL.rotation.x = sw;
        kakashiChar.userData.armR.rotation.x = -sw;
        kakashiChar.userData.armL.rotation.z = 0.18;
        kakashiChar.userData.armR.rotation.z = -0.18;
      }
    }
    // camera follow option
    if(journeyState.following && naruto.visible){
      controls.target.lerp(naruto.position, 0.06);
    }
    // arm swing + breathing animations
    if(naruto.userData.armL && naruto.userData.armR){
      if(journeyState.walking){
        const sw = Math.sin(t*7) * 0.55;
        naruto.userData.armL.rotation.x = sw;
        naruto.userData.armR.rotation.x = -sw;
        naruto.userData.armL.rotation.z = 0.18;
        naruto.userData.armR.rotation.z = -0.18;
      } else {
        // idle breathing — gentle arm float + subtle body scale
        const breath = Math.sin(t*1.8) * 0.06;
        naruto.userData.armL.rotation.x = breath * 0.3;
        naruto.userData.armR.rotation.x = breath * 0.3;
        naruto.userData.armL.rotation.z = 0.2 + breath * 0.15;
        naruto.userData.armR.rotation.z = -0.2 - breath * 0.15;
        // subtle body scale breathing
        const scaleBreath = 0.95 + Math.sin(t*1.8) * 0.008;
        naruto.scale.setScalar(scaleBreath);
      }
    }
  } else {
    // clear trail when no route
    sakuraChar.visible = false;
    kakashiChar.visible = false;
    updateTrail(trailHiddenPoint, false, dt);
  }

  // perf HUD — rolling-average FPS + draw calls + triangles (skip entirely when hidden)
  if(uiState.perfVisible){
    const instFps = dt > 0 ? 1 / dt : 0;
    renderState.fps += (instFps - renderState.fps) * 0.1; // rolling average
    if(_frame % 10 === 0){
      const calls = renderer.info.render.calls;
      const tris = Math.round(renderer.info.render.triangles / 1000);
      perfHud.textContent = `${Math.round(renderState.fps)} FPS · ${calls} calls · ${tris}k tris`;
    }
  }

  // proximity glow + distance counter — DOM/screen-projection work, every 2nd frame
  _frame++;
  tickDayNight(t);
  atlas.tickVillageLod(camera,controls.target);
  canonical.tickVillageArt(t);
  secondary.tick(t,camera);
  reference.tick(t,camera,controls.target);
  story.tick(t,camera,controls.target);
  atlas.tickBijuuLod(t,camera,controls.target);
  cinematicController.tick(t, dt);
  tickAura(t);
  if(!reducedMotion) tickShake();
  tickPulseRings();
  tickWhirlpool(t);
  tickTSO(t);
  tickLore(t, dt);
  tickConstellations(t);

  if(frameNow >= renderState.nextMediumTick){
    renderState.nextMediumTick = frameNow + 66;
    tickProximityGlow();
    tickDistCounter();
    drawMinimap();
    tickNight(t);
    tickSky(t, dt);
    tickKanji(t);
    tickDuo();
    tickScrub();
    tickGeo(t);
    tickLore2(t);
    tickBijuu(t);
    updateCompass();
    tickAmbience();
  }

  // Konoha village detail LOD — cheap distance check, throttled to 1 frame in 10
  if(_frame % 10 === 0){
    const showDetails = camera.position.distanceTo(konohaDetailPos) < 45;
    if(showDetails !== konohaDetails.visible){
      konohaDetails.visible = showDetails;
      konohaDetailLabels.forEach(l => { l.visible = showDetails; });
    }
  }

  if(frameNow >= renderState.nextSlowTick){
    renderState.nextSlowTick = frameNow + 250;
    tickClock(t);
  }

  // cinematic intro sweep is driven by GSAP (see start section)
  controls.autoRotate = false;
  controls.update();

  if(stage.bloomEnabled && stage.composer) stage.composer.render(); else renderer.render(scene, camera);
  const labelStride = stage.activeQualityProfile.labelStride;
  if(_frame % labelStride === 0) labelRenderer.render(scene, camera);
}

/* ---------- start ---------- */

renderJourney('p1');
// A shared link outranks the last local session: whoever sent it chose the view.
const _sharedView = NarutoViewURL.initial() || {};
let _savedPhase = _sharedView.phase || null, _savedLoc = _sharedView.loc || null;
try{
  if(!_savedPhase) _savedPhase = localStorage.getItem('naruto.phase');
  if(!_savedLoc) _savedLoc = localStorage.getItem('naruto.loc');
}catch(_){}
applyPhase((_savedPhase && ['p1','p2','p3','all'].includes(_savedPhase)) ? _savedPhase : 'p1');
selectLocation((_savedLoc && LOCATIONS.some(l=>l.id===_savedLoc)) ? _savedLoc : 'konoha', false);

// cinematic intro: GSAP flies the camera from high overview down to the default
// view. A reader who asked for reduced motion arrives at the destination
// instead — a 2.4s descent is exactly the sweep that preference is about.
if(reducedMotion){
  camera.position.set(16, 220, 75);
}else{
  camera.position.set(16, 315, 112);
  gsap.to(camera.position, {x:16, y:220, z:75, duration:2.4, ease:'power3.out'});
}
// Only a place named by the URL earns the close-up sweep; a restored session
// opens on the overview the way it was left.
const _linkedLocation = initialMapLocation
  || (_sharedView.loc && LOCATIONS.some(l=>l.id===_sharedView.loc) ? _sharedView.loc : '');
if(_linkedLocation){
  // Let OrbitControls settle after the overview tween before moving both the
  // camera and its target; otherwise the first controls update preserves the
  // overview altitude and cancels the architectural close-up.
  // A link made by the share button also names the camera; it rides along
  // only for the place it was made around.
  const _linkedCamera = _sharedView.cam && _sharedView.loc === _linkedLocation ? _sharedView.cam : null;
  gsap.delayedCall(4.1, ()=> selectLocation(_linkedLocation, true, _linkedCamera ? { camera: _linkedCamera } : {}));
}

/* The first frame used to compile every shader program on the spot, a block of
   a second and a half with the page frozen. Compiling them first, in parallel
   where the browser can (KHR_parallel_shader_compile), keeps that wait off the
   main thread; the loop starts once they are ready, or at once if they cannot
   be. The importer awaits this, so the loader overlay stays up until then. */
try {
  await renderer.compileAsync(scene, camera);
} catch (_) {
  // Not fatal: the first frame compiles whatever is missing, as it always did.
}

/* Compiling the programs is not the whole cost of a first frame: it also sends
   every buffer and texture of the scene to the GPU, which took 0.46 s in one
   task with the loader frozen on screen. Drawing the scene in slices, with a
   pause between them, spreads that over the time the loader is up anyway. The
   top-level objects are hidden, then shown again a slice at a time; whatever
   was hidden to begin with stays hidden. */
const WARM_SLICES = 8;
async function warmUpFirstFrame(){
  // A light that disappears changes how every material is lit, which means a
  // program per variant: whatever holds a light stays on throughout.
  const holdsLight = root => { let found = false; root.traverse(o => { if(o.isLight) found = true; }); return found; };
  const roots = scene.children.filter(object => object.visible && !holdsLight(object));
  const weigh = root => { let n = 0; root.traverse(o => { n += o.geometry?.attributes?.position?.count || 0; }); return n || 1; };
  const weights = roots.map(weigh);
  const total = weights.reduce((a, b) => a + b, 0);
  roots.forEach(object => { object.visible = false; });
  try {
    let shown = 0, drawn = 0;
    for(let i = 0; i < roots.length; i++){
      roots[i].visible = true;
      shown += weights[i];
      const slice = Math.floor(shown * WARM_SLICES / total);
      if(slice <= drawn && i < roots.length - 1) continue;
      drawn = slice;
      renderer.render(scene, camera);
      await breathe();
    }
    // The bloom passes compile their own programs on their first draw.
    if(stage.bloomEnabled && stage.composer){ stage.composer.render(); await breathe(); }
  } finally {
    roots.forEach(object => { object.visible = true; });
    // The shadow map is only redrawn on request, and the slices drew it with
    // a partial scene.
    renderer.shadowMap.needsUpdate = true;
  }
}
try {
  await warmUpFirstFrame();
} catch (_) {
  // Not fatal: the first frame uploads whatever is missing, as it always did.
}

tick();

// loader fade
document.getElementById('loader').classList.add('is-done');
}
