/* Three villages that keep out of sight: Takigakure behind its waterfall under
   the sacred tree, Kusagakure in the tall grass, Otogakure under a serpent. */
import * as THREE from 'three';
import { rng, batchFor, drum, dome, crag, paintedGround, speckle, lamps, ropeBridge, house, pagoda, tree, stone, serpent, beam } from './kit.js';
import { ground } from '../environment/ground.js';

const MOSSY = { base: 0x8a8470, light: 0xb4ab90, dark: 0x5c5a50, top: 0x6aa24a };
const CAVERN = { base: 0x7c7088, light: 0x9d8ea6, dark: 0x54485e, top: 0x6f7a5a };

/* ---------- Takigakure ---------- */
function waterfall(main, x, z, width, height) {
  const geometry = new THREE.PlaneGeometry(width, height, 6, 14);
  const at = geometry.attributes.position;
  const color = new Float32Array(at.count * 3);
  const deep = new THREE.Color(0x4fb4d8), pale = new THREE.Color(0xf4fcff), mix = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const px = at.getX(i), py = at.getY(i);
    const streak = Math.sin(px * 11) * Math.sin(py * 2.3 + px * 5);
    at.setZ(i, Math.cos((px / width) * Math.PI) * 0.22);
    mix.copy(deep).lerp(pale, THREE.MathUtils.clamp(0.45 + streak * 0.6 - py / height * 0.2, 0, 1));
    color.set([mix.r, mix.g, mix.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const water = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, water);
  mesh.name = 'Taki great waterfall';
  mesh.position.set(x, height / 2, z);
  mesh.renderOrder = 3;
  main.add(mesh);
  return water;
}

export function buildTaki(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Takigakure');
  const village = batchFor(detail, 'Takigakure stilt village');
  const r = rng(77);

  paintedGround(main, 'Takigakure pool', { x: 0, y: 0.05, z: 0.2, radius: 4.4, lite, draw: (g, random) => {
    g.fillStyle = '#74aa55'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.4, ['rgba(150,200,90,.6)', 'rgba(60,110,70,.45)'], 300, 0.25);
    const disc = (radius, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(0, -0.3, radius * 1.15, radius, 0, 0, Math.PI * 2); g.fill(); };
    disc(2.25, '#d8d2b4'); disc(2.0, '#3f9ec0'); disc(1.35, '#2f86b0');
    g.strokeStyle = 'rgba(235,252,255,.85)'; g.lineWidth = 0.06;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, -1.5, 0.5 + i * 0.4, 0.25 + i * 0.2, 0, 0, Math.PI); g.stroke(); }
  } });

  // The wall of cliffs, tallest where the water falls.
  [[-3.1, -1.0, 3.0, 1.15], [-2.1, -2.1, 4.1, 1.2], [-0.8, -2.8, 4.9, 1.25], [0.8, -2.8, 4.9, 1.25], [2.1, -2.1, 3.9, 1.2], [3.1, -1.0, 2.8, 1.1]]
    .forEach(([x, z, height, base], i) => batch.raw('rock', crag(x, z, { base: base * 1.1, crown: base * 0.72, height, floor: -0.4, seed: i * 5 + 3, palette: MOSSY })));
  const water = waterfall(main, 0, -1.42, 1.7, 4.6);
  for (let i = 0; i < 11; i++) {
    batch.add('flat', new THREE.IcosahedronGeometry(0.16 + r() * 0.16, 1), 0xeefaff, -0.9 + i * 0.18, 0.12 + r() * 0.1, -1.1 + r() * 0.25);
  }

  // The sacred tree rises behind the cliffs.
  batch.add('flat', new THREE.CylinderGeometry(0.5, 0.95, 7.2, 10), 0x7a5538, 0, 3.6, -3.7);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    beam(batch, [Math.cos(a) * 1.5, 0, -3.7 + Math.sin(a) * 1.5], [Math.cos(a) * 0.4, 2.4, -3.7 + Math.sin(a) * 0.4], 0.17, 0x6a4830);
    beam(batch, [0, 5.4, -3.7], [Math.cos(a) * 1.8, 7.3, -3.7 + Math.sin(a) * 1.4], 0.14, 0x7a5538);
  }
  [[0, 8.4, 0, 1.55, 0x5aa646], [-1.7, 7.6, 0.2, 1.1, 0x3f8446], [1.75, 7.7, 0.1, 1.15, 0x4c9444], [-0.8, 8.9, -0.6, 1.0, 0x86c24c], [0.9, 9.1, -0.3, 0.95, 0x74b448], [0.2, 7.5, 1.1, 0.95, 0x4c9444], [0, 9.5, 0.2, 0.8, 0x98cc52]]
    .forEach(([x, y, z, radius, color]) => batch.add('flat', new THREE.IcosahedronGeometry(radius, 2).scale(1.1, 0.78, 1), color, x, y, -3.7 + z));

  // Stilt houses round the pool, a shrine, and the bridge across the fall.
  [[-2.9, 0.9, 0.7], [-2.2, 2.3, 0.4], [-0.8, 2.9, 0.1], [0.9, 2.9, -0.15], [2.3, 2.2, -0.45], [2.9, 0.8, -0.75]].forEach(([x, z, ry], i) => {
    for (const [sx, sz] of [[-0.26, -0.2], [0.26, -0.2], [-0.26, 0.2], [0.26, 0.2]]) village.add('flat', new THREE.CylinderGeometry(0.035, 0.045, 0.5, 6), 0x6a4830, x + sx, 0.2, z + sz);
    village.add('flat', new THREE.BoxGeometry(0.84, 0.07, 0.66), 0x9a6a40, x, 0.46, z, ry);
    house(village, x, 0.49, z, { w: 0.62, d: 0.46, h: 0.4, wall: 0xd8b886, roof: i % 2 ? 0x3f8c6a : 0x6a9a40, ry });
  });
  pagoda(batch, 3.55, 0, 0.1, { levels: 3, size: 0.62, wall: 0xe8d4a4, roof: 0x3f8c6a });
  ropeBridge(batch, [-2.1, 3.75, -1.55], [2.1, 3.55, -1.55], { width: 0.34, sag: 0.35 });
  for (const [x, z] of [[-3.9, 1.6], [3.8, 2.0], [-3.8, -2.6], [3.9, -2.4], [-4.1, -0.2]]) tree(village, x, 0, z, 1.1 + r() * 0.4);
  batch.finish();
  village.finish();
  return water;
}

