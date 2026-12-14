/* Iwagakure: stone towers under tiled cones, a crown of needles to the north,
   an aqueduct to the west and a suspended bridge at the southern door. */
import * as THREE from 'three';
import { canvasTexture } from '../konoha/paint.js';
import { rng, craft, group, drum, cone, dome, crag, paintedGround, speckle, picture, lamps, ropeBridge, sealTexture } from './kit.js';

const CX = -36, CZ = -14, GY = 1.2;
const WALLS = [0xd6c8ac, 0xbfb29d, 0xe0d3ba, 0xada08f, 0xcdb795];
const ROOFS = [0x9a523c, 0x7d4436, 0x55707a, 0xa8703f, 0x6b5a52];
const STONE = { base: 0x9d927f, light: 0xbfb39a, dark: 0x6e655a, top: 0x93987a };
// x, z from the centre, height, foot radius: the needles behind the village.
const NEEDLES = [[-5.9, -0.8, 4.4, 1.25], [-4.9, -3.2, 6.1, 1.35], [-3.2, -4.8, 5.0, 1.2], [-1.3, -5.4, 7.4, 1.4],
  [1.0, -5.1, 5.6, 1.15], [2.7, -5.0, 7.9, 1.35], [4.5, -3.4, 5.4, 1.3], [5.8, -1.2, 4.6, 1.2], [6.1, 1.5, 2.7, 0.95], [-6.2, 2.0, 2.4, 0.9]];
const FALLS = [3, 5, 6];

function ground(parent, lite) {
  paintedGround(parent, 'Iwa painted ground', { x: CX, y: GY + 0.045, z: CZ, radius: 7.4, lite, draw: (g, r) => {
    g.fillStyle = '#b7ab92'; g.fillRect(-8, -8, 16, 16);
    speckle(g, r, 7.4, ['rgba(214,202,176,.55)', 'rgba(132,122,104,.35)', 'rgba(140,146,106,.3)'], 650, 0.3);
    g.strokeStyle = '#d8ccb0';
    for (const [radius, width] of [[1.55, 0.42], [3.4, 0.22]]) { g.lineWidth = width; g.beginPath(); g.arc(0, 0, radius, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 0.55; g.beginPath(); g.moveTo(0, 1.4); g.lineTo(0, 7.4); g.stroke();
    g.lineWidth = 0.22;
    for (const a of [0.45, 2.7, 3.7, 5.7]) { g.beginPath(); g.moveTo(Math.cos(a) * 1.4, Math.sin(a) * 1.4); g.lineTo(Math.cos(a) * 5.6, Math.sin(a) * 5.6); g.stroke(); }
    g.strokeStyle = 'rgba(84,74,60,.45)'; g.lineWidth = 0.025;
    for (let i = 0; i < 160; i++) {
      let x = (r() - 0.5) * 12, z = (r() - 0.5) * 12;
      g.beginPath(); g.moveTo(x, z);
      for (let k = 0; k < 3; k++) { x += (r() - 0.5) * 0.5; z += (r() - 0.5) * 0.5; g.lineTo(x, z); }
      g.stroke();
    }
  } });
}

function needles(batch, r, lite) {
  NEEDLES.forEach(([x, z, height, base], i) => {
    batch.raw('rock', crag(CX + x, CZ + z, { base, crown: base * 0.26, height, floor: GY, seed: 11 + i, palette: STONE, sides: lite ? 9 : 14, levels: lite ? 6 : 10 }));
    // A shoulder of rock at its foot.
    const side = r() < 0.5 ? -1 : 1;
    batch.raw('rock', crag(CX + x + side * base * 0.7, CZ + z + base * 0.45, { base: base * 0.55, crown: base * 0.2, height: height * 0.4, floor: GY, seed: 31 + i, palette: STONE, sides: 9, levels: 4 }));
    // Dwellings cut into the face that looks at the village.
    if (height > 4.5) {
      for (let k = 0; k < 3; k++) {
        const y = height * (0.26 + k * 0.2), reach = base * (1 - (y / height) ** 0.75 * 0.74) * 0.92;
        const px = CX + x + (k - 1) * 0.22, pz = CZ + z + reach;
        batch.add('slit', drum(0.22, 0.24, 0.42, 10, 0.2, 0.42), WALLS[k], px, GY + y, pz);
        batch.add('tile', cone(0.33, 0.3, 10), ROOFS[(i + k) % ROOFS.length], px, GY + y + 0.36, pz);
        batch.add('flat', new THREE.CylinderGeometry(0.3, 0.2, 0.09, 10), 0x6e655a, px, GY + y - 0.24, pz);
      }
    }
  });
}

function towers(batch, r) {
  const placed = [];
  const bridgeheads = [];
  for (let attempt = 0; attempt < 1800; attempt++) {
    const a = r() * Math.PI * 2, d = 1.95 + Math.sqrt(r()) * 3.3;
    const radius = 0.24 + r() * 0.19;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) < radius + 0.34 && z > 0) continue;                       // the avenue
    if (x < -4.35 + radius && Math.abs(z) < 3.9) continue;                     // the aqueduct
    if (z > 4.55) continue;                                                    // the bridge
    if (NEEDLES.some(([nx, nz, , base]) => Math.hypot(x - nx, z - nz) < radius + base * 0.9)) continue;
    if (placed.some((p) => Math.hypot(x - p[0], z - p[1]) < radius + p[2] + 0.09)) continue;
    placed.push([x, z, radius]);
    const h = 0.55 + r() * 0.8 + (z < 0 ? 0.45 : 0);
    const px = CX + x, pz = CZ + z, color = WALLS[Math.floor(r() * WALLS.length)], roof = ROOFS[Math.floor(r() * ROOFS.length)];
    const sides = r() < 0.35 ? 8 : 14;
    batch.add('slit', drum(radius * 0.86, radius, h, sides), color, px, GY + h / 2, pz, r() * 6);
    batch.add('flat', new THREE.CylinderGeometry(radius * 1.02, radius * 0.9, 0.09, sides), 0x7d705f, px, GY + h, pz);
    const kind = r();
    if (kind < 0.62) {
      batch.add('tile', cone(radius * 1.35, radius * 1.5, sides), roof, px, GY + h + radius * 0.76, pz);
      batch.add('flat', new THREE.SphereGeometry(0.045, 8, 6), 0xd9a441, px, GY + h + radius * 1.55, pz);
    } else if (kind < 0.82) {
      batch.add('slit', drum(radius * 0.68, radius * 0.74, 0.36, sides), color, px, GY + h + 0.2, pz);
      batch.add('tile', cone(radius * 1.08, radius * 1.05, sides), roof, px, GY + h + 0.38 + radius * 0.52, pz);
    } else {
      batch.add('flat', dome(radius * 0.92, 0.75, sides), roof, px, GY + h + 0.04, pz);
    }
    batch.add('flat', new THREE.BoxGeometry(0.1, 0.16, 0.03), 0x4a352a, px, GY + 0.08, pz + radius - 0.01);
    if (h > 1.2 && d < 3.5) bridgeheads.push([px, GY + h * 0.8, pz]);
  }
  return bridgeheads;
}

