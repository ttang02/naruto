/* The painted look of the villages: the noise, the material, the merged geometry and
   the canvas textures they are drawn with. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.13, y * 2.13) * 0.3 + noise(x * 4.7, y * 4.7) * 0.15;
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* ---------- the painted material: soft cel bands, cool shadows, warm light ---------- */
let ramp = null, strokes = null;

function toonRamp() {
  if (ramp) return ramp;
  const steps = [92, 94, 100, 150, 196, 208, 250, 255];
  ramp = new THREE.DataTexture(new Uint8Array(steps.flatMap((v) => [v, v, v, 255])), steps.length, 1);
  ramp.minFilter = ramp.magFilter = THREE.LinearFilter;
  ramp.needsUpdate = true;
  return ramp;
}

// Brush strokes: smooth noise on a repeating sheet, 32 cells wide.
function brushStrokes() {
  if (strokes) return strokes;
  const size = 128, data = new Uint8Array(size * size * 4);
  const grid = Array.from({ length: 32 * 32 }, rng(3));
  const cellAt = (x, y) => grid[((y + 32) % 32) * 32 + ((x + 32) % 32)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = x / 4, gy = y / 4, ix = Math.floor(gx), iy = Math.floor(gy);
      const fx = gx - ix, fy = gy - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const low = cellAt(ix, iy) + (cellAt(ix + 1, iy) - cellAt(ix, iy)) * u;
      const high = cellAt(ix, iy + 1) + (cellAt(ix + 1, iy + 1) - cellAt(ix, iy + 1)) * u;
      data.set([Math.round((low + (high - low) * v) * 255), 0, 0, 255], (y * size + x) * 4);
    }
  }
  strokes = new THREE.DataTexture(data, size, size);
  strokes.wrapS = strokes.wrapT = THREE.RepeatWrapping;
  strokes.magFilter = THREE.LinearFilter;
  strokes.minFilter = THREE.LinearMipmapLinearFilter;
  strokes.generateMipmaps = true;
  strokes.needsUpdate = true;
  return strokes;
}

export function painted({ map = null, color = 0xffffff, vertexColors = true, brush = 0.16, scale = 2.6, boost = 1.3, side = THREE.FrontSide, transparent = false } = {}) {
  const material = new THREE.MeshToonMaterial({ color, map, vertexColors, gradientMap: toonRamp(), side, transparent });
  material.toneMapped = false;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBrush = { value: brush };
    shader.uniforms.uScale = { value: scale };
    shader.uniforms.uBoost = { value: boost };
    shader.uniforms.uStrokes = { value: brushStrokes() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaint;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 paintAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          paintAt = instanceMatrix * paintAt;
        #endif
        vPaint = (modelMatrix * paintAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPaint;
        uniform float uBrush, uScale, uBoost;
        uniform sampler2D uStrokes;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 at = (vPaint.xz + vPaint.y*vec2(0.62, 0.78)) * uScale / 32.0;
        float stroke = texture2D(uStrokes, at).r*0.65 + texture2D(uStrokes, at*3.7).r*0.35;
        diffuseColor.rgb *= 1.0 + (stroke-0.5)*2.0*uBrush;`)
      .replace('#include <opaque_fragment>', `
        float lit = dot(outgoingLight, vec3(0.333)) / max(dot(diffuseColor.rgb, vec3(0.333)), 0.001);
        vec3 tint = mix(vec3(0.84,0.90,1.14), vec3(1.03,1.01,0.96), smoothstep(0.30, 0.62, lit));
        outgoingLight *= tint * uBoost;
        #include <opaque_fragment>`);
  };
  // One program for every setting: the settings travel as uniforms.
  material.customProgramCacheKey = () => 'painted';
  return material;
}

/* ---------- geometry helpers: everything ends up merged, a few draw calls ---------- */
export function tint(geometry, color) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(color);
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

export function put(geometry, x, y, z, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  return geometry.applyMatrix4(m);
}

/* One mesh for a list of coloured pieces, with its outlines in brown ink when
   `lines` is above zero. */
export function bake(parent, list, material, name, { lines = 0, cast = true } = {}) {
  if (!list.length) return null;
  const geometry = mergeGeometries(list, false);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  if (lines) {
    const ink = new THREE.LineBasicMaterial({ color: 0x4a2c1e, transparent: true, opacity: lines });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 28), ink);
    edges.name = `${name} ink`;
    parent.add(edges);
  }
  return mesh;
}

