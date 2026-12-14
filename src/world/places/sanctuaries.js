/* The places of retreat: the toads' mountain, the serpents' cave, the slugs'
   forest, the Fire Temple, the hot springs of Yugakure and the sealed caves the
   Akatsuki met in. Their creatures are plain stone statues. */
import * as THREE from 'three';
import { rng, batchFor, drum, dome, crag, paintedGround, speckle, picture, lamps, haze, house, tier, pagoda, torii, tree, pine, stone, serpent, beam, banner, walls } from './kit.js';
import { ground } from '../environment/ground.js';

/* ---------- Mount Myōboku ---------- */
function toad(batch, x, y, z, size, color = 0xa9bc8c) {
  const blob = (radius, sx, sy, sz, dx, dy, dz, tone = color) =>
    batch.add('flat', new THREE.IcosahedronGeometry(radius * size, 2).scale(sx, sy, sz), tone, x + dx * size, y + dy * size, z + dz * size);
  blob(0.8, 1.15, 0.82, 1.05, 0, 0.62, -0.1);
  blob(0.55, 1.3, 0.72, 1, 0, 1.18, 0.42);
  blob(0.42, 1.1, 0.9, 0.7, 0, 0.58, 0.62, 0xd4d0a8);
  batch.add('flat', new THREE.BoxGeometry(0.95 * size, 0.035 * size, 0.04 * size), 0x5a6448, x, y + 1.08 * size, z + 0.96 * size);
  for (const side of [-1, 1]) {
    blob(0.2, 1, 1, 1, side * 0.34, 1.55, 0.45);
    blob(0.085, 1, 0.45, 0.5, side * 0.34, 1.57, 0.65, 0x44503a);
    blob(0.34, 0.8, 0.75, 1.15, side * 0.82, 0.3, 0.18);
    blob(0.17, 0.9, 0.9, 1.1, side * 0.45, 0.14, 0.85);
  }
}

function mushroom(batch, x, y, z, size, cap) {
  batch.add('flat', new THREE.CylinderGeometry(0.13 * size, 0.2 * size, size, 8), 0xefe4c8, x, y + size * 0.5, z);
  batch.add('flat', dome(0.58 * size, 0.62, 16), cap, x, y + size * 0.95, z);
  batch.add('flat', new THREE.CylinderGeometry(0.57 * size, 0.4 * size, 0.07 * size, 16), 0xf6ecd6, x, y + size * 0.93, z);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, d = (0.16 + (i % 3) * 0.12) * size;
    batch.add('flat', new THREE.SphereGeometry(0.07 * size, 7, 5).scale(1, 0.45, 1), 0xfdf6e4,
      x + Math.cos(a) * d, y + size * 0.95 + 0.36 * size * Math.cos((d / (0.58 * size)) * 1.35) + 0.01, z + Math.sin(a) * d);
  }
}

export function buildMyoboku(home) {
  const lite = ground.lite;
  const batch = batchFor(home, 'Mount Myoboku');
  const r = rng(190);
  paintedGround(home, 'Mount Myoboku moss', { x: 0, y: 0.05, z: 0, radius: 4.6, lite, draw: (g, random) => {
    g.fillStyle = '#82b456'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.6, ['rgba(170,214,100,.7)', 'rgba(74,128,78,.5)', 'rgba(214,196,120,.35)'], 380, 0.24);
  } });
  batch.raw('rock', crag(0, -1.5, { base: 2.5, crown: 1.35, height: 2.1, floor: -0.3, seed: 41, palette: { base: 0x8a9a6c, light: 0xb2ba88, dark: 0x5c7050, top: 0x6aa648 }, sides: 14, levels: 5 }));
  toad(batch, 0, 1.75, -1.5, 1.35);
  toad(batch, -2.7, 0, 0.5, 0.72, 0xb4bc98);
  toad(batch, 2.7, 0, 0.5, 0.72, 0xb4bc98);

  // The sacred oil, amber in its stone rim.
  batch.add('flat', new THREE.CylinderGeometry(1.05, 1.05, 0.08, 24), 0xf0aa32, 0, 0.1, 1.9);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    stone(batch, Math.cos(a) * 1.12, 0, 1.9 + Math.sin(a) * 1.12, 0.17 + r() * 0.07, 0xb9b49c);
  }
  [[-3.4, -1.4, 2.2, 0xe0604a], [3.5, -1.6, 2.6, 0xe89a46], [-2.0, 2.9, 1.2, 0xb492d8], [2.2, 3.0, 1.5, 0xe0604a], [-4.1, 1.8, 1.0, 0xe89a46], [4.0, 1.5, 1.1, 0xb492d8], [-1.9, -3.4, 1.6, 0xe0604a], [1.8, -3.5, 1.3, 0xe89a46]]
    .forEach(([x, z, size, cap]) => mushroom(batch, x, 0, z, size, cap));
  // Broad leaves taller than a man.
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 3.0 + r() * 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = 0.35 + r() * 0.5;
    beam(batch, [x, 0, z], [x, h, z], 0.025, 0x4f8a48);
    batch.add('flat', new THREE.IcosahedronGeometry(0.26 + r() * 0.18, 1).scale(1.2, 0.18, 0.85), i % 2 ? 0x5aa648 : 0x8cc84e, x, h, z, r() * 3, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5);
  }
  batch.finish();
}

