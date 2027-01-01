/* The nine tailed beasts, drawn for the atlas.

   Each one is an original creature in the look of the villages: flat colour in
   three steps of light, an ink line round the big shapes, glowing eyes and a
   few lit marks. The number of tails is the number of the beast, from the
   single curled tail of the first to the nine of the last, so that the count
   can be read off the silhouette from across the map.

   A creature faces +z, stands on y = 0 at its feet and is about 1.3 tall. The
   parts that never move are welded into one mesh per material (and one for the
   ink line); the tails stay apart, listed in `userData.tails`, because the
   render loop swings them. `userData.mats` lists the materials that glow, which
   it pulses. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const INK = 0x151319;
const UP = new THREE.Vector3(0, 1, 0);
const _matrix = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

let _ramp = null;
/* Light in four flat steps: the cel-shaded look of the rest of the atlas. */
function ramp() {
  if (!_ramp) {
    _ramp = new THREE.DataTexture(new Uint8Array([84, 148, 206, 255]), 4, 1, THREE.RedFormat);
    _ramp.minFilter = _ramp.magFilter = THREE.NearestFilter;
    _ramp.needsUpdate = true;
  }
  return _ramp;
}

const vec = (p) => new THREE.Vector3(p[0], p[1], p[2]);

function transform(geometry, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const scale = typeof s === 'number' ? [s, s, s] : s;
  _quat.setFromEuler(_euler.set(r[0], r[1], r[2]));
  geometry.applyMatrix4(_matrix.compose(vec(p), _quat, vec(scale)));
  return geometry;
}

/* The same shape pushed out along its own normals: the ink line, drawn from
   the back so that only the rim shows. */
function inked(geometry, width) {
  const copy = geometry.clone();
  const pos = copy.attributes.position, normal = copy.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) + normal.getX(i) * width, pos.getY(i) + normal.getY(i) * width, pos.getZ(i) + normal.getZ(i) * width);
  }
  return copy;
}

/* A tube that narrows (and can swell) along a curve, closed by a round tip:
   tails, necks, horns, limbs. `paint(t)` colours it along its length. */
function taperTube(points, r0, r1, { bulge = 0, radial = 8, seg = 14, paint = null } = {}) {
  const path = new THREE.CatmullRomCurve3(points.map(vec));
  const geometry = new THREE.TubeGeometry(path, seg, 1, radial, false);
  const pos = geometry.attributes.position, ring = radial + 1;
  const colors = paint ? new Float32Array(pos.count * 3) : null;
  const color = new THREE.Color();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = path.getPointAt(t);
    let r = r0 + (r1 - r0) * t + bulge * Math.sin(Math.PI * t);
    if (t > 0.86) { const u = (t - 0.86) / 0.14; r *= Math.sqrt(Math.max(0, 1 - u * u)); }
    if (paint) color.set(paint(t));
    for (let j = 0; j < ring; j++) {
      const k = i * ring + j;
      pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * r, c.y + (pos.getY(k) - c.y) * r, c.z + (pos.getZ(k) - c.z) * r);
      if (colors) colors.set([color.r, color.g, color.b], k * 3);
    }
  }
  if (colors) geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/* A cone from one point to another: a horn, a spike, a flame, an ear. */
function spike(base, tip, r, seg = 6) {
  const a = vec(base), b = vec(tip), dir = b.clone().sub(a);
  const length = dir.length();
  const geometry = new THREE.ConeGeometry(r, length, seg);
  _quat.setFromUnitVectors(UP, dir.normalize());
  geometry.applyMatrix4(_matrix.compose(a.clone().add(b).multiplyScalar(0.5), _quat, new THREE.Vector3(1, 1, 1)));
  return geometry;
}

const sphere = (r, ws = 14, hs = 10) => new THREE.SphereGeometry(r, ws, hs);

class Parts {
  constructor(shift = 0, exact = []) {
    this.shift = shift;
    this.exact = new Set(exact);
    this.byMaterial = new Map();
    this.ink = [];
    this.materials = new Map();
    this.glowing = [];
    this.tails = [];
    this.group = new THREE.Group();
  }

  /* The creature's own palette: every saturated, mid-tone colour is turned round
     the colour wheel by the same angle. Pale colours (bone, cream) and the dark
     inks stay as they are, so a horn is still a horn. */
  tint(hex) {
    if (!this.shift || this.exact.has(hex)) return hex;
    const c = new THREE.Color(hex), hsl = {};
    c.getHSL(hsl);
    if (hsl.s < 0.2 || hsl.l < 0.14 || hsl.l > 0.8) return hex;
    return c.setHSL((hsl.h + this.shift / 360) % 1, hsl.s, hsl.l).getHex();
  }

  col(hex) { return new THREE.Color(this.tint(hex)); }

  /* One material per colour and kind, shared by everything of the beast. */
  m(hex, { glow = false, alpha = 1, vertex = false } = {}) {
    hex = this.tint(hex);
    const key = `${hex}|${glow}|${alpha}|${vertex}`;
    if (!this.materials.has(key)) {
      const material = new THREE.MeshToonMaterial({
        color: vertex ? 0xffffff : hex,
        gradientMap: ramp(),
        vertexColors: vertex,
        emissive: vertex ? 0x000000 : hex,
        emissiveIntensity: glow ? 0.6 : 0.12,
        transparent: alpha < 1,
        opacity: alpha,
        depthWrite: alpha >= 1,
      });
      this.materials.set(key, material);
      if (glow) this.glowing.push(material);
    }
    return this.materials.get(key);
  }

  add(geometry, material, { p, r, s, ink = true, w = 0.014 } = {}) {
    transform(geometry, p, r, s);
    if (!this.byMaterial.has(material)) this.byMaterial.set(material, []);
    this.byMaterial.get(material).push(geometry);
    if (ink && material.opacity >= 1) this.ink.push(inked(geometry, w));
    return geometry;
  }

  /* Mirrored pairs: the callback gets +1 for one side and -1 for the other. */
  pair(fn) { fn(1); fn(-1); }

  /* A limb: a tapered tube, rounded at its root. */
  limb(points, r0, r1, material, opts = {}) {
    this.add(taperTube(points, r0, r1, { radial: 8, seg: 8, ...opts }), material, { w: 0.012 });
    this.add(sphere(r0, 10, 8), material, { p: points[0], w: 0.012 });
  }

  /* A tail: it keeps its own origin at its root so that it can be swung. */
  tail(base, points, r0, r1, material, { bulge = 0, paint = null, rot = [0, 0, 0], extra = null } = {}) {
    const geometry = taperTube(points, r0, r1, { bulge, radial: 8, seg: 16, paint });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(base[0], base[1], base[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = true;
    const line = new THREE.Mesh(inked(geometry, 0.014), this.inkMaterial());
    mesh.add(line);
    if (extra) extra(mesh);
    this.group.add(mesh);
    this.tails.push({ mesh, ry: rot[1], rz: rot[2] });
    return mesh;
  }

  inkMaterial() {
    if (!this._inkMaterial) this._inkMaterial = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, toneMapped: false });
    return this._inkMaterial;
  }

  /* Two angry eyes that glow, each with a slit and a brow. */
  eyes({ x = 0.12, y, z, w = 0.07, h = 0.042, tilt = 0.32, color = 0xff4a2e, yaw = 0.3 }) {
    const eye = this.m(color, { glow: true }), dark = this.m(INK);
    this.pair((sx) => {
      this.add(sphere(1, 12, 8), eye, { p: [sx * x, y, z], r: [0, sx * yaw, sx * tilt], s: [w, h, w * 0.4], ink: false });
      this.add(sphere(1, 8, 6), dark, { p: [sx * x, y, z + w * 0.18], r: [0, sx * yaw, sx * tilt], s: [w * 0.2, h * 0.95, w * 0.3], ink: false });
      this.add(new THREE.BoxGeometry(w * 2.3, h * 0.55, w * 0.5), dark, { p: [sx * x, y + h * 1.25, z - 0.005], r: [0, sx * yaw, sx * tilt], ink: false });
      this.add(sphere(1, 6, 4), this.m(0xffffff), { p: [sx * (x - w * 0.28), y + h * 0.3, z + w * 0.2], s: [w * 0.2, w * 0.2, w * 0.1], ink: false });
      this.add(new THREE.BoxGeometry(w * 1.7, h * 0.22, w * 0.3), dark, { p: [sx * x, y - h * 1.05, z - 0.004], r: [0, sx * yaw, sx * tilt], ink: false });
    });
  }

  /* A row of claws, pointing forward and a little down. */
  claws(p, n, gap, len, material, drop = 0.5) {
    for (let k = 0; k < n; k++) {
      const x = p[0] + (k - (n - 1) / 2) * gap;
      this.add(spike([x, p[1], p[2]], [x, p[1] - len * drop, p[2] + len], len * 0.22, 4), material, { ink: false });
    }
  }

  /* A ring round a limb, a horn or a leg. */
  band(p, r, thick, material, rot = [Math.PI / 2, 0, 0]) {
    this.add(new THREE.TorusGeometry(r, thick, 6, 14), material, { p, r: rot, ink: false });
  }

