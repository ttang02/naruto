/* The day and night colour cycle, and the button that overrides it. */
import * as THREE from 'three';
import { dayNight } from '../../core/day-night.js';

export function buildUiDaylight({ stage }) {
const {
  camera, hemiLight, scene, SKY_DAY, SKY_NGT, skyMat, sun, waterMat,
} = stage;


/* ---------- day/night ambient tint ---------- */
const dayColor = new THREE.Color(0xfff5dc);
const duskColor = new THREE.Color(0xffd4a0);
const nightColor = new THREE.Color(0xc0d0e8);
const bgDay = new THREE.Color(0xbfe4f4);
const bgDusk = new THREE.Color(0x564f5c);
const bgNight = new THREE.Color(0x0e1c3c);
const waterDay = new THREE.Color(0x35aacd);
const waterDusk = new THREE.Color(0x3d6c92);
const waterNight = new THREE.Color(0x14345e);
const deepDay = new THREE.Color(0x1a63a4);
const deepDusk = new THREE.Color(0x213c68);
const deepNight = new THREE.Color(0x0a1a38);
const _cycleHemiColor = new THREE.Color();
const _cycleBackgroundColor = new THREE.Color();

function tickDayNight(t){
  // manual override — forces the clock to a fixed point in the 60s cycle before anything else runs
  if(dayNight.mode === 'day') t = 6;
  else if(dayNight.mode === 'night') t = 38;
  // 60-second full cycle: 0-20s day, 20-30s dusk, 30-50s night, 50-60s dawn
  const cycle = (t % 60) / 60;
  // global night factor
  if(cycle < 0.33) dayNight.level = 0;
  else if(cycle < 0.45) dayNight.level = (cycle-0.33)/0.12*0.5;
  else if(cycle < 0.55) dayNight.level = 0.5 + (cycle-0.45)/0.10*0.5;
  else if(cycle < 0.78) dayNight.level = 1;
  else dayNight.level = 1 - (cycle-0.78)/0.22;
  let hemiColor, bgColor;
  if(cycle < 0.33){
    // day
    hemiColor = dayColor;
    bgColor = bgDay;
    sun.intensity = 1.35;
  } else if(cycle < 0.45){
    // dusk transition
    const k = (cycle - 0.33) / 0.12;
    hemiColor = _cycleHemiColor.copy(dayColor).lerp(duskColor, k);
    bgColor = _cycleBackgroundColor.copy(bgDay).lerp(bgDusk, k);
    sun.intensity = 1.35 - k * 0.45;
  } else if(cycle < 0.55){
    // dusk → night
    const k = (cycle - 0.45) / 0.10;
    hemiColor = _cycleHemiColor.copy(duskColor).lerp(nightColor, k);
    bgColor = _cycleBackgroundColor.copy(bgDusk).lerp(bgNight, k);
    sun.intensity = 0.8 - k * 0.3;
  } else if(cycle < 0.78){
    // night
    hemiColor = nightColor;
    bgColor = bgNight;
    sun.intensity = 0.5;
  } else {
    // dawn → day
    const k = (cycle - 0.78) / 0.22;
    hemiColor = _cycleHemiColor.copy(nightColor).lerp(dayColor, k);
    bgColor = _cycleBackgroundColor.copy(bgNight).lerp(bgDay, k);
    sun.intensity = 0.5 + k * 0.85;
  }
  hemiLight.color.copy(hemiColor);
  scene.background.copy(bgColor);
  scene.fog.color.copy(bgColor);
  // A distant atlas camera used to sit inside almost half a screen of pale fog,
  // bleaching every biome into the same cyan. Pull the fog curtain behind the
  // map at overview scale, then bring it closer again for cinematic fly-ins.
  const overviewFog = THREE.MathUtils.smoothstep(camera.position.y, 82, 205);
  scene.fog.near = THREE.MathUtils.lerp(108, 205, overviewFog);
  scene.fog.far = THREE.MathUtils.lerp(330, 520, overviewFog);
  // sync water tint with day/night
  const water = (day, dusk, night, uniform) => {
    if(cycle < 0.33) uniform.copy(day);
    else if(cycle < 0.45) uniform.copy(day).lerp(dusk, (cycle-0.33)/0.12);
    else if(cycle < 0.55) uniform.copy(dusk).lerp(night, (cycle-0.45)/0.10);
    else if(cycle < 0.78) uniform.copy(night);
    else uniform.copy(night).lerp(day, (cycle-0.78)/0.22);
  };
  water(waterDay, waterDusk, waterNight, waterMat.uniforms.uShallow.value);
  water(deepDay, deepDusk, deepNight, waterMat.uniforms.uDeep.value);
  waterMat.uniforms.uNight.value = dayNight.level;
  // sky dome — lerp day↔night, warm band peaks mid-transition (dusk + dawn)
  skyMat.uniforms.uZen.value.copy(SKY_DAY.zen).lerp(SKY_NGT.zen, dayNight.level);
  skyMat.uniforms.uMid.value.copy(SKY_DAY.mid).lerp(SKY_NGT.mid, dayNight.level);
  skyMat.uniforms.uHor.value.copy(SKY_DAY.hor).lerp(SKY_NGT.hor, dayNight.level);
  skyMat.uniforms.uWarm.value = Math.pow(Math.sin(Math.PI * Math.min(1, dayNight.level)), 2);
  skyMat.uniforms.uSunI.value = 1 - dayNight.level;
  skyMat.uniforms.uNight.value = dayNight.level;
  waterMat.uniforms.uSkyZen.value.copy(skyMat.uniforms.uZen.value);
  waterMat.uniforms.uSkyHor.value.copy(skyMat.uniforms.uHor.value);
}

/* ---------- manual day/night override ---------- */
const daynightBtn = document.createElement('button');
daynightBtn.id = 'daynight-btn';
daynightBtn.textContent = '☀ Jour';
daynightBtn.setAttribute('aria-label', 'Basculer jour / nuit');
daynightBtn.style.cssText = 'position:fixed;left:466px;top:18px;z-index:67;padding:7px 13px;border-radius:18px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
document.body.appendChild(daynightBtn);
function _daynightLabel(){
  if(dayNight.mode === 'day') return '☀ Jour';
  if(dayNight.mode === 'night') return '🌙 Nuit';
  return '🔄 Cycle';
}
daynightBtn.addEventListener('click', ()=>{
  dayNight.mode = dayNight.mode === 'auto' ? 'day' : dayNight.mode === 'day' ? 'night' : 'auto';
  daynightBtn.textContent = _daynightLabel();
});

// What the parts after this one read from it.
return {
  _daynightLabel, daynightBtn, tickDayNight,
};
}