/* ---------- the Fire Temple ---------- */
export function buildFireTemple(home) {
  const lite = ground.lite;
  const batch = batchFor(home, 'Fire Temple');
  const wall = 0xf2e6c6, roof = 0x4f7468, trim = 0xa8402e;
  paintedGround(home, 'Fire Temple court', { x: 0, y: 0.05, z: 0, radius: 3.7, lite, draw: (g, random) => {
    g.fillStyle = '#d8c79c'; g.fillRect(-4, -4, 8, 8);
    speckle(g, random, 3.7, ['rgba(238,224,186,.7)', 'rgba(168,150,110,.4)'], 260, 0.18);
  } });
  // Court wall with its tiled coping, open at the red gate.
  for (const [x, z, w, d] of [[0, -2.5, 5.2, 0.16], [-2.6, 0, 0.16, 5.0], [2.6, 0, 0.16, 5.0], [-1.7, 2.5, 1.8, 0.16], [1.7, 2.5, 1.8, 0.16]]) {
    batch.add('flat', new THREE.BoxGeometry(w, 0.5, d), wall, x, 0.25, z);
    batch.add('flat', new THREE.BoxGeometry(w + 0.08, 0.11, d + 0.14), roof, x, 0.54, z);
  }
  for (const x of [-0.7, 0.7]) batch.add('flat', new THREE.CylinderGeometry(0.11, 0.13, 1.1, 10), trim, x, 0.55, 2.5);
  tier(batch, 0, 1.1, 2.5, { w: 1.5, d: 0.5, h: 0.2, rise: 0.4, wall, roof, trim });

  batch.add('stone', walls(2.7, 0.3, 1.9), 0xc2b8a0, 0.5, 0.15, -1.3);
  tier(batch, 0.5, 0.3, -1.3, { w: 2.0, d: 1.35, h: 0.85, rise: 0.75, wall, roof, trim });
  batch.add('flat', new THREE.BoxGeometry(0.5, 0.6, 0.05), 0x6a2e22, 0.5, 0.6, -0.6);
  pagoda(batch, -1.55, 0, -0.9, { levels: 4, size: 0.85, wall, roof, trim });

  // A seated figure in bronze gold on its lotus.
  batch.add('stone', drum(0.62, 0.74, 0.34, 16, 0.4, 0.34), 0xc2b8a0, 1.5, 0.17, 0.9);
  batch.add('flat', new THREE.CylinderGeometry(0.6, 0.45, 0.16, 12), 0xe8b0a0, 1.5, 0.42, 0.9);
  batch.add('flat', new THREE.IcosahedronGeometry(0.42, 2).scale(1.3, 0.5, 1.05), 0xd8a838, 1.5, 0.66, 0.9);
  batch.add('flat', new THREE.CylinderGeometry(0.2, 0.34, 0.6, 12), 0xe6bc48, 1.5, 1.02, 0.9);
  batch.add('flat', new THREE.SphereGeometry(0.22, 14, 10), 0xeac452, 1.5, 1.52, 0.9);
  batch.add('flat', new THREE.TorusGeometry(0.38, 0.04, 6, 24), 0xf4d468, 1.5, 1.52, 0.72);

  const lit = [];
  for (const x of [-0.9, 0.9]) for (const z of [0.4, 1.5]) {
    batch.add('stone', drum(0.06, 0.1, 0.45, 8, 0.2, 0.2), 0xb4ac98, x, 0.22, z);
    batch.add('flat', new THREE.ConeGeometry(0.17, 0.14, 4), 0x8c8678, x, 0.62, z, Math.PI / 4);
    lit.push([x, 0.5, z]);
  }
  lamps(home, lit, 0xffc46a, 'Fire Temple lanterns', 0.065);
  for (const [x, z] of [[-3.1, -1.8], [3.1, -1.6], [-3.0, 1.6], [3.2, 1.3], [-1.2, -3.1]]) pine(batch, x, 0, z, 1.25);
  tree(batch, -1.7, 0, 1.2, 1.15, [0xb8542e, 0xe07a34, 0xf0a040]);
  batch.finish();
}

