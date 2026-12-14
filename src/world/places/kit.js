/* What the small localities are built from: the villages' own batches, plus the
   houses, towers, gates and trees they all share. Every place is drawn around
   its own origin, with y = 0 on its ground. */
import * as THREE from 'three';
import { rng, craft, group, drum, cone, dome, tiledDome, crag, paintedGround, speckle, picture, lamps, haze, ropeBridge, sealTexture } from '../villages/kit.js';
import { canvasTexture } from '../konoha/paint.js';
import { ground } from '../environment/ground.js';

export { rng, craft, group, drum, cone, dome, tiledDome, crag, paintedGround, speckle, picture, lamps, haze, ropeBridge, sealTexture, canvasTexture };

// A group standing on the ground at a point of the world.
export function place(parent, name, x, z, y = ground.heightAt(x, z)) {
  const home = group(parent, name);
  home.position.set(x, y, z);
  return home;
}

// A batch of pieces for `home`; no ink lines on the lite tier.
export const batchFor = (home, name, ink = true) => craft(home, name, { lite: !ink || ground.lite });

/* ---------- walls and roofs ---------- */
export function walls(w, h, d, bay = 0.34) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.attributes.uv;
  [d, d, w, w, w, w].forEach((span, face) => {
    for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(span / bay)), uv.getY(i) * Math.max(1, Math.round(h / bay)));
  });
  return geometry;
}

// Two slopes and the two triangles that close them; the ridge runs along x.
function gable(w, d, rise) {
  const x = w / 2, z = d / 2;
  const A = [-x, 0, z], B = [x, 0, z], C = [x, rise, 0], D = [-x, rise, 0], E = [-x, 0, -z], F = [x, 0, -z];
  const along = w / 0.2, up = Math.hypot(z, rise) / 0.18;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...D, ...F, ...E, ...D, ...F, ...D, ...C], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, along, 0, along, up, 0, 0, along, up, 0, up, 0, 0, along, 0, along, up, 0, 0, along, up, 0, up], 2));
  geometry.computeVertexNormals();
  return geometry;
}
function gableEnds(w, d, rise) {
  const x = w / 2, z = d / 2;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-x, 0, -z, -x, 0, z, -x, rise, 0, x, 0, z, x, 0, -z, x, rise, 0], 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A square roof coming to a point, `w` by `d` at its eaves.
export const hip = (w, d, rise) => cone(Math.SQRT1_2, rise, 4).rotateY(Math.PI / 4).scale(w, 1, d);

export function house(batch, x, y, z, { w = 0.7, d = 0.55, h = 0.5, wall = 0xf0dfb4, roof = 0xb0583a, trim = 0x7a5236, ry = 0, rise = 0.3, sheet = 'bay' } = {}) {
  const front = (offset) => [x + Math.sin(ry) * offset, z + Math.cos(ry) * offset];
  batch.add(sheet, walls(w, h, d), wall, x, y + h / 2, z, ry);
  batch.add('flat', gableEnds(w, d, rise), wall, x, y + h, z, ry);
  batch.add('tile', gable(w * 1.16, d * 1.34, rise * 1.22), roof, x, y + h - rise * 0.2, z, ry);
  batch.add('flat', new THREE.BoxGeometry(w * 1.18, 0.05, 0.07), trim, x, y + h + rise * 1.03, z, ry);
  const [dx, dz] = front(d / 2 + 0.01);
  batch.add('flat', new THREE.BoxGeometry(Math.min(0.18, w * 0.3), h * 0.55, 0.03), trim, dx, y + h * 0.28, dz, ry);
}

// One storey under a square roof; `snow` whitens the top of it.
export function tier(batch, x, y, z, { w, d = w, h, rise, wall, roof, trim = 0x7a5236, snow = false, sheet = 'bay' }) {
  batch.add(sheet, walls(w, h, d), wall, x, y + h / 2, z);
  batch.add('flat', new THREE.BoxGeometry(w * 1.34, 0.07, d * 1.34), trim, x, y + h + 0.02, z);
  batch.add('tile', hip(w * 1.42, d * 1.42, rise), roof, x, y + h + 0.05 + rise / 2, z);
  if (snow) batch.add('flat', hip(w * 0.8, d * 0.8, rise * 0.58), 0xf4f9ff, x, y + h + 0.09 + rise * 0.72, z);
}

export function pagoda(batch, x, y, z, { levels = 3, size = 1, wall = 0xf0dfb4, roof = 0xb0442f, trim = 0x7a3a28, snow = false } = {}) {
  let height = y;
  for (let level = 0; level < levels; level++) {
    const w = size * (1 - level * 0.18);
    tier(batch, x, height, z, { w, h: size * 0.5, rise: size * 0.34, wall, roof, trim, snow });
    height += size * 0.68;
  }
  batch.add('flat', new THREE.CylinderGeometry(size * 0.03, size * 0.05, size * 0.55, 6), 0xe0b947, x, height + size * 0.3, z);
  batch.add('flat', new THREE.SphereGeometry(size * 0.08, 8, 6), 0xe0b947, x, height + size * 0.6, z);
}

export function torii(batch, x, y, z, scale = 1, ry = 0, color = 0xd0452f) {
  const side = (offset) => [x + Math.cos(ry) * offset, z - Math.sin(ry) * offset];
  for (const s of [-1, 1]) {
    const [px, pz] = side(s * 0.5 * scale);
    batch.add('flat', new THREE.CylinderGeometry(0.06 * scale, 0.075 * scale, 1.15 * scale, 8), color, px, y + 0.575 * scale, pz);
  }
  batch.add('flat', new THREE.BoxGeometry(1.28 * scale, 0.1 * scale, 0.1 * scale), color, x, y + 0.92 * scale, z, ry);
  batch.add('flat', new THREE.BoxGeometry(1.5 * scale, 0.12 * scale, 0.18 * scale), 0x4a3430, x, y + 1.18 * scale, z, ry);
}