/* ---------- Kusagakure ---------- */
function thatched(batch, x, z, radius, ry) {
  batch.add('flat', new THREE.CylinderGeometry(radius * 0.92, radius, radius * 1.2, 12), 0xc89a64, x, radius * 0.6, z);
  batch.add('flat', new THREE.ConeGeometry(radius * 1.45, radius * 1.15, 12), 0xe0bc62, x, radius * 1.72, z);
  batch.add('flat', new THREE.ConeGeometry(radius * 0.7, radius * 0.55, 12), 0xc49a48, x, radius * 2.15, z);
  batch.add('flat', new THREE.BoxGeometry(radius * 0.46, radius * 0.7, 0.05), 0x5a3a26, x + Math.sin(ry) * radius, radius * 0.36, z + Math.cos(ry) * radius, ry);
}

export function buildKusa(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Kusagakure');
  const r = rng(31);

  paintedGround(main, 'Kusagakure trodden earth', { x: 0, y: 0.05, z: 0, radius: 3.8, lite, draw: (g, random) => {
    g.fillStyle = '#9cb456'; g.fillRect(-4, -4, 8, 8);
    speckle(g, random, 3.8, ['rgba(190,208,100,.6)', 'rgba(110,146,66,.5)'], 260, 0.2);
    g.fillStyle = '#d2b47a'; g.beginPath(); g.arc(0, 0, 1.25, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d2b47a'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0.2, 3.8); g.stroke();
  } });

  // The watch tower on its four legs.
  for (const [x, z] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]]) {
    beam(batch, [x, 0, z], [x * 0.62, 2.7, z * 0.62], 0.08, 0x7a5236);
    beam(batch, [x * 0.9, 0.7, z * 0.9], [-x * 0.74, 1.9, z * 0.74], 0.035, 0x8a6240);
  }
  batch.add('flat', new THREE.BoxGeometry(1.5, 0.14, 1.5), 0x9a6a40, 0, 2.75, 0);
  batch.add('bay', drum(0.52, 0.56, 0.75, 10), 0xe4c690, 0, 3.2, 0);
  batch.add('flat', new THREE.ConeGeometry(1.15, 0.85, 12), 0xe0bc62, 0, 4.0, 0);
  batch.add('flat', new THREE.ConeGeometry(0.55, 0.5, 12), 0xc49a48, 0, 4.4, 0);

  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.74 + (i / 7) * Math.PI * 2;
    thatched(batch, Math.cos(a) * 2.05, Math.sin(a) * 2.05, 0.36 + (i % 3) * 0.06, Math.atan2(-Math.cos(a), -Math.sin(a)));
  }
  // The palisade, open to the south.
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.28) continue;
    const x = Math.cos(a) * 3.05, z = Math.sin(a) * 3.05, h = 0.55 + r() * 0.14;
    batch.add('flat', new THREE.CylinderGeometry(0.075, 0.085, h, 6), 0xa9794a, x, h / 2, z);
    batch.add('flat', new THREE.ConeGeometry(0.08, 0.18, 6), 0xd6ac74, x, h + 0.09, z);
  }
  batch.finish();

  const grass = batchFor(detail, 'Kusagakure tall grass', false);
  for (let i = 0; i < (lite ? 140 : 340); i++) {
    const a = r() * Math.PI * 2, d = 3.35 + r() * 2.4, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const y = ground.heightAt(main.position.x + x, main.position.z + z) - main.position.y;
    const h = 0.55 + r() * 0.7;
    grass.add('flat', new THREE.ConeGeometry(0.075, h, 3), [0x9cc44e, 0x78a83e, 0xc2d660][i % 3], x, y + h / 2 - 0.05, z, a, 0, (r() - 0.5) * 0.36);
  }
  grass.finish();
}