/* ---------- painted textures ---------- */
export function canvasTexture(width, height, draw, { repeat = true, anisotropy = 8 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

const SERIF = '"Yu Mincho","MS Mincho",serif';

// A single character in a ringed disc: the 火 on the tower, the 忍 on the gate.
export function sealTexture(character, ring) {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = '#f6ecd0'; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
    if (ring) { g.strokeStyle = '#7a1f16'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#a5261a'; g.font = `700 164px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(character, 128, 138);
  }, { repeat: false });
}

// Ichiraku's curtain.
export const norenTexture = () => canvasTexture(512, 128, (g) => {
  g.fillStyle = '#f7f0dc'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#a5261a'; g.font = `700 84px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('一楽ラーメン', 256, 68);
  g.strokeStyle = '#c9b894'; g.lineWidth = 5;
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * 85, 96); g.lineTo(i * 85, 128); g.stroke(); }
}, { repeat: false });

// One leaf of the great gate, with its character.
export const doorTexture = (character) => canvasTexture(256, 400, (g) => {
  g.fillStyle = '#4f8a5a'; g.fillRect(0, 0, 256, 400);
  g.strokeStyle = '#2f5a3c'; g.lineWidth = 5;
  for (let x = 32; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 400); g.stroke(); }
  g.fillStyle = '#8a5a34'; for (const y of [24, 356]) g.fillRect(0, y, 256, 22);
  g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(128, 200, 92, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7a1f16'; g.font = `700 140px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(character, 128, 208);
}, { repeat: false });

// One window bay of one storey. White plaster, so the vertex colour tints it.
export const facadeTexture = () => canvasTexture(128, 128, (g) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#d9cdb6'; g.fillRect(0, 118, 128, 10);          // storey ledge
  g.fillStyle = '#6a4632'; g.fillRect(34, 30, 60, 70);           // frame
  const glass = g.createLinearGradient(40, 36, 90, 94);
  glass.addColorStop(0, '#7fa9b8'); glass.addColorStop(0.5, '#3c5a6e'); glass.addColorStop(1, '#2d4254');
  g.fillStyle = glass; g.fillRect(40, 36, 48, 58);
  g.fillStyle = '#6a4632'; g.fillRect(62, 36, 4, 58); g.fillRect(40, 62, 48, 4);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(43, 40, 8, 18);
  g.fillStyle = '#b89a74'; g.fillRect(30, 100, 68, 7);           // sill
});

// Overlapping rows of rounded tiles, light enough to be tinted any colour.
export const tileTexture = () => canvasTexture(128, 128, (g) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 4; row++) {
    for (let col = -1; col < 5; col++) {
      const x = col * 32 + (row % 2) * 16, y = row * 32;
      const shade = g.createLinearGradient(x, y, x, y + 32);
      shade.addColorStop(0, '#9a9a9a'); shade.addColorStop(0.35, '#ffffff'); shade.addColorStop(1, '#cfcfcf');
      g.fillStyle = shade;
      g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 30, y); g.lineTo(x + 30, y + 20);
      g.quadraticCurveTo(x + 16, y + 36, x + 2, y + 20); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(70,45,35,.55)'; g.lineWidth = 2.5; g.stroke();
    }
  }
});

export const stoneTexture = () => canvasTexture(256, 128, (g) => {
  const r = rng(91);
  g.fillStyle = '#d8ccb0'; g.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 5; row++) {
    for (let x = (row % 2) * -20; x < 256;) {
      const w = 30 + r() * 30;
      g.fillStyle = `hsl(${36 + r() * 12} ${18 + r() * 14}% ${66 + r() * 14}%)`;
      g.fillRect(x + 2, row * 26 + 2, w - 3, 22);
      g.fillStyle = 'rgba(255,250,235,.45)'; g.fillRect(x + 3, row * 26 + 3, w - 6, 4);
      x += w;
    }
  }
});

export function signTexture(boards) {
  return canvasTexture(boards.length * 96, 256, (g) => {
    boards.forEach(([text, back, front], i) => {
      const x = i * 96;
      g.fillStyle = back; g.fillRect(x, 0, 96, 256);
      g.strokeStyle = '#3b2418'; g.lineWidth = 8; g.strokeRect(x + 6, 6, 84, 244);
      g.fillStyle = front; g.textAlign = 'center'; g.textBaseline = 'middle';
      const letters = [...text];
      const size = Math.min(64, 210 / letters.length);
      g.font = `700 ${size}px ${SERIF}`;
      letters.forEach((letter, k) => g.fillText(letter, x + 48, 128 + (k - (letters.length - 1) / 2) * size * 1.08));
    });
  }, { repeat: false });
}