  /* Small teeth along a mouth line. */
  fangs(points, material, len = 0.06, r = 0.016) {
    for (const [x, y, z] of points) this.add(spike([x, y, z], [x, y - len, z + len * 0.2], r, 4), material, { ink: false });
  }

  build() {
    for (const [material, geometries] of this.byMaterial) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries, false), material);
      mesh.castShadow = true;
      this.group.add(mesh);
    }
    if (this.ink.length) this.group.add(new THREE.Mesh(mergeGeometries(this.ink, false), this.inkMaterial()));
    this.group.userData.tails = this.tails;
    this.group.userData.mats = this.glowing;
    return this.group;
  }
}

/* How far a tail has swung from its root, for the fans of tails. */
const fan = (count, spread) => Array.from({ length: count }, (_, i) => (count === 1 ? 0 : (i / (count - 1) - 0.5) * spread));

/* The same spread, for things that are not tails (a mane, a crest). */
const rays = fan;

/* ------------------------------------------------------------------ 9 · fox */
function fox(b, data) {
  const orange = b.m(data.c), deep = b.m(0xe05a10), cream = b.m(0xffab5c), dark = b.m(0x2a1a14);
  b.add(sphere(0.4, 18, 14), orange, { p: [0, 0.04, -0.02], s: [0.82, 0.8, 1.2] });
  b.add(sphere(0.34, 16, 12), orange, { p: [0, 0.08, -0.34], s: [0.9, 0.85, 1] });
  b.add(sphere(0.4, 14, 10), cream, { p: [0, -0.1, 0.1], s: [0.56, 0.4, 0.92], ink: false });
  for (let i = 0; i < 5; i++) b.add(spike([-0.16 + i * 0.08, 0.02, 0.38], [-0.16 + i * 0.08, -0.22, 0.46], 0.06), cream, { ink: false });
  b.limb([[0, 0.14, 0.24], [0, 0.3, 0.38], [0, 0.46, 0.48]], 0.25, 0.19, orange);
  // head: a wedge, with a long snout, cheek ruffs and tall ears
  b.add(sphere(0.25, 16, 12), orange, { p: [0, 0.48, 0.5], s: [1.04, 0.9, 1] });
  b.add(spike([0, 0.47, 0.6], [0, 0.43, 0.97], 0.14, 8), orange, { w: 0.012 });
  b.add(spike([0, 0.4, 0.6], [0, 0.4, 0.95], 0.1, 8), cream, { ink: false });
  b.add(sphere(0.042, 10, 8), dark, { p: [0, 0.44, 0.97], ink: false });
  b.pair((sx) => {
    b.add(spike([sx * 0.18, 0.42, 0.5], [sx * 0.42, 0.36, 0.36], 0.1), cream, { w: 0.01 });
    b.add(spike([sx * 0.12, 0.66, 0.46], [sx * 0.26, 1.12, 0.3], 0.13), orange);
    b.add(spike([sx * 0.135, 0.68, 0.53], [sx * 0.262, 1.1, 0.345], 0.095), dark, { ink: false });
    for (let k = 0; k < 3; k++) b.add(new THREE.BoxGeometry(0.17 - k * 0.025, 0.016, 0.02), dark, { p: [sx * (0.22 + k * 0.025), 0.43 - k * 0.04, 0.67 - k * 0.02], r: [0, sx * 0.9, sx * (-0.2 + k * 0.1)], ink: false });
    // front legs
    b.limb([[sx * 0.2, 0.02, 0.3], [sx * 0.2, -0.22, 0.36], [sx * 0.2, -0.38, 0.4]], 0.1, 0.075, orange);
    b.limb([[sx * 0.2, -0.3, 0.38], [sx * 0.2, -0.46, 0.4], [sx * 0.2, -0.56, 0.45]], 0.075, 0.07, orange);
    b.add(sphere(0.095, 10, 8), orange, { p: [sx * 0.2, -0.56, 0.47], s: [1, 0.7, 1.4] });
    // hind legs
    b.add(sphere(0.2, 12, 10), orange, { p: [sx * 0.26, -0.06, -0.38], s: [0.7, 1, 1.05] });
    b.limb([[sx * 0.26, -0.18, -0.4], [sx * 0.24, -0.4, -0.34], [sx * 0.24, -0.52, -0.22]], 0.08, 0.065, orange);
    b.add(sphere(0.095, 10, 8), orange, { p: [sx * 0.24, -0.56, -0.18], s: [1, 0.7, 1.4] });
  });
  // dark rims that run from the eyes towards the ears
  b.pair((sx) => b.add(sphere(1, 12, 8), dark, { p: [sx * 0.13, 0.56, 0.69], r: [0, sx * 0.35, sx * 0.4], s: [0.115, 0.07, 0.04], ink: false }));
  b.eyes({ x: 0.115, y: 0.55, z: 0.72, color: 0xff3b2a });
  // nine tails
  const tailMaterial = b.m(0xffffff, { vertex: true });
  const base = b.col(data.c);
  fan(9, 2.1).forEach((a, i) => {
    const s = Math.sin(a), c = Math.cos(a), len = 1.15 - Math.abs(a) * 0.1;
    b.tail([0, 0.12, -0.5], [[0, 0, 0], [s * 0.3, 0.28 * c, -0.32], [s * 0.72, 0.62 * c + 0.05, -0.52], [s * 0.98 * len, 0.98 * c * len, -0.5]], 0.15, 0.04, tailMaterial, {
      bulge: 0.09,
      paint: (t) => base.clone().lerp(b.col(0xd94f0c), t * 0.7),
      rot: [0, (i % 2 ? -1 : 1) * 0.05, 0],
    });
  });
}

/* --------------------------------------------------------------- 1 · tanuki */
function tanuki(b, data) {
  const sand = b.m(data.c), dune = b.m(0xb98a48), cream = b.m(0xf2e2b8), dark = b.m(0x3b2f2a), blue = b.m(data.m2, { glow: true });
  b.add(sphere(0.5, 20, 14), sand, { p: [0, -0.02, 0], s: [1, 0.92, 0.95] });
  b.add(sphere(0.36, 16, 12), cream, { p: [0, -0.06, 0.2], s: [1, 0.95, 0.7], ink: false });
  // the swirls of the belly and a row of dunes along the back
  for (const r of [0.13, 0.22]) b.add(new THREE.TorusGeometry(r, 0.018, 6, 24), blue, { p: [0, -0.04, 0.47 - r * 0.1], ink: false });
  for (let i = 0; i < 5; i++) b.add(spike([0, 0.4 - Math.abs(i - 2) * 0.05, -0.32 + i * 0.16], [0, 0.66 - Math.abs(i - 2) * 0.07, -0.4 + i * 0.16], 0.09, 5), dune);
  // a wide head with round ears, big dark eye rings and a grin
  b.add(sphere(0.36, 18, 12), sand, { p: [0, 0.52, 0.2], s: [1.22, 0.86, 1] });
  b.pair((sx) => {
    b.add(sphere(0.14, 12, 10), sand, { p: [sx * 0.36, 0.84, 0.1], s: [1, 1, 0.7] });
    b.add(sphere(0.08, 10, 8), dark, { p: [sx * 0.36, 0.84, 0.17], s: [1, 1, 0.5], ink: false });
    b.add(sphere(0.115, 12, 10), dark, { p: [sx * 0.17, 0.56, 0.49], s: [1.2, 1.5, 0.4], ink: false });
    b.add(sphere(0.04, 10, 8), blue, { p: [sx * 0.06, 0.74, 0.5], r: [0.5, 0, 0], s: [0.8, 1.5, 0.35], ink: false });
    // arms and legs: short and heavy
    b.limb([[sx * 0.42, 0.14, 0.12], [sx * 0.55, -0.06, 0.26], [sx * 0.56, -0.2, 0.4]], 0.13, 0.1, sand);
    b.add(sphere(0.12, 10, 8), sand, { p: [sx * 0.56, -0.22, 0.42] });
    for (let k = -1; k <= 1; k++) b.add(spike([sx * 0.56 + k * 0.045, -0.26, 0.5], [sx * 0.56 + k * 0.05, -0.31, 0.6], 0.025, 4), cream, { ink: false });
    b.limb([[sx * 0.28, -0.28, -0.02], [sx * 0.3, -0.44, 0.04]], 0.18, 0.15, sand);
    b.add(sphere(0.16, 10, 8), sand, { p: [sx * 0.3, -0.5, 0.12], s: [1, 0.6, 1.3] });
  });
  b.add(sphere(0.15, 12, 10), cream, { p: [0, 0.42, 0.55], s: [1.3, 0.9, 0.8], ink: false });
  b.add(sphere(0.045, 10, 8), dark, { p: [0, 0.48, 0.66], ink: false });
  b.add(new THREE.TorusGeometry(0.1, 0.012, 6, 14, Math.PI), dark, { p: [0, 0.4, 0.66], r: [0, 0, Math.PI], ink: false });
  b.eyes({ x: 0.17, y: 0.58, z: 0.5, color: 0xfff08a, w: 0.06, h: 0.045, tilt: 0.2 });
  // a single thick tail curled over the back
  b.tail([0, 0.02, -0.46], [[0, 0, 0], [0, 0.08, -0.26], [0.22, 0.3, -0.4], [0.34, 0.62, -0.26]], 0.17, 0.09, sand, { bulge: 0.05 });
}

