/* The scenery between the villages, drawn like their backgrounds: faceted
   mountains with their snow, boulders, cumulus clouds, and the painted version
   of whatever material the older scenery was made with. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, smooth, painted } from '../konoha/paint.js';

/* ---------- mountains ---------- */
export const ROCK = {
  stone: { foot: 0x8cab5c, rock: 0xb39a7a, light: 0xdbc49c, shade: 0x877060 },
  forest: { foot: 0x4f8c48, rock: 0x69a650, light: 0x9cc862, shade: 0x3d7448 },
  desert: { foot: 0xe0b46c, rock: 0xcc9058, light: 0xf0c688, shade: 0x9a603c },
  volcanic: { foot: 0x8a7a6a, rock: 0x7a5c5c, light: 0xa37a70, shade: 0x523f48 },
  snow: { foot: 0xa8c4da, rock: 0x8fabc8, light: 0xc2d8ea, shade: 0x6a82a6, snow: 0xf6fbff, line: 0.42 },
  iron: { foot: 0x8a93a4, rock: 0x777c94, light: 0x9fa4b8, shade: 0x555a72, snow: 0xf8fbff, line: 0.48 },
};

function coloured(position, color) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/* Ridges run from the foot to the summit; `crown` above zero leaves the top cut
   off, as wide as that share of the foot. */
export function mountain(x, base, z, { radius, height, seed, palette, sides = 14, levels = 7, crown = 0 }) {
  const P = Object.fromEntries(['foot', 'rock', 'light', 'shade', 'snow'].map((key) => [key, new THREE.Color(palette[key] ?? palette.light)]));
  const point = (i, j) => {
    const k = i % sides, t = j / levels;
    const a = (k / sides) * Math.PI * 2 + seed;
    const ridge = 0.68 + fbm(k * 1.9 + seed * 5.3, seed * 2.7) * 0.64;
    const reach = radius * (crown + (1 - crown) * (1 - t) ** 1.2) * ridge * (0.85 + fbm(k * 2.3 + seed, j * 1.9) * 0.3);
    const lift = j > 0 && j < levels ? (fbm(k * 3.1 + seed, j * 2.3) - 0.5) * (height / levels) * 0.9 : 0;
    if (j === levels && !crown) return [x, base + height, z];
    return [x + Math.cos(a) * reach, base + height * t + lift, z + Math.sin(a) * reach];
  };
  const position = [], color = [], mix = new THREE.Color();
  const face = (a, b, c, flat) => {
    const y = (a[1] + b[1] + c[1]) / 3, t = (y - base) / height;
    const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
    mix.copy(P.rock).lerp(P.light, smooth(0.46, 0.6, fbm(seed, y * 1.7)))
      .lerp(P.shade, smooth(0.5, 0.66, fbm(cx * 1.3 + seed, cz * 1.3 + y * 0.4)) * 0.75);
    if (t < 0.16 + fbm(cx * 2, cz * 2) * 0.16) mix.copy(P.foot);
    if (palette.snow && t > palette.line + (fbm(cx * 2.6 + seed, cz * 2.6) - 0.5) * 0.34) mix.copy(P.snow);
    if (flat) mix.copy(palette.snow ? P.snow : P.light);
    for (const p of [a, b, c]) { position.push(...p); color.push(mix.r, mix.g, mix.b); }
  };
  for (let i = 0; i < sides; i++) {
    for (let j = 0; j < levels; j++) {
      const a = point(i, j), b = point(i, j + 1), c = point(i + 1, j + 1), d = point(i + 1, j);
      face(a, b, c); face(a, c, d);
    }
    if (crown) face([x, base + height * 1.02, z], point(i + 1, levels), point(i, levels), true);
  }
  return coloured(position, color);
}

// A lump of rock, flat-faceted, lighter on top.
export function boulder(x, y, z, size, seed, palette) {
  const source = new THREE.IcosahedronGeometry(size, 1);
  const at = source.attributes.position;
  const rock = new THREE.Color(palette.rock), light = new THREE.Color(palette.light), shade = new THREE.Color(palette.shade);
  const position = [], color = [], v = new THREE.Vector3(), mix = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    const bump = 0.72 + fbm(v.x * 3.1 + seed, (v.y + v.z) * 3.1) * 0.62;
    v.multiplyScalar(bump);
    mix.copy(shade).lerp(rock, smooth(-0.5, 0.05, v.y / size)).lerp(light, smooth(0.2, 0.62, v.y / size));
    position.push(x + v.x, y + v.y * 0.82, z + v.z);
    color.push(mix.r, mix.g, mix.b);
  }
  return coloured(position, color);
}

