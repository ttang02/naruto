/* Sunagakure: adobe domes in rings under the wind tower, inside a canyon wall
   that opens only to the south. */
import * as THREE from 'three';
import { fbm } from '../konoha/paint.js';
import { rng, craft, group, drum, dome, cone, surface, paintedGround, speckle, picture, lamps, sealTexture } from './kit.js';

const CX = -32, CZ = 15, GY = 1.2;
const WALL = 7.7, GAP = 0.19;
const ADOBE = [0xe8c691, 0xdcae74, 0xf2d8a6, 0xcf9a63, 0xecbd8a];
const CLOTH = [0xb8442f, 0x2f7f8a, 0xd99a35, 0x8a4a6a];
const STONE = { base: 0xc6925a, light: 0xeecb94, dark: 0x8c5c37, top: 0xdcb377 };
const SPOKES = [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6, Math.PI / 6, Math.PI * 5 / 6, Math.PI * 3 / 2];
const WIND_TOWERS = [[-3.6, 0.4], [3.5, -2.3], [-1.6, 3.9]];

const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function canyon(batch, lite) {
  // Across the wall, from its outer foot over the crest to its inner foot.
  const profile = [[1.35, 0], [1.0, 0.34], [0.86, 0.37], [0.58, 0.72], [0.42, 0.97], [0.05, 1.06], [-0.28, 0.94], [-0.32, 0.56], [-0.55, 0.52], [-0.72, 0]];
  const cols = lite ? 100 : 190;
  const start = Math.PI / 2 + GAP, span = Math.PI * 2 - GAP * 2;
  // Three courses to each stretch of the profile, so the strata can band.
  const rows = (profile.length - 1) * 3;
  const point = (i, j) => {
    const a = start + (i / cols) * span;
    const k = Math.min(profile.length - 2, Math.floor(j / 3)), f = j / 3 - k;
    const offset = profile[k][0] + (profile[k + 1][0] - profile[k][0]) * f;
    const level = profile[k][1] + (profile[k + 1][1] - profile[k][1]) * f;
    const height = 3.1 + (fbm(i * 0.11 * (lite ? 1.9 : 1), 3.1) - 0.45) * 2.1;
    const bite = j > 0 && j < rows ? (fbm(i * 0.37 + k * 3.3, k * 1.9 + f) - 0.5) * 0.62 : 0;
    const radius = WALL + offset + bite;
    return [CX + Math.cos(a) * radius, GY + height * level, CZ + Math.sin(a) * radius];
  };
  // The two cut ends beside the gate.
  const ends = [];
  for (const i of [0, cols]) {
    const a = start + (i / cols) * span, core = [CX + Math.cos(a) * WALL, GY, CZ + Math.sin(a) * WALL];
    for (let j = 0; j < rows; j++) ends.push(...core, ...point(i, j), ...point(i, j + 1));
  }
  batch.raw('rock', surface(cols, rows, point, STONE, { floor: GY, seed: 4, extra: ends }));
}

function ground(parent, lite) {
  paintedGround(parent, 'Suna painted ground', { x: CX, y: GY + 0.045, z: CZ, radius: 8.4, lite, draw: (g, r) => {
    g.fillStyle = '#e2c188'; g.fillRect(-9, -9, 18, 18);
    speckle(g, r, 8.4, ['rgba(244,218,166,.55)', 'rgba(201,160,104,.35)', 'rgba(231,196,138,.6)'], 700, 0.28);
    g.strokeStyle = '#f0d6a2';
    for (const [radius, width] of [[1.65, 0.34], [4.05, 0.24], [5.85, 0.2]]) {
      g.lineWidth = width; g.beginPath(); g.arc(0, 0, radius, 0, Math.PI * 2); g.stroke();
    }
    SPOKES.forEach((a, i) => {
      g.lineWidth = i ? 0.24 : 0.7;
      g.beginPath(); g.moveTo(Math.cos(a) * 1.5, Math.sin(a) * 1.5); g.lineTo(Math.cos(a) * (i ? 6.6 : 8.4), Math.sin(a) * (i ? 6.6 : 8.4)); g.stroke();
    });
    speckle(g, r, 7.4, ['rgba(130,92,55,.35)'], 500, 0.045);
  } });
}

