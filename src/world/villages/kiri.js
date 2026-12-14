/* Kirigakure: tall domed cylinders on a wet island, a ring canal, a lighthouse
   and the port in the mist. */
import * as THREE from 'three';
import { rng, craft, group, drum, cone, dome, tiledDome, crag, paintedGround, speckle, picture, lamps, haze, sealTexture } from './kit.js';

const CX = 42, CZ = 7, GY = 1.2;
const TOP = GY + 0.42;
const CANAL = 3.5;
const WALLS = [0xc9d6da, 0xa9bcc6, 0xdfe5e2, 0x93aab6, 0xbfd0c8];
const ROOFS = [0x4f8a9c, 0x3f7382, 0x6f9fb0, 0x4a8a7c, 0x5a7298];
const ISLAND = { base: 0x6c7a80, light: 0x8c9a9c, dark: 0x48565c, top: 0x7c8c78 };
const SPOKES = [Math.PI / 2, Math.PI * 1.12, Math.PI * 1.88, Math.PI * 1.5];
const LIGHTHOUSE = [4.45, -1.5], CORAL = [-1.9, -2.55];

const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function island(parent, batch, lite) {
  batch.raw('rock', crag(CX, CZ, { base: 6.25, crown: 5.75, height: TOP - GY, floor: GY, seed: 23, palette: ISLAND, sides: lite ? 28 : 48, levels: 3, rough: 0.12 }));
  paintedGround(parent, 'Kiri painted ground', { x: CX, y: TOP + 0.06, z: CZ, radius: 5.8, lite, draw: (g, r) => {
    g.fillStyle = '#99a39a'; g.fillRect(-6, -6, 12, 12);
    speckle(g, r, 5.8, ['rgba(186,196,184,.55)', 'rgba(84,104,92,.4)', 'rgba(116,142,104,.45)'], 600, 0.24);
    g.strokeStyle = '#c4c9bc';
    g.lineWidth = 0.34; g.beginPath(); g.arc(0, 0, 1.6, 0, Math.PI * 2); g.stroke();
    SPOKES.forEach((a, i) => { g.lineWidth = i ? 0.26 : 0.55; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 5.8, Math.sin(a) * 5.8); g.stroke(); });
    // The canal: stone lips, deep water, and the light on it.
    const ring = (radius, width, color) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(0, 0, radius, 0, Math.PI * 2); g.stroke(); };
    ring(CANAL, 0.82, '#d3d6cb'); ring(CANAL, 0.62, '#2f6f84'); ring(CANAL, 0.34, '#3f8ca0');
    g.strokeStyle = 'rgba(214,244,250,.75)'; g.lineWidth = 0.025;
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, d = CANAL + (r() - 0.5) * 0.45;
      g.beginPath(); g.arc(0, 0, d, a, a + 0.04 + r() * 0.06); g.stroke();
    }
  } });
}

function houses(batch, r, lite) {
  const placed = [];
  for (let attempt = 0; attempt < 1800; attempt++) {
    const a = r() * Math.PI * 2, d = 1.9 + Math.sqrt(r()) * 3.35;
    const radius = 0.24 + r() * 0.2;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (d + radius > 5.45 || Math.abs(d - CANAL) < radius + 0.44) continue;
    if (SPOKES.some((s, i) => apart(a, s) * d < radius + (i ? 0.14 : 0.3))) continue;
    if ([LIGHTHOUSE, CORAL].some(([lx, lz]) => Math.hypot(x - lx, z - lz) < radius + 0.7)) continue;
    if (placed.some((p) => Math.hypot(x - p[0], z - p[1]) < radius + p[2] + 0.08)) continue;
    placed.push([x, z, radius]);
    const h = 0.6 + r() * 0.85 + (d < CANAL ? 0.45 : 0) + (z < -1 ? 0.3 : 0);
    const px = CX + x, pz = CZ + z;
    const color = WALLS[Math.floor(r() * WALLS.length)], roof = ROOFS[Math.floor(r() * ROOFS.length)];
    batch.add('porthole', drum(radius, radius * 1.02, h, 16), color, px, TOP + h / 2, pz, r() * 6);
    batch.add('flat', new THREE.CylinderGeometry(radius * 1.1, radius * 1.1, 0.055, 16), 0x5f7480, px, TOP + h, pz);
    if (h > 1.2) batch.add('flat', new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, 0.045, 16), 0x7d929c, px, TOP + h * 0.5, pz);
    batch.add('tile', tiledDome(radius * 1.06, 0.78), roof, px, TOP + h + 0.025, pz);
    if (r() < 0.45) batch.add('flat', new THREE.CylinderGeometry(0.012, 0.028, 0.28, 6), 0x8a3a30, px, TOP + h + radius * 0.82 + 0.14, pz);
    // Moss and shrubs take to every wet roof.
    if (r() < 0.4) {
      for (let k = 0; k < (lite ? 2 : 4); k++) {
        const b = r() * Math.PI * 2;
        batch.add('flat', new THREE.IcosahedronGeometry(0.065 + r() * 0.05, 1), k % 2 ? 0x4f7a58 : 0x6f9a62,
          px + Math.cos(b) * radius * 0.85, TOP + h + 0.1, pz + Math.sin(b) * radius * 0.85);
      }
    }
    batch.add('flat', new THREE.BoxGeometry(0.1, 0.17, 0.03), 0x3f4a52, px, TOP + 0.085, pz + radius);
  }
}

