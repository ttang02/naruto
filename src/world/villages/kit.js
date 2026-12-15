/* What the four villages outside Konoha are drawn with: batches that end up as
   a few meshes each, faceted rock, round towers and a painted ground. */
import * as THREE from 'three';
import { dayNight } from '../../core/day-night.js';
import { rng, fbm, smooth, painted, tint, put, bake, canvasTexture, facadeTexture, tileTexture, stoneTexture, sealTexture } from '../konoha/paint.js';

export { rng, sealTexture };

/* ---------- window sheets, white so the vertex colour tints them ---------- */
const porthole = () => canvasTexture(128, 128, (g) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#e3d8c4'; g.fillRect(0, 120, 128, 8);
  const disc = (r, color) => { g.fillStyle = color; g.beginPath(); g.arc(64, 62, r, 0, Math.PI * 2); g.fill(); };
  disc(25, '#7a5a42'); disc(18, '#33495a');
  g.fillStyle = '#7a5a42'; g.fillRect(62, 44, 4, 36); g.fillRect(46, 60, 36, 4);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(51, 49, 7, 8);
});

const slit = () => canvasTexture(128, 128, (g) => {
  const r = rng(17);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(110,98,84,.28)'; g.lineWidth = 2;
  for (let y = 22; y < 128; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + (r() - 0.5) * 6); g.stroke(); }
  g.fillStyle = '#8b7a68'; g.fillRect(42, 36, 44, 8);
  g.fillStyle = '#2f2a28'; g.fillRect(48, 46, 12, 44); g.fillRect(68, 46, 12, 44);
});

const SHEETS = { porthole, slit, bay: facadeTexture, tile: tileTexture, stone: stoneTexture };
const sheets = new Map(), materials = new Map();
function sheet(key) {
  if (!sheets.has(key)) sheets.set(key, SHEETS[key]());
  return sheets.get(key);
}
function material(key) {
  if (!materials.has(key)) {
    materials.set(key, painted({
      map: SHEETS[key] ? sheet(key) : null,
      brush: key === 'rock' ? 0.15 : 0.08,
      scale: key === 'rock' ? 2.0 : 2.6,
      side: key === 'rock' || key === 'tile' ? THREE.DoubleSide : THREE.FrontSide,
    }));
  }
  return materials.get(key);
}
const INK = { porthole: 0.3, slit: 0.3, bay: 0.3, tile: 0.26, stone: 0.22, flat: 0.28 };

/* One batch of pieces for one group: `finish` turns each kind into one mesh. */
export function craft(parent, name, { lite }) {
  const lists = new Map();
  const raw = (key, geometry) => {
    if (!lists.has(key)) lists.set(key, []);
    lists.get(key).push(geometry);
  };
  const add = (key, geometry, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) =>
    raw(key, put(tint(geometry, color), x, y, z, ry, rx, rz));
  const finish = () => {
    for (const [key, list] of lists) bake(parent, list, material(key), `${name} ${key}`, { lines: lite ? 0 : INK[key] || 0 });
    lists.clear();
  };
  return { add, raw, finish };
}

export function group(parent, name) {
  const value = new THREE.Group();
  value.name = name;
  parent.add(value);
  return value;
}

