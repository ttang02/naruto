/* Amegakure: a city of steel towers standing in its own lake under the rain,
   tied together by pipes and walkways, its lamps always lit. */
import * as THREE from 'three';
import { rng, batchFor, drum, cone, paintedGround, lamps, beam } from './kit.js';
import { ground } from '../environment/ground.js';

const WALLS = [0x8fa3bd, 0x7a8ca8, 0xa2b3c6, 0x6f86a4];
const ROOFS = [0x55627e, 0x47536e, 0x667892];
const PIPE = 0x9aa4ae, RUST = 0xb07a55;
// x, z, height, radius
const TOWERS = [
  [-2.9, -2.1, 4.6, 0.62], [-0.7, -3.2, 6.4, 0.72], [2.1, -2.3, 4.2, 0.6], [3.7, -0.3, 3.1, 0.5],
  [-3.7, 0.3, 3.4, 0.52], [-2.4, 2.2, 2.8, 0.56], [2.8, 1.9, 5.2, 0.66], [0.8, 3.2, 2.5, 0.52],
  [-1.2, 3.5, 1.9, 0.44], [1.9, 0.2, 3.8, 0.5], [-1.8, -0.2, 5.4, 0.56], [-0.2, -1.5, 3.2, 0.42],
];
const NEEDLES = [[-4.2, -2.8, 8.2], [4.1, -2.1, 7.2], [-4.4, 2.4, 6.4], [4.2, 2.7, 8.8]];

function tower(batch, x, z, h, r, wall, roof) {
  batch.add('stone', drum(r * 1.2, r * 1.34, 0.4, 14, 0.4, 0.4), 0x77828e, x, 0.2, z);
  batch.add('slit', drum(r * 0.86, r, h, 16, 0.34, 0.5), wall, x, 0.4 + h / 2, z);
  for (let y = 1.5; y < h - 0.3; y += 1.45) batch.add('flat', new THREE.CylinderGeometry(r * 1.14, r * 1.06, 0.11, 16), roof, x, 0.4 + y, z);
  batch.add('flat', new THREE.CylinderGeometry(r * 1.2, r * 0.9, 0.2, 16), roof, x, 0.48 + h, z);
  batch.add('tile', cone(r * 1.16, r * 1.25, 16), roof, x, 0.58 + h + r * 0.62, z);
  batch.add('flat', new THREE.CylinderGeometry(0.02, 0.045, 0.5, 6), PIPE, x, 0.58 + h + r * 1.4, z);
}

export function buildAme(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Amegakure');
  const walkways = batchFor(detail, 'Amegakure walkways');
  const r = rng(241);

  batch.add('stone', drum(5.55, 5.8, 0.5, lite ? 28 : 48, 0.7, 0.5), 0x6c7884, 0, -0.12, 0);
  paintedGround(main, 'Amegakure rain lake', { x: 0, y: 0.15, z: 0, radius: 5.5, lite, draw: (g, random) => {
    g.fillStyle = '#3f6c88'; g.fillRect(-6, -6, 12, 12);
    for (let i = 0; i < 260; i++) {
      const a = random() * Math.PI * 2, d = Math.sqrt(random()) * 5.4;
      g.strokeStyle = i % 3 ? 'rgba(170,214,232,.55)' : 'rgba(36,66,92,.7)'; g.lineWidth = 0.025 + random() * 0.03;
      g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 0.1 + random() * 0.3, 0.04 + random() * 0.1, 0, 0, Math.PI * 2); g.stroke();
    }
    g.strokeStyle = '#98a4ae'; g.lineWidth = 0.34;
    TOWERS.forEach(([x, z]) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(x, z); g.stroke(); });
  } });

  // The great tower in three shrinking storeys, and the antenna that signals.
  [[1.22, 3.6, 0.4], [0.9, 3.0, 4.2], [0.62, 2.4, 7.4]].forEach(([radius, h, base], i) => {
    batch.add('slit', drum(radius * 0.86, radius, h, 20, 0.34, 0.5), WALLS[i], 0, base + h / 2, 0.3);
    batch.add('flat', new THREE.CylinderGeometry(radius * 1.24, radius * 0.96, 0.24, 20), ROOFS[1], 0, base + h + 0.1, 0.3);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      beam(batch, [Math.cos(a) * radius * 1.35, base, 0.3 + Math.sin(a) * radius * 1.35], [Math.cos(a) * radius, base + h, 0.3 + Math.sin(a) * radius], 0.07, PIPE);
    }
  });
  batch.add('tile', cone(0.86, 1.3, 20), ROOFS[0], 0, 10.7, 0.3);
  beam(batch, [0, 11, 0.3], [0, 13.5, 0.3], 0.05, PIPE);
  for (const y of [11.9, 12.5]) batch.add('flat', new THREE.TorusGeometry(0.24, 0.025, 6, 18), RUST, 0, y, 0.3, 0, Math.PI / 2);

  TOWERS.forEach(([x, z, h, radius], i) => tower(batch, x, z, h, radius, WALLS[i % WALLS.length], ROOFS[i % ROOFS.length]));
  NEEDLES.forEach(([x, z, h]) => {
    batch.add('slit', drum(0.22, 0.46, h, 10, 0.4, 0.9), 0x7487a2, x, h / 2, z);
    batch.add('tile', cone(0.34, 0.9, 10), ROOFS[1], x, h + 0.45, z);
  });

  // Pipes from tower to tower, and the high one between two needles.
  TOWERS.forEach(([x, z, h], i) => {
    const [nx, nz, nh] = TOWERS[(i + 1) % TOWERS.length];
    const y = 0.6 + Math.min(h, nh) * (0.45 + (i % 3) * 0.2);
    beam(batch, [x, y, z], [nx, y, nz], 0.075, i % 3 ? PIPE : RUST);
  });
  beam(batch, [-4.2, 6.2, -2.8], [4.1, 5.8, -2.1], 0.08, RUST);

  for (let i = 0; i < 6; i++) {
    const [ax, az] = TOWERS[i * 2], [bx, bz] = TOWERS[(i * 2 + 5) % TOWERS.length];
    const run = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax), y = 1.3 + (i % 3) * 0.45;
    walkways.add('flat', new THREE.BoxGeometry(run, 0.08, 0.34), 0x6a7684, (ax + bx) / 2, y, (az + bz) / 2, ry);
    walkways.add('flat', new THREE.BoxGeometry(run, 0.035, 0.035), RUST, (ax + bx) / 2, y + 0.2, (az + bz) / 2, ry);
  }

  const lit = [];
  TOWERS.forEach(([x, z, h, radius]) => {
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (r() - 0.5) * 1.8;
      lit.push([x + Math.cos(a) * radius, 0.8 + r() * (h - 0.6), z + Math.sin(a) * radius]);
    }
  });
  NEEDLES.forEach(([x, z, h]) => lit.push([x, h + 0.98, z]));
  lamps(main, lit, 0xffbf6a, 'Amegakure window lamps', 0.07);
  batch.finish();
  walkways.finish();
}