/* One mesh for a set of pieces already coloured vertex by vertex. */
let rockMaterial = null;
export function rocks(parent, list, name) {
  if (!list.length) return null;
  rockMaterial ||= painted({ brush: 0.16, scale: 1.8, boost: 1.34, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(mergeGeometries(list, false), rockMaterial);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/* ---------- cumulus: round puffs on a flat, shaded base ---------- */
const PUFFS = [[0, 0.3, 0, 1], [-1.15, 0.05, 0.15, 0.72], [1.2, 0.08, -0.1, 0.78], [-0.45, 0.62, -0.2, 0.7], [0.6, 0.55, 0.2, 0.66], [-2.0, -0.05, 0, 0.45], [2.1, -0.05, 0.1, 0.48], [0.15, 0, 0.7, 0.62]];

export function cumulusGeometry(seed) {
  const position = [], normal = [], color = [];
  const low = new THREE.Color(0xa9bfe8), mid = new THREE.Color(0xe6eefc), high = new THREE.Color(0xffffff);
  const v = new THREE.Vector3(), n = new THREE.Vector3(), mix = new THREE.Color();
  PUFFS.forEach(([x, y, z, radius], index) => {
    const size = radius * (0.82 + fbm(seed + index * 2.1, seed) * 0.4);
    const source = new THREE.IcosahedronGeometry(size, 2);
    const at = source.attributes.position;
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i);
      n.copy(v).normalize();
      v.set(v.x + x, Math.max(-0.22, v.y + y), v.z + z);
      position.push(v.x, v.y, v.z);
      normal.push(n.x, n.y, n.z);
      mix.copy(low).lerp(mid, smooth(-0.2, 0.16, v.y)).lerp(high, smooth(0.45, 0.62, v.y));
      color.push(mix.r, mix.g, mix.b);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  return geometry;
}

/* ---------- the painted version of the older materials ---------- */
const repainted = new Map();
const hsl = {};

// A painted background has no near-black in it: the darkest metals and rocks
// are lifted towards a slate they can still be shaded from.
const DARKEST = 0.4;
function lifted(color) {
  color.getHSL(hsl, THREE.SRGBColorSpace);
  if (hsl.l >= DARKEST) return color.clone();
  return new THREE.Color().setHSL(hsl.s < 0.2 ? 0.62 : hsl.h, Math.max(hsl.s, 0.17), DARKEST - (DARKEST - hsl.l) * 0.4, THREE.SRGBColorSpace);
}

/* Replaces the lit PBR materials under `roots` with painted ones of the same
   colour. Transparent ones are left alone: they are the effects, and some of
   them are animated through the material they were made with. */
export function repaint(roots) {
  for (const root of roots) {
    root.traverse((object) => {
      const old = object.material;
      if (!object.isMesh || Array.isArray(old) || !old?.isMeshStandardMaterial || old.transparent) return;
      const key = [old.color.getHex(), old.emissive.getHex(), old.emissiveIntensity, old.side, old.vertexColors, old.flatShading,
        old.map?.uuid || '', old.polygonOffset].join('|');
      if (!repainted.has(key)) {
        const material = painted({ color: lifted(old.color), map: old.map, vertexColors: old.vertexColors, side: old.side, brush: 0.12, boost: 1.34 });
        material.emissive.copy(old.emissive);
        material.emissiveIntensity = old.emissiveIntensity;
        material.flatShading = old.flatShading;
        material.polygonOffset = old.polygonOffset;
        material.polygonOffsetFactor = old.polygonOffsetFactor;
        material.polygonOffsetUnits = old.polygonOffsetUnits;
        material.name = old.name || 'Painted scenery';
        repainted.set(key, material);
      }
      object.material = repainted.get(key);
    });
  }
}