/* ---------- Ryūchi cave, on a crag of its own in the sea ---------- */
const WET = { base: 0x786c84, light: 0x988aa4, dark: 0x4e445c, top: 0x6a8a58 };

export function buildRyuchi(home) {
  const lite = ground.lite;
  const batch = batchFor(home, 'Ryuchi cave');
  const floor = -2.8 - home.position.y;
  batch.raw('rock', crag(0, 0, { base: 3.6, crown: 3.0, height: 0.5 - floor, floor, seed: 14, palette: WET, sides: lite ? 18 : 26, levels: 6, rough: 0.28 }));
  [[-1.6, -0.6, 2.6, 1.3], [0, -1.3, 3.6, 1.6], [1.7, -0.6, 2.4, 1.25]]
    .forEach(([x, z, height, base], i) => batch.raw('rock', crag(x, z, { base, crown: base * 0.34, height, floor: 0.4, seed: i * 9 + 5, palette: WET })));
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x120a1e }));
  mouth.name = 'Ryuchi black entrance';
  mouth.position.set(0, 0.52, 0.72);
  home.add(mouth);
  batch.add('flat', new THREE.TorusGeometry(0.95, 0.16, 7, 24, Math.PI), 0xcfc6d8, 0, 0.52, 0.76);
  serpent(home, batch, [[-2.7, 0.55, 1.2], [-2.0, 0.9, -0.1], [-1.0, 2.3, -0.2], [0.5, 2.9, -0.35], [1.7, 2.3, 0.2], [1.9, 1.7, 1.2], [1.4, 1.9, 1.8]], { radius: 0.28, color: 0xe8e2d2, belly: 0xcab8d8, eye: 0xff6a4a });
  torii(batch, 0, 0.5, 2.2, 0.9, 0, 0xcfc6d8);
  lamps(home, [[-1.1, 0.8, 1.4], [1.1, 0.8, 1.4]], 0x8affa0, 'Ryuchi sage lights', 0.1);
  batch.finish();
}