function tsuchikageTower(parent, batch) {
  const at = (key, geometry, color, y) => batch.add(key, geometry, color, CX, GY + y, CZ);
  at('stone', drum(1.02, 1.28, 1.15, 12, 0.6, 0.4), 0xcfc0a2, 0.57);
  at('slit', drum(0.82, 0.92, 0.85, 20, 0.3, 0.42), 0xc4b498, 1.57);
  at('slit', drum(1.16, 0.84, 1.25, 20, 0.3, 0.42), 0xe3d5ba, 2.6);
  at('flat', new THREE.CylinderGeometry(1.28, 1.2, 0.14, 20), 0x7d705f, 3.28);
  at('slit', drum(0.8, 0.86, 0.5, 20), 0xc4b498, 3.6);
  at('tile', cone(1.42, 1.0, 24), 0x9a523c, 4.35);
  at('slit', drum(0.34, 0.36, 0.34, 12), 0xe3d5ba, 4.8);
  at('tile', cone(0.58, 0.6, 16), 0x9a523c, 5.24);
  at('flat', new THREE.SphereGeometry(0.11, 10, 8), 0xd9a441, 5.6);
  picture(parent, new THREE.CircleGeometry(0.44, 32), sealTexture('土', true), 'Iwa earth seal', CX, GY + 2.58, CZ + 1.04);
}

