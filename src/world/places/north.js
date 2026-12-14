/* The two snowbound seats: the samurai hall of the Land of Iron where the five
   Kage met, and the ice citadel of the Land of Snow. */
import * as THREE from 'three';
import { rng, batchFor, drum, paintedGround, speckle, picture, lamps, tier, pagoda, pine, stone, banner, walls } from './kit.js';
import { ground } from '../environment/ground.js';

const ROOF = 0x4a5a7c, WALL = 0xe8e2d4, TRIM = 0x4a3430;

const snowfield = (main, name, radius, draw) => paintedGround(main, name, { x: 0, y: 0.06, z: 0, radius, lite: ground.lite, draw: (g, random) => {
  g.fillStyle = '#e6eef8'; g.fillRect(-radius, -radius, radius * 2, radius * 2);
  speckle(g, random, radius, ['rgba(255,255,255,.8)', 'rgba(182,204,232,.5)'], 420, 0.28);
  draw?.(g, random);
} });

export function buildIronHall(main, detail) {
  const batch = batchFor(main, 'Land of Iron');
  const yard = batchFor(detail, 'Land of Iron yard');

  snowfield(main, 'Land of Iron snowfield', 5.8, (g) => {
    g.fillStyle = '#c2cad6'; g.fillRect(-0.55, 0, 1.1, 5.8);
  });

  // The hall on its sloped stone base.
  batch.add('stone', drum(Math.SQRT1_2 * 0.9, Math.SQRT1_2, 0.9, 4, 0.3, 0.3).rotateY(Math.PI / 4).scale(5.8, 1, 4.0), 0xaab0bc, 0, 0.45, -0.8);
  tier(batch, 0, 0.9, -0.8, { w: 3.6, d: 2.3, h: 1.1, rise: 0.8, wall: WALL, roof: ROOF, trim: TRIM, snow: true });
  tier(batch, 0, 2.55, -0.8, { w: 2.2, d: 1.5, h: 0.75, rise: 0.9, wall: WALL, roof: ROOF, trim: TRIM, snow: true });
  for (const x of [-0.7, 0.7]) batch.add('flat', new THREE.ConeGeometry(0.09, 0.42, 4), 0xe0b947, x, 4.45, -0.8, 0, 0, -Math.sign(x) * 0.5);
  for (let i = 0; i < 4; i++) batch.add('stone', new THREE.BoxGeometry(1.1, 0.24, 0.32), 0x9aa0ac, 0, 0.78 - i * 0.2, 1.22 + i * 0.27);
  batch.add('flat', new THREE.BoxGeometry(0.6, 0.75, 0.05), TRIM, 0, 1.28, 0.38);

  // One banner for each of the five nations.
  [['火', '#c0422e'], ['風', '#c28a3a'], ['土', '#8a6a4a'], ['雷', '#c9a228'], ['水', '#3a78a8']].forEach(([character, cloth], i) => {
    const x = -2.4 + i * 1.2 + (i > 2 ? 0.2 : i < 2 ? -0.2 : 0);
    const z = i === 2 ? 0.62 : 1.5;
    const y = i === 2 ? 2.2 : 0;
    yard.add('flat', new THREE.CylinderGeometry(0.03, 0.04, 1.7, 6), TRIM, x, y + 0.85, z - 0.02);
    yard.add('flat', new THREE.BoxGeometry(0.6, 0.05, 0.05), TRIM, x, y + 1.66, z);
    picture(detail, new THREE.PlaneGeometry(0.5, 1.0), banner(character, cloth), `Iron summit banner ${character}`, x, y + 1.12, z + 0.02);
  });

  // The fortified wall, its gate and two watch towers.
  for (const x of [-2.75, 2.75]) {
    batch.add('stone', walls(3.1, 0.85, 0.42), 0xa4aab8, x, 0.42, 2.85);
    batch.add('flat', new THREE.BoxGeometry(3.15, 0.14, 0.54), 0xf4f9ff, x, 0.9, 2.85);
  }
  for (const x of [-0.95, 0.95]) batch.add('stone', walls(0.42, 1.35, 0.55), 0x8a909e, x, 0.67, 2.85);
  tier(batch, 0, 1.35, 2.85, { w: 2.0, d: 0.5, h: 0.22, rise: 0.4, wall: WALL, roof: ROOF, trim: TRIM, snow: true });
  for (const x of [-4.5, 4.5]) {
    batch.add('stone', drum(0.7, 0.88, 1.5, 12, 0.35, 0.35), 0x9aa0ac, x, 0.75, 2.2);
    pagoda(batch, x, 1.5, 2.2, { levels: 2, size: 1.0, wall: WALL, roof: ROOF, trim: TRIM, snow: true });
  }
  lamps(main, [[-0.62, 1.0, 3.16], [0.62, 1.0, 3.16], [-0.55, 1.55, 0.45], [0.55, 1.55, 0.45]], 0xffc46a, 'Iron hall lanterns', 0.09);

  const r = rng(63);
  for (const [x, z] of [[-4.2, -0.4], [-3.7, -2.2], [4.1, -0.8], [3.6, -2.4], [-2.2, 4.0], [2.4, 4.1], [-4.6, 3.6], [4.7, 3.8]]) {
    pine(yard, x, 0, z, 1.0 + r() * 0.45, { color: 0x3a6a58, snow: true });
  }
  batch.finish();
  yard.finish();
}