/* ---------- Shikkotsu forest ---------- */
export function buildShikkotsu(home) {
  const lite = ground.lite;
  const batch = batchFor(home, 'Shikkotsu forest');
  const r = rng(61);
  paintedGround(home, 'Shikkotsu damp ground', { x: 0, y: 0.05, z: 0, radius: 4.4, lite, draw: (g, random) => {
    g.fillStyle = '#5f9a84'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.4, ['rgba(130,196,170,.6)', 'rgba(56,104,108,.5)', 'rgba(184,224,236,.4)'], 300, 0.3);
  } });
  // Trunks pale as bone, bowing inwards.
  [[-3.2, -0.6, 5.2], [3.1, -0.9, 5.8], [-1.6, -2.9, 6.4], [1.7, -3.0, 5.4], [-3.0, 2.0, 4.2], [3.3, 1.8, 4.6]].forEach(([x, z, h], i) => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, -0.2, z), new THREE.Vector3(x * 1.08, h * 0.55, z * 1.08), new THREE.Vector3(x * 0.74, h, z * 0.74)]);
    batch.add('flat', new THREE.TubeGeometry(curve, 14, 0.24, 8), 0xe6e2d0);
    batch.add('flat', new THREE.CylinderGeometry(0.28, 0.55, 0.7, 8), 0xd8d2bc, x, 0.25, z);
    for (let k = 0; k < 4; k++) {
      batch.add('flat', new THREE.IcosahedronGeometry(0.75 + r() * 0.35, 2).scale(1.15, 0.55, 1), [0x4f9c8a, 0x6ab49a, 0x3d7c7c][(i + k) % 3],
        x * 0.74 + (r() - 0.5) * 1.3, h + 0.1 + r() * 0.45, z * 0.74 + (r() - 0.5) * 1.3);
    }
  });
  // A stone slug on its plinth.
  batch.add('stone', drum(1.25, 1.45, 0.45, 20, 0.45, 0.4), 0xa8b0a0, 0, 0.22, 0);
  const body = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.1, 0.62, -0.3), new THREE.Vector3(-0.2, 0.9, 0), new THREE.Vector3(0.5, 0.95, 0.15), new THREE.Vector3(0.75, 1.65, 0.35)]);
  batch.add('flat', new THREE.TubeGeometry(body, 18, 0.34, 10), 0xd2d6cc);
  for (const [p, size] of [[body.getPoint(0), 0.34], [body.getPoint(1), 0.4]]) batch.add('flat', new THREE.IcosahedronGeometry(size, 2), 0xd2d6cc, p.x, p.y, p.z);
  for (const side of [-0.18, 0.18]) {
    beam(batch, [0.75 + side, 1.85, 0.4], [0.75 + side * 2.2, 2.45, 0.55], 0.055, 0xd2d6cc);
    batch.add('flat', new THREE.SphereGeometry(0.11, 10, 8), 0x8a948a, 0.75 + side * 2.2, 2.46, 0.56);
  }
  for (let i = 0; i < 30; i++) {
    const a = r() * Math.PI * 2, d = 1.8 + r() * 2.4;
    batch.add('flat', new THREE.IcosahedronGeometry(0.16 + r() * 0.2, 1).scale(1.3, 0.6, 1.1), i % 2 ? 0x4f9c78 : 0x7cc0a0, Math.cos(a) * d, 0.08, Math.sin(a) * d);
  }
  const mist = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, d = 1.5 + r() * 2.8;
    mist.push([Math.cos(a) * d, 0.45 + r() * 0.5, Math.sin(a) * d, 2.4 + r(), 0.5, 1.8]);
  }
  haze(home, mist, 'Shikkotsu mist', 0.26);
  batch.finish();
}

/* ---------- Yugakure ---------- */
// x, z, radius
const POOLS = [[-1.0, 0.7, 1.15], [-2.7, -0.9, 0.78], [1.4, 1.5, 0.85], [0.1, 2.75, 0.55]];