/* ------------------------------------------------------------------- 2 · cat */
function cat(b, data) {
  const blue = b.m(data.c), dark = b.m(0x101820), pale = b.m(0xdcecf5), flame = b.m(0x7fe9ff, { glow: true });
  b.add(sphere(0.38, 18, 14), blue, { p: [0, 0.06, 0.02], s: [0.7, 0.66, 1.3] });
  b.add(sphere(0.3, 16, 12), blue, { p: [0, 0.08, -0.4], s: [0.82, 0.86, 0.9] });
  b.add(sphere(0.36, 14, 10), pale, { p: [0, -0.1, 0.1], s: [0.5, 0.36, 1], ink: false });
  for (let k = 0; k < 4; k++) b.add(sphere(0.1, 8, 6), dark, { p: [0, 0.3 - k * 0.012, 0.28 - k * 0.2], s: [2.2, 0.2, 0.5], ink: false });
  // head: small, with big pointed ears, a dark mask and whiskers
  b.add(sphere(0.24, 16, 12), blue, { p: [0, 0.46, 0.58], s: [1.12, 0.92, 0.95] });
  b.add(sphere(0.1, 10, 8), pale, { p: [0, 0.38, 0.8], s: [1.2, 0.8, 0.9], ink: false });
  b.add(sphere(0.034, 8, 6), dark, { p: [0, 0.42, 0.89], ink: false });
  b.pair((sx) => {
    b.add(spike([sx * 0.14, 0.62, 0.52], [sx * 0.3, 1.0, 0.44], 0.115, 4), blue);
    b.add(spike([sx * 0.145, 0.64, 0.55], [sx * 0.285, 0.95, 0.48], 0.065, 4), dark, { ink: false });
    b.add(sphere(0.075, 10, 8), dark, { p: [sx * 0.13, 0.545, 0.7], s: [1.5, 1.05, 0.35], r: [0, sx * 0.3, sx * 0.3], ink: false });
    for (let k = 0; k < 3; k++) b.add(new THREE.BoxGeometry(0.26, 0.009, 0.009), pale, { p: [sx * 0.24, 0.39 + k * 0.026, 0.8], r: [0, sx * -0.6, sx * (-0.2 + k * 0.17)], ink: false });
    // slender legs with flames about the ankles
    b.limb([[sx * 0.16, 0.06, 0.34], [sx * 0.17, -0.26, 0.38], [sx * 0.17, -0.5, 0.42]], 0.085, 0.055, blue);
    b.add(sphere(0.08, 10, 8), pale, { p: [sx * 0.17, -0.55, 0.46], s: [1, 0.7, 1.3] });
    for (let k = 0; k < 3; k++) b.add(spike([sx * (0.13 + k * 0.04), -0.43, 0.42], [sx * (0.1 + k * 0.05), -0.2 - k * 0.04, 0.4], 0.04, 5), flame, { ink: false });
    b.add(sphere(0.2, 12, 10), blue, { p: [sx * 0.24, -0.04, -0.4], s: [0.65, 1, 1] });
    b.limb([[sx * 0.24, -0.18, -0.42], [sx * 0.22, -0.4, -0.34], [sx * 0.22, -0.52, -0.2]], 0.075, 0.055, blue);
    b.add(sphere(0.08, 10, 8), pale, { p: [sx * 0.22, -0.55, -0.15], s: [1, 0.7, 1.3] });
  });
  for (let k = 0; k < 5; k++) b.add(spike([0, 0.3 - Math.abs(k - 2) * 0.03, -0.4 + k * 0.17], [0, 0.55 - Math.abs(k - 2) * 0.05, -0.46 + k * 0.17], 0.06, 5), flame, { ink: false });
  b.eyes({ x: 0.115, y: 0.545, z: 0.775, color: 0xbff4ff, w: 0.058, h: 0.036, tilt: 0.38 });
  // two long tails that end in flame
  const tailMaterial = b.m(0xffffff, { vertex: true });
  const base = b.col(data.c), tip = b.col(0x7fe9ff);
  [-1, 1].forEach((sx) => {
    b.tail([sx * 0.04, 0.14, -0.62], [[0, 0, 0], [sx * 0.18, 0.18, -0.3], [sx * 0.5, 0.5, -0.46], [sx * 0.62, 0.92, -0.28]], 0.1, 0.045, tailMaterial, {
      bulge: 0.02, paint: (t) => (t > 0.72 ? tip : (t > 0.4 && t < 0.48 ? b.col(0x0d2a5c) : base)),
      extra: (mesh) => {
        for (let k = 0; k < 3; k++) {
          const flameMesh = new THREE.Mesh(spike([0, 0, 0], [(k - 1) * 0.06, 0.26 + (k === 1 ? 0.08 : 0), 0], 0.06, 5), flame);
          flameMesh.position.set(sx * 0.62, 0.9, -0.28);
          mesh.add(flameMesh);
        }
      },
    });
  });
}

/* ---------------------------------------------------------------- 3 · turtle */
function turtle(b, data) {
  const skin = b.m(0x4fb8ae), shell = b.m(0x2a6f6a), plate = b.m(0x3a8a82), belly = b.m(0xe6d9a8), coral = b.m(0xf0866a), dark = b.m(0x1d3b3a);
  b.add(sphere(0.62, 22, 14), shell, { p: [0, 0.2, -0.06], s: [1, 0.62, 1.15] });
  b.add(sphere(0.55, 18, 12), plate, { p: [0, 0.3, -0.06], s: [0.78, 0.5, 0.92], ink: false });
  b.add(new THREE.TorusGeometry(0.62, 0.06, 8, 30), plate, { p: [0, 0.04, -0.05], r: [Math.PI / 2, 0, 0], s: [1, 1.15, 1] });
  b.add(sphere(0.5, 14, 10), belly, { p: [0, -0.06, 0.02], s: [0.95, 0.35, 1.1], ink: false });
  // spines along the ridge and out of the rim, and a bloom of coral at the back
  [[-0.5, 0.52], [-0.25, 0.6], [0, 0.63], [0.25, 0.6]].forEach(([z, y]) => b.add(spike([0, y - 0.05, z], [0, y + 0.26, z - 0.1], 0.1), coral));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    if (z > 0.65) continue;
    b.add(spike([x * 0.6, 0.12, z * 0.7 - 0.05], [x * 0.88, 0.2, z * 0.98 - 0.05], 0.065), coral);
  }
  [[0.2, 0.42, -0.45], [-0.25, 0.4, -0.5]].forEach(([x, y, z]) => {
    b.add(spike([x, y, z], [x + 0.06, y + 0.3, z - 0.04], 0.05), coral);
    b.add(spike([x + 0.03, y + 0.15, z - 0.02], [x + 0.2, y + 0.34, z - 0.08], 0.03), coral);
  });
  // neck and head
  b.limb([[0, 0.08, 0.5], [0, 0.2, 0.76], [0, 0.3, 0.9]], 0.2, 0.16, skin);
  b.add(sphere(0.27, 16, 12), skin, { p: [0, 0.32, 0.98], s: [1, 0.88, 1.08] });
  b.add(sphere(0.14, 12, 10), belly, { p: [0, 0.24, 1.2], s: [1.2, 0.7, 0.9], ink: false });
  b.add(new THREE.TorusGeometry(0.1, 0.012, 6, 14, Math.PI), dark, { p: [0, 0.2, 1.3], r: [0, 0, Math.PI], ink: false });
  [-1, 1].forEach((sx) => b.add(spike([sx * 0.13, 0.5, 0.88], [sx * 0.3, 0.7, 0.7], 0.07), coral));
  b.add(spike([0, 0.55, 0.92], [0, 0.78, 0.8], 0.07), coral);
  b.eyes({ x: 0.14, y: 0.4, z: 1.15, color: 0xffe36a, w: 0.07, h: 0.05, tilt: 0.25 });
  // flippers
  b.pair((sx) => {
    // front flippers: a shoulder, a bent arm and a broad paddle
    b.add(sphere(0.22, 12, 10), skin, { p: [sx * 0.5, 0.0, 0.4], s: [1, 0.85, 1.1] });
    b.limb([[sx * 0.5, 0.0, 0.42], [sx * 0.74, -0.17, 0.52], [sx * 0.93, -0.1, 0.8], [sx * 1.0, -0.05, 0.94]], 0.19, 0.075, skin);
    b.add(sphere(0.13, 10, 8), skin, { p: [sx * 1.02, -0.06, 0.96], s: [1.9, 0.22, 1.5], r: [0, sx * 0.5, 0] });
    b.add(sphere(0.12, 10, 8), skin, { p: [sx * 0.74, -0.15, 0.52], s: [1, 0.9, 1], ink: false });
    // hind flippers: shorter and paddle shaped too
    b.add(sphere(0.19, 12, 10), skin, { p: [sx * 0.5, 0.0, -0.5], s: [1, 0.85, 1.1] });
    b.limb([[sx * 0.5, 0.0, -0.5], [sx * 0.7, -0.13, -0.62], [sx * 0.82, -0.1, -0.8], [sx * 0.88, -0.08, -0.9]], 0.17, 0.065, skin);
    b.add(sphere(0.11, 10, 8), skin, { p: [sx * 0.9, -0.09, -0.92], s: [1.7, 0.22, 1.3], r: [0, -sx * 0.4, 0] });
  });
  // a row of rim scutes around the edge of the shell
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    if (z > 0.62) continue;
    b.add(sphere(0.1, 8, 6), plate, { p: [x * 0.66, 0.1, z * 0.76 - 0.05], r: [0, a, 0], s: [1.2, 0.34, 0.7], ink: false });
  }
  // a heavy brow over each eye and full cheeks
  b.pair((sx) => {
    b.add(sphere(0.1, 10, 8), shell, { p: [sx * 0.15, 0.47, 1.1], r: [0, 0, -sx * 0.3], s: [1.3, 0.4, 1], ink: false });
    b.add(sphere(0.12, 10, 8), skin, { p: [sx * 0.19, 0.25, 1.0], s: [0.9, 0.9, 1], ink: false });
  });
  // three short tails, each with a coral spine
  fan(3, 1.1).forEach((a) => {
    b.tail([0, 0.1, -0.72], [[0, 0, 0], [Math.sin(a) * 0.2, 0.06, -0.24], [Math.sin(a) * 0.42, 0.18, -0.44]], 0.12, 0.05, skin, {
      bulge: 0.02, extra: (mesh) => {
        const horn = new THREE.Mesh(spike([0, 0, 0], [Math.sin(a) * 0.2, 0.2, -0.1], 0.05), coral);
        horn.position.set(Math.sin(a) * 0.42, 0.18, -0.44);
        mesh.add(horn);
      },
    });
  });
}

