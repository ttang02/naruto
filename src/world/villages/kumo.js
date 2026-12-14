/* Kumogakure: a blue vase of a palace on its pinnacle, houses on flat-topped
   needles joined by rope bridges, and cloud banks between them. */
import * as THREE from 'three';
import { rng, craft, group, drum, cone, dome, crag, paintedGround, speckle, picture, lamps, haze, ropeBridge, sealTexture } from './kit.js';

const CX = 35, CZ = -19, GY = 1.2;
const STONE = { base: 0xa8906f, light: 0xcbb590, dark: 0x735f4b, top: 0x8fa862 };
const PEAK = { base: 0x8f8478, light: 0xb2a898, dark: 0x625a56 };
const WALLS = [0xf1ead8, 0xdfe6e4, 0xe9dcc0, 0xcfdce4];
const ROOFS = [0x3f78a8, 0x2f5f8a, 0x4a9a9a, 0x5a6aa8];
// x, z from the centre, height of the flat top, its radius, houses on it.
const MESAS = {
  southWest: [-3.5, 2.4, 1.15, 0.95, 1],
  southEast: [3.6, 1.9, 1.4, 0.95, 1],
  north: [0.2, -4.1, 1.8, 0.9, 1],
  west: [-3.4, -0.9, 3.6, 1.05, 0],
  east: [3.7, -1.5, 4.0, 1.05, 0],
  porch: [-1.5, 3.9, 0.8, 0.9, 3],
  stoop: [1.7, 4.1, 0.65, 0.85, 3],
  far: [-5.3, 0.9, 2.3, 0.8, 2],
  rise: [5.3, 0.4, 2.2, 0.8, 2],
  back: [-2.5, -3.5, 3.0, 0.85, 3],
  rear: [2.6, -3.4, 2.6, 0.85, 3],
};
const BRIDGES = [['southWest', 'porch'], ['porch', 'stoop'], ['stoop', 'southEast'], ['southWest', 'far'], ['far', 'west'],
  ['southEast', 'rise'], ['rise', 'east'], ['west', 'back'], ['back', 'north'], ['north', 'rear'], ['rear', 'east']];

const top = (key) => {
  const [x, z, height] = MESAS[key];
  return [CX + x, GY + height, CZ + z];
};