function houses(batch, r) {
  const placed = [];
  for (let attempt = 0; attempt < 2600; attempt++) {
    const a = r() * Math.PI * 2, d = 1.95 + Math.sqrt(r()) * 4.75;
    const radius = 0.2 + r() * 0.2;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (d + radius > 6.85) continue;
    if (SPOKES.some((s, i) => apart(a, s) * d < radius + (i ? 0.1 : 0.34))) continue;
    if ([4.05, 5.85].some((ring) => Math.abs(d - ring) < radius * 0.8)) continue;
    if (WIND_TOWERS.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < radius + 0.42)) continue;
    if (placed.some((p) => Math.hypot(x - p[0], z - p[1]) < radius + p[2] + 0.05)) continue;
    placed.push([x, z, radius]);
    // Low under the high walkways on the east side.
    const sheltered = apart(a, 0) < 1.05 && d < 4.1;
    const h = sheltered ? 0.3 + r() * 0.35 : 0.34 + r() * 0.5 + Math.max(0, 4 - d) * 0.14;
    const px = CX + x, pz = CZ + z, color = ADOBE[Math.floor(r() * ADOBE.length)];
    const kind = r();
    batch.add('porthole', drum(radius * 0.94, radius, h, 14), color, px, GY + h / 2, pz, r() * 6);
    batch.add('flat', new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, 0.04, 14), 0xa9744a, px, GY + h, pz);
    if (kind < 0.58) {
      batch.add('flat', dome(radius * 0.96, 0.82), ADOBE[Math.floor(r() * ADOBE.length)], px, GY + h, pz);
      batch.add('flat', new THREE.CylinderGeometry(0.012, 0.02, 0.1, 6), 0x7a5232, px, GY + h + radius * 0.8 + 0.03, pz);
    } else if (kind < 0.8) {
      batch.add('porthole', drum(radius * 0.55, radius * 0.62, h * 0.55, 12), color, px, GY + h + h * 0.275, pz);
      batch.add('flat', dome(radius * 0.62, 0.9), 0xd7935c, px, GY + h * 1.55, pz);
    } else {
      batch.add('flat', new THREE.TorusGeometry(radius * 0.88, 0.028, 5, 16), 0xf4dcae, px, GY + h + 0.045, pz, 0, Math.PI / 2);
      batch.add('flat', cone(radius * 0.7, 0.14, 12), CLOTH[Math.floor(r() * CLOTH.length)], px, GY + h + 0.16, pz);
    }
    // A door, and now and then an awning, on the side the visitor sees.
    batch.add('flat', new THREE.BoxGeometry(0.09, 0.15, 0.03), 0x6a4228, px, GY + 0.08, pz + radius - 0.005);
    if (r() < 0.22) batch.add('flat', new THREE.BoxGeometry(radius * 1.3, 0.014, 0.16), CLOTH[Math.floor(r() * CLOTH.length)], px, GY + 0.22, pz + radius + 0.05, 0, 0.4);
  }
}

function kazekageTower(parent, batch) {
  const at = (key, geometry, color, y) => batch.add(key, geometry, color, CX, GY + y, CZ);
  at('stone', drum(1.28, 1.42, 0.45, 24, 0.5, 0.45), 0xe0b884, 0.22);
  at('porthole', drum(1.02, 1.14, 1.7, 24, 0.34, 0.4), 0xd9a469, 1.3);
  at('flat', new THREE.CylinderGeometry(1.2, 1.2, 0.13, 24), 0x9a653c, 2.2);
  at('porthole', drum(0.94, 1.0, 1.05, 24, 0.34, 0.4), 0xe9c28a, 2.78);
  at('flat', new THREE.CylinderGeometry(1.12, 1.04, 0.14, 24), 0x9a653c, 3.36);
  at('porthole', drum(0.7, 0.78, 0.55, 20), 0xd9a469, 3.7);
  at('tile', cone(1.12, 0.3, 24), 0xc4693c, 4.08);
  at('flat', dome(0.76, 0.86, 22), 0xe0b47a, 4.1);
  at('flat', new THREE.CylinderGeometry(0.04, 0.07, 0.4, 8), 0x7a4a2c, 4.92);
  at('flat', new THREE.SphereGeometry(0.1, 10, 8), 0xf0b84a, 5.16);
  // Turrets leaning against the four corners.
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, x = CX + Math.cos(a) * 1.18, z = CZ + Math.sin(a) * 1.18;
    batch.add('porthole', drum(0.26, 0.32, 1.5, 12), 0xcf9a63, x, GY + 0.75, z);
    batch.add('flat', dome(0.29, 1, 12), 0xc4693c, x, GY + 1.5, z);
  }
  picture(parent, new THREE.CircleGeometry(0.46, 32), sealTexture('風', true), 'Suna wind seal', CX, GY + 2.76, CZ + 1.0);
}