/* ------------------------------------------------------------------- 4 · ape */
function ape(b, data) {
  const fur = b.m(data.c), deep = b.m(0x8c231b), face = b.m(0xe8b890), mane = b.m(0x5a1a18), horn = b.m(0xf1e6c8), green = b.m(data.m2), lava = b.m(0xffa030, { glow: true });
  b.add(sphere(0.46, 18, 14), fur, { p: [0, 0.08, 0], s: [0.95, 1.05, 0.8] });
  b.add(sphere(0.3, 14, 10), face, { p: [0, 0.1, 0.22], s: [0.9, 1, 0.6], ink: false });
  for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(0.03, 0.26, 0.02), lava, { p: [-0.12 + k * 0.08, 0.1 + (k % 2) * 0.04, 0.36], r: [0, 0, (k - 1.5) * 0.18], ink: false });
  // massive shoulders, long arms and green gauntlets
  b.pair((sx) => {
    b.add(sphere(0.25, 14, 10), fur, { p: [sx * 0.5, 0.36, 0] });
    b.limb([[sx * 0.52, 0.34, 0.02], [sx * 0.66, -0.05, 0.1], [sx * 0.62, -0.4, 0.3]], 0.17, 0.12, fur);
    b.add(sphere(0.17, 12, 10), green, { p: [sx * 0.62, -0.42, 0.32] });
    b.add(sphere(0.2, 12, 10), green, { p: [sx * 0.64, -0.2, 0.2], s: [0.9, 1.1, 0.9] });
    // short bent legs and wide feet
    b.add(sphere(0.23, 12, 10), fur, { p: [sx * 0.26, -0.34, 0.02] });
    b.limb([[sx * 0.27, -0.4, 0.06], [sx * 0.28, -0.58, 0.16]], 0.17, 0.13, fur);
    b.add(sphere(0.16, 10, 8), deep, { p: [sx * 0.28, -0.64, 0.3], s: [1.1, 0.6, 1.6] });
    // curved horns and small round ears
    b.limb([[sx * 0.14, 0.94, 0.14], [sx * 0.3, 1.02, 0.1], [sx * 0.4, 1.24, 0.06]], 0.07, 0.03, horn, { radial: 6 });
    b.add(sphere(0.07, 8, 6), face, { p: [sx * 0.28, 0.72, 0.1], s: [0.6, 1, 1], ink: false });
  });
  // head with a heavy brow, a tan face and a lava mane
  b.add(sphere(0.3, 16, 12), fur, { p: [0, 0.72, 0.14] });
  b.add(sphere(0.2, 12, 10), face, { p: [0, 0.64, 0.33], s: [1.1, 0.95, 0.6], ink: false });
  b.add(sphere(0.12, 10, 8), face, { p: [0, 0.56, 0.45], s: [1.2, 0.8, 0.8], ink: false });
  b.add(sphere(0.16, 10, 8), deep, { p: [0, 0.76, 0.34], s: [1.45, 0.32, 0.55], ink: false });
  b.add(new THREE.TorusGeometry(0.07, 0.012, 6, 12, Math.PI), mane, { p: [0, 0.5, 0.55], r: [0, 0, Math.PI], ink: false });
  rays(7, 2.2).forEach((a, i) => b.add(spike([Math.sin(a) * 0.2, 0.9 + Math.cos(a) * 0.1, 0.0], [Math.sin(a) * 0.46, 1.1 + Math.cos(a) * 0.3, -0.12], 0.07), i % 2 ? mane : lava));
  b.eyes({ x: 0.1, y: 0.7, z: 0.4, color: 0xffd23a, tilt: 0.42 });
  // four heavy tails tipped with fire
  const tailMaterial = b.m(0xffffff, { vertex: true });
  const base = b.col(data.c), tip = b.col(0xffa030);
  fan(4, 1.5).forEach((a) => {
    const s = Math.sin(a);
    b.tail([0, -0.1, -0.38], [[0, 0, 0], [s * 0.2, 0.08, -0.3], [s * 0.5, 0.3, -0.52], [s * 0.7, 0.62, -0.5]], 0.15, 0.05, tailMaterial, { bulge: 0.03, paint: (t) => (t > 0.76 ? tip : (t > 0.45 && t < 0.55 ? b.col(0x6a1a14) : base)) });
  });
}