const ICE = [0xcfeeff, 0xa6d8f4, 0xe8f8ff, 0x8ac4ec];

function spire(batch, x, z, radius, height, tone) {
  batch.add('flat', new THREE.CylinderGeometry(radius * 0.8, radius, height, 6), ICE[tone], x, height / 2, z);
  batch.add('flat', new THREE.CylinderGeometry(radius * 1.04, radius * 0.9, 0.16, 6), ICE[2], x, height, z);
  batch.add('flat', new THREE.ConeGeometry(radius * 0.92, radius * 2.6, 6), ICE[(tone + 1) % 4], x, height + radius * 1.34, z);
}

export function buildSnowCitadel(main, detail) {
  const batch = batchFor(main, 'Land of Snow');
  const around = batchFor(detail, 'Land of Snow ice');
  const r = rng(88);

  snowfield(main, 'Land of Snow frozen lake', 5.6, (g, random) => {
    g.fillStyle = '#a9d4ee'; g.beginPath(); g.arc(0, 1.4, 3.3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 0.04;
    for (let i = 0; i < 24; i++) {
      let x = (random() - 0.5) * 5, z = 1.4 + (random() - 0.5) * 5;
      g.beginPath(); g.moveTo(x, z);
      for (let k = 0; k < 3; k++) { x += random() - 0.5; z += random() - 0.5; g.lineTo(x, z); }
      g.stroke();
    }
  });

  batch.add('flat', new THREE.CylinderGeometry(3.0, 3.5, 0.9, 8), ICE[1], 0, 0.45, -0.8);
  spire(batch, 0, -0.8, 1.15, 4.8, 0);
  spire(batch, 0, -0.8, 0.7, 6.4, 2);
  [[-2.3, -0.4, 0.55, 3.0], [2.3, -0.4, 0.55, 3.0], [-1.4, -2.5, 0.5, 3.8], [1.4, -2.5, 0.5, 3.8], [-1.35, 0.9, 0.42, 2.4], [1.35, 0.9, 0.42, 2.4]]
    .forEach(([x, z, radius, height], i) => spire(batch, x, z, radius, height, i % 4));
  batch.add('flat', new THREE.TorusGeometry(0.62, 0.16, 6, 20, Math.PI), ICE[2], 0, 0.9, 1.95);
  lamps(main, [[0, 3.4, 0.32], [0, 5.9, -0.12], [-2.3, 2.2, 0.14], [2.3, 2.2, 0.14]], 0x9fe8ff, 'Snow citadel lights', 0.14);

  // The ice bridge arching over the lake.
  for (let i = 0; i < 14; i++) {
    const t = (i + 0.5) / 14, y = 0.55 + Math.sin(t * Math.PI) * 0.65, slope = Math.cos(t * Math.PI) * 0.45;
    around.add('flat', new THREE.BoxGeometry(0.95, 0.16, 0.34), ICE[i % 2 ? 0 : 2], 0, y, 2.2 + t * 3.4, 0, -slope);
    if (i % 3 === 1) for (const x of [-0.44, 0.44]) around.add('flat', new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), ICE[3], x, y + 0.3, 2.2 + t * 3.4);
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 3.6 + r() * 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d - 0.3;
    if (Math.abs(x) < 0.9 && z > 1) continue;
    const h = 0.5 + r() * 1.3;
    around.add('flat', new THREE.OctahedronGeometry(0.26 + r() * 0.14).scale(1, h * 2, 1), ICE[i % 4], x, h * 0.4, z, r() * 3, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4);
  }
  for (const [x, z] of [[-4.4, 1.8], [4.4, 2.0], [-3.8, -2.8], [3.9, -2.6]]) pine(around, x, 0, z, 1.2, { color: 0x4a7c78, snow: true });
  stone(around, -3.2, 0, 3.4, 0.4, 0xdce8f4);
  batch.finish();
  around.finish();
}