function aqueduct(parent, lite) {
  const home = group(parent, 'Iwa aqueduct channel');
  const batch = craft(home, 'Iwa aqueduct', { lite });
  const x = CX - 4.85, top = GY + 1.85;
  for (let i = 0; i <= 7; i++) {
    const z = CZ - 3.6 + i * 1.03;
    batch.add('stone', new THREE.BoxGeometry(0.34, top - GY - 0.3, 0.26), 0xcdbfa3, x, (GY + top - 0.3) / 2, z);
    // The arch springing towards the next pier.
    if (i < 7) batch.add('stone', new THREE.TorusGeometry(0.45, 0.085, 5, 12, Math.PI), 0xbfb096, x, top - 0.62, z + 0.515, Math.PI / 2);
  }
  batch.add('stone', new THREE.BoxGeometry(0.46, 0.2, 7.55), 0xd6c8ac, x, top - 0.09, CZ);
  for (const side of [-0.2, 0.2]) batch.add('stone', new THREE.BoxGeometry(0.07, 0.17, 7.55), 0xbfb096, x + side, top + 0.08, CZ);
  batch.add('flat', new THREE.BoxGeometry(0.33, 0.06, 7.55), 0x5fb4cc, x, top + 0.04, CZ);
  batch.finish();
}

function suspendedBridge(parent, lite) {
  const home = group(parent, 'Iwa landmark - Suspended Bridge');
  const batch = craft(home, 'Iwa bridge', { lite });
  const z = CZ + 5.3, y = GY + 0.95;
  const posts = [];
  for (const side of [-1, 1]) {
    batch.raw('rock', crag(CX + side * 3.25, z, { base: 0.72, crown: 0.5, height: y - GY, floor: GY, seed: 51 + side, palette: STONE, sides: 10, levels: 4 }));
    batch.add('stone', drum(0.2, 0.24, 0.75, 8, 0.4, 0.4), 0xd6c8ac, CX + side * 3.25, y + 0.36, z);
    batch.add('tile', cone(0.34, 0.34, 8), 0x9a523c, CX + side * 3.25, y + 0.9, z);
    posts.push([CX + side * 3.25, y + 1.14, z]);
  }
  ropeBridge(batch, [CX - 3.0, y, z], [CX + 3.0, y, z], { width: 0.72, sag: 0.24, plank: 0xb4a284, rope: 0x55483a });
  batch.finish();
  for (const x of [-2.0, -1.0, 0, 1.0, 2.0]) posts.push([CX + x, y - 0.2 * Math.cos((x / 3) * (Math.PI / 2)) + 0.16, z + 0.36]);
  lamps(home, posts, 0xffb85c, 'Iwa bridge lamps', 0.06);
}

function waterfalls(parent) {
  const streaks = canvasTexture(64, 256, (g) => {
    const r = rng(88);
    g.fillStyle = '#7cc3d6'; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = r() < 0.6 ? 'rgba(235,252,255,.8)' : 'rgba(55,128,160,.6)';
      g.fillRect(r() * 62, r() * 256, 1 + r() * 4, 14 + r() * 46);
    }
  }, { repeat: false });
  FALLS.forEach((index, i) => {
    const [x, z, height, base] = NEEDLES[index];
    const drop = height * 0.46, slant = (base * 0.62) / height;
    const sheet = picture(parent, new THREE.PlaneGeometry(0.2 + i * 0.05, drop), streaks, 'Iwa waterfall', CX + x + 0.42, GY + drop / 2 + 0.03, CZ + z + base * 0.9);
    sheet.rotation.x = -slant;
    const pool = picture(parent, new THREE.CircleGeometry(0.36 + i * 0.06, 18), streaks, 'Iwa pool', CX + x + 0.42, GY + 0.06, CZ + z + base * 1.12);
    pool.rotation.x = -Math.PI / 2;
  });
}

export function raiseIwa(parent, { lite }) {
  const r = rng(1406);
  const batch = craft(parent, 'Iwa', { lite });
  ground(parent, lite);
  needles(batch, r, lite);
  const heads = towers(batch, r);
  tsuchikageTower(parent, batch);
  // High ropeways from the great tower to the taller towers around it.
  heads.slice(0, 5).forEach((to) => {
    const a = Math.atan2(to[2] - CZ, to[0] - CX);
    ropeBridge(batch, [CX + Math.cos(a) * 1.15, GY + 3.2, CZ + Math.sin(a) * 1.15], to, { width: 0.14, sag: 0.3 });
  });
  batch.finish();
  aqueduct(parent, lite);
  suspendedBridge(parent, lite);
  waterfalls(parent);
}