/* ------------------------------------------------------------------- 5 · horse */
function horse(b, data) {
  const white = b.m(data.c), shade = b.m(0xbfc4c8), red = b.m(data.m2), horn = b.m(0xf3ead2), dark = b.m(0x2a2630);
  b.add(sphere(0.38, 18, 14), white, { p: [0, 0.02, -0.02], s: [0.7, 0.7, 1.3] });
  b.add(sphere(0.3, 14, 10), white, { p: [0, 0.14, 0.34], s: [0.8, 1, 0.8] });
  b.add(sphere(0.26, 14, 10), white, { p: [0, 0.0, 0.5], s: [0.95, 1, 0.8] });
  b.add(sphere(0.3, 14, 10), white, { p: [0, 0.06, -0.34], s: [0.82, 0.92, 0.9] });
  b.add(sphere(0.3, 14, 10), shade, { p: [0, -0.12, 0.06], s: [0.55, 0.35, 1.2], ink: false });
  for (let k = 0; k < 3; k++) b.pair((sx) => b.add(sphere(0.1, 8, 6), red, { p: [sx * 0.24, 0.12 - k * 0.015, 0.24 - k * 0.22], r: [0, 0, sx * 0.4], s: [0.35, 1.5, 0.7], ink: false }));
  // a long neck and a horse's head with a single swept horn
  b.limb([[0, 0.1, 0.4], [0, 0.34, 0.66], [0, 0.52, 0.92]], 0.22, 0.15, white);
  for (let i = 0; i < 5; i++) b.add(spike([0, 0.22 + i * 0.07, 0.42 + i * 0.12 - 0.12], [0, 0.34 + i * 0.07, 0.26 + i * 0.12 - 0.12], 0.06), red);
  b.add(sphere(0.2, 16, 12), white, { p: [0, 0.66, 1.1], r: [0.85, 0, 0], s: [0.78, 0.95, 1.5] });
  b.add(sphere(0.12, 12, 10), shade, { p: [0, 0.44, 1.34], r: [0.85, 0, 0], s: [0.9, 0.85, 1.05], ink: false });
  b.pair((sx) => {
    b.add(sphere(0.024, 8, 6), dark, { p: [sx * 0.045, 0.41, 1.44], ink: false });
    b.add(spike([sx * 0.09, 0.82, 1.02], [sx * 0.15, 1.12, 0.88], 0.065, 4), white);
    // front legs with a shoulder, a knee and a fetlock, ending in red hooves
    b.add(sphere(0.16, 12, 10), white, { p: [sx * 0.17, 0.0, 0.34], s: [0.8, 1.1, 1] });
    b.limb([[sx * 0.17, -0.04, 0.34], [sx * 0.17, -0.2, 0.4], [sx * 0.17, -0.31, 0.38]], 0.11, 0.065, white);
    b.add(sphere(0.07, 10, 8), white, { p: [sx * 0.17, -0.31, 0.4], ink: false });
    b.limb([[sx * 0.17, -0.31, 0.39], [sx * 0.16, -0.46, 0.4], [sx * 0.16, -0.54, 0.41]], 0.058, 0.042, white);
    b.add(sphere(0.052, 8, 6), white, { p: [sx * 0.16, -0.54, 0.41], ink: false });
    b.add(new THREE.CylinderGeometry(0.056, 0.078, 0.11, 8), red, { p: [sx * 0.16, -0.61, 0.42] });
    // hind legs: a strong thigh, the knee forward and the hock bent back
    b.add(sphere(0.2, 12, 10), white, { p: [sx * 0.2, -0.02, -0.4], s: [0.72, 1.1, 1.1] });
    b.limb([[sx * 0.2, -0.1, -0.4], [sx * 0.21, -0.3, -0.3], [sx * 0.2, -0.4, -0.5], [sx * 0.2, -0.54, -0.44]], 0.12, 0.045, white);
    b.add(sphere(0.062, 10, 8), white, { p: [sx * 0.2, -0.4, -0.5], ink: false });
    b.add(sphere(0.052, 8, 6), white, { p: [sx * 0.2, -0.54, -0.44], ink: false });
    b.add(new THREE.CylinderGeometry(0.056, 0.078, 0.11, 8), red, { p: [sx * 0.2, -0.61, -0.44] });
  });
  b.add(spike([0, 0.8, 1.12], [0, 1.3, 1.46], 0.065, 8), horn);
  b.add(new THREE.TorusGeometry(0.065, 0.014, 6, 12), red, { p: [0, 0.88, 1.18], r: [Math.PI / 2 - 0.7, 0, 0], ink: false });
  // the fin of a dolphin on the back
  b.add(spike([0, 0.32, -0.08], [0, 0.82, -0.52], 0.2, 4), white, { s: [0.22, 1, 1] });
  b.add(spike([0, 0.34, -0.12], [0, 0.7, -0.44], 0.12, 4), red, { s: [0.26, 1, 1], ink: false });
  b.eyes({ x: 0.115, y: 0.7, z: 1.17, color: 0xff6a4a, w: 0.05, h: 0.034, tilt: 0.3, yaw: 0.6 });
  // five long tails that end in flukes
  const tailMaterial = b.m(0xffffff, { vertex: true });
  const base = b.col(data.c), tip = b.col(data.m2);
  fan(5, 1.4).forEach((a) => {
    const s = Math.sin(a);
    b.tail([0, 0.2, -0.52], [[0, 0, 0], [s * 0.24, 0.12, -0.3], [s * 0.5, 0.36, -0.56], [s * 0.68, 0.74, -0.62]], 0.09, 0.035, tailMaterial, {
      paint: (t) => (t > 0.8 ? tip : base),
      extra: (mesh) => {
        const fluke = new THREE.Mesh(sphere(0.1, 10, 8), red);
        fluke.scale.set(0.35, 1.6, 0.9); fluke.position.set(s * 0.68, 0.78, -0.62); fluke.rotation.z = -s * 0.5;
        mesh.add(fluke);
      },
    });
  });
}

/* -------------------------------------------------------------------- 6 · slug */
function slug(b, data) {
  const body = b.m(data.c), deep = b.m(0x6f4fb0), foot = b.m(0xeadcff), acid = b.m(0xa4ff6a, { glow: true }), bubble = b.m(0xd6c4ff, { alpha: 0.36 });
  b.add(taperTube([[0, -0.1, -0.78], [0, -0.02, -0.2], [0, 0.14, 0.34], [0, 0.34, 0.74]], 0.17, 0.2, { bulge: 0.14, radial: 12, seg: 20 }), body, { w: 0.016 });
  b.add(sphere(0.2, 12, 10), body, { p: [0, -0.1, -0.78] });
  b.add(sphere(0.34, 16, 10), foot, { p: [0, -0.22, -0.02], s: [0.95, 0.26, 2.3], ink: false });
  b.add(sphere(0.3, 16, 12), body, { p: [0, 0.4, 0.76], s: [1, 0.95, 1.05] });
  for (let k = 0; k < 4; k++) b.pair((sx) => b.add(sphere(0.07, 8, 6), deep, { p: [sx * 0.17, 0.2 + k * 0.03 - 0.03 * Math.abs(k - 1), -0.5 + k * 0.28], s: [1, 0.5, 1.3], ink: false }));
  b.add(new THREE.TorusGeometry(0.1, 0.014, 6, 14, Math.PI), deep, { p: [0, 0.3, 1.04], r: [0, 0, Math.PI], ink: false });
  // two feelers with lit tips
  b.pair((sx) => {
    b.limb([[sx * 0.1, 0.62, 0.8], [sx * 0.16, 0.8, 0.86], [sx * 0.2, 0.96, 0.92]], 0.05, 0.03, body, { radial: 6 });
    b.add(sphere(0.045, 8, 6), acid, { p: [sx * 0.2, 0.98, 0.93], ink: false });
  });
  b.eyes({ x: 0.13, y: 0.46, z: 1.0, color: 0xfff4a8, w: 0.07, h: 0.05, tilt: 0.26 });
  // six tails like thick dripping tendrils
  const tailMaterial = b.m(0xffffff, { vertex: true });
  const base = b.col(data.c), tip = b.col(0xa4ff6a);
  fan(6, 2.2).forEach((a) => {
    const s = Math.sin(a);
    b.tail([0, 0.02, -0.82], [[0, 0, 0], [s * 0.26, 0.12, -0.3], [s * 0.52, 0.34, -0.5], [s * 0.7, 0.6, -0.56]], 0.13, 0.05, tailMaterial, {
      bulge: 0.03, paint: (t) => (t > 0.84 ? tip : (t > 0.5 && t < 0.6 ? b.col(0x3a2a7a) : base)),
      extra: (mesh) => {
        const drop = new THREE.Mesh(sphere(0.06, 8, 6), acid);
        drop.position.set(s * 0.7, 0.6, -0.56);
        mesh.add(drop);
      },
    });
  });
  [[0.5, 0.7, 0.2, 0.09], [-0.55, 0.9, 0.1, 0.07], [0.35, 1.0, -0.5, 0.06], [-0.4, 0.6, -0.4, 0.08], [0.6, 0.35, -0.6, 0.06], [0, 1.05, 0.5, 0.06]]
    .forEach(([x, y, z, r]) => b.add(sphere(r, 10, 8), bubble, { p: [x, y, z], ink: false }));
}

/* ----------------------------------------------------------------- 7 · beetle */
function beetle(b, data) {
  const shell = b.m(0x3d9a4a), deep = b.m(0x1f5c33), head = b.m(0x5ca46c), leg = b.m(0x3f8a4e), amber = b.m(0xd8c65a), horn = b.m(0xf1e6c8), glow = b.m(0xffef7a, { glow: true }), wing = b.m(0xbff0e0, { alpha: 0.42 });
  b.add(sphere(0.3, 16, 12), deep, { p: [0, 0.12, 0.2] });
  b.add(sphere(0.32, 16, 12), amber, { p: [0, 0.0, -0.42], s: [0.85, 0.8, 1.3] });
  for (let k = 0; k < 3; k++) b.add(new THREE.TorusGeometry(0.2 - k * 0.025, 0.014, 6, 18), deep, { p: [0, 0.0, -0.3 - k * 0.2], r: [0, 0, 0], s: [1, 0.95, 1], ink: false });
  // wing cases over the back, a line down the middle
  b.pair((sx) => {
    b.add(sphere(0.4, 16, 12), shell, { p: [sx * 0.2, 0.3, -0.14], r: [0, 0, sx * -0.1], s: [0.55, 0.5, 1.25] });
    // six slender legs
    [[0.28, 0.3], [0.08, 0.34], [-0.15, 0.3]].forEach(([z, out], k) => {
      b.limb([[sx * 0.14, -0.02, z], [sx * (0.14 + out), -0.12, z + 0.05 * (k - 1)], [sx * (0.1 + out * 1.3), -0.44, z + 0.12 * (k - 1)]], 0.045, 0.028, leg, { radial: 6 });
    });
    // great translucent wings
    b.add(sphere(0.5, 14, 6), wing, { p: [sx * 0.62, 0.52, -0.18], r: [0, sx * 0.3, sx * 0.3], s: [1.3, 0.05, 0.5], ink: false });
    b.add(sphere(0.4, 14, 6), wing, { p: [sx * 0.55, 0.46, -0.5], r: [0, sx * 0.5, sx * 0.25], s: [1.2, 0.05, 0.4], ink: false });
    // mandibles and big compound eyes
    b.add(spike([sx * 0.07, 0.06, 0.7], [sx * 0.03, 0.02, 0.98], 0.04, 5), horn, { ink: false });
    b.add(sphere(0.1, 12, 10), glow, { p: [sx * 0.14, 0.2, 0.62], ink: false });
    b.limb([[sx * 0.06, 0.28, 0.62], [sx * 0.16, 0.5, 0.74], [sx * 0.26, 0.66, 0.86]], 0.025, 0.012, head, { radial: 5 });
  });
  b.add(sphere(0.24, 14, 10), head, { p: [0, 0.14, 0.58], s: [1, 0.9, 1] });
  b.limb([[0, 0.3, 0.6], [0, 0.56, 0.78], [0, 0.66, 1.0]], 0.07, 0.03, horn, { radial: 6 });
  b.add(spike([0, 0.62, 0.9], [0, 0.82, 0.96], 0.03, 5), horn, { ink: false });
  // seven filaments from the tail, each ending in a lit bead
  const tailMaterial = b.m(0xffffff, { vertex: true });
  const base = b.col(data.c), tip = b.col(0xd0ff6a);
  fan(7, 1.7).forEach((a) => {
    const s = Math.sin(a);
    b.tail([0, -0.04, -0.78], [[0, 0, 0], [s * 0.2, -0.04, -0.24], [s * 0.44, -0.1, -0.5], [s * 0.64, -0.2, -0.72]], 0.055, 0.02, tailMaterial, {
      paint: (t) => (t > 0.8 ? tip : base),
      extra: (mesh) => {
        const bead = new THREE.Mesh(sphere(0.04, 8, 6), glow);
        bead.position.set(s * 0.64, -0.2, -0.72);
        mesh.add(bead);
      },
    });
  });
}