/* ---------- round walls and roofs, their sheets repeated at a steady size ---------- */
function repeat(geometry, around, up) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * up);
  return geometry;
}
export function drum(top, bottom, height, segments = 16, bay = 0.3, storey = 0.34) {
  return repeat(new THREE.CylinderGeometry(top, bottom, height, segments, 1),
    Math.max(6, Math.round((Math.PI * 2 * bottom) / bay)), Math.max(1, Math.round(height / storey)));
}
export function cone(radius, height, segments = 16) {
  return repeat(new THREE.ConeGeometry(radius, height, segments, 1, true),
    Math.max(6, Math.round((Math.PI * 2 * radius) / 0.2)), Math.max(1, Math.round(Math.hypot(radius, height) / 0.18)));
}
export function dome(radius, squash = 1, segments = 16) {
  const geometry = new THREE.SphereGeometry(radius, segments, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  geometry.scale(1, squash, 1);
  return geometry;
}
export function tiledDome(radius, squash = 1, segments = 18) {
  return repeat(dome(radius, squash, segments), Math.max(8, Math.round((Math.PI * 2 * radius) / 0.22)), Math.max(2, Math.round((radius * 1.5) / 0.2)));
}

/* ---------- faceted rock, banded like sedimentary stone ---------- */
const colors = (palette) => Object.fromEntries(Object.entries(palette).map(([key, value]) => [key, new THREE.Color(value)]));

function band(position, palette, floor, seed) {
  const P = colors(palette), mix = new THREE.Color();
  const color = new Float32Array(position.length);
  for (let t = 0; t < position.length; t += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = position.slice(t, t + 9);
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const ny = (uz * vx - ux * vz) / (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) || 1);
    const x = (ax + bx + cx) / 3, y = (ay + by + cy) / 3, z = (az + bz + cz) / 3;
    mix.copy(P.base).lerp(P.light, smooth(0.44, 0.68, fbm(seed, y * 2.4)))
      .lerp(P.dark, smooth(0.5, 0.78, fbm(x * 1.7 + seed, z * 1.7)) * 0.6);
    if (P.top && ny > 0.62) mix.copy(P.top).multiplyScalar(0.86 + fbm(x * 3, z * 3) * 0.28);
    const shade = 0.8 + 0.2 * smooth(0, 1.2, y - floor);
    for (let i = 0; i < 9; i += 3) color.set([mix.r * shade, mix.g * shade, mix.b * shade], t + i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

// A surface through a grid of points; `point(i, j)` walks i along and j across.
export function surface(cols, rows, point, palette, { floor, seed = 1, extra = [] }) {
  const position = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = point(i, j), b = point(i, j + 1), c = point(i + 1, j + 1), d = point(i + 1, j);
      position.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  position.push(...extra);
  return band(position, palette, floor, seed);
}

// A rock column from `floor`: wide at the foot, flat or ragged at the top.
export function crag(x, z, { base, crown, height, floor, seed, palette, sides = 12, levels = 7, rough = 0.42 }) {
  const point = (i, j) => {
    const k = i % sides, t = j / levels;
    const a = (k / sides) * Math.PI * 2;
    const radius = (base + (crown - base) * t ** 0.75) * (1 - rough / 2 + fbm(k * 1.3 + seed * 7.1, j * 0.9 + seed) * rough);
    const lift = j > 0 && j < levels ? (fbm(k * 2.1 + seed, j * 1.7) - 0.5) * (height / levels) * 0.7 : 0;
    return [x + Math.cos(a) * radius, floor + height * t + lift, z + Math.sin(a) * radius];
  };
  const cap = [];
  for (let i = 0; i < sides; i++) cap.push(x, floor + height + Math.min(0.07, crown * 0.06), z, ...point(i + 1, levels), ...point(i, levels));
  return surface(sides, levels, point, palette, { floor, seed, extra: cap });
}

/* ---------- the painted ground: a disc that fades into the atlas ---------- */
export function paintedGround(parent, name, { x, y, z, radius, lite, draw }) {
  const size = lite ? 512 : 1024;
  const map = canvasTexture(size, size, (g) => {
    const unit = size / (radius * 2);
    // Drawn in village units, from the centre; south is down.
    g.setTransform(unit, 0, 0, unit, size / 2, size / 2);
    g.lineCap = 'round'; g.lineJoin = 'round';
    draw(g, rng(Math.round(Math.abs(x * 31 + z * 17))));
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createRadialGradient(0, 0, radius * 0.82, 0, 0, radius);
    fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(-radius, -radius, radius * 2, radius * 2);
  }, { repeat: false, anisotropy: 12 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), painted({ map, vertexColors: false, brush: 0.1, transparent: true }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.name = name;
  mesh.receiveShadow = true;
  mesh.renderOrder = -1;
  mesh.material.alphaTest = 0.004;
  parent.add(mesh);
  return mesh;
}

// Soft patches and grit over a ground drawing.
export function speckle(g, r, radius, tones, count, size) {
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
    g.fillStyle = tones[Math.floor(r() * tones.length)];
    g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, size * (0.4 + r()), size * (0.3 + r() * 0.6), r() * 3, 0, Math.PI * 2); g.fill();
  }
}

/* ---------- small things ---------- */
// A painted disc or board with its own picture.
export function picture(parent, geometry, map, name, x, y, z, ry = 0) {
  const mesh = new THREE.Mesh(geometry, painted({ map, vertexColors: false, brush: 0.04, side: THREE.DoubleSide }));
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function instances(parent, geometry, material_, points, name) {
  const mesh = new THREE.InstancedMesh(geometry, material_, points.length);
  const dummy = new THREE.Object3D();
  points.forEach(([x, y, z, sx = 1, sy = sx, sz = sx], i) => {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/* A round glow that fades to nothing at its edge: what a lamp throws at night. */
let haloMap = null;
const halo = () => haloMap ??= canvasTexture(64, 64, (g) => {
  const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, 'rgba(255,255,255,1)');
  light.addColorStop(0.18, 'rgba(255,255,255,.85)');
  light.addColorStop(0.5, 'rgba(255,255,255,.2)');
  light.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = light; g.fillRect(0, 0, 64, 64);
}, { repeat: false, anisotropy: 1 });

/* Lamps: dull glass by day, and after dusk a bright bulb with a glow round it.
   The colour follows how far into the night the world is, frame by frame, from
   the draw call of the bulbs themselves. */
export function lamps(parent, points, color, name, radius = 0.05) {
  const lit = new THREE.Color(color).multiplyScalar(1.6), unlit = new THREE.Color(color).multiplyScalar(0.55);
  const bulb = new THREE.MeshBasicMaterial({ color: unlit.clone() });
  const bulbs = instances(parent, new THREE.SphereGeometry(radius, 8, 6), bulb, points, name);

  const glow = new THREE.BufferGeometry();
  glow.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, y, z]) => [x, y, z]), 3));
  const light = new THREE.Points(glow, new THREE.PointsMaterial({
    map: halo(), color, size: radius * 15, sizeAttenuation: true,
    transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  light.name = `${name} glow`;
  light.visible = false;
  parent.add(light);

  bulbs.onBeforeRender = () => {
    const night = dayNight.level;
    bulb.color.copy(unlit).lerp(lit, night);
    light.material.opacity = Math.min(1, night * 1.15) * 0.8;
    light.visible = night > 0.04;
  };
  return bulbs;
}

// Banks of mist or cloud.
export function haze(parent, points, name, opacity) {
  const veil = new THREE.MeshLambertMaterial({ color: 0xf2f6f8, emissive: 0x3d464e, transparent: true, opacity, depthWrite: false });
  return instances(parent, new THREE.IcosahedronGeometry(0.5, 2), veil, points, name);
}

// A walkway between two points, sagging, with its two ropes.
export function ropeBridge(batch, from, to, { width = 0.2, sag = 0.18, plank = 0x9a6a40, rope = 0x5a3a28 } = {}) {
  const dx = to[0] - from[0], dz = to[2] - from[2], run = Math.hypot(dx, dz);
  const steps = Math.max(4, Math.round(run / 0.16));
  const ry = -Math.atan2(dz, dx);
  const sx = (-dz / run) * width / 2, sz = (dx / run) * width / 2;
  const at = (t) => [from[0] + dx * t, from[1] + (to[1] - from[1]) * t - Math.sin(Math.PI * t) * sag, from[2] + dz * t];
  for (let i = 0; i < steps; i++) {
    const a = at(i / steps), b = at((i + 1) / steps), mid = at((i + 0.5) / steps);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const tilt = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));
    batch.add('flat', new THREE.BoxGeometry(length * 0.86, 0.025, width), plank, ...mid, ry, 0, tilt);
    for (const side of [-1, 1]) {
      batch.add('flat', new THREE.BoxGeometry(length * 1.05, 0.014, 0.014), rope, mid[0] + sx * side, mid[1] + 0.13, mid[2] + sz * side, ry, 0, tilt);
      if (i % 2 === 0) batch.add('flat', new THREE.BoxGeometry(0.016, 0.14, 0.016), rope, a[0] + sx * side, a[1] + 0.07, a[2] + sz * side);
    }
  }
}