function windTowers(batch) {
  WIND_TOWERS.forEach(([x, z], i) => {
    const h = 3.0 + i * 0.35, px = CX + x, pz = CZ + z;
    batch.add('stone', drum(0.2, 0.34, h, 12, 0.36, 0.5), 0xd8a870, px, GY + h / 2, pz);
    for (let k = 0; k < 4; k++) batch.add('flat', new THREE.BoxGeometry(0.05, 0.4, 0.46), 0x5f3c26, px, GY + h + 0.2, pz, (k * Math.PI) / 4);
    batch.add('flat', new THREE.CylinderGeometry(0.28, 0.28, 0.07, 12), 0x9a653c, px, GY + h, pz);
    batch.add('tile', cone(0.36, 0.42, 12), 0xb8623a, px, GY + h + 0.62, pz);
  });
}

function walkways(batch) {
  const y = GY + 1.5, deck = 0xa9744a, wood = 0x6e4a2e;
  const plank = (x0, z0, x1, z1) => {
    const length = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
    const x = CX + (x0 + x1) / 2, z = CZ + (z0 + z1) / 2;
    batch.add('flat', new THREE.BoxGeometry(length + 0.03, 0.07, 0.34), deck, x, y, z, ry);
    for (const side of [-0.16, 0.16]) batch.add('flat', new THREE.BoxGeometry(length + 0.03, 0.025, 0.025), wood, x + Math.sin(ry) * side, y + 0.17, z + Math.cos(ry) * side, ry);
  };
  const post = (x, z) => {
    batch.add('flat', new THREE.CylinderGeometry(0.045, 0.065, y - GY, 7), wood, CX + x, (GY + y) / 2, CZ + z);
  };
  const ring = 3.55, from = -1.0, steps = 14;
  for (let i = 0; i < steps; i++) {
    const a = from + (i / steps) * 2, b = from + ((i + 1) / steps) * 2;
    plank(Math.cos(a) * ring, Math.sin(a) * ring, Math.cos(b) * ring, Math.sin(b) * ring);
    if (i % 2 === 0) post(Math.cos(a) * ring, Math.sin(a) * ring);
  }
  for (const a of [-0.8, 0, 0.8]) {
    plank(Math.cos(a) * 1.05, Math.sin(a) * 1.05, Math.cos(a) * ring, Math.sin(a) * ring);
    post(Math.cos(a) * 2.3, Math.sin(a) * 2.3);
  }
}

function gate(parent, lite) {
  const home = group(parent, 'Suna landmark - Canyon Gate');
  const batch = craft(home, 'Suna gate', { lite });
  const z = CZ + 7.4;
  for (const side of [-1, 1]) {
    const x = CX + side * 1.55;
    batch.add('stone', drum(0.42, 0.7, 3.7, 10, 0.7, 0.55), 0xdfb37c, x, GY + 1.85, z);
    batch.add('flat', new THREE.CylinderGeometry(0.56, 0.5, 0.18, 10), 0x9a653c, x, GY + 3.75, z);
    batch.add('flat', dome(0.46, 1.1, 10), 0xc4693c, x, GY + 3.84, z);
  }
  batch.add('stone', new THREE.BoxGeometry(3.2, 0.5, 0.55), 0xe6c28c, CX, GY + 3.2, z);
  batch.add('tile', new THREE.BoxGeometry(3.5, 0.1, 0.85), 0xb8623a, CX, GY + 3.5, z);
  batch.finish();
  picture(home, new THREE.CircleGeometry(0.36, 28), sealTexture('風', true), 'Suna gate seal', CX, GY + 3.18, z + 0.29);
}

export function raiseSuna(parent, { lite }) {
  const r = rng(3052);
  const batch = craft(parent, 'Suna', { lite });
  ground(parent, lite);
  canyon(batch, lite);
  houses(batch, r);
  kazekageTower(parent, batch);
  windTowers(batch);
  walkways(batch);
  // Wind banners hung from the inside of the wall.
  for (let i = 0; i < 14; i++) {
    const a = Math.PI / 2 + 0.55 + (i / 14) * (Math.PI * 2 - 1.1);
    const x = CX + Math.cos(a) * (WALL - 0.86), z = CZ + Math.sin(a) * (WALL - 0.86);
    batch.add('flat', new THREE.BoxGeometry(0.3, 0.8, 0.03), CLOTH[i % CLOTH.length], x, GY + 1.85, z, Math.PI / 2 - a);
    batch.add('flat', new THREE.BoxGeometry(0.4, 0.04, 0.04), 0x5f3c26, x, GY + 2.27, z, Math.PI / 2 - a);
  }
  batch.finish();
  gate(parent, lite);
  lamps(parent, Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2 + 0.1;
    return [CX + Math.cos(a) * 1.65, GY + 0.28, CZ + Math.sin(a) * 1.65];
  }), 0xffc267, 'Suna street lamps', 0.045);
}
