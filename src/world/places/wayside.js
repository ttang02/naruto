/* What lines the roads and clearings: the forest hamlets, shrines, watch posts,
   camps, rice terraces and the carts of the trade convoys. */
import * as THREE from 'three';
import { rng, batchFor, drum, lamps, house, torii, tree, pine, stone, beam, walls, pagoda } from './kit.js';
import { ground } from '../environment/ground.js';

const SIDING = [0xf2e0b4, 0xe8cc98, 0xf6ecd0, 0xdcb88a];

/* A hamlet of `count` houses round a lookout; `home` stands at height 0, so
   each house takes the height of the ground under it. */
export function buildHamlet(home, { count, scale = 1, roof, wall, snow = false, seed }) {
  const batch = batchFor(home, 'Atlas hamlet');
  const r = rng(seed);
  const height = (x, z) => ground.heightAt(home.position.x + x, home.position.z + z);
  const roofs = [roof, new THREE.Color(roof).offsetHSL(0.02, 0, 0.08).getHex(), new THREE.Color(roof).offsetHSL(-0.02, 0, -0.07).getHex()];
  const placed = [[0, 0, 0.55]];
  const lit = [];
  const reach = (1.2 + count * 0.085) * scale;
  for (let attempt = 0; attempt < 700 && placed.length <= count; attempt++) {
    const a = r() * Math.PI * 2, d = 0.6 + Math.sqrt(r()) * reach;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8, size = (0.3 + r() * 0.12) * scale;
    if (placed.some(([px, pz, ps]) => Math.hypot(x - px, z - pz) < size + ps)) continue;
    placed.push([x, z, size]);
    // The house and its plinth share one footprint and one heading. The floor
    // sits at the mean of the ground under the four corners, and the plinth
    // runs down to the lowest of them: on a slope only the downhill half of
    // the drop shows, instead of a block turned across the house.
    const w = size * 1.65, d2 = size * 1.25, tall = size * (1.05 + r() * 0.5), ry = Math.atan2(-x, -z) + (r() - 0.5) * 0.4;
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => {
      const lx = sx * w * 0.53, lz = sz * d2 * 0.53;
      return height(x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry));
    });
    // A bank too steep for a footing is left to the trees: another spot is tried.
    if (Math.max(...corners) - Math.min(...corners) > 0.45) { placed.pop(); continue; }
    const floor = corners.reduce((sum, c) => sum + c, 0) / 4 + 0.03, low = Math.min(...corners) - 0.1;
    batch.add('stone', walls(w * 1.06, floor - low, d2 * 1.06), 0xa89e8a, x, (floor + low) / 2, z, ry);
    house(batch, x, floor, z, { w, d: d2, h: tall, rise: size * 0.72, wall: wall ?? SIDING[placed.length % 4], roof: roofs[placed.length % 3], ry });
    // A window beside the door lights up at night.
    lit.push([x + Math.sin(ry) * (d2 / 2 + 0.03) + Math.cos(ry) * w * 0.28, floor + tall * 0.62, z + Math.cos(ry) * (d2 / 2 + 0.03) - Math.sin(ry) * w * 0.28]);
    const y = floor - 0.07;
    if (snow) batch.add('flat', new THREE.BoxGeometry(size * 1.2, 0.07, size * 0.3), 0xf6fbff, x, y + 0.07 + tall + size * 0.72, z, Math.atan2(-x, -z));
  }
  lamps(home, lit, snow ? 0xbfe4ff : 0xffc46a, 'Hamlet window lamps', 0.045 * scale);
  const y = height(0, 0);
  batch.add('stone', drum(0.34 * scale, 0.46 * scale, 0.6, 10, 0.3, 0.3), 0xb4aa94, 0, y + 0.2, 0);
  pagoda(batch, 0, y + 0.5, 0, { levels: 2, size: 0.65 * scale, roof, snow });
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2, d = reach + 0.55 + r() * 0.5, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8;
    const base = height(x, z) - 0.05, size = (0.65 + r() * 0.3) * scale;
    if (snow) pine(batch, x, base, z, size, { color: 0x4a7c78, snow: true });
    else (i % 2 ? tree : pine)(batch, x, base, z, size);
  }
  batch.finish();
}

export function buildShrine(home) {
  const batch = batchFor(home, 'Micro landmark - roadside shrine');
  torii(batch, 0, 0, 0.3, 1.5);
  batch.add('stone', walls(0.6, 0.24, 0.5), 0xb4aa94, 0, 0.1, -0.7);
  house(batch, 0, 0.22, -0.7, { w: 0.42, d: 0.34, h: 0.32, rise: 0.22, wall: 0xd0452f, roof: 0x4a3430 });
  for (const x of [-0.7, 0.7]) stone(batch, x, -0.05, -0.2, 0.17, 0xc2baa4);
  batch.finish();
  lamps(home, [[0, 0.38, -0.5], [-0.7, 0.3, -0.2], [0.7, 0.3, -0.2]], 0xffc46a, 'Shrine lanterns', 0.045);
}

