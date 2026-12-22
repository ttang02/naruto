import { NarutoQualityPolicy } from './quality-policy.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import gsap from 'gsap';
import { LOCATIONS, PALETTE } from '../data/world.js';
import { NarutoLocalWeather } from '../features/local-weather.js';
import { ground } from '../world/environment/ground.js';
import { renderState } from './render-state.js';

export function buildSceneBootstrap() {

const canvas = document.getElementById('scene');
const labelsRoot = document.getElementById('labels');

const qualityPolicy = NarutoQualityPolicy;
const passiveMotionEnabled = false;
try { renderState.quality = qualityPolicy.normalizeMode(localStorage.getItem('naruto.quality')); } catch (_) {}
const coarsePointer = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
let activeQualityTier = qualityPolicy.selectInitialTier({
  mode: renderState.quality,
  width: innerWidth,
  coarsePointer,
  devicePixelRatio,
});
let activeQualityProfile = qualityPolicy.PROFILES[activeQualityTier];
/* The adaptive controller is created here, not lazily: the render loop calls
   pushFrame on the very first frame under the auto tier. */
renderState.adaptive = qualityPolicy.createAdaptiveState({
  mode: renderState.quality,
  initialTier: activeQualityTier,
});

const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:false });
renderer.setPixelRatio(Math.min(devicePixelRatio, activeQualityProfile.pixelRatioCap));
let webglContextLost = false;
const contextNotice = document.createElement('div');
contextNotice.className = 'webgl-notice';
contextNotice.setAttribute('role', 'status');
contextNotice.textContent = 'Restauration du monde ninja…';
document.body.appendChild(contextNotice);
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  webglContextLost = true;
  contextNotice.classList.add('is-visible');
});
canvas.addEventListener('webglcontextrestored', () => {
  webglContextLost = false;
  applySceneQuality(activeQualityTier);
  renderer.shadowMap.needsUpdate = true;
  contextNotice.classList.remove('is-visible');
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// scene geometry + sun are static → render the shadow map ONCE, then freeze it.
// (saves a full extra scene pass every frame; this is the main perf win)
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;


const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.inset = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
labelsRoot.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.bg);
scene.fog = new THREE.Fog(PALETTE.bg, 145, 360);

const camera = new THREE.PerspectiveCamera(26, 2, 0.1, 700);
camera.position.set(16, 220, 75);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(16, 0, 2);
controls.enableDamping = true;
controls.dampingFactor = 0.085;
controls.rotateSpeed = 0.55;
controls.panSpeed = 0.6;
controls.zoomSpeed = 0.7;
controls.minDistance = 92;
controls.maxDistance = 300;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minPolarAngle = Math.PI * 0.08;
// idle cinematic auto-orbit: slow drift when user inactive, any input cancels
controls.autoRotate = false;
controls.autoRotateSpeed = 0.28;
// Subtle cinematic bloom; rendering falls back to the direct renderer if unavailable.
let composer = null;
let bloomPass = null;
let bloomEnabled = false;
function ensureComposer(){
  if(composer) return true;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.12, 0.40, 1.0);
    composer.addPass(bloomPass);
    return true;
  } catch (_) {
    composer = null;
    bloomPass = null;
    return false;
  }
}
let _lastInput = performance.now();
const IDLE_MS = 8000;
function markInput(){ _lastInput = performance.now(); controls.autoRotate = false; }
controls.addEventListener('start', markInput);
['pointerdown','wheel','keydown','touchstart'].forEach(ev=>
  window.addEventListener(ev, markInput, {passive:true}));

/* ---------- lights ---------- */
const hemiLight = new THREE.HemisphereLight(0xffe9ca, 0x263f3d, 0.66);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(0xfff8e6, 1.35);
sun.position.set(48, 70, 36);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 220;
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.6;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x8fb1bd, 0.24);
fill.position.set(-40, 50, -30);
scene.add(fill);