export function beam(batch, from, to, radius, color) {
  const a = new THREE.Vector3(...from), delta = new THREE.Vector3(...to).sub(a);
  const geometry = new THREE.CylinderGeometry(radius, radius, delta.length(), 6);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize()));
  batch.add('flat', geometry, color, a.x + delta.x / 2, a.y + delta.y / 2, a.z + delta.z / 2);
}

/* ---------- plants and stones ---------- */
export function tree(batch, x, y, z, size = 1, [shade, leaf, light] = [0x3d7a46, 0x5aa244, 0x8cc84e]) {
  batch.add('flat', new THREE.CylinderGeometry(0.06 * size, 0.1 * size, 0.6 * size, 6), 0x7a5236, x, y + 0.3 * size, z);
  [[0, 0.78, 0, 0.36, leaf], [-0.26, 0.62, 0.08, 0.24, shade], [0.27, 0.66, 0.04, 0.25, leaf], [0.04, 1.08, -0.04, 0.24, light]]
    .forEach(([dx, dy, dz, r, color]) => batch.add('flat', new THREE.IcosahedronGeometry(r * size, 1), color, x + dx * size, y + dy * size, z + dz * size));
}

export function pine(batch, x, y, z, size = 1, { color = 0x3f8452, snow = false } = {}) {
  batch.add('flat', new THREE.CylinderGeometry(0.05 * size, 0.08 * size, 0.4 * size, 6), 0x6a4630, x, y + 0.2 * size, z);
  [[0.45, 0.4, 0.6], [0.75, 0.32, 0.52], [1.02, 0.23, 0.46]].forEach(([at, r, h]) => {
    batch.add('flat', new THREE.ConeGeometry(r * size, h * size, 9), color, x, y + at * size, z);
    if (snow) batch.add('flat', new THREE.ConeGeometry(r * 0.5 * size, h * 0.5 * size, 9), 0xf4f9ff, x, y + (at + h * 0.27) * size, z);
  });
}

export function stone(batch, x, y, z, size, color) {
  batch.add('flat', new THREE.DodecahedronGeometry(size, 0), color, x, y + size * 0.5, z, x * 7, z * 5);
}

/* ---------- a stone serpent along a path, head at its end ---------- */
export function serpent(home, batch, points, { radius = 0.24, color = 0xb7a5b8, belly = 0xe4d8c4, eye = 0xffd23f } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = 48, around = 8;
  const body = new THREE.TubeGeometry(curve, steps, radius, around);
  const at = body.attributes.position, center = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, center);
    const girth = 0.2 + 0.8 * Math.min(1, (i / steps) * 2.2);   // the tail thins out
    for (let j = 0; j <= around; j++) {
      const k = i * (around + 1) + j;
      v.fromBufferAttribute(at, k).sub(center).multiplyScalar(girth).add(center);
      at.setXYZ(k, v.x, v.y, v.z);
    }
  }
  body.computeVertexNormals();
  batch.add('flat', body, color);
  for (let i = 4; i < steps - 2; i += 3) {
    curve.getPointAt(i / steps, center);
    batch.add('flat', new THREE.ConeGeometry(radius * 0.3, radius * 0.55, 4), belly, center.x, center.y + radius * (0.35 + Math.min(0.65, i / steps)), center.z);
  }
  const head = curve.getPointAt(1), ahead = curve.getTangentAt(1);
  const ry = Math.atan2(ahead.x, ahead.z);
  const front = (f, side, up) => [head.x + Math.sin(ry) * f + Math.cos(ry) * side, head.y + up, head.z + Math.cos(ry) * f - Math.sin(ry) * side];
  const skull = new THREE.IcosahedronGeometry(radius * 1.5, 1).scale(1, 0.72, 1.45);
  batch.add('flat', skull, color, ...front(radius * 0.9, 0, 0.02), ry);
  batch.add('flat', new THREE.BoxGeometry(radius * 1.7, radius * 0.18, radius * 1.5), belly, ...front(radius * 1.9, 0, -radius * 0.55), ry);
  for (const side of [-1, 1]) batch.add('flat', new THREE.ConeGeometry(radius * 0.16, radius * 0.6, 5), 0xfaf6ea, ...front(radius * 2.5, side * radius * 0.55, -radius * 0.55), ry, Math.PI);
  lamps(home, [-1, 1].map((side) => front(radius * 2.05, side * radius * 0.85, radius * 0.42)), eye, 'Stone serpent eyes', radius * 0.24);
}

/* ---------- cloth with a character on it ---------- */
export const banner = (character, cloth, ink = '#f8efd6') => canvasTexture(128, 256, (g) => {
  g.fillStyle = cloth; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = ink; g.lineWidth = 7; g.strokeRect(9, 9, 110, 238);
  // Three characters or more are drawn smaller, so none runs off the cloth.
  const step = Math.min(100, 216 / [...character].length);
  g.fillStyle = ink; g.font = `700 ${Math.round(Math.min(84, step - 6))}px "Yu Mincho","MS Mincho",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...character].forEach((one, i, all) => g.fillText(one, 64, 128 + (i - (all.length - 1) / 2) * step));
}, { repeat: false });