/* ------------------------------------------------------------------- 8 · ox */
function ox(b, data) {
  const hide = b.m(data.c), deep = b.m(0x4a2260), pale = b.m(0xc9a0dd), horn = b.m(0xf1e6c8), hoof = b.m(0x241830);
  b.add(sphere(0.45, 18, 14), hide, { p: [0, 0.04, 0.0], s: [0.88, 0.85, 1.15] });
  b.add(sphere(0.3, 14, 10), hide, { p: [0, 0.34, 0.16], s: [1.05, 0.9, 1] });
  b.add(sphere(0.4, 14, 10), pale, { p: [0, -0.16, 0.1], s: [0.6, 0.36, 1], ink: false });
  b.add(sphere(0.3, 14, 10), hide, { p: [0, 0.0, -0.32], s: [1, 0.9, 0.9] });
  // broad head, ringed snout, ears and great sweeping horns
  b.add(sphere(0.3, 16, 12), hide, { p: [0, 0.36, 0.66], s: [1.1, 0.96, 1.08] });
  b.add(sphere(0.2, 14, 10), pale, { p: [0, 0.26, 0.9], s: [1.25, 0.8, 0.95], ink: false });
  b.add(new THREE.TorusGeometry(0.1, 0.012, 6, 14, Math.PI), deep, { p: [0, 0.2, 1.0], r: [0, 0, Math.PI], ink: false });
  b.pair((sx) => {
    b.add(sphere(0.026, 8, 6), deep, { p: [sx * 0.07, 0.27, 1.07], ink: false });
    b.add(sphere(0.11, 10, 8), hide, { p: [sx * 0.34, 0.5, 0.56], s: [1.2, 0.5, 0.8], r: [0, 0, sx * -0.3] });
    b.limb([[sx * 0.2, 0.56, 0.62], [sx * 0.46, 0.62, 0.62], [sx * 0.64, 0.82, 0.68], [sx * 0.58, 1.12, 0.82]], 0.075, 0.025, horn);
    // heavy legs with dark hooves
    b.limb([[sx * 0.26, 0.0, 0.36], [sx * 0.26, -0.28, 0.4], [sx * 0.26, -0.5, 0.42]], 0.12, 0.085, hide);
    b.add(new THREE.CylinderGeometry(0.085, 0.1, 0.1, 8), hoof, { p: [sx * 0.26, -0.56, 0.42] });
    b.add(sphere(0.2, 12, 10), hide, { p: [sx * 0.28, -0.04, -0.36], s: [0.75, 1.05, 1] });
    b.limb([[sx * 0.28, -0.2, -0.36], [sx * 0.27, -0.4, -0.3], [sx * 0.26, -0.5, -0.28]], 0.1, 0.08, hide);
    b.add(new THREE.CylinderGeometry(0.085, 0.1, 0.1, 8), hoof, { p: [sx * 0.26, -0.56, -0.28] });
  });
  b.eyes({ x: 0.14, y: 0.45, z: 0.9, color: 0xff7a3a, w: 0.065, h: 0.04, tilt: 0.4, yaw: 0.4 });
  // eight tentacles behind, curling out
  const tailMaterial = b.m(0xffffff, { vertex: true });
  const base = b.col(data.c), tip = b.col(0xd9a7e8);
  fan(8, 2.6).forEach((a, i) => {
    const s = Math.sin(a), lift = (i % 2) * 0.16;
    b.tail([0, 0.02 + lift * 0.4, -0.5], [[0, 0, 0], [s * 0.3, 0.06 + lift, -0.3], [s * 0.66, 0.0 + lift, -0.58], [s * 0.88, 0.2 + lift, -0.82], [s * 0.74, 0.38 + lift, -0.9]], 0.14, 0.04, tailMaterial, {
      bulge: 0.02, paint: (t) => (t > 0.8 ? tip : ((t * 7) % 1 < 0.22 ? b.col(0x4f2468) : base)), seg: 22,
    });
  });
}

const CREATURES = [tanuki, cat, turtle, ape, horse, slug, beetle, ox, fox];

/* What makes each one read from close up: toes and claws, teeth, fur tufts,
   plates, bands and markings. These sit on top of the bases above and reuse
   their materials (a material is made once per colour and kind). */
const horn = 0xf1e6c8;

function tanukiDetail(b, data) {
  const sand = b.m(data.c), dune = b.m(0xb98a48), cream = b.m(0xf2e2b8), dark = b.m(0x3b2f2a), blue = b.m(data.m2, { glow: true }), bone = b.m(horn);
  b.pair((sx) => {
    b.add(spike([sx * 0.4, 0.5, 0.3], [sx * 0.64, 0.42, 0.34], 0.07, 5), cream, { w: 0.01 });
    b.add(spike([sx * 0.38, 0.42, 0.3], [sx * 0.6, 0.3, 0.36], 0.06, 5), cream, { w: 0.01 });
    b.claws([sx * 0.3, -0.56, 0.3], 3, 0.065, 0.1, bone);
    b.claws([sx * 0.56, -0.28, 0.52], 3, 0.05, 0.09, bone);
    b.band([sx * 0.55, -0.1, 0.3], 0.12, 0.018, dune, [Math.PI / 2 - 0.5, 0, sx * 0.6]);
    for (let k = 0; k < 3; k++) b.add(sphere(0.045, 8, 6), dune, { p: [sx * (0.2 + k * 0.12), 0.2 - k * 0.08, -0.42 - k * 0.03], s: [1, 0.7, 0.5], ink: false });
  });
  for (let k = 0; k < 5; k++) b.add(sphere(0.035, 8, 6), dune, { p: [-0.2 + k * 0.1, 0.62 - Math.abs(k - 2) * 0.03, 0.38], s: [1, 1.4, 0.4], ink: false });
  b.add(new THREE.TorusGeometry(0.22, 0.014, 6, 20), blue, { p: [0, 0.36, 0.36], r: [0.4, 0, 0], s: [1.2, 0.7, 1], ink: false });
  b.fangs([[-0.06, 0.37, 0.64], [0.06, 0.37, 0.64]], bone, 0.05, 0.014);
  const tail = b.tails[0].mesh;
  for (const t of [0.35, 0.6]) {
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.08, -0.26], [0.22, 0.3, -0.4], [0.34, 0.62, -0.26]].map(vec));
    const c = curve.getPointAt(t), d = curve.getTangentAt(t);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17 - 0.08 * t + 0.02, 0.022, 6, 14), dune);
    ring.position.copy(c); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    tail.add(ring);
  }
}