/* ---------- water: a painted anime sea ---------- */
// large plane so the far edge sits beyond fog-far (340) and never reveals a hard rectangle
const waterGeometries = {
  hd: new THREE.PlaneGeometry(960, 960, 80, 80),
  eco: new THREE.PlaneGeometry(960, 960, 48, 48),
};
const emptyCoastMap = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
emptyCoastMap.needsUpdate = true;
const waterMat = new THREE.ShaderMaterial({
  uniforms:{
    uTime:{value:0},
    uShallow:{value:new THREE.Color(PALETTE.water)},
    uDeep:{value:new THREE.Color(PALETTE.waterDeep)},
    uSkyZen:{value:new THREE.Color(0x2f7fd0)},
    uSkyHor:{value:new THREE.Color(0xcdeefa)},
    uSunDir:{value:new THREE.Vector3(0.4, 0.8, 0.3).normalize()},
    uCamPos:{value:new THREE.Vector3()},
    uNight:{value:0},
    uCoastMap:{value:emptyCoastMap},
    uCoastBounds:{value:new THREE.Vector4(-128, -128, 256, 256)},
  },
  vertexShader:`
    varying float vH;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    uniform float uTime;

    vec3 gerstner(vec2 p, vec2 direction, float frequency, float amplitude, float speed, float steepness, float t){
      float phase = dot(direction, p) * frequency + t * speed;
      float crest = cos(phase) * amplitude * steepness;
      return vec3(direction * crest, sin(phase) * amplitude);
    }

    // Broad directional swells deform the surface; the fragment shader adds the fine ripples.
    vec3 oceanPoint(vec2 p, float t){
      vec3 q = vec3(p, 0.0);
      q += gerstner(p, normalize(vec2(1.0, 0.28)), 0.052, 0.14, 0.42, 0.62, t);
      q += gerstner(p, normalize(vec2(-0.22, 1.0)), 0.078, 0.09, -0.34, 0.54, t);
      q += gerstner(p, normalize(vec2(0.72, 0.69)), 0.112, 0.055, 0.51, 0.42, t);
      q += gerstner(p, normalize(vec2(-0.84, 0.36)), 0.026, 0.065, -0.18, 0.48, t);
      return q;
    }

    void main(){
      vec3 p = oceanPoint(position.xy, uTime);
      vH = p.z;

      // Wave normals come from the same displaced surface and are transformed to world space.
      float eps = 0.65;
      vec3 tangentX = oceanPoint(position.xy + vec2(eps, 0.0), uTime) - p;
      vec3 tangentY = oceanPoint(position.xy + vec2(0.0, eps), uTime) - p;
      vec3 localNormal = normalize(cross(tangentX, tangentY));
      vNormal = normalize(mat3(modelMatrix) * localNormal);

      vec4 worldPos = modelMatrix * vec4(p, 1.0);
      vWorldPos = worldPos.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,
  fragmentShader:`
    varying float vH;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    uniform vec3 uShallow;
    uniform vec3 uDeep;
    uniform vec3 uSkyZen;
    uniform vec3 uSkyHor;
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform vec3 uCamPos;
    uniform float uNight;
    uniform sampler2D uCoastMap;
    uniform vec4 uCoastBounds;

    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
    }
    // A flat step whose edge stays one pixel soft at any altitude.
    float cel(float edge, float value){
      float w = fwidth(value) * 0.8 + 0.001;
      return smoothstep(edge - w, edge + w, value);
    }
    // The little curved strokes a background painter draws for waves.
    float strokes(vec2 p, float size, float t){
      vec2 cell = floor(p / size);
      float seed = hash(cell);
      vec2 f = fract(p / size) - 0.5;
      f.x -= (hash(cell + 7.3) - 0.5) * 0.4 + sin(t * 0.5 + seed * 20.0) * 0.07;
      f.y -= (hash(cell + 3.1) - 0.5) * 0.5;
      float arc = abs(f.y + f.x * f.x * 1.1) * size;
      float line = 1.0 - smoothstep(0.05, 0.05 + fwidth(arc) * 1.4, arc);
      float ends = 1.0 - smoothstep(0.08, 0.24, abs(f.x));
      // No early return: the derivative above must be taken by every pixel of a quad.
      return step(0.62, seed) * line * ends * (0.55 + 0.45 * sin(t * 0.9 + seed * 40.0));
    }

    void main(){
      vec2 oceanPos = vWorldPos.xz;
      vec2 coastUv = (vec2(vWorldPos.x, -vWorldPos.z) - uCoastBounds.xy) / uCoastBounds.zw;
      float coast = texture2D(uCoastMap, coastUv).r;
      float away = (1.0 - coast) * 7.0;   // world units from the shore

      float paintWarp = sin(oceanPos.x * 0.027 + oceanPos.y * 0.019)
        + sin(oceanPos.x * -0.013 + oceanPos.y * 0.041 + uTime * 0.08);
      float ragged = (noise(oceanPos * 0.9 + vec2(uTime * 0.12, 0.0)) - 0.5) * 0.8
        + (noise(oceanPos * 2.7 - vec2(0.0, uTime * 0.2)) - 0.5) * 0.3;

      // Flat bands of colour: open sea, the shelf, the shallows.
      float seabed = noise(oceanPos * 0.045 + paintWarp * 0.4);
      vec3 col = mix(uDeep, uDeep * 1.18, cel(0.56, seabed));
      col = mix(col, mix(uDeep, uShallow, 0.45), 1.0 - cel(5.2, away + ragged * 2.2));
      col = mix(col, uShallow, 1.0 - cel(3.1, away + ragged * 1.4));
      vec3 lagoon = mix(uShallow, vec3(0.42, 0.86, 0.78) * (1.0 - uNight * 0.8), 0.55);
      col = mix(col, lagoon, 1.0 - cel(1.55, away + ragged * 0.8));

      // The sky lies on the water toward the horizon.
      vec3 viewDir = normalize(uCamPos - vWorldPos);
      vec3 normal = normalize(vNormal);
      float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 4.2);
      vec3 skyReflection = mix(uSkyHor, uSkyZen, 0.35);
      col = mix(col, skyReflection, fresnel * 0.55);

      float specular = pow(max(dot(normal, normalize(uSunDir + viewDir)), 0.0), 90.0);
      col += vec3(1.0, 0.92, 0.7) * cel(0.5, specular + ragged * 0.1) * 0.22 * (1.0 - uNight);

      vec3 white = mix(vec3(0.92, 0.98, 1.0), vec3(0.24, 0.34, 0.52), uNight);
      float calm = 1.0 - smoothstep(140.0, 330.0, distance(vWorldPos, uCamPos));
      float waves = max(strokes(oceanPos, 5.5, uTime), strokes(oceanPos + vec2(31.0, 17.0), 9.0, uTime * 0.8));
      col = mix(col, white, waves * 0.5 * calm * step(1.8, away));

      // Foam: a broken white hem under the cliffs, and a line that rolls in.
      float hem = 1.0 - cel(1.05, away + ragged * 0.75);
      float roll = fract(uTime * 0.11 + noise(oceanPos * 0.12));
      float ring = 1.0 - smoothstep(0.07, 0.17, abs(away + ragged * 0.5 - (2.7 - roll * 1.5)));
      float foam = clamp(hem + ring * sin(roll * 3.14159) * 0.8, 0.0, 1.0) * step(0.004, coast);
      col = mix(col, white, foam);

      float dist = distance(vWorldPos, uCamPos);
      col = mix(col, mix(uDeep, uSkyHor, 0.7), smoothstep(190.0, 420.0, dist) * 0.85);
      col *= 0.96 + smoothstep(-0.2, 0.2, vH) * 0.08;

      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `
});
waterMat.name = 'Atlas Ocean';
const water = new THREE.Mesh(waterGeometries[activeQualityTier], waterMat);
water.rotation.x = -Math.PI/2;
water.position.y = -2.5;
scene.add(water);

function applySceneQuality(tier){
  activeQualityTier = tier === 'eco' ? 'eco' : 'hd';
  activeQualityProfile = qualityPolicy.PROFILES[activeQualityTier];
  renderer.setPixelRatio(Math.min(devicePixelRatio, activeQualityProfile.pixelRatioCap));
  water.geometry = waterGeometries[activeQualityTier];
  // The atlas presentation already applies a restrained CSS grade. Running a
  // full-screen bloom composer there multiplies every map draw call for almost
  // no visible gain, so bloom is reserved for the interactive HUD mode.
  bloomEnabled = activeQualityProfile.bloom && !document.body.classList.contains('map-only') && ensureComposer();
  if(bloomPass) bloomPass.enabled = bloomEnabled;
  renderer.setSize(innerWidth, innerHeight, false);
  if(composer){
    composer.setPixelRatio(Math.min(devicePixelRatio, activeQualityProfile.pixelRatioCap));
    composer.setSize(innerWidth, innerHeight);
  }
}
function getSceneQualityTier(){ return activeQualityTier; }
applySceneQuality(activeQualityTier);
const trailHiddenPoint = new THREE.Vector3(0, -100, 0);
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- sky dome: flat blue washes, hard-edged cumulus, sun disc and dusk band ---------- */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms:{
    uZen:{value:new THREE.Color(0x2f7fd0)},
    uMid:{value:new THREE.Color(0x66b6ea)},
    uHor:{value:new THREE.Color(0xcdeefa)},
    uWarm:{value:0},
    uSunDir:{value:new THREE.Vector3(0.4,0.5,0.3).normalize()},
    uSunI:{value:1},
    uNight:{value:0},
    uTime:{value:0},
    uCloudCover:{value:0.54},
  },
  vertexShader:`
    varying vec3 vDir;
    void main(){
      vDir = normalize(position);
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      gl_Position = clip.xyww;
    }
  `,
  fragmentShader:`
    varying vec3 vDir;
    uniform vec3 uZen;
    uniform vec3 uMid;
    uniform vec3 uHor;
    uniform float uWarm;
    uniform vec3 uSunDir;
    uniform float uSunI;
    uniform float uNight;
    uniform float uTime;
    uniform float uCloudCover;

    float hash21(vec2 p){
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p){
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                 mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0)), f.x), f.y);
    }

    float fbm(vec2 p){
      float value = 0.0;
      float amplitude = 0.5;
      for(int i = 0; i < 4; i++){
        value += noise2(p) * amplitude;
        p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.13;
        amplitude *= 0.5;
      }
      return value;
    }

    void main(){
      vec3 d = normalize(vDir);
      float h = max(d.y, 0.0);
      float lowerAtmosphere = smoothstep(0.0, 0.42, h);
      vec3 col = mix(uHor, uMid, pow(lowerAtmosphere, 0.72));
      col = mix(col, uZen, smoothstep(0.34, 0.94, h));

      // Dense aerial haze softens the geometric horizon without flattening the zenith.
      float horizonHaze = exp(-h * 11.0);
      col = mix(col, uHor * 1.06, horizonHaze * 0.44);

      // The dusk band is strongest around the sun instead of tinting the full dome.
      float sunAzimuth = dot(normalize(d.xz + vec2(0.0001)), normalize(uSunDir.xz));
      float duskBand = pow(1.0 - h, 4.2) * smoothstep(-0.25, 0.88, sunAzimuth) * uWarm;
      col = mix(col, vec3(1.0, 0.43, 0.19), duskBand * 0.72);

      // Cumulus with painted edges: a white body, a lavender shade underneath.
      vec2 cloudP = vec2(dot(d, vec3(4.8, 1.15, 2.35)), dot(d, vec3(-2.6, 0.85, 4.35)));
      cloudP += vec2(uTime * 0.010, uTime * 0.0035);
      float cloudField = fbm(cloudP * 1.45) * 0.76 + fbm(cloudP * 3.15 + 9.4) * 0.24;
      float threshold = 0.79 - uCloudCover * 0.38;
      float cloud = smoothstep(threshold, threshold + 0.012, cloudField);
      // Towering banks all round the horizon.
      vec2 around = normalize(d.xz + vec2(0.0001));
      float crest = 0.035 + pow(fbm(around * 3.4 + 4.0), 2.0) * 0.3 + fbm(around * 19.0 + d.y * 22.0) * 0.035;
      float bank = 1.0 - smoothstep(crest - 0.006, crest, d.y);
      float lit = max(smoothstep(threshold + 0.06, threshold + 0.072, fbm((cloudP + vec2(0.0, 0.14)) * 1.45) * 0.76 + 0.12),
                      bank * smoothstep(crest - 0.055, crest - 0.047, d.y + fbm(around * 9.0) * 0.03));
      cloud = max(cloud * smoothstep(0.02, 0.1, d.y), bank);
      vec3 cloudDay = mix(vec3(0.52, 0.64, 0.86), vec3(1.0, 0.99, 0.96), lit);
      vec3 cloudNight = mix(vec3(0.02, 0.035, 0.08), vec3(0.07, 0.1, 0.19), lit);
      vec3 cloudColour = mix(cloudDay, cloudNight, uNight);
      col = mix(col, cloudColour, cloud * mix(0.96, 0.8, uNight));

      // Physically small sun disc with a broad atmospheric halo.
      float s = max(dot(d, uSunDir), 0.0);
      float sunDisc = smoothstep(0.99972, 0.99991, s);
      float sunHalo = pow(s, 32.0);
      col += vec3(1.0, 0.91, 0.70) * sunDisc * 1.35 * uSunI;
      col += vec3(1.0, 0.62, 0.32) * sunHalo * (0.13 + uWarm * 0.22) * uSunI;

      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }
  `
});
skyMat.name = 'Atmospheric Sky';
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(470, 32, 18), skyMat);
skyDome.frustumCulled = false;
skyDome.renderOrder = -1000;
scene.add(skyDome);
// day/night sky palettes (lerped in tickDayNight by nightLevel)
const SKY_DAY = {
  zen:new THREE.Color(0x2f7fd0),
  mid:new THREE.Color(0x66b6ea),
  hor:new THREE.Color(0xcdeefa),
};
const SKY_NGT = {
  zen:new THREE.Color(0x0a1534),
  mid:new THREE.Color(0x16295a),
  hor:new THREE.Color(0x304a7c),
};


/* ---------- ambient atmosphere: drifting clouds + sakura petals ---------- */
const persistentAtmosphereEnabled = false;
// soft circular alpha texture (one canvas, reused) — avoids extra shader
const _softTex = (()=>{
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32,32,0, 32,32,32);
  grd.addColorStop(0,'rgba(255,255,255,0.9)');
  grd.addColorStop(0.55,'rgba(255,255,255,0.4)');
  grd.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0,0,64,64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

// drifting cumulus — puffy clusters of stacked soft planes, slow horizontal drift
const cloudGroup = new THREE.Group();
const _clouds = [];
const CLOUD_RANGE = 260;
for(let i=0;i<6;i++){
  const cl = new THREE.Group();
  const base = 16 + Math.random()*18;
  const puffs = 5 + Math.floor(Math.random()*4);
  for(let j=0;j<puffs;j++){
    const s = base*(0.5+Math.random()*0.8);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(s, s*0.62),
      new THREE.MeshBasicMaterial({map:_softTex, transparent:true, opacity:0.13+Math.random()*0.10,
        depthWrite:false, color: j===0 ? 0xffffff : 0xfdfaf2})
    );
    m.rotation.x = -Math.PI/2;
    m.position.set((Math.random()-0.5)*base*1.4, (Math.random()-0.5)*3.5, (Math.random()-0.5)*base*0.8);
    cl.add(m);
  }
  // darker flat base for volume illusion
  const baseM = new THREE.Mesh(new THREE.PlaneGeometry(base*1.5, base*0.9),
    new THREE.MeshBasicMaterial({map:_softTex, transparent:true, opacity:0.07, depthWrite:false, color:0xb9c4cf}));
  baseM.rotation.x = -Math.PI/2; baseM.position.y = -2.6;
  cl.add(baseM);
  const y = 33 + Math.random()*17;
  cl.position.set(-CLOUD_RANGE/2 + Math.random()*CLOUD_RANGE, y, -90 + Math.random()*180);
  cloudGroup.add(cl);
  // soft drifting ground shadow tied to this cloud
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(base*1.9, base*1.2),
    new THREE.MeshBasicMaterial({map:_softTex, color:0x1c2418, transparent:true, opacity:0.10, depthWrite:false}));
  sh.rotation.x = -Math.PI/2;
  sh.position.set(cl.position.x, 0.18, cl.position.z);
  if(persistentAtmosphereEnabled) scene.add(sh);
  _clouds.push({m: cl, sh, sp: 1.2 + Math.random()*1.6});
}
if(persistentAtmosphereEnabled) scene.add(cloudGroup);

// sakura petals near Konoha (~3,-4) — instanced, fall + swirl, recycled
const PETAL_N = 90;
const PETAL_C = {x:-3, z:-4, r:16, top:18, ground:1.4};
const petalGeo = new THREE.PlaneGeometry(0.16, 0.22);
const petalMat = new THREE.MeshStandardMaterial({color:0xf6b8d0, roughness:0.7,
  side:THREE.DoubleSide, transparent:true, opacity:0.9, emissive:0xf0a0c0, emissiveIntensity:0.12});
const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_N);
petalInst.frustumCulled = false;
const _petals = [];
const _pd = new THREE.Object3D();
for(let i=0;i<PETAL_N;i++){
  _petals.push({
    x: PETAL_C.x + (Math.random()-0.5)*PETAL_C.r*2,
    z: PETAL_C.z + (Math.random()-0.5)*PETAL_C.r*2,
    y: PETAL_C.ground + Math.random()*(PETAL_C.top-PETAL_C.ground),
    fall: 0.7 + Math.random()*0.8,
    ph: Math.random()*Math.PI*2,
    sw: 0.6 + Math.random()*0.7,
    spin: Math.random()*Math.PI*2,
    spinSp: (Math.random()-0.5)*2,
  });
}
if(persistentAtmosphereEnabled) scene.add(petalInst);

/* ---------- per-nation particles, fireflies, boats, birds ---------- */
const _ad = new THREE.Object3D();
function makeParticleField(opts){
  const {n, cx, cz, r, top, ground, color, size, fall, sway, soft} = opts;
  const geo = new THREE.PlaneGeometry(size, size*1.3);
  const mat = soft
    ? new THREE.MeshBasicMaterial({map:_softTex, color, transparent:true, opacity:0.75, depthWrite:false})
    : new THREE.MeshStandardMaterial({color, roughness:0.8, side:THREE.DoubleSide, transparent:true, opacity:0.85});
  const inst = new THREE.InstancedMesh(geo, mat, n);
  inst.frustumCulled = false;
  const data = [];
  for(let i=0;i<n;i++) data.push({
    x: cx + (Math.random()-0.5)*r*2, z: cz + (Math.random()-0.5)*r*2,
    y: ground + Math.random()*(top-ground),
    f: fall*(0.6+Math.random()*0.8), ph: Math.random()*Math.PI*2,
    sw: sway*(0.6+Math.random()*0.8), spin: Math.random()*Math.PI*2, spinSp:(Math.random()-0.5)*1.5,
  });
  if(persistentAtmosphereEnabled) scene.add(inst);
  return {inst, data, top, ground};
}
const _fields = [
  makeParticleField({n:50, cx:-32, cz:15,  r:13, top:9,  ground:1.4, color:0xe2c486, size:0.18, fall:0.5, sway:1.5, soft:true}),  // Suna sand
  makeParticleField({n:60, cx:-4,  cz:-22, r:12, top:12, ground:1.4, color:0xf2f6ff, size:0.16, fall:0.6, sway:0.7, soft:true}),  // Iron snow
  makeParticleField({n:50, cx:-3,  cz:-4,  r:14, top:14, ground:1.4, color:0x8aa85a, size:0.17, fall:0.7, sway:0.9, soft:false}), // Konoha leaves
  makeParticleField({n:40, cx:-18, cz:-2,  r:10, top:12, ground:1.4, color:0x86a456, size:0.16, fall:0.7, sway:0.9, soft:false}), // west leaves
];

// fireflies near Konoha (faint glow, pulse + drift)
const fireflyMat = new THREE.MeshBasicMaterial({map:_softTex, color:0xffe680, transparent:true, opacity:0.0, depthWrite:false, blending:THREE.AdditiveBlending});
const fireflyInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.32,0.32), fireflyMat, 40);
fireflyInst.frustumCulled = false;
const _fireflies = [];
for(let i=0;i<40;i++) _fireflies.push({x:-3+(Math.random()-0.5)*26, z:-4+(Math.random()-0.5)*26, y:2+Math.random()*4, ph:Math.random()*6.28, sp:0.4+Math.random()*0.6});
if(persistentAtmosphereEnabled) scene.add(fireflyInst);

// boats on open sea (local circular paths in water gaps)
const _boatMat = new THREE.MeshStandardMaterial({color:0x6a4a2e, roughness:0.9});
const _sailMat = new THREE.MeshStandardMaterial({color:0xe8e0c8, roughness:0.9, side:THREE.DoubleSide});
const _boats = [];
[{cx:24,cz:4,R:5,sp:0.10,ph:0},{cx:8,cz:-32,R:4,sp:0.13,ph:2.0}].forEach(b=>{
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5,0.4,0.65), _boatMat); hull.position.y=0.2; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,1.1,5), _boatMat); mast.position.y=0.75; g.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.75,0.85), _sailMat); sail.position.set(0,0.8,0); g.add(sail);
  g.position.y = -2;
  if(persistentAtmosphereEnabled) scene.add(g);
  _boats.push({g, ...b});
});

// manga gulls — chevron "M" wings, flap by Y-scale oscillation
const _birdGeo = (()=>{
  const g = new THREE.BufferGeometry();
  const v = new Float32Array([
    0,0,0,  -0.62,0.26,0.06,  -0.20,0.10,-0.14,   // left wing
    0,0,0,   0.20,0.10,-0.14,  0.62,0.26,0.06,    // right wing
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(v,3));
  g.computeVertexNormals();
  return g;
})();
const birdInst = new THREE.InstancedMesh(_birdGeo, new THREE.MeshBasicMaterial({color:0x2e2a22, side:THREE.DoubleSide}), 14);
birdInst.frustumCulled = false;
const _birds = [];
for(let i=0;i<14;i++) _birds.push({R:26+Math.random()*30, y:22+Math.random()*10, sp:0.10+Math.random()*0.10, ph:Math.random()*6.28, fl:2.6+Math.random()*2.2, fp:Math.random()*6.28, s:0.9+Math.random()*1.0});
if(persistentAtmosphereEnabled) scene.add(birdInst);

/* ---------- lore: moon, Amegakure rain, leaf-shunshin burst ---------- */
// giant moon (Ōtsutsuki / Tsukuyomi nod) high in the sky + soft halo
const SKY_MOON_DIR = new THREE.Vector3(0.52, 0.42, -0.74).normalize();
const moon = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 24),
  new THREE.MeshStandardMaterial({color:0xf6f2e2, emissive:0xeae4cc, emissiveIntensity:0.58,
    roughness:1, transparent:true, opacity:0, depthWrite:false}));
moon.position.copy(SKY_MOON_DIR).multiplyScalar(350);
scene.add(moon);
const moonHalo = new THREE.Mesh(new THREE.PlaneGeometry(46,46),
  new THREE.MeshBasicMaterial({map:_softTex, color:0xfff8e0, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending}));
moonHalo.position.copy(moon.position);
scene.add(moonHalo);

// Amegakure rain — localized falling streaks + dark cloud cover
const RAIN = {x:-24, z:1, r:11, top:16, ground:1.4};
const rainInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.025, 0.8),
  new THREE.MeshBasicMaterial({color:0x9fb8c8, transparent:true, opacity:0.45, depthWrite:false}), 140);
rainInst.frustumCulled = false;
const _rain = [];
for(let i=0;i<140;i++) _rain.push({x:RAIN.x+(Math.random()-0.5)*RAIN.r*2, z:RAIN.z+(Math.random()-0.5)*RAIN.r*2, y:RAIN.ground+Math.random()*(RAIN.top-RAIN.ground), sp:7+Math.random()*4});
if(persistentAtmosphereEnabled) scene.add(rainInst);
const rainCloud = new THREE.Mesh(new THREE.CircleGeometry(RAIN.r+2, 36),
  new THREE.MeshBasicMaterial({color:0x4a5560, transparent:true, opacity:0.18, depthWrite:false}));
rainCloud.rotation.x = -Math.PI/2; rainCloud.position.set(RAIN.x, RAIN.top+1, RAIN.z);
if(persistentAtmosphereEnabled) scene.add(rainCloud);

// leaf shunshin burst pool — triggered on location select
const LEAF_POOL = 40;
const leafBurstInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3,0.42),
  new THREE.MeshStandardMaterial({color:0xd98a3a, roughness:0.7, side:THREE.DoubleSide, transparent:true, opacity:0.95, emissive:0x6a3a10, emissiveIntensity:0.2}), LEAF_POOL);
leafBurstInst.frustumCulled = false;
const _leaves = [];
for(let i=0;i<LEAF_POOL;i++) _leaves.push({active:false, x:0, y:-100, z:0, vx:0, vy:0, vz:0, life:0, max:1, spin:0, spinSp:0});
scene.add(leafBurstInst);
let _leafDirty = true;
function leafBurst(cx, cz){
  let spawned = 0;
  for(let i=0;i<LEAF_POOL && spawned<20;i++){
    const l = _leaves[i]; if(l.active) continue;
    const a = Math.random()*Math.PI*2, sp = 2+Math.random()*3;
    l.active=true; l.x=cx; l.y=2; l.z=cz;
    l.vx=Math.cos(a)*sp; l.vz=Math.sin(a)*sp; l.vy=3+Math.random()*3;
    l.life=0; l.max=0.9+Math.random()*0.6; l.spin=Math.random()*6.28; l.spinSp=(Math.random()-0.5)*8;
    spawned++;
  }
  _leafDirty = true;
}
/* ---------- local weather: snow over the Land of Snow, mist over the Land of Earth and Taki ----------
   Nothing of it exists in the overview: each site wakes only when the camera has come to it
   (see features/local-weather.js), so the whole-map cost and look are unchanged. */
const _localWeather = NarutoLocalWeather.SITES.map(site=>{
  const loc = LOCATIONS.find(l=>l.id===site.id);
  if(!loc) return null;
  const cx = loc.x, cz = -loc.z;
  const group = new THREE.Group();
  group.visible = false;
  const piece = { site, cx, cz, group, level: 0 };
  if(site.kind==='snow'){
    // Flakes: small soft dots, falling slowly with a drift. Still flakes would read as dirt,
    // so a reader who asks for less motion gets the sky without them.
    if(!reducedMotion){
      const n = 130, r = site.radius*1.3;
      const mat = new THREE.MeshBasicMaterial({map:_softTex, color:0xffffff, transparent:true, opacity:0, depthWrite:false});
      const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.26,0.26), mat, n);
      inst.frustumCulled = false;
      const flakes = [];
      for(let i=0;i<n;i++) flakes.push({x:cx+(Math.random()-0.5)*r*2, z:cz+(Math.random()-0.5)*r*2, y:2+Math.random()*11, f:0.7+Math.random()*0.9, ph:Math.random()*6.28, sw:0.5+Math.random()*0.8});
      Object.assign(piece, {inst, mat, flakes, top:13, ground:2, peak:0.85});
      group.add(inst);
    }
  } else {
    // Mist: a few big soft planes laid low over the ground, drifting slowly. The relief does
    // not exist yet when this runs, so each veil is lifted to the ground at its first showing.
    const veils = [];
    for(let i=0;i<5;i++){
      const size = site.radius*(1.0+Math.random()*0.8);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size,size),
        new THREE.MeshBasicMaterial({map:_softTex, color:0xe4ecef, transparent:true, opacity:0, depthWrite:false}));
      m.rotation.x = -Math.PI/2;
      const bx = cx+(Math.random()-0.5)*site.radius*1.2, bz = cz+(Math.random()-0.5)*site.radius*1.2;
      m.position.set(bx, 2, bz);
      group.add(m);
      veils.push({m, bx, bz, ph:Math.random()*6.28, sp:0.15+Math.random()*0.2, lift:0.7+Math.random()*0.5});
    }
    Object.assign(piece, {veils, peak:0.45, placed:false});
  }
  scene.add(group);
  return piece;
}).filter(Boolean);

function tickLocalWeather(t, dt){
  for(const w of _localWeather){
    const level = NarutoLocalWeather.levelAt({
      gap: Math.hypot(controls.target.x - w.cx, controls.target.z - w.cz),
      radius: w.site.radius,
      cameraDistance: camera.position.distanceTo(controls.target),
    });
    // Out of sight and out of mind: a site at nothing is hidden and costs no work.
    if(level < 0.01){ if(w.group.visible){ w.group.visible = false; w.level = 0; } continue; }
    w.group.visible = true; w.level = level;
    if(w.inst){
      w.mat.opacity = w.peak*level;
      for(let i=0;i<w.flakes.length;i++){
        const p = w.flakes[i];
        p.y -= p.f*dt; if(p.y < w.ground) p.y = w.top;
        _ad.position.set(p.x + Math.sin(t*p.sw+p.ph)*0.8, p.y, p.z + Math.cos(t*p.sw*0.8+p.ph)*0.8);
        _ad.quaternion.copy(camera.quaternion); _ad.scale.setScalar(1); _ad.updateMatrix();
        w.inst.setMatrixAt(i, _ad.matrix);
      }
      w.inst.instanceMatrix.needsUpdate = true;
    } else if(w.veils){
      if(!w.placed){
        // The highest ground under the veil and a little around it, so a hill never cuts through it.
        w.placed = true;
        for(const v of w.veils){
          let top = -Infinity;
          for(const [dx,dz] of [[0,0],[3,0],[-3,0],[0,3],[0,-3]]) top = Math.max(top, ground.heightAt(v.bx+dx, v.bz+dz));
          v.m.position.y = top + v.lift;
        }
      }
      for(const v of w.veils){
        v.m.material.opacity = w.peak*level;
        if(!reducedMotion){ v.m.position.x = v.bx+Math.sin(t*v.sp+v.ph)*2.5; v.m.position.z = v.bz+Math.cos(t*v.sp*0.8+v.ph)*2.5; }
      }
    }
  }
}

function tickLore(t, dt){
  tickLocalWeather(t, dt);
  moonHalo.quaternion.copy(camera.quaternion); // billboard halo
  let any = false;
  for(let i=0;i<LEAF_POOL;i++){
    const l = _leaves[i];
    if(l.active){
      any = true; l.life += dt;
      if(l.life >= l.max){ l.active=false; _ad.position.set(0,-100,0); _ad.scale.setScalar(0); _ad.updateMatrix(); leafBurstInst.setMatrixAt(i,_ad.matrix); continue; }
      l.vy -= 6*dt; l.x += l.vx*dt; l.y += l.vy*dt; l.z += l.vz*dt; l.vx *= 0.96; l.vz *= 0.96; l.spin += l.spinSp*dt;
      const k = 1 - l.life/l.max;
      _ad.position.set(l.x, l.y, l.z); _ad.rotation.set(l.spin, l.spin*0.7, l.spin*0.4); _ad.scale.setScalar(0.55 + k*0.5); _ad.updateMatrix();
      leafBurstInst.setMatrixAt(i, _ad.matrix);
    } else if(_leafDirty){
      _ad.position.set(0,-100,0); _ad.scale.setScalar(0); _ad.updateMatrix(); leafBurstInst.setMatrixAt(i, _ad.matrix);
    }
  }
  if(any || _leafDirty){ leafBurstInst.instanceMatrix.needsUpdate = true; _leafDirty = false; }
}

// Kurama chakra aura over Konoha (pulsing orange glow disc)
const _kuramaPos = {x:-3, z:-5};
const kuramaMat = new THREE.MeshBasicMaterial({map:_softTex, color:0xff7a1a, transparent:true, opacity:0.0, depthWrite:false, blending:THREE.AdditiveBlending});
const kuramaMesh = new THREE.Mesh(new THREE.PlaneGeometry(26,26), kuramaMat);
kuramaMesh.rotation.x = -Math.PI/2; kuramaMesh.position.set(_kuramaPos.x, 2.2, _kuramaPos.z);
scene.add(kuramaMesh);

// Akatsuki red-cloud emblems over battle sites (canvas texture, billboarded)
const _akaTex = (()=>{
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const blobs = [[32,40,15],[19,42,10],[45,42,10],[25,31,10],[39,31,10],[32,27,9]];
  g.fillStyle = '#bf2c22'; blobs.forEach(([x,y,r])=>{ g.beginPath(); g.arc(x,y,r,0,7); g.fill(); });
  g.lineWidth = 3; g.strokeStyle = '#fff'; blobs.forEach(([x,y,r])=>{ g.beginPath(); g.arc(x,y,r,0,7); g.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const _akas = [];
LOCATIONS.filter(l=>l.kind==='battle').forEach(l=>{
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4,3),
    new THREE.MeshBasicMaterial({map:_akaTex, transparent:true, depthWrite:false}));
  m.position.set(l.x, 7, -l.z);
  scene.add(m);
  _akas.push({m, ph:Math.random()*6.28, y0:7});
});

/* ---------- Bijuu (tailed beasts) — floating chakra orbs at host villages ---------- */
const BIJUU = [
  {x:-32, z:15,  c:0xd9b36a, o:[0,0],    k:'tanuki', m2:0x2a6cc0, nm:'Shukaku', ja:'一尾・守鶴', jin:'Gaara',      vil:'Sunagakure', nat:'Vent / magnétisme'},  // 1 · Suna
  {x:35,  z:-19, c:0x2f6fd0, o:[2.2,1],  k:'cat',    m2:0x101820, nm:'Matatabi', ja:'二尾・又旅', jin:'Yugito Nii', vil:'Kumogakure', nat:'Feu spectral'},  // 2 · Kumo
  {x:42,  z:7,   c:0x39c0c0, o:[2.2,0],  k:'turtle',              nm:'Isobu',    ja:'三尾・磯撫', jin:'Yagura',     vil:'Kirigakure', nat:'Eau / corail'},  // 3 · Kiri
  {x:-36, z:-14, c:0xc0392b, o:[2.2,1],  k:'ape',    m2:0x3aa05a, nm:'Son Gokū', ja:'四尾・孫悟空', jin:'Rōshi',    vil:'Iwagakure', nat:'Lave'}, // 4 · Iwa
  {x:-36, z:-14, c:0xeceae0, o:[-2.2,-1],k:'horse',  m2:0xc0392b, nm:'Kokuō',    ja:'五尾・穆王', jin:'Han',        vil:'Iwagakure', nat:'Vapeur'},  // 5 · Iwa
  {x:42,  z:7,   c:0x9a6ad9, o:[-2.2,-1],k:'slug',                nm:'Saiken',   ja:'六尾・犀犬', jin:'Utakata',    vil:'Kirigakure', nat:'Acide'},  // 6 · Kiri
  {x:-15, z:8,   c:0x4caf50, o:[0,0],    k:'beetle',              nm:'Chōmei',   ja:'七尾・重明', jin:'Fū',         vil:'Takigakure', nat:'Écailles aveuglantes'},  // 7 · Taki
  {x:35,  z:-19, c:0x7a3a9a, o:[-2.2,-1],k:'ox',                  nm:'Gyūki',    ja:'八尾・牛鬼', jin:'Killer Bee', vil:'Kumogakure', nat:'Encre / tentacules'},  // 8 · Kumo
  {x:-3,  z:-5,  c:0xff7a1a, o:[12.6,-1.5], k:'fox',    m2:0xfff0d0, nm:'Kurama',   ja:'九尾・九喇嘛', jin:'Naruto Uzumaki', vil:'Konohagakure', nat:'Chakra colossal'}, // 9 · Konoha
];
const _bijuu = [];
function _digitTex(txt){
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 46px Geist, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 5; g.strokeStyle = 'rgba(20,16,10,0.65)'; g.strokeText(txt,32,35);
  g.fillStyle = '#fff'; g.fillText(txt,32,35);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Hokage residence emblem — 火 (Fire) on a pale disc with red rim
// Bijuu models from the supplied spiritsMini.js source.
const spiritMaterial = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 });

function addSpirit(g, geo, color, pos=[0,0,0], rot=[0,0,0], scale=[1,1,1]) {
  const mesh = new THREE.Mesh(geo, spiritMaterial(color));
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.scale.set(...scale);
  g.add(mesh);
  return mesh;
}

// curved octopus tentacle splayed around the rear (Gyūki) — 4 tapering segments + sucker tip
function spiritTentacle(g, color, i, total) {
  const a = (i / total) * Math.PI * 2;
  const dirX = Math.cos(a), dirZ = Math.sin(a);
  let px = dirX * 0.3, py = -0.12, pz = -0.3 + dirZ * 0.3;
  for (let s = 0; s < 4; s++) {
    const r = 0.075 - s * 0.014;
    addSpirit(g, new THREE.CapsuleGeometry(r, 0.16, 4, 7), color, [px, py, pz], [Math.PI/2.1, 0, a]);
    px += dirX * (0.13 + s * 0.015);
    pz += dirZ * (0.13 + s * 0.015);
    py -= 0.12 - s * 0.022;            // curl downward then flare out
  }
  addSpirit(g, new THREE.SphereGeometry(0.04, 8, 8), color, [px, py, pz]); // tip
}

// 1 — Renard solaire 9 queues
// ---- shared Pop-Mart "toy" helpers (smooth vinyl chibi look) ----
const toyMat = (col)=> new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.04 });
function toyMesh(g, geo, col, pos=[0,0,0], rot=[0,0,0], scale=[1,1,1]){
  const m = new THREE.Mesh(geo, toyMat(col));
  m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale); g.add(m); return m;
}
function toyEye(g, x, y, z){
  toyMesh(g, new THREE.SphereGeometry(0.085,18,18), 0x2a1d18, [x,y,z]);
  toyMesh(g, new THREE.SphereGeometry(0.03,10,10), 0xffffff, [x-0.03,y+0.03,z+0.06]);
}
function toyBlush(g, x, y, z){
  toyMesh(g, new THREE.SphereGeometry(0.055,12,12), 0xff9a8a, [x,y,z], [0,0,0], [1,0.7,0.45]);
}
function toyLegs(g, col){
  [[-0.17,0.18],[0.17,0.18],[-0.17,-0.16],[0.17,-0.16]].forEach(([x,z])=>
    toyMesh(g, new THREE.CapsuleGeometry(0.1,0.05,6,12), col, [x,-0.32,z]));
}
// plush teardrop tail fanned behind; tipCol null = no pale tip
function toyTail(g, col, tipCol, i, total, spread=0.32, len=1.3){
  const ang = (i-(total-1)/2)*spread, dx = Math.sin(ang), dy = Math.cos(ang);
  toyMesh(g, new THREE.SphereGeometry(0.11,16,16), col, [dx*0.48, 0.12+dy*0.4, -0.46], [0,0,-ang], [0.58,len,0.58]);
  if(tipCol!=null) toyMesh(g, new THREE.SphereGeometry(0.078,12,12), tipCol, [dx*0.74, 0.16+dy*0.66, -0.46], [0,0,-ang], [0.64,0.95,0.64]);
}

function createSolarFox() {
  // Pop-Mart style chibi fox — oversized head, smooth rounded vinyl forms, cute face
  const g = new THREE.Group();
  const orange = 0xff8a3d, cream = 0xfff3df, blush = 0xff9a8a, dark = 0x2a1d18;
  const toy = (col)=> new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.04 });
  const M = (geo, col, pos=[0,0,0], rot=[0,0,0], scale=[1,1,1])=>{
    const m = new THREE.Mesh(geo, toy(col));
    m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale); g.add(m); return m;
  };

  // chunky rounded body + cream belly
  M(new THREE.SphereGeometry(0.36,24,24), orange, [0,-0.06,0], [0,0,0], [1,0.92,1]);
  M(new THREE.SphereGeometry(0.2,20,20), cream, [0,-0.12,0.27], [0,0,0], [1,1.05,0.7]);

  // oversized cute head + cream face mask + soft snout
  M(new THREE.SphereGeometry(0.46,28,28), orange, [0,0.5,0.05]);
  M(new THREE.SphereGeometry(0.3,24,24), cream, [0,0.42,0.32], [0,0,0], [1,1.05,0.72]);
  M(new THREE.SphereGeometry(0.12,16,16), cream, [0,0.39,0.48], [0,0,0], [1,0.85,0.9]);
  M(new THREE.SphereGeometry(0.05,12,12), dark, [0,0.41,0.58]);                      // nose

  // soft rounded ears with cream inner
  M(new THREE.ConeGeometry(0.17,0.36,20), orange, [-0.25,0.86,0.03], [0,0,0.26]);
  M(new THREE.ConeGeometry(0.17,0.36,20), orange, [0.25,0.86,0.03], [0,0,-0.26]);
  M(new THREE.ConeGeometry(0.09,0.2,16), cream, [-0.25,0.83,0.08], [0,0,0.26]);
  M(new THREE.ConeGeometry(0.09,0.2,16), cream, [0.25,0.83,0.08], [0,0,-0.26]);

  // big glossy eyes with white highlight + rosy blush
  [-0.16,0.16].forEach(sx=>{
    M(new THREE.SphereGeometry(0.085,18,18), dark, [sx,0.52,0.4]);
    M(new THREE.SphereGeometry(0.03,10,10), 0xffffff, [sx-0.03,0.56,0.47]);
  });
  M(new THREE.SphereGeometry(0.055,12,12), blush, [-0.27,0.43,0.32], [0,0,0], [1,0.7,0.45]);
  M(new THREE.SphereGeometry(0.055,12,12), blush, [0.27,0.43,0.32], [0,0,0], [1,0.7,0.45]);

  // stubby rounded paws
  [[-0.17,0.18],[0.17,0.18],[-0.17,-0.16],[0.17,-0.16]].forEach(([x,z])=>
    M(new THREE.CapsuleGeometry(0.1,0.05,6,12), orange, [x,-0.32,z]));

  // nine plush teardrop tails fanned behind, each with a cream tip
  for(let i=0;i<9;i++){
    const ang = (i-4)*0.33;
    const dx = Math.sin(ang), dy = Math.cos(ang);
    M(new THREE.SphereGeometry(0.12,16,16), orange, [dx*0.5, 0.15+dy*0.42, -0.45], [0,0,-ang], [0.62,1.5,0.62]);
    M(new THREE.SphereGeometry(0.085,14,14), cream, [dx*0.78, 0.2+dy*0.7, -0.45], [0,0,-ang], [0.7,1.1,0.7]);
  }

  g.name = "SolarFox";
  return g;
}

// 2 — Tanuki des dunes 1 queue
function createDuneTanuki() {
  // Pop-Mart tanuki (Shukaku) — sandy, raccoon mask, blue seal mark
  const g = new THREE.Group();
  const c = 0xd9b36a, cream = 0xf3e6c8, dark = 0x3a2414, blue = 0x2a6cc0;

  toyMesh(g, new THREE.SphereGeometry(0.36,24,24), c, [0,-0.06,0], [0,0,0], [1.05,0.92,1]);
  toyMesh(g, new THREE.SphereGeometry(0.18,20,20), cream, [0,-0.12,0.26], [0,0,0], [1,1,0.7]);
  toyMesh(g, new THREE.SphereGeometry(0.46,28,28), c, [0,0.5,0.05]);
  toyMesh(g, new THREE.SphereGeometry(0.28,22,22), cream, [0,0.42,0.3], [0,0,0], [1,1,0.7]);
  // round ears
  toyMesh(g, new THREE.SphereGeometry(0.13,14,14), c, [-0.27,0.82,0.02], [0,0,0], [1,1,0.6]);
  toyMesh(g, new THREE.SphereGeometry(0.13,14,14), c, [0.27,0.82,0.02], [0,0,0], [1,1,0.6]);
  // raccoon eye-mask patches + nose
  toyMesh(g, new THREE.SphereGeometry(0.09,12,12), dark, [-0.14,0.52,0.36], [0,0,0], [1.2,1,0.4]);
  toyMesh(g, new THREE.SphereGeometry(0.09,12,12), dark, [0.14,0.52,0.36], [0,0,0], [1.2,1,0.4]);
  toyMesh(g, new THREE.SphereGeometry(0.05,12,12), dark, [0,0.4,0.46]);
  // blue cursed-seal arc
  toyMesh(g, new THREE.TorusGeometry(0.16,0.018,6,16,Math.PI), blue, [0,0.62,0.34], [0.3,0,0]);

  toyEye(g,-0.14,0.52,0.42); toyEye(g,0.14,0.52,0.42);
  toyBlush(g,-0.28,0.42,0.3); toyBlush(g,0.28,0.42,0.3);
  toyLegs(g,c);
  // thick single tail with dark tip
  toyMesh(g, new THREE.CapsuleGeometry(0.13,0.42,6,12), c, [0,0.06,-0.55], [Math.PI/2.4,0,0]);
  toyMesh(g, new THREE.SphereGeometry(0.1,12,12), dark, [0,0.22,-0.92]);

  g.name = "DuneTanuki";
  return g;
}

// 3 — Chat flamme bleue 2 queues
function createAzureCat() {
  // Pop-Mart cat (Matatabi) — blue, pointed ears, whiskers, two flame tails
  const g = new THREE.Group();
  const c = 0x2f6fd0, cream = 0xbfe0ff, dark = 0x101820;

  toyMesh(g, new THREE.SphereGeometry(0.34,24,24), c, [0,-0.06,0], [0,0,0], [1,0.92,1]);
  toyMesh(g, new THREE.SphereGeometry(0.46,28,28), c, [0,0.5,0.05]);
  toyMesh(g, new THREE.SphereGeometry(0.27,22,22), cream, [0,0.42,0.32], [0,0,0], [1,1,0.7]);
  // tall pointed ears with dark inner
  toyMesh(g, new THREE.ConeGeometry(0.16,0.36,18), c, [-0.26,0.84,0.03], [0,0,0.22]);
  toyMesh(g, new THREE.ConeGeometry(0.16,0.36,18), c, [0.26,0.84,0.03], [0,0,-0.22]);
  toyMesh(g, new THREE.ConeGeometry(0.08,0.2,14), dark, [-0.26,0.82,0.07], [0,0,0.22]);
  toyMesh(g, new THREE.ConeGeometry(0.08,0.2,14), dark, [0.26,0.82,0.07], [0,0,-0.22]);
  toyMesh(g, new THREE.SphereGeometry(0.04,10,10), 0xffb0c0, [0,0.4,0.5]);
  // whiskers
  [[-1,0.42],[-1,0.36],[1,0.42],[1,0.36]].forEach(([s,y])=>
    toyMesh(g, new THREE.CylinderGeometry(0.006,0.006,0.32,5), 0xeaf4ff, [s*0.18,y,0.42], [0,0,Math.PI/2 + s*0.2]));

  toyEye(g,-0.15,0.52,0.42); toyEye(g,0.15,0.52,0.42);
  toyBlush(g,-0.28,0.42,0.3); toyBlush(g,0.28,0.42,0.3);
  toyLegs(g,c);
  toyTail(g,c,cream,0,2,0.5,1.4); toyTail(g,c,cream,1,2,0.5,1.4);

  g.name = "AzureCat";
  return g;
}

// 4 — Tortue rocheuse 3 queues
function createShellGuardian() {
  // Pop-Mart turtle (Isobu) — domed shell, coral spikes, big cute head, 3 tails
  const g = new THREE.Group();
  const sh = 0x4f6157, dome = 0x6e8276, head = 0x86978a, spk = 0xcdbfae;

  toyMesh(g, new THREE.SphereGeometry(0.42,22,22), sh, [0,-0.05,0], [0,0,0], [1.1,0.8,1.1]);
  toyMesh(g, new THREE.SphereGeometry(0.34,22,22), dome, [0,0.12,0], [0,0,0], [1,0.7,1]);
  toyMesh(g, new THREE.SphereGeometry(0.32,24,24), head, [0,0.18,0.42]);              // oversized head
  // coral spikes
  [[-0.28,0.3,-0.05,0.4,0,0.3],[0.28,0.32,-0.02,0,0,-0.35],[0,0.42,-0.2,0.6,0,0],[-0.1,0.36,0.15,-0.3,0,0.25],[0.16,0.34,0.12,-0.3,0,-0.3]]
    .forEach(([x,y,z,rx,ry,rz])=> toyMesh(g, new THREE.ConeGeometry(0.08,0.28,7), spk, [x,y,z], [rx,ry,rz]));
  // flippers
  toyMesh(g, new THREE.CapsuleGeometry(0.08,0.16,5,10), dome, [-0.42,-0.16,0.2], [0,0,0.6]);
  toyMesh(g, new THREE.CapsuleGeometry(0.08,0.16,5,10), dome, [0.42,-0.16,0.2], [0,0,-0.6]);

  toyEye(g,-0.1,0.22,0.7); toyEye(g,0.1,0.22,0.7);
  toyBlush(g,-0.22,0.12,0.62); toyBlush(g,0.22,0.12,0.62);
  for(let i=0;i<3;i++) toyTail(g,dome,null,i,3,0.4,0.9);

  g.name = "ShellGuardian";
  return g;
}

// 5 — Singe volcanique 4 queues
function createVolcanoApe() {
  // Pop-Mart ape (Son Gokū) — red, muzzle, side ears, green seal mark, big arms, 4 tails
  const g = new THREE.Group();
  const c = 0xc0392b, face = 0xe8b08a, green = 0x3aa05a, dark = 0x2a1d18;

  toyMesh(g, new THREE.SphereGeometry(0.38,24,24), c, [0,-0.05,0], [0,0,0], [1.1,0.95,1]);
  toyMesh(g, new THREE.SphereGeometry(0.46,28,28), c, [0,0.5,0.05]);
  toyMesh(g, new THREE.SphereGeometry(0.3,22,22), face, [0,0.44,0.32], [0,0,0], [1,1,0.7]);
  toyMesh(g, new THREE.SphereGeometry(0.07,12,12), face, [0,0.34,0.5], [0,0,0], [1.4,0.8,1]);
  toyMesh(g, new THREE.SphereGeometry(0.03,8,8), dark, [-0.06,0.36,0.56]);
  toyMesh(g, new THREE.SphereGeometry(0.03,8,8), dark, [0.06,0.36,0.56]);
  // side ears
  toyMesh(g, new THREE.SphereGeometry(0.1,12,12), c, [-0.42,0.5,0.05], [0,0,0], [0.6,1,0.8]);
  toyMesh(g, new THREE.SphereGeometry(0.1,12,12), c, [0.42,0.5,0.05], [0,0,0], [0.6,1,0.8]);
  // green seal arc
  toyMesh(g, new THREE.TorusGeometry(0.2,0.02,6,18,Math.PI), green, [0,0.66,0.3], [0.3,0,0]);
  // big arms
  toyMesh(g, new THREE.CapsuleGeometry(0.1,0.34,6,10), c, [-0.42,0.0,0.06], [0,0,0.5]);
  toyMesh(g, new THREE.CapsuleGeometry(0.1,0.34,6,10), c, [0.42,0.0,0.06], [0,0,-0.5]);

  toyEye(g,-0.13,0.5,0.46); toyEye(g,0.13,0.5,0.46);
  toyLegs(g,c);
  for(let i=0;i<4;i++) toyTail(g,c,null,i,4,0.36,1.1);

  g.name = "VolcanoApe";
  return g;
}

// 6 — Cerf-cheval blanc 5 queues
function createIvoryStag() {
  // Pop-Mart Kokuō — white dolphin-horse, long muzzle, single horn, mane, 5 tails
  const g = new THREE.Group();
  const c = 0xeceae0, mane = 0xd8d2c2, horn = 0xd8c28a, dark = 0x2a221a;

  toyMesh(g, new THREE.SphereGeometry(0.36,24,24), c, [0,-0.05,0], [0,0,0], [1.05,0.92,1]);
  toyMesh(g, new THREE.SphereGeometry(0.44,28,28), c, [0,0.5,0.05]);
  // long equine muzzle
  toyMesh(g, new THREE.CapsuleGeometry(0.14,0.2,6,12), c, [0,0.38,0.45], [Math.PI/2,0,0]);
  toyMesh(g, new THREE.SphereGeometry(0.03,8,8), dark, [-0.06,0.34,0.66]);
  toyMesh(g, new THREE.SphereGeometry(0.03,8,8), dark, [0.06,0.34,0.66]);
  // single central horn
  toyMesh(g, new THREE.ConeGeometry(0.06,0.46,12), horn, [0,0.78,0.4], [-0.2,0,0]);
  // mane + pointed ears
  toyMesh(g, new THREE.CapsuleGeometry(0.07,0.34,5,10), mane, [0,0.5,-0.1], [0.5,0,0]);
  toyMesh(g, new THREE.ConeGeometry(0.09,0.2,12), c, [-0.24,0.78,0.05], [0,0,0.3]);
  toyMesh(g, new THREE.ConeGeometry(0.09,0.2,12), c, [0.24,0.78,0.05], [0,0,-0.3]);

  toyEye(g,-0.14,0.54,0.42); toyEye(g,0.14,0.54,0.42);
  toyBlush(g,-0.26,0.44,0.34); toyBlush(g,0.26,0.44,0.34);
  toyLegs(g,c);
  for(let i=0;i<5;i++) toyTail(g,mane,null,i,5,0.32,1.0);

  g.name = "IvoryStag";
  return g;
}

// 7 — Limace céleste 6 queues
function createMoonSlug() {
  // Pop-Mart slug (Saiken) — rounded white blob, eye stalks, purple patches, 6 tails
  const g = new THREE.Group();
  const c = 0xf6f4ec, blue = 0x9a6ad9, dark = 0x2a2a30;

  toyMesh(g, new THREE.SphereGeometry(0.4,24,24), c, [0,-0.05,0], [0,0,0], [1.4,0.85,1]);
  toyMesh(g, new THREE.SphereGeometry(0.34,24,24), c, [0,0.18,0.28]);                 // head bump
  // eye stalks
  toyMesh(g, new THREE.CylinderGeometry(0.03,0.03,0.3,8), c, [-0.12,0.42,0.3], [0.4,0,0.15]);
  toyMesh(g, new THREE.CylinderGeometry(0.03,0.03,0.3,8), c, [0.12,0.42,0.3], [0.4,0,-0.15]);
  toyMesh(g, new THREE.SphereGeometry(0.07,12,12), dark, [-0.16,0.58,0.4]);
  toyMesh(g, new THREE.SphereGeometry(0.07,12,12), dark, [0.16,0.58,0.4]);
  toyMesh(g, new THREE.SphereGeometry(0.022,8,8), 0xffffff, [-0.18,0.61,0.45]);
  toyMesh(g, new THREE.SphereGeometry(0.022,8,8), 0xffffff, [0.14,0.61,0.45]);
  // purple back patches
  [[-0.2,0.2],[0.05,0.28],[0.22,0.12]].forEach(([x,z])=> toyMesh(g, new THREE.SphereGeometry(0.1,12,12), blue, [x,0.18,z], [0,0,0], [1,0.4,1]));
  toyBlush(g,-0.28,0.2,0.32); toyBlush(g,0.28,0.2,0.32);
  for(let i=0;i<6;i++) toyTail(g,c,null,i,6,0.3,0.85);

  g.name = "MoonSlug";
  return g;
}

// 8 — Scarabée céleste 7 queues
function createSkyBeetle() {
  // Pop-Mart beetle (Chōmei) — rhino horn, translucent wings, 6 legs, 7 tails
  const g = new THREE.Group();
  const c = 0x18a86b, dark = 0x0a5236;

  toyMesh(g, new THREE.SphereGeometry(0.4,24,24), c, [0,0,0], [0,0,0], [1,1.05,0.85]);
  toyMesh(g, new THREE.SphereGeometry(0.28,22,22), dark, [0,0.42,0.3]);
  // rhinoceros head horn
  toyMesh(g, new THREE.ConeGeometry(0.07,0.4,10), dark, [0,0.56,0.46], [-0.9,0,0]);
  toyMesh(g, new THREE.ConeGeometry(0.04,0.16,8), dark, [0,0.72,0.62], [-1.4,0,0]);
  // elytra seam
  toyMesh(g, new THREE.CylinderGeometry(0.014,0.014,0.5,6), dark, [0,0.15,-0.28], [0.3,0,0]);
  // six legs
  [[-1,0.16],[-1,-0.04],[-1,-0.24],[1,0.16],[1,-0.04],[1,-0.24]].forEach(([s,z])=>
    toyMesh(g, new THREE.CapsuleGeometry(0.03,0.16,3,6), dark, [s*0.34,-0.26,z], [0,0,s*0.7]));
  // translucent wings
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x9ffcff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 0.3 });
  const wingGeo = new THREE.PlaneGeometry(0.7,0.4);
  const w1 = new THREE.Mesh(wingGeo, wingMat); w1.position.set(-0.42,0.14,-0.05); w1.rotation.z = 0.35; g.add(w1);
  const w2 = new THREE.Mesh(wingGeo, wingMat); w2.position.set(0.42,0.14,-0.05); w2.rotation.z = -0.35; g.add(w2);

  toyEye(g,-0.1,0.46,0.5); toyEye(g,0.1,0.46,0.5);
  for(let i=0;i<7;i++) toyTail(g,c,null,i,7,0.26,0.75);

  g.name = "SkyBeetle";
  return g;
}

// 9 — Taureau abyssal 8 queues
function createAbyssBull() {
  // Pop-Mart Gyūki — purple ox head + octopus mantle & 8 suckered tentacles
  const g = new THREE.Group();
  const c = 0x7a3a9a, horn = 0xe5d6a8, dark = 0x201018;

  // octopus mantle + tentacles
  toyMesh(g, new THREE.SphereGeometry(0.46,24,24), c, [0,0.02,-0.05], [0,0,0], [1.05,1.15,1.0]);
  for(let i=0;i<8;i++) spiritTentacle(g,c,i,8);

  // chibi bull head
  toyMesh(g, new THREE.SphereGeometry(0.34,24,24), c, [0,0.52,0.3]);
  toyMesh(g, new THREE.SphereGeometry(0.18,16,16), c, [0,0.44,0.56], [0,0,0], [1.1,0.8,1]);
  toyMesh(g, new THREE.SphereGeometry(0.04,8,8), dark, [-0.07,0.42,0.7]);
  toyMesh(g, new THREE.SphereGeometry(0.04,8,8), dark, [0.07,0.42,0.7]);
  // long curved ox horns
  toyMesh(g, new THREE.ConeGeometry(0.06,0.44,10), horn, [-0.26,0.74,0.3], [0,0,0.95]);
  toyMesh(g, new THREE.ConeGeometry(0.06,0.44,10), horn, [0.26,0.74,0.3], [0,0,-0.95]);
  // ears
  toyMesh(g, new THREE.SphereGeometry(0.09,12,12), c, [-0.32,0.58,0.26], [0,0,0], [1,0.5,0.6]);
  toyMesh(g, new THREE.SphereGeometry(0.09,12,12), c, [0.32,0.58,0.26], [0,0,0], [1,0.5,0.6]);

  toyEye(g,-0.12,0.56,0.52); toyEye(g,0.12,0.56,0.52);

  g.name = "AbyssBull";
  return g;
}

const BIJUU_FACTORIES = [createDuneTanuki, createAzureCat, createShellGuardian, createVolcanoApe, createIvoryStag, createMoonSlug, createSkyBeetle, createAbyssBull, createSolarFox];
BIJUU.forEach((b,i)=>{
  const m = BIJUU_FACTORIES[i]();
  m.position.set(b.x+b.o[0], 4.2, b.z+b.o[1]);
  m.scale.setScalar(1.6);
  scene.add(m);
  const h = new THREE.Mesh(new THREE.PlaneGeometry(2.6,2.6),
    new THREE.MeshBasicMaterial({map:_softTex, color:b.c, transparent:true, opacity:0.4, depthWrite:false, blending:THREE.AdditiveBlending}));
  h.position.copy(m.position); scene.add(h);
  const n = new THREE.Mesh(new THREE.PlaneGeometry(0.7,0.7),
    new THREE.MeshBasicMaterial({map:_digitTex(String(i+1)), transparent:true, depthWrite:false}));
  n.position.set(m.position.x, m.position.y+1.6, m.position.z); scene.add(n);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.4,28),
    new THREE.MeshBasicMaterial({color:0x1c1812, transparent:true, opacity:0.22, depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.set(m.position.x, 0.14, m.position.z);
  scene.add(shadow);
  _bijuu.push({m, h, n, shadow, base:m.position.y, ph:i*0.7, mats:m.userData.mats, tails:m.userData.tails, baseScale:0.001, hoverK:1, hoverTarget:1, data:b, no:i+1});
});
// ground territory auras under each bijū
_bijuu.forEach(b=>{
  const ga = new THREE.Mesh(new THREE.CircleGeometry(4.0,36),
    new THREE.MeshBasicMaterial({color:b.data.c, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending}));
  ga.rotation.x=-Math.PI/2; ga.position.set(b.m.position.x, 0.12, b.m.position.z);
  scene.add(ga); b.groundAura=ga;
});
// pop-in: chibis scale up from nothing with a springy overshoot once the world has loaded
setTimeout(()=>{
  _bijuu.forEach((b,i)=>{
    gsap.to(b, {baseScale:1.6, duration:0.9, ease:'back.out(1.7)', delay:0.15*i});
  });
}, 800);

/* ---------- bijū hover (3D raycast, throttled to every 2nd frame) ---------- */
const _bijuuHoverRay = new THREE.Raycaster();
const _bijuuHoverNdc = new THREE.Vector2();
let _bijuuHoverFrame = 0;
canvas.addEventListener('pointermove', e=>{
  _bijuuHoverFrame++;
  if(_bijuuHoverFrame % 2 !== 0) return;
  const r = canvas.getBoundingClientRect();
  _bijuuHoverNdc.x = ((e.clientX-r.left)/r.width)*2 - 1;
  _bijuuHoverNdc.y = -((e.clientY-r.top)/r.height)*2 + 1;
  _bijuuHoverRay.setFromCamera(_bijuuHoverNdc, camera);
  const hits = _bijuuHoverRay.intersectObjects(_bijuu.flatMap(b=>[b.m,b.overviewProxy].filter(Boolean)), true);
  if(hits.length){
    document.body.style.cursor = 'pointer';
    let o = hits[0].object;
    while(o && !_bijuu.some(b=>b.m===o||b.overviewProxy===o)) o = o.parent;
    const hit = _bijuu.find(b=>b.m===o||b.overviewProxy===o);
    _bijuu.forEach(b=> b.hoverTarget = (b===hit) ? 1.18 : 1);
  } else {
    document.body.style.cursor = '';
    _bijuu.forEach(b=> b.hoverTarget = 1);
  }
});

function tickBijuu(t){
  for(const b of _bijuu){
    b.m.position.y = b.base + Math.sin(t*1.2+b.ph)*0.4;
    b.m.rotation.y = Math.sin(t*0.4+b.ph)*0.4;  // gentle sway to show off the chibi
    // cute squash-and-stretch breathing
    const br = Math.sin(t*2.0+b.ph)*0.045;
    b.hoverK += (b.hoverTarget - b.hoverK) * 0.15;
    const s = b.baseScale * b.hoverK;
    b.m.scale.set(s*(1+br), s*(1-br), s*(1+br));
    // tail wag — each tail oscillates around its rest rotation
    if(b.tails){
      for(let i=0;i<b.tails.length;i++){
        const tl = b.tails[i];
        tl.mesh.rotation.y = tl.ry + Math.sin(t*3.2 + b.ph + i*0.5)*0.14;
        tl.mesh.rotation.z = tl.rz + Math.sin(t*2.6 + i*0.7)*0.07;
      }
    }
    b.h.position.copy(b.m.position); b.h.quaternion.copy(camera.quaternion);
    b.h.material.opacity = 0.3 + Math.sin(t*2+b.ph)*0.15;
    if(b.groundAura){ const sc=1+Math.sin(t*1.1+b.ph)*0.08; b.groundAura.scale.set(sc,1,sc); b.groundAura.material.opacity=0.08+Math.sin(t*1.4+b.ph*1.3)*0.05; }
    const ei = 0.4 + Math.sin(t*2.5+b.ph)*0.2;
    if(b.mats) for(const mat of b.mats) mat.emissiveIntensity = ei;
    if(b.n){ b.n.position.set(b.m.position.x, b.m.position.y+1.6, b.m.position.z); b.n.quaternion.copy(camera.quaternion); }
    if(b.shadow){
      b.shadow.position.x = b.m.position.x;
      b.shadow.position.z = b.m.position.z;
      const bobNorm = (b.m.position.y - b.base) / 0.4; // -1..1
      b.shadow.material.opacity = 0.22 * (1 - Math.max(0,bobNorm) * 0.4);
    }
  }
}

/* ---------- shunshin transition (leaf-swirl flash on phase change) ---------- */
const shunshinEl = document.createElement('div');
shunshinEl.id = 'shunshin';
document.body.appendChild(shunshinEl);
function playShunshin(){
  if(reducedMotion) return;
  shunshinEl.classList.remove('is-playing');
  void shunshinEl.offsetWidth; // restart animation
  shunshinEl.classList.add('is-playing');
}

/* ---------- weather: Kumo lightning, Kiri fog, Valley-of-End waterfall ---------- */
// Kumo storm — periodic lightning flash + light pop
const LIGHTNING = {x:35, z:-19};
const boltMat = new THREE.MeshBasicMaterial({color:0xeaf2ff, transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending});
const boltMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 14), boltMat);
boltMesh.position.set(LIGHTNING.x, 8, LIGHTNING.z); scene.add(boltMesh);
const stormLight = new THREE.PointLight(0xbfd8ff, 0, 45); stormLight.position.set(LIGHTNING.x, 14, LIGHTNING.z); scene.add(stormLight);
let _nextBolt = 2+Math.random()*4, _boltT = 0, _boltFlash = 0;

// Kiri — reinforced drifting ground fog
const kiriFog = [];
for(let i=0;i<5;i++){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(10+Math.random()*6, 10+Math.random()*6),
    new THREE.MeshBasicMaterial({map:_softTex, color:0xdfe7ec, transparent:true, opacity:0.18, depthWrite:false}));
  m.rotation.x = -Math.PI/2;
  const bx = 42+(Math.random()-0.5)*12, bz = 7+(Math.random()-0.5)*12;
  m.position.set(bx, 1.6, bz); scene.add(m);
  kiriFog.push({m, bx, bz, ph:Math.random()*6.28, sp:0.2+Math.random()*0.3});
}

// Valley of the End — animated waterfall streaks
const FALL = {x:11, z:-11, top:7, ground:1.5};
const fallInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06,1.0),
  new THREE.MeshBasicMaterial({color:0xbfe0ec, transparent:true, opacity:0.55, depthWrite:false}), 70);
fallInst.frustumCulled = false;
const _falls = [];
for(let i=0;i<70;i++) _falls.push({x:FALL.x+(Math.random()-0.5)*3, z:FALL.z+(Math.random()-0.5)*1.2, y:FALL.ground+Math.random()*(FALL.top-FALL.ground), sp:6+Math.random()*4});
if(passiveMotionEnabled) scene.add(fallInst);

function tickWeather(t, dt){
  _boltT += dt;
  if(_boltT > _nextBolt){ _boltT=0; _nextBolt=3+Math.random()*5; _boltFlash=0.18;
    boltMesh.position.x = LIGHTNING.x+(Math.random()-0.5)*8; boltMesh.position.z = LIGHTNING.z+(Math.random()-0.5)*6; }
  if(_boltFlash > 0){ _boltFlash-=dt; const f=Math.max(0,_boltFlash/0.18); boltMat.opacity=f; stormLight.intensity=f*3.0; }
  else if(boltMat.opacity !== 0){ boltMat.opacity=0; stormLight.intensity=0; }
  for(const k of kiriFog){ k.m.position.x = k.bx+Math.sin(t*k.sp+k.ph)*3; k.m.position.z = k.bz+Math.cos(t*k.sp*0.8+k.ph)*3; }
  for(let i=0;i<_falls.length;i++){
    const p=_falls[i]; p.y -= p.sp*dt; if(p.y < FALL.ground) p.y = FALL.top;
    _ad.position.set(p.x, p.y, p.z); _ad.rotation.set(0,0,0); _ad.scale.set(1,1,1); _ad.updateMatrix();
    fallInst.setMatrixAt(i, _ad.matrix);
  }
  fallInst.instanceMatrix.needsUpdate = true;
}

function tickLore2(t){
  kuramaMat.opacity = 0.15 + Math.sin(t*2.2)*0.10;
  kuramaMesh.scale.setScalar(1 + Math.sin(t*1.6)*0.06);
  for(const a of _akas){
    a.m.quaternion.copy(camera.quaternion);
    a.m.position.y = a.y0 + Math.sin(t*0.8 + a.ph)*0.5;
    // Seen from afar the emblem marks the battle site; up close it would hide the very
    // place the camera came to see, so it fades away as the camera comes in.
    const fade = THREE.MathUtils.clamp((camera.position.distanceTo(a.m.position) - 26) / 30, 0, 1);
    a.m.material.opacity = fade;
    a.m.visible = fade > 0.02;
  }
}

function tickExtra(t, dt){
  for(const fld of _fields){
    for(let i=0;i<fld.data.length;i++){
      const p = fld.data[i];
      p.y -= p.f*dt;
      if(p.y < fld.ground) p.y = fld.top;
      _ad.position.set(p.x + Math.sin(t*p.sw+p.ph)*0.9, p.y, p.z + Math.cos(t*p.sw*0.8+p.ph)*0.9);
      _ad.rotation.set(p.spin + t*p.spinSp, p.ph, 0);
      _ad.scale.setScalar(1); _ad.updateMatrix();
      fld.inst.setMatrixAt(i, _ad.matrix);
    }
    fld.inst.instanceMatrix.needsUpdate = true;
  }
  // fireflies
  fireflyMat.opacity = 0.30 + Math.sin(t*1.4)*0.14;
  for(let i=0;i<_fireflies.length;i++){
    const f = _fireflies[i];
    _ad.position.set(f.x + Math.sin(t*f.sp+f.ph)*1.6, f.y + Math.sin(t*f.sp*1.7+f.ph)*0.8, f.z + Math.cos(t*f.sp+f.ph)*1.6);
    _ad.rotation.set(0,0,0); _ad.scale.setScalar(0.6 + Math.sin(t*3+f.ph)*0.3); _ad.updateMatrix();
    fireflyInst.setMatrixAt(i, _ad.matrix);
  }
  fireflyInst.instanceMatrix.needsUpdate = true;
  // boats
  for(const b of _boats){
    const a = t*b.sp + b.ph;
    b.g.position.set(b.cx + Math.cos(a)*b.R, -2, b.cz + Math.sin(a)*b.R);
    b.g.rotation.y = -a;
  }
  // birds — circle glide + altitude bob + wing flap (Y-scale beat)
  for(let i=0;i<_birds.length;i++){
    const bd = _birds[i]; const a = t*bd.sp + bd.ph;
    _ad.position.set(Math.cos(a)*bd.R, bd.y + Math.sin(t*0.7+bd.ph)*1.3, Math.sin(a)*bd.R);
    _ad.rotation.set(0, -a, Math.sin(t*0.9+bd.ph)*0.12);
    const flap = 0.5 + Math.abs(Math.sin(t*bd.fl + bd.fp))*1.0;
    _ad.scale.set(bd.s, bd.s*flap, bd.s); _ad.updateMatrix();
    birdInst.setMatrixAt(i, _ad.matrix);
  }
  birdInst.instanceMatrix.needsUpdate = true;
}

function tickAmbient(t, dt){
  // clouds drift, wrap around — ground shadow follows
  for(const c of _clouds){
    c.m.position.x += c.sp * dt;
    if(c.m.position.x > CLOUD_RANGE/2) c.m.position.x -= CLOUD_RANGE;
    if(c.sh){ c.sh.position.x = c.m.position.x; c.sh.position.z = c.m.position.z; }
  }
  // petals fall + swirl
  for(let i=0;i<PETAL_N;i++){
    const p = _petals[i];
    p.y -= p.fall * dt;
    const sx = Math.sin(t*p.sw + p.ph) * 0.8;
    const sz = Math.cos(t*p.sw*0.8 + p.ph) * 0.8;
    if(p.y < PETAL_C.ground){ p.y = PETAL_C.top; }
    _pd.position.set(p.x + sx, p.y, p.z + sz);
    _pd.rotation.set(p.spin + t*p.spinSp, p.ph + t*0.5, p.spin*0.5);
    _pd.updateMatrix();
    petalInst.setMatrixAt(i, _pd.matrix);
  }
  petalInst.instanceMatrix.needsUpdate = true;
}

/* ---------- continents ---------- */

// territory zones — Voronoi regions give clear borders between nations (3D coords)
const TERRITORY_ZONES = [
  { x:-40, z:-14, color:0x9cab62, w:1.0 },    // Earth – dark olive
  { x:-30, z: 12, color:0xe6bf78, w:1.0 },     // Wind – sandy tan
  { x: -5, z: -3, color:0x82bd4e, w:1.4 },     // Fire – bright green
  { x: -4, z:-24, color:0xdfe9f2, w:0.7 },     // Iron – snow gray
  { x:-24, z:  1, color:0x6f9e7c, w:0.55 },    // Rain – gray-green
  { x:-15, z: -8, color:0xa3c24e, w:0.45 },    // Grass – yellow-green
  { x:  8, z:-10, color:0x8cae5c, w:0.45 },    // Sound – muted olive
  { x:-16, z: 17, color:0x97c056, w:0.4 },     // South valleys
];

function territoryColor(x, z){
  let minD = Infinity, secD = Infinity, best = 0, next = 0;
  for(let i = 0; i < TERRITORY_ZONES.length; i++){
    const tz = TERRITORY_ZONES[i];
    const d = Math.hypot(x - tz.x, z - tz.z) / tz.w;
    if(d < minD){ secD = minD; next = best; minD = d; best = i; }
    else if(d < secD){ secD = d; next = i; }
  }
  const col = new THREE.Color(TERRITORY_ZONES[best].color);
  // subtle noise texture within territory
  const n = Math.sin(x*0.8)*Math.cos(z*0.7)*0.025;
  col.r += n; col.g += n; col.b += n;
  // neighbouring countries bleed into one another along their border
  const gap = secD - minD;
  if(gap < 3.0) col.lerp(new THREE.Color(TERRITORY_ZONES[next].color), (1 - gap / 3.0) * 0.5);
  return col;
}

// What the builders after this one read from it.
return {
  _akas, _bijuu, _softTex,
  get activeQualityProfile() { return activeQualityProfile; },
  applySceneQuality, BIJUU, get bloomEnabled() { return bloomEnabled; },
  camera, canvas, coarsePointer, get composer() { return composer; },
  controls, getSceneQualityTier, hemiLight, labelRenderer, labelsRoot,
  leafBurst, moon, moonHalo, passiveMotionEnabled, playShunshin,
  qualityPolicy, reducedMotion, renderer, scene, SKY_DAY, SKY_MOON_DIR,
  SKY_NGT, skyDome, skyMat, sun, territoryColor, tickBijuu, tickLore,
  tickLore2, trailHiddenPoint, water, waterMat,
  get webglContextLost() { return webglContextLost; },
};
}