function mizukageTower(parent, batch) {
  const at = (key, geometry, color, y) => batch.add(key, geometry, color, CX, TOP + y, CZ);
  at('stone', drum(1.18, 1.34, 0.42, 24, 0.5, 0.42), 0xb9c7c8, 0.21);
  at('porthole', drum(0.98, 1.04, 2.3, 28, 0.32, 0.44), 0xcfdde0, 1.55);
  at('flat', new THREE.CylinderGeometry(1.14, 1.14, 0.12, 28), 0x56707e, 2.72);
  at('porthole', drum(0.78, 0.84, 0.7, 24, 0.3, 0.4), 0xa9c0ca, 3.12);
  at('flat', new THREE.CylinderGeometry(0.94, 0.88, 0.12, 24), 0x56707e, 3.5);
  at('tile', tiledDome(0.92, 0.85, 28), 0x3f7382, 3.55);
  at('flat', new THREE.CylinderGeometry(0.03, 0.08, 0.75, 8), 0x9a3a30, 4.65);
  at('flat', new THREE.TorusGeometry(0.17, 0.03, 6, 18), 0xe0b947, 4.62);
  batch.add('flat', new THREE.TorusGeometry(0.17, 0.03, 6, 18), 0xe0b947, CX, TOP + 4.62, CZ, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, x = CX + Math.cos(a) * 1.12, z = CZ + Math.sin(a) * 1.12;
    batch.add('porthole', drum(0.26, 0.3, 1.55, 14), 0x93aab6, x, TOP + 0.77, z);
    batch.add('tile', tiledDome(0.31, 1, 14), 0x4f8a9c, x, TOP + 1.55, z);
  }
  picture(parent, new THREE.CircleGeometry(0.46, 32), sealTexture('水', true), 'Kiri water seal', CX, TOP + 2.1, CZ + 1.04);
}

function lighthouse(parent, lite) {
  const home = group(parent, 'Kiri tidal lighthouse');
  const batch = craft(home, 'Kiri lighthouse', { lite });
  const x = CX + LIGHTHOUSE[0], z = CZ + LIGHTHOUSE[1];
  batch.add('stone', drum(0.38, 0.66, 3.3, 16, 0.55, 0.45), 0xd4ddd8, x, TOP + 1.65, z);
  for (const [y, radius] of [[1.1, 0.57], [2.3, 0.47]]) batch.add('flat', new THREE.CylinderGeometry(radius, radius + 0.02, 0.22, 16), 0x9a4438, x, TOP + y, z);
  batch.add('flat', new THREE.CylinderGeometry(0.62, 0.5, 0.14, 16), 0x56707e, x, TOP + 3.34, z);
  for (let k = 0; k < 8; k++) batch.add('flat', new THREE.BoxGeometry(0.035, 0.42, 0.035), 0x3f4a52, x + Math.cos((k * Math.PI) / 4) * 0.34, TOP + 3.62, z + Math.sin((k * Math.PI) / 4) * 0.34);
  batch.add('tile', cone(0.56, 0.52, 16), 0x3f7382, x, TOP + 4.08, z);
  batch.finish();
  lamps(home, [[x, TOP + 3.6, z]], 0xffdc8a, 'Kiri lighthouse beacon', 0.22);
}

function coralTower(batch) {
  const x = CX + CORAL[0], z = CZ + CORAL[1];
  let y = TOP;
  for (let i = 0; i < 4; i++) {
    const radius = 0.55 - i * 0.08;
    batch.add('porthole', drum(radius * 0.92, radius, 0.55, 8), 0xd8c4bc, x, y + 0.27, z);
    batch.add('tile', cone(radius * 1.5, 0.26, 8), 0x4a8a7c, x, y + 0.66, z);
    y += 0.68;
  }
  batch.add('flat', new THREE.CylinderGeometry(0.015, 0.03, 0.5, 6), 0xe0b947, x, y + 0.3, z);
}

function canalBridges(batch) {
  SPOKES.forEach((a) => {
    for (let i = 0; i < 7; i++) {
      const t = i / 6, d = CANAL - 0.5 + t, rise = Math.sin(Math.PI * t) * 0.17;
      batch.add('flat', new THREE.BoxGeometry(0.19, 0.06, 0.42), 0x8a5f42, CX + Math.cos(a) * d, TOP + 0.08 + rise, CZ + Math.sin(a) * d, -a);
      for (const side of [-0.2, 0.2]) {
        batch.add('flat', new THREE.BoxGeometry(0.035, 0.16, 0.035), 0xa5412f,
          CX + Math.cos(a) * d - Math.sin(a) * side, TOP + 0.17 + rise, CZ + Math.sin(a) * d + Math.cos(a) * side);
      }
    }
  });
}