function catDetail(b, data) {
  const blue = b.m(data.c), dark = b.m(0x101820), pale = b.m(0xdcecf5), flame = b.m(0x7fe9ff, { glow: true }), bone = b.m(horn);
  for (let k = -1; k <= 1; k++) b.add(new THREE.BoxGeometry(0.016, 0.09, 0.01), dark, { p: [k * 0.04, 0.66, 0.66], r: [-0.7, 0, 0], ink: false });
  b.fangs([[-0.035, 0.36, 0.86], [0.035, 0.36, 0.86]], bone, 0.06, 0.012);
  b.pair((sx) => {
    b.claws([sx * 0.17, -0.58, 0.55], 3, 0.04, 0.085, bone);
    for (const y of [-0.04, -0.2]) b.band([sx * 0.165, y, 0.37], 0.07, 0.016, dark);
    b.band([sx * 0.22, -0.28, -0.36], 0.065, 0.016, dark);
    b.add(spike([sx * 0.22, 0.6, 0.5], [sx * 0.34, 0.72, 0.44], 0.04, 4), pale, { ink: false });
    b.add(spike([sx * 0.2, 0.18, 0.45], [sx * 0.3, 0.1, 0.55], 0.05, 4), pale, { ink: false });
    b.add(spike([sx * 0.1, 0.4, 0.82], [sx * 0.16, 0.34, 0.9], 0.02, 4), pale, { ink: false });
    for (let k = 0; k < 2; k++) b.add(spike([sx * 0.2, -0.34 - k * 0.04, -0.3], [sx * 0.3, -0.26 - k * 0.04, -0.4], 0.04, 4), flame, { ink: false });
  });
  for (let k = 0; k < 3; k++) b.add(new THREE.TorusGeometry(0.07, 0.012, 6, 12), flame, { p: [0, 0.14 - k * 0.02, 0.2 - k * 0.2], r: [0, Math.PI / 2, 0], s: [1.3, 1.3, 1], ink: false });
}

function turtleDetail(b, data) {
  const skin = b.m(0x4fb8ae), plate = b.m(0x56b7a6), coral = b.m(0xf0866a), dark = b.m(0x1d3b3a), spot = b.m(0x2f8a82), bone = b.m(horn);
  for (const z of [-0.4, -0.04, 0.3]) for (const x of [-0.3, 0, 0.3]) {
    const k = 1 - (x / 0.62) ** 2 - ((z + 0.06) / 0.713) ** 2;
    if (k < 0.18) continue;
    const y = 0.2 + 0.384 * Math.sqrt(k);
    b.add(sphere(0.13, 10, 6), plate, { p: [x, y - 0.012, z], r: [0.4 * z / 0.7, 0, -0.5 * x / 0.62], s: [1.05, 0.28, 1.05], ink: false });
  }
  b.pair((sx) => {
    b.claws([sx * 1.0, -0.06, 1.0], 3, 0.06, 0.1, bone, 0.2);
    b.claws([sx * 0.88, -0.1, -0.9], 3, 0.06, 0.09, bone, 0.2);
    for (let k = 0; k < 3; k++) b.add(sphere(0.04, 8, 6), spot, { p: [sx * (0.62 + k * 0.12), 0.04, 0.5 + k * 0.1], s: [1, 0.5, 1], ink: false });
    b.add(spike([sx * 0.04, 0.2, 1.3], [sx * 0.04, 0.12, 1.31], 0.02, 4), bone, { ink: false });
    b.add(spike([sx * 0.2, 0.1, 0.6], [sx * 0.3, 0.02, 0.72], 0.06, 4), coral, { ink: false });
  });
  b.add(new THREE.TorusGeometry(0.18, 0.02, 6, 18, Math.PI), dark, { p: [0, 0.42, 1.02], r: [0.2, 0, 0], ink: false });
  for (let k = 0; k < 3; k++) b.add(sphere(0.045, 8, 6), spot, { p: [(k - 1) * 0.1, 0.52 - Math.abs(k - 1) * 0.03, 0.9], s: [1, 0.6, 1], ink: false });
}

function apeDetail(b, data) {
  const fur = b.m(data.c), deep = b.m(0x8c231b), green = b.m(data.m2), lava = b.m(0xffa030, { glow: true }), bone = b.m(horn), mane = b.m(0x5a1a18);
  b.pair((sx) => {
    for (let k = -1; k <= 1; k++) b.add(spike([sx * 0.64 + k * 0.07, -0.1, 0.2], [sx * 0.66 + k * 0.08, 0.04, 0.22], 0.04, 5), green);
    b.claws([sx * 0.62, -0.5, 0.46], 3, 0.07, 0.11, bone);
    b.claws([sx * 0.28, -0.7, 0.44], 3, 0.07, 0.1, bone, 0.3);
    b.add(spike([sx * 0.27, -0.4, 0.2], [sx * 0.34, -0.36, 0.34], 0.06, 5), bone);
    for (let k = 0; k < 3; k++) b.add(new THREE.BoxGeometry(0.02, 0.16, 0.02), lava, { p: [sx * (0.5 + k * 0.05), 0.4 - k * 0.1, 0.16 + k * 0.03], r: [0.4, 0, sx * (0.5 - k * 0.3)], ink: false });
    b.add(spike([sx * 0.05, 0.5, 0.56], [sx * 0.06, 0.6, 0.58], 0.018, 4), bone, { ink: false });
    for (let k = 0; k < 3; k++) b.add(spike([sx * (0.62 + k * 0.03), 0.04 - k * 0.1, -0.02], [sx * (0.78 + k * 0.03), -0.04 - k * 0.1, -0.14], 0.05, 4), mane, { ink: false });
    b.band([sx * 0.64, -0.3, 0.26], 0.15, 0.022, deep, [Math.PI / 2 - 0.3, 0, sx * 0.2]);
  });
  for (let k = 0; k < 6; k++) b.add(spike([-0.26 + k * 0.104, 0.3 + (k % 2) * 0.04, 0.3], [-0.26 + k * 0.104, 0.18 + (k % 2) * 0.04, 0.34], 0.03, 4), deep, { ink: false });
  for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(0.014, 0.12, 0.014), lava, { p: [-0.14 + k * 0.095, 0.08, 0.37], r: [0, 0, (k - 1.5) * 0.12], ink: false });
}

function horseDetail(b, data) {
  const white = b.m(data.c), shade = b.m(0xbfc4c8), red = b.m(data.m2), bone = b.m(horn);
  b.pair((sx) => {
    b.band([sx * 0.16, -0.5, 0.41], 0.055, 0.014, red);
    b.band([sx * 0.2, -0.49, -0.44], 0.05, 0.014, red);
    b.band([sx * 0.17, -0.22, 0.4], 0.09, 0.012, shade);
    for (let k = 0; k < 3; k++) {
      b.add(spike([sx * (0.15 + k * 0.012), -0.54, 0.35], [sx * (0.15 + k * 0.02), -0.66, 0.26 - k * 0.02], 0.045, 4), white, { ink: false });
      b.add(spike([sx * (0.19 + k * 0.012), -0.54, -0.5], [sx * (0.19 + k * 0.02), -0.66, -0.58 - k * 0.02], 0.045, 4), white, { ink: false });
    }
    b.add(spike([sx * 0.12, 0.84, 1.0], [sx * 0.14, 0.98, 0.96], 0.04, 4), red, { ink: false });
    for (let k = 0; k < 3; k++) b.add(sphere(0.05, 8, 6), shade, { p: [sx * (0.17 + k * 0.01), 0.36 + k * 0.1, 0.62 + k * 0.1], s: [0.5, 1.2, 1], ink: false });
  });
  b.fangs([[-0.04, 0.4, 1.4], [0.04, 0.4, 1.4]], bone, 0.04, 0.012);
  for (let k = 0; k < 4; k++) b.add(sphere(0.05, 8, 6), red, { p: [0, 0.36 + k * 0.1, 0.4 + k * 0.1], s: [0.5, 0.8, 1], ink: false });
  b.add(spike([0, 0.98, 1.06], [0, 1.1, 0.98], 0.04, 4), red);
}

function slugDetail(b, data) {
  const body = b.m(data.c), deep = b.m(0x6f4fb0), foot = b.m(0xeadcff), bone = b.m(horn), acid = b.m(0xa4ff6a, { glow: true });
  const at = (z) => {
    const t = (z + 0.78) / 1.52;
    const y = t < 0.39 ? -0.1 + (0.08 / 0.39) * t * 1.0 * 0.78 / 0.78 : -0.02 + (0.16 / 0.22) * (t - 0.39) * 0.5;
    return { t, y: -0.1 + 0.44 * t + 0.04 * Math.sin(Math.PI * t), r: 0.17 + 0.03 * t + 0.14 * Math.sin(Math.PI * t) };
  };
  for (let z = -0.6; z <= 0.5; z += 0.185) {
    const { y, r } = at(z), h = 0.1 + 0.05 * Math.sin((z + 0.6) * 4);
    b.add(spike([0, y + r - 0.04, z + 0.02], [0, y + r + h, z - 0.06], 0.04, 5), deep);
  }
  b.pair((sx) => {
    for (let k = 0; k < 4; k++) {
      const { y, r } = at(-0.4 + k * 0.28);
      b.add(sphere(0.05, 8, 6), foot, { p: [sx * (r - 0.02), y + 0.02, -0.4 + k * 0.28], s: [0.6, 0.9, 1.2], ink: false });
    }
    b.add(sphere(0.035, 8, 6), acid, { p: [sx * 0.16, 0.86, 0.9], ink: false });
  });
  b.fangs([[-0.05, 0.28, 1.04], [0.05, 0.28, 1.04], [0, 0.27, 1.05]], bone, 0.04, 0.012);
  b.add(new THREE.TorusGeometry(0.13, 0.014, 6, 14, Math.PI), foot, { p: [0, 0.2, 0.62], r: [0, Math.PI / 2, 0], ink: false });
}