export function buildWatchPost(home) {
  const batch = batchFor(home, 'Micro landmark - watch post');
  for (const [x, z] of [[-0.55, -0.45], [0.55, -0.45], [-0.55, 0.45], [0.55, 0.45]]) beam(batch, [x, -0.3, z], [x * 0.75, 2.0, z * 0.75], 0.07, 0x7a5236);
  beam(batch, [-0.5, 0.4, 0.4], [0.45, 1.5, 0.36], 0.03, 0x8a6240);
  batch.add('flat', new THREE.BoxGeometry(1.2, 0.12, 1.05), 0x9a6a40, 0, 2.05, 0);
  for (const [x, z, w, d] of [[0, 0.5, 1.2, 0.05], [0, -0.5, 1.2, 0.05], [-0.58, 0, 0.05, 1.0], [0.58, 0, 0.05, 1.0]]) batch.add('flat', new THREE.BoxGeometry(w, 0.28, d), 0xb4855a, x, 2.25, z);
  for (const x of [-0.5, 0.5]) beam(batch, [x, 2.1, -0.4], [x, 2.85, -0.4], 0.035, 0x7a5236);
  batch.add('tile', new THREE.ConeGeometry(0.98, 0.6, 4), 0xa0503a, 0, 3.05, 0, Math.PI / 4);
  batch.finish();
  lamps(home, [[0, 2.75, 0.2]], 0xffb04a, 'Watch post lantern', 0.07);
}

export function buildCamp(home) {
  const batch = batchFor(home, 'Micro landmark - ninja camp');
  [[-0.95, -0.2, 0xd8bc82], [0.95, -0.3, 0x86a06a]].forEach(([x, z, canvas]) => {
    batch.add('flat', new THREE.ConeGeometry(0.72, 0.95, 5), canvas, x, 0.45, z, 0.4);
    batch.add('flat', new THREE.ConeGeometry(0.24, 0.52, 3).scale(1, 1, 0.15), 0x4a3430, x, 0.26, z + 0.58, 0);
    beam(batch, [x, 0.85, z], [x, 1.12, z], 0.025, 0x5a3a28);
  });
  for (let i = 0; i < 8; i++) stone(batch, Math.cos(i * 0.785) * 0.24, -0.03, 0.55 + Math.sin(i * 0.785) * 0.24, 0.08, 0x9a948a);
  for (const ry of [0.5, -0.5]) batch.add('flat', new THREE.CylinderGeometry(0.04, 0.05, 0.36, 6), 0x7a5236, 0, 0.09, 0.55, ry, 0, Math.PI / 2);
  batch.finish();
  lamps(home, [[0, 0.22, 0.55]], 0xff9a3c, 'Camp fire', 0.13);
}

export function buildFarm(home) {
  const batch = batchFor(home, 'Micro landmark - rice terraces');
  for (let i = 0; i < 5; i++) {
    const w = 3.4 - i * 0.34, y = 0.04 + (4 - i) * 0.1, z = (i - 2) * 0.58;
    batch.add('flat', new THREE.BoxGeometry(w + 0.14, y + 0.5, 0.58), 0x9a7c54, 0, (y - 0.5) / 2, z);
    batch.add('flat', new THREE.BoxGeometry(w, 0.03, 0.44), i % 2 ? 0x9ccc58 : 0x7cc4d4, 0, y + 0.015, z);
    if (i % 2) for (let k = 0; k < 14; k++) batch.add('flat', new THREE.ConeGeometry(0.035, 0.14, 4), 0x6aa83a, -w / 2 + 0.12 + k * ((w - 0.24) / 13), y + 0.09, z);
  }
  house(batch, 2.35, 0, 0, { w: 0.8, d: 0.62, h: 0.48, wall: 0xe8cc98, roof: 0xc0a050 });
  batch.finish();
  lamps(home, [[2.5, 0.3, 0.33]], 0xffc46a, 'Farmhouse lamp', 0.045);
}

/* A covered cart, its nose towards +z. */
export function buildCart(home, canvas) {
  const batch = batchFor(home, 'Trade convoy cart');
  batch.add('flat', new THREE.BoxGeometry(0.7, 0.22, 1.05), 0x9a6a40, 0, 0.36, 0);
  batch.add('flat', new THREE.CylinderGeometry(0.4, 0.4, 0.8, 12, 1, false, -Math.PI / 2, Math.PI), canvas, 0, 0.47, -0.08, 0, -Math.PI / 2);
  for (const x of [-0.42, 0.42]) for (const z of [-0.34, 0.34]) {
    batch.add('flat', new THREE.CylinderGeometry(0.19, 0.19, 0.07, 12), 0x5a3a28, x, 0.2, z, 0, 0, Math.PI / 2);
    batch.add('flat', new THREE.CylinderGeometry(0.06, 0.06, 0.1, 8), 0xc99a62, x, 0.2, z, 0, 0, Math.PI / 2);
  }
  for (const x of [-0.2, 0.2]) beam(batch, [x, 0.34, 0.52], [x, 0.3, 1.05], 0.03, 0x5a3a28);
  batch.finish();
}