function boat(batch, x, y, z, ry) {
  const hull = new THREE.CylinderGeometry(0.2, 0.12, 0.9, 8);
  hull.rotateX(Math.PI / 2);
  hull.scale(1, 0.6, 1);
  batch.add('flat', hull, 0x7a4a32, x, y, z, ry);
  batch.add('flat', new THREE.CylinderGeometry(0.014, 0.018, 0.62, 5), 0x4a3226, x, y + 0.36, z);
  batch.add('flat', new THREE.BoxGeometry(0.34, 0.3, 0.012), 0xe9dfc6, x, y + 0.46, z, ry);
}

// The basin the pier reaches into, from the island's shore down to the river.
function harbour(parent, lite) {
  paintedGround(parent, 'Kiri harbour water', { x: CX, y: GY + 0.07, z: CZ + 8.3, radius: 4.6, lite, draw: (g, r) => {
    const pool = (rx, rz, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, rx, rz, 0, 0, Math.PI * 2); g.fill(); };
    pool(4.05, 3.2, '#8f9a8a'); pool(3.8, 2.95, '#d3d6cb'); pool(3.62, 2.78, '#2f6f84'); pool(2.7, 2.0, '#3a8196');
    g.strokeStyle = 'rgba(214,244,250,.6)'; g.lineWidth = 0.035;
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()), x = Math.cos(a) * d * 3.3, z = Math.sin(a) * d * 2.5;
      g.beginPath(); g.moveTo(x - 0.14, z); g.quadraticCurveTo(x, z - 0.05, x + 0.14, z); g.stroke();
    }
  } });
}

function mistPort(parent, lite) {
  const home = group(parent, 'Kiri landmark - Mist Port');
  harbour(home, lite);
  const batch = craft(home, 'Kiri port', { lite });
  const z = CZ + 5.7, deck = TOP + 0.02;
  for (let i = 0; i < 22; i++) batch.add('flat', new THREE.BoxGeometry(2.0, 0.09, 0.155), i % 3 ? 0x7a5238 : 0x8c6244, CX, deck, z + i * 0.17);
  for (const side of [-0.9, 0.9]) {
    for (let i = 0; i < 5; i++) batch.add('flat', new THREE.CylinderGeometry(0.055, 0.065, 1.0, 7), 0x55382a, CX + side, deck - 0.42, z + 0.15 + i * 0.86);
  }
  const lights = [];
  for (const side of [-1.15, 1.15]) {
    batch.add('porthole', drum(0.3, 0.36, 1.7, 14), 0xa9c0ca, CX + side, TOP + 0.85, z - 0.1);
    batch.add('tile', tiledDome(0.38, 0.9, 16), 0x3f7382, CX + side, TOP + 1.7, z - 0.1);
    lights.push([CX + side, TOP + 2.14, z - 0.1]);
    for (const dz of [1.5, 3.4]) lights.push([CX + side * 0.78, deck + 0.3, z + dz]);
    for (const dz of [1.5, 3.4]) batch.add('flat', new THREE.BoxGeometry(0.05, 0.3, 0.05), 0x55382a, CX + side * 0.78, deck + 0.15, z + dz);
  }
  boat(batch, CX - 1.75, GY + 0.18, z + 1.7, 0.2);
  boat(batch, CX + 1.8, GY + 0.18, z + 2.7, -0.35);
  batch.finish();
  lamps(home, lights, 0x9fe8f0, 'Kiri port lamps', 0.065);
}

export function raiseKiri(parent, { lite }) {
  const r = rng(6107);
  const batch = craft(parent, 'Kiri', { lite });
  island(parent, batch, lite);
  houses(batch, r, lite);
  mizukageTower(parent, batch);
  coralTower(batch);
  canalBridges(batch);
  // Reeds around the shore.
  for (let i = 0; i < (lite ? 90 : 220); i++) {
    const a = r() * Math.PI * 2;
    if (apart(a, Math.PI / 2) < 0.28) continue;
    const d = 5.55 + r() * 0.35, h = 0.18 + r() * 0.26;
    batch.add('flat', new THREE.ConeGeometry(0.028, h, 4), r() < 0.5 ? 0x5f8a62 : 0x7fa36a, CX + Math.cos(a) * d, TOP + h / 2 - 0.03, CZ + Math.sin(a) * d);
  }
  batch.finish();
  lighthouse(parent, lite);
  mistPort(parent, lite);
  lamps(parent, Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2 + 0.06;
    return [CX + Math.cos(a) * (CANAL - 0.46), TOP + 0.24, CZ + Math.sin(a) * (CANAL - 0.46)];
  }), 0x9fe8f0, 'Kiri canal lamps', 0.045);
  haze(parent, Array.from({ length: lite ? 14 : 30 }, () => {
    const a = r() * Math.PI * 2, d = 3.4 + r() * 3.6, size = 0.9 + r() * 1.2;
    return [CX + Math.cos(a) * d, GY + 0.3 + r() * 0.5, CZ + Math.sin(a) * d, size * 1.6, size * 0.28, size];
  }), 'Kiri mist banks', 0.22);
}