function beetleDetail(b, data) {
  const shell = b.m(0x3d9a4a), deep = b.m(0x1f5c33), head = b.m(0x2c5a3e), amber = b.m(0xd8c65a), horn1 = b.m(horn), glow = b.m(0xffef7a, { glow: true }), dark = b.m(INK);
  b.pair((sx) => {
    for (const z of [-0.42, -0.12, 0.18]) {
      const k = 1 - (0.12 / 0.22) ** 2 - ((z + 0.14) / 0.5) ** 2;
      if (k < 0.1) continue;
      b.add(sphere(0.055, 8, 6), amber, { p: [sx * (0.2 + 0.04), 0.3 + 0.2 * Math.sqrt(k) + 0.005, z], s: [1, 0.35, 1.3], ink: false });
    }
    for (const [z, out] of [[0.28, 0.3], [0.08, 0.34], [-0.15, 0.3]]) {
      b.add(sphere(0.04, 8, 6), deep, { p: [sx * (0.14 + out), -0.12, z], ink: false });
      b.add(spike([sx * (0.1 + out * 1.3), -0.42, z], [sx * (0.1 + out * 1.3 + 0.04), -0.5, z + 0.04], 0.02, 4), horn1, { ink: false });
      b.add(spike([sx * (0.14 + out * 0.5), -0.1, z], [sx * (0.14 + out * 0.5 + 0.06), -0.02, z - 0.02], 0.016, 4), horn1, { ink: false });
    }
    for (let k = 0; k < 4; k++) b.add(sphere(0.012, 5, 4), dark, { p: [sx * (0.13 + (k % 2) * 0.03), 0.2 + Math.floor(k / 2) * 0.03, 0.7], ink: false });
    b.add(spike([sx * 0.1, 0.08, 0.84], [sx * 0.07, 0.04, 0.94], 0.025, 4), horn1, { ink: false });
    b.add(spike([sx * 0.16, 0.34, 0.5], [sx * 0.22, 0.42, 0.46], 0.04, 4), horn1, { ink: false });
  });
  b.add(sphere(0.13, 12, 10), amber, { p: [0, 0.1, 0.8], s: [1.25, 0.6, 0.55], ink: false });
  b.add(new THREE.TorusGeometry(0.07, 0.012, 6, 14, Math.PI), dark, { p: [0, 0.05, 0.85], r: [0, 0, Math.PI], ink: false });
  b.pair((sx) => {
    b.add(new THREE.TorusGeometry(0.104, 0.014, 6, 18), dark, { p: [sx * 0.14, 0.2, 0.655], r: [0, sx * 0.2, 0], ink: false });
    for (const z of [-0.3, -0.04, 0.2]) b.add(new THREE.BoxGeometry(0.1, 0.012, 0.025), glow, { p: [sx * 0.2, 0.3 + 0.2 * Math.sqrt(Math.max(0, 1 - ((z + 0.14) / 0.5) ** 2)) + 0.006, z], ink: false });
  });
  b.add(sphere(0.06, 8, 6), glow, { p: [0, 0.3, 0.8], s: [1, 0.7, 0.6], ink: false });
}

function oxDetail(b, data) {
  const hide = b.m(data.c), deep = b.m(0x4a2260), pale = b.m(0xc9a0dd), bone = b.m(horn), hoof = b.m(0x241830);
  const curve = (sx) => new THREE.CatmullRomCurve3([[sx * 0.2, 0.56, 0.62], [sx * 0.46, 0.62, 0.62], [sx * 0.64, 0.82, 0.68], [sx * 0.58, 1.12, 0.82]].map(vec));
  b.pair((sx) => {
    const c = curve(sx);
    for (const t of [0.3, 0.5, 0.7]) {
      const q = c.getPointAt(t), d = c.getTangentAt(t);
      const ring = new THREE.TorusGeometry(0.075 - 0.05 * t + 0.008, 0.012, 6, 12);
      ring.applyMatrix4(_matrix.compose(q, _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d), new THREE.Vector3(1, 1, 1)));
      b.add(ring, deep, { ink: false });
    }
    b.add(spike([sx * 0.09, 0.22, 0.96], [sx * 0.1, 0.34, 0.98], 0.025, 4), bone, { ink: false });
    b.add(spike([sx * 0.2, 0.62, 0.6], [sx * 0.26, 0.76, 0.54], 0.05, 4), deep);
    b.band([sx * 0.26, -0.46, 0.42], 0.09, 0.016, deep);
    b.band([sx * 0.26, -0.46, -0.28], 0.09, 0.016, deep);
    for (let k = 0; k < 3; k++) b.add(spike([sx * (0.22 + k * 0.03), -0.5, 0.5 - k * 0.02], [sx * (0.26 + k * 0.03), -0.6, 0.56 - k * 0.02], 0.04, 4), hide, { ink: false });
  });
  for (let k = 0; k < 5; k++) b.add(spike([(k - 2) * 0.09, 0.14 - Math.abs(k - 2) * 0.02, 0.58], [(k - 2) * 0.1, 0.0 - Math.abs(k - 2) * 0.02, 0.64], 0.04, 4), pale, { ink: false });
  for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(0.2 - k * 0.02, 0.014, 0.014), deep, { p: [0, 0.52 - k * 0.01, 0.0 + k * 0.12 - 0.1], r: [0, 0, 0], ink: false });
  b.add(spike([0, 0.62, 0.72], [0, 0.78, 0.7], 0.05, 4), deep);
  for (let k = 0; k < 3; k++) b.add(new THREE.BoxGeometry(0.014, 0.1, 0.014), deep, { p: [(k - 1) * 0.05, 0.62, 0.8], r: [0.5, 0, 0], ink: false });
}

function foxDetail(b, data) {
  const orange = b.m(data.c), cream = b.m(0xffab5c), dark = b.m(0x2a1a14), bone = b.m(horn), deep = b.m(0xe05a10);
  b.pair((sx) => {
    b.claws([sx * 0.2, -0.6, 0.56], 3, 0.04, 0.08, bone);
    b.claws([sx * 0.24, -0.6, -0.1], 3, 0.04, 0.07, bone);
    b.add(spike([sx * 0.16, 0.36, 0.52], [sx * 0.36, 0.24, 0.46], 0.08, 5), cream, { w: 0.01 });
    b.add(spike([sx * 0.12, 0.32, 0.56], [sx * 0.26, 0.18, 0.54], 0.06, 5), cream, { w: 0.01 });
    b.add(new THREE.BoxGeometry(0.012, 0.16, 0.012), dark, { p: [sx * 0.15, 0.4, 0.76], r: [0, sx * 0.4, sx * 0.1], ink: false });
    b.add(spike([sx * 0.05, 0.4, 0.9], [sx * 0.05, 0.33, 0.92], 0.014, 4), bone, { ink: false });
    b.add(spike([sx * 0.2, 0.0, 0.34], [sx * 0.24, -0.12, 0.28], 0.07, 4), deep, { ink: false });
    b.add(spike([sx * 0.3, -0.04, -0.34], [sx * 0.38, -0.14, -0.4], 0.07, 4), deep, { ink: false });
    b.band([sx * 0.2, -0.34, 0.4], 0.075, 0.016, deep);
  });
  b.add(spike([0, 0.64, 0.62], [0, 0.76, 0.54], 0.03, 4), dark, { ink: false });
  for (let k = 0; k < 5; k++) b.add(spike([-0.16 + k * 0.08, 0.04, -0.4], [-0.16 + k * 0.08, 0.0, -0.5], 0.04, 4), deep, { ink: false });
}

const DETAILS = [tanukiDetail, catDetail, turtleDetail, apeDetail, horseDetail, slugDetail, beetleDetail, oxDetail, foxDetail];

/* `index` is 0 for the one-tailed beast and 8 for the nine-tailed one;
   `data` carries its colours (`c`, and `m2` when it has a second one). */
/* Each beast has a palette of its own: a turn round the colour wheel, and for the
   fourth-from-last a body colour chosen by hand because white has no hue to turn. */
const LOOKS = [
  { shift: 150 }, { shift: 160 }, { shift: 80 }, { shift: 95 }, { shift: 190, c: 0xd7cfee },
  { shift: 120 }, { shift: 150 }, { shift: 250 }, { shift: 0 },
];

/* The colours a beast ends up with, so that what is drawn around it (its seal on
   the overview, its aura on the ground, its halo) matches the model. */
export function bijuuColors(index, data) {
  const look = LOOKS[index];
  const palette = new Parts(look.shift, look.c ? [look.c] : []);
  const colors = { c: look.c ?? palette.tint(data.c) };
  if (data.m2 !== undefined) colors.m2 = palette.tint(data.m2);
  return colors;
}

export function createBijuu(index, data) {
  const look = LOOKS[index];
  const parts = new Parts(look.shift, look.c ? [look.c] : []);
  if (look.c) data = { ...data, c: look.c };
  CREATURES[index](parts, data);
  DETAILS[index](parts, data);
  const group = parts.build();
  group.name = `Bijuu ${index + 1}`;
  return group;
}