function ground(parent, lite) {
  paintedGround(parent, 'Kumo painted ground', { x: CX, y: GY + 0.045, z: CZ, radius: 7.6, lite, draw: (g, r) => {
    g.fillStyle = '#857f6c'; g.fillRect(-8, -8, 16, 16);
    speckle(g, r, 7.6, ['rgba(168,160,138,.5)', 'rgba(84,76,66,.35)', 'rgba(88,120,68,.5)'], 800, 0.3);
    g.strokeStyle = '#b5aa8e'; g.lineWidth = 0.4;
    g.beginPath(); g.arc(0, 0, 2.25, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(0, 2.2); g.bezierCurveTo(0.5, 4, -0.4, 5.6, 0.1, 7.6); g.stroke();
  } });
}

function tree(batch, r, x, y, z) {
  batch.add('flat', new THREE.CylinderGeometry(0.02, 0.03, 0.12, 5), 0x6a4630, x, y + 0.06, z);
  for (let i = 0; i < 3; i++) {
    batch.add('flat', new THREE.IcosahedronGeometry(0.09 + r() * 0.05, 1), i ? 0x4f8a48 : 0x6aa552,
      x + (r() - 0.5) * 0.14, y + 0.17 + r() * 0.08, z + (r() - 0.5) * 0.14);
  }
}

function house(batch, r, x, y, z) {
  const radius = 0.18 + r() * 0.09, h = 0.3 + r() * 0.3;
  const roof = ROOFS[Math.floor(r() * ROOFS.length)];
  batch.add('porthole', drum(radius * 0.92, radius, h, 14), WALLS[Math.floor(r() * WALLS.length)], x, y + h / 2, z, r() * 6);
  if (r() < 0.6) batch.add('tile', cone(radius * 1.35, radius * 1.15, 14), roof, x, y + h + radius * 0.56, z);
  else batch.add('flat', dome(radius * 1.04, 0.85), roof, x, y + h, z);
  batch.add('flat', new THREE.SphereGeometry(0.035, 8, 6), 0xf0c24a, x, y + h + radius * 1.18, z);
}

function mesas(batch, r, lite) {
  Object.values(MESAS).forEach(([x, z, height, radius, homes], i) => {
    batch.raw('rock', crag(CX + x, CZ + z, { base: radius * 0.85, crown: radius, height, floor: GY, seed: 61 + i, palette: STONE, sides: lite ? 10 : 15, levels: lite ? 5 : 8, rough: 0.3 }));
    const y = GY + height + 0.04;
    for (let k = 0; k < homes; k++) {
      const a = (k / homes) * Math.PI * 2 + i, d = homes === 1 ? radius * 0.52 : radius * 0.46;
      house(batch, r, CX + x + Math.cos(a) * d, y, CZ + z + Math.sin(a) * d);
    }
    for (let k = 0; k < (lite ? 2 : 5); k++) {
      const a = r() * Math.PI * 2;
      tree(batch, r, CX + x + Math.cos(a) * radius * 0.72, y - 0.03, CZ + z + Math.sin(a) * radius * 0.72);
    }
  });
}

function raikageTower(parent, batch, r) {
  const rockTop = 2.7;
  batch.raw('rock', crag(CX, CZ, { base: 2.0, crown: 1.25, height: rockTop, floor: GY, seed: 97, palette: STONE, sides: 18, levels: 8, rough: 0.26 }));
  const base = GY + rockTop;
  const profile = [[0.55, 0], [0.7, 0.3], [0.98, 0.75], [1.2, 1.3], [1.3, 1.85], [1.18, 2.45], [0.9, 2.95], [0.66, 3.3], [0.58, 3.55]];
  const vase = new THREE.LatheGeometry(profile.map(([radius, y]) => new THREE.Vector2(radius, y)), 36);
  const uv = vase.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 24, uv.getY(i) * 9);
  batch.add('porthole', vase, 0x5b9bc8, CX, base, CZ);
  const radiusAt = (y) => {
    const i = profile.findIndex(([, level]) => level >= y);
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  };
  for (const y of [0.3, 0.95, 2.45, 3.05]) batch.add('flat', new THREE.TorusGeometry(radiusAt(y) + 0.025, 0.05, 6, 36), 0xf0c24a, CX, base + y, CZ, 0, Math.PI / 2);
  // Ribs that follow the swell of the walls.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const curve = new THREE.CatmullRomCurve3(profile.map(([radius, y]) => new THREE.Vector3(Math.cos(a) * (radius + 0.015), y, Math.sin(a) * (radius + 0.015))));
    batch.add('flat', new THREE.TubeGeometry(curve, 20, 0.035, 5), 0x2f5f8a, CX, base, CZ);
  }
  batch.add('tile', cone(0.95, 0.55, 24), 0x2f5f8a, CX, base + 3.8, CZ);
  batch.add('porthole', drum(0.34, 0.36, 0.34, 14), 0xf1ead8, CX, base + 4.14, CZ);
  batch.add('flat', dome(0.4, 1.1), 0xf0c24a, CX, base + 4.31, CZ);
  batch.add('flat', new THREE.CylinderGeometry(0.018, 0.035, 0.7, 6), 0xf0c24a, CX, base + 5.0, CZ);
  batch.add('flat', new THREE.SphereGeometry(0.08, 10, 8), 0xf0c24a, CX, base + 5.36, CZ);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    tree(batch, r, CX + Math.cos(a) * 0.98, base, CZ + Math.sin(a) * 0.98);
  }
  picture(parent, new THREE.CircleGeometry(0.46, 32), sealTexture('雷', true), 'Kumo lightning seal', CX, base + 1.78, CZ + 1.34);
}

function stormTowers(parent, lite) {
  const home = group(parent, 'Kumo landmark - Storm Towers');
  const batch = craft(home, 'Kumo storm towers', { lite });
  const lights = [];
  ['southWest', 'southEast', 'north'].forEach((key, i) => {
    const [x, y, z] = top(key);
    const px = x - 0.28, pz = z - 0.2, h = 1.35 + i * 0.12;
    batch.add('porthole', drum(0.24, 0.34, h, 14), 0x5b9bc8, px, y + h / 2, pz);
    batch.add('flat', new THREE.CylinderGeometry(0.4, 0.34, 0.1, 14), 0xf1ead8, px, y + h, pz);
    batch.add('tile', cone(0.46, 0.46, 14), 0x2f5f8a, px, y + h + 0.28, pz);
    batch.add('flat', new THREE.CylinderGeometry(0.016, 0.03, 0.7, 6), 0xf0c24a, px, y + h + 0.82, pz);
    for (const level of [0.7, 0.92]) batch.add('flat', new THREE.TorusGeometry(0.09, 0.016, 5, 14), 0xf0c24a, px, y + h + level, pz, 0, Math.PI / 2);
    lights.push([px, y + h + 1.2, pz]);
  });
  batch.finish();
  lamps(home, lights, 0xbfe8ff, 'Kumo conductor lights', 0.075);
}