/* ---------- Otogakure ---------- */
export function buildOto(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Otogakure');
  const lab = batchFor(detail, 'Otogakure laboratory');

  paintedGround(main, 'Otogakure barren ground', { x: 0, y: 0.05, z: 0.4, radius: 4.2, lite, draw: (g, random) => {
    g.fillStyle = '#8a8478'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.2, ['rgba(170,160,150,.6)', 'rgba(92,80,104,.45)'], 320, 0.22);
  } });

  [[-2.5, -0.3, 2.9, 1.5], [-1.2, -1.0, 4.3, 1.5], [0.4, -1.3, 4.6, 1.6], [1.8, -0.9, 3.7, 1.4], [2.8, 0, 2.4, 1.2]]
    .forEach(([x, z, height, base], i) => batch.raw('rock', crag(x, z, { base, crown: base * 0.45, height, floor: -0.5, seed: i * 7 + 2, palette: CAVERN })));

  // The way in: a black mouth under a stone arch.
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(1.02, 28, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x140c22 }));
  mouth.name = 'Oto black entrance';
  mouth.position.set(0, 0.55, 1.12);
  main.add(mouth);
  for (const x of [-1.16, 1.16]) batch.add('stone', drum(0.24, 0.3, 1.1, 10, 0.4, 0.4), 0xb8a894, x, 0.42, 1.16);
  batch.add('flat', new THREE.TorusGeometry(1.16, 0.2, 8, 28, Math.PI), 0xb8a894, 0, 0.92, 1.16);
  for (let i = 0; i < 4; i++) batch.add('stone', new THREE.BoxGeometry(1.7 + i * 0.18, 0.16, 0.36), 0xa89c8c, 0, 0.48 - i * 0.14, 1.34 + i * 0.34);

  serpent(main, batch, [[3.3, 0.1, 1.9], [2.7, 0.5, 0.9], [1.7, 1.9, 0.75], [0.5, 2.75, 0.85], [-0.9, 2.65, 1.0], [-1.65, 2.2, 1.45], [-1.5, 2.3, 2.05]], { radius: 0.27 });

  const flames = [];
  for (const x of [-1.9, 1.9]) {
    batch.add('stone', drum(0.12, 0.2, 0.75, 8, 0.3, 0.3), 0x8c8290, x, 0.37, 2.2);
    flames.push([x, 0.88, 2.2]);
  }
  lamps(main, flames, 0xc78bff, 'Oto braziers', 0.17);

  // Alchemy domes and their conduit behind the ridge.
  [[-3.6, 1.5, 0.72], [-3.9, 0.0, 0.56], [3.8, -1.4, 0.66]].forEach(([x, z, radius]) => {
    lab.add('stone', drum(radius * 1.06, radius * 1.16, 0.34, 16, 0.4, 0.34), 0x8c8290, x, 0.17, z);
    lab.add('flat', dome(radius, 0.95, 18), 0xa884d0, x, 0.34, z);
    lab.add('flat', new THREE.TorusGeometry(radius * 0.99, 0.035, 6, 24), 0x5a466e, x, 0.34 + radius * 0.28, z, 0, Math.PI / 2);
    lab.add('flat', new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), 0x5a466e, x, 0.34 + radius * 0.98, z);
  });
  beam(lab, [-3.6, 0.55, 1.5], [-3.9, 0.55, 0], 0.07, 0x8f98a6);
  beam(lab, [-3.9, 0.55, 0], [-2.6, 0.9, -0.6], 0.07, 0x8f98a6);
  const r = rng(12);
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, d = 3.0 + r() * 1.1;
    stone(lab, Math.cos(a) * d, 0, Math.sin(a) * d, 0.12 + r() * 0.18, 0x8d8298);
  }
  batch.finish();
  lab.finish();
}