export function buildYuga(home) {
  const lite = ground.lite;
  const batch = batchFor(home, 'Yugakure');
  const r = rng(8);
  paintedGround(home, 'Yugakure paving', { x: 0, y: 0.05, z: 0, radius: 4.2, lite, draw: (g, random) => {
    g.fillStyle = '#c9bc9a'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.2, ['rgba(226,214,182,.7)', 'rgba(150,134,108,.4)', 'rgba(126,168,92,.4)'], 340, 0.2);
  } });
  const steam = [];
  POOLS.forEach(([x, z, radius]) => {
    batch.add('flat', new THREE.CylinderGeometry(radius, radius, 0.1, 28), 0x6fd0d8, x, 0.1, z);
    batch.add('flat', new THREE.TorusGeometry(radius * 0.55, 0.025, 5, 28), 0xd8f8f6, x, 0.16, z, 0, Math.PI / 2);
    const count = Math.round(radius * 15);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      stone(batch, x + Math.cos(a) * radius * 1.06, 0, z + Math.sin(a) * radius * 1.06, 0.15 + r() * 0.1, i % 2 ? 0xa89a82 : 0xc2b496);
    }
    for (let k = 0; k < 3; k++) steam.push([x + (r() - 0.5) * radius, 0.55 + k * 0.5, z + (r() - 0.5) * radius, 0.7 + k * 0.3, 0.42, 0.7 + k * 0.2]);
  });
  haze(home, steam, 'Yugakure steam', 0.34);

  // The inn: two storeys, a wing, lanterns and its curtain.
  batch.add('stone', walls(2.8, 0.22, 1.8), 0xb4a68a, 0.9, 0.11, -1.7);
  tier(batch, 0.9, 0.22, -1.7, { w: 2.0, d: 1.2, h: 0.75, rise: 0.45, wall: 0xe8cc94, roof: 0x8a3e30 });
  tier(batch, 0.9, 1.32, -1.7, { w: 1.4, d: 0.85, h: 0.55, rise: 0.6, wall: 0xf2e2bc, roof: 0x8a3e30 });
  house(batch, -1.05, 0, -2.2, { w: 1.1, d: 0.8, h: 0.55, wall: 0xdcbc84, roof: 0x6a4a38 });
  picture(home, new THREE.PlaneGeometry(0.34, 0.6), banner('湯', '#2f5f8a'), 'Yugakure noren', 0.9, 0.68, -1.07);
  lamps(home, [[0.35, 0.78, -1.05], [1.45, 0.78, -1.05]], 0xffb04a, 'Yugakure lanterns', 0.1);

  // A red bridge over the stream between two pools, and the way in.
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7;
    batch.add('flat', new THREE.BoxGeometry(0.22, 0.07, 0.62), 0xc8503a, 0.2 + t * 1.5, 0.18 + Math.sin(t * Math.PI) * 0.34, 0.15, 0, 0, Math.cos(t * Math.PI) * 0.6);
  }
  torii(batch, 2.9, 0, 0.3, 0.95, Math.PI / 2);
  for (const [x, z] of [[-3.4, 1.4], [-2.6, 2.7], [3.1, -2.0], [2.9, 2.5], [-3.0, -2.6]]) tree(batch, x, 0, z, 1.0 + r() * 0.3);
  for (let i = 0; i < 16; i++) beam(batch, [-0.2 + i * 0.17, 0, -3.1], [-0.2 + i * 0.17, 0.7 + (i % 3) * 0.12, -3.1], 0.04, 0x8cb44e);
  batch.finish();
}

/* ---------- a cave sealed with a boulder and a paper tag ---------- */
export function buildHideout(home, seed) {
  const batch = batchFor(home, 'Akatsuki hideout');
  const palette = { base: 0x8a8290, light: 0xaaa2ac, dark: 0x5e5668, top: 0x72944e };
  [[-1.2, -0.4, 1.9, 1.15], [0, -0.9, 2.7, 1.4], [1.3, -0.4, 1.7, 1.1]]
    .forEach(([x, z, height, base], i) => batch.raw('rock', crag(x, z, { base, crown: base * 0.5, height, floor: -0.8, seed: seed + i * 3, palette, sides: 10, levels: 5 })));
  batch.add('flat', new THREE.IcosahedronGeometry(0.82, 1).scale(1, 1, 0.45), 0xb4a894, 0, 0.68, 0.62);
  batch.add('flat', new THREE.TorusGeometry(0.86, 0.1, 6, 20), 0x5a4c56, 0, 0.68, 0.62);
  picture(home, new THREE.PlaneGeometry(0.24, 0.6), banner('封', '#f6ecd0', '#a5261a'), 'Hideout seal tag', 0, 0.74, 1.01);
  for (const x of [-1.15, 1.15]) {
    stone(batch, x, 0, 0.9, 0.32, 0x9a92a0);
    beam(batch, [x, 0, 1.05], [x, 1.0, 1.05], 0.035, 0x5a3a28);
  }
  lamps(home, [[-1.15, 1.08, 1.05], [1.15, 1.08, 1.05]], 0xff5a3c, 'Hideout red lights', 0.09);
  batch.finish();
}