function temple(batch, [x, y, z], levels, scale) {
  let level = y;
  for (let i = 0; i < levels; i++) {
    const w = scale * (1 - i * 0.16);
    batch.add('bay', new THREE.BoxGeometry(w, scale * 0.44, w), 0xf1ead8, x, level + scale * 0.22, z);
    batch.add('tile', cone(w * 1.08, scale * 0.28, 4), 0x3f78a8, x, level + scale * 0.57, z, Math.PI / 4);
    batch.add('flat', new THREE.BoxGeometry(w * 1.12, scale * 0.045, w * 1.12), 0xa5412f, x, level + scale * 0.43, z);
    level += scale * 0.62;
  }
  batch.add('flat', new THREE.CylinderGeometry(0.014, 0.024, scale * 0.55, 6), 0xf0c24a, x, level + scale * 0.2, z);
}

function skyBridge(parent, lite) {
  const home = group(parent, 'Kumo sky bridge');
  const batch = craft(home, 'Kumo sky bridge', { lite });
  const [wx, wy, wz] = top('west'), [ex, ey, ez] = top('east');
  // Behind the palace, from temple to temple.
  ropeBridge(batch, [wx + 0.5, wy + 0.65, wz - 0.55], [ex - 0.5, ey + 0.65, ez - 0.4], { width: 0.3, sag: 0.2, plank: 0x4a5f7a, rope: 0xf0c24a });
  for (const [x, y, z] of [[wx + 0.5, wy, wz - 0.55], [ex - 0.5, ey, ez - 0.4]]) batch.add('flat', new THREE.BoxGeometry(0.1, 0.72, 0.1), 0xa5412f, x, y + 0.33, z);
  batch.finish();
}

export function raiseKumo(parent, { lite }) {
  const r = rng(804);
  const batch = craft(parent, 'Kumo', { lite });
  ground(parent, lite);
  // The great peaks standing behind the village.
  [[-6.6, -2.4, 5.0, 1.3], [-4.9, -5.0, 6.6, 1.4], [-1.7, -6.5, 5.4, 1.3], [1.9, -6.4, 7.2, 1.45], [5.0, -4.7, 5.8, 1.35], [6.5, -2.2, 4.4, 1.15]]
    .forEach(([x, z, height, base], i) => batch.raw('rock', crag(CX + x, CZ + z, { base, crown: base * 0.14, height, floor: GY, seed: 131 + i, palette: PEAK, sides: lite ? 8 : 12, levels: lite ? 5 : 9, rough: 0.5 })));
  mesas(batch, r, lite);
  raikageTower(parent, batch, r);
  temple(batch, top('west'), 3, 0.82);
  temple(batch, top('east'), 4, 0.76);
  BRIDGES.forEach(([from, to]) => {
    const a = top(from), b = top(to);
    // From the edge of one top to the edge of the other.
    const dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz);
    const edge = (p, key, way) => [p[0] + (dx / run) * way * MESAS[key][3] * 0.82, p[1] + 0.04, p[2] + (dz / run) * way * MESAS[key][3] * 0.82];
    ropeBridge(batch, edge(a, from, 1), edge(b, to, -1), { width: 0.22, sag: 0.16 });
  });
  batch.finish();
  stormTowers(parent, lite);
  skyBridge(parent, lite);
  haze(parent, Array.from({ length: lite ? 22 : 46 }, () => {
    const a = r() * Math.PI * 2, d = 2.2 + r() * 4.8, size = 0.8 + r() * 1.1;
    return [CX + Math.cos(a) * d, GY + 0.35 + r() * 0.9, CZ + Math.sin(a) * d, size * 1.5, size * 0.42, size];
  }), 'Kumo cloud banks', 0.34);
}
