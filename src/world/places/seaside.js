/* The places of the sea: the drowned spiral city of Uzushio, the fishing
   village of the Land of Waves and the great bridge it was freed by. */
import * as THREE from 'three';
import { rng, batchFor, drum, crag, paintedGround, speckle, picture, lamps, house, torii, tree, stone, beam, banner, walls } from './kit.js';
import { ground } from '../environment/ground.js';

const SEA = -2.5;
const RUIN = { base: 0x9c9a8c, light: 0xc2bda8, dark: 0x6c6a66, top: 0x7aa25a };
const STONES = [0xc9c2ac, 0xb2ac9a, 0xded6bc], SEAL = 0xc84a34;

export function buildUzushio(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Uzushio');
  const rubble = batchFor(detail, 'Uzushio rubble');
  const r = rng(52);
  const floor = SEA - 0.3 - main.position.y;

  batch.raw('rock', crag(0, 0, { base: 4.7, crown: 4.15, height: 0.18 - floor, floor, seed: 9, palette: RUIN, sides: lite ? 22 : 34, levels: 5, rough: 0.18 }));
  paintedGround(main, 'Uzushio sealed pavement', { x: 0, y: 0.25, z: 0, radius: 4.2, lite, draw: (g, random) => {
    g.fillStyle = '#c4bfa8'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.2, ['rgba(222,216,194,.7)', 'rgba(120,150,96,.5)', 'rgba(140,134,122,.4)'], 300, 0.24);
    g.strokeStyle = '#b5432f'; g.lineWidth = 0.2; g.beginPath();
    for (let i = 0; i <= 160; i++) {
      const t = i / 160, a = t * Math.PI * 6, d = 0.2 + t * 2.5;
      g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
    }
    g.stroke();
  } });

  // Broken city ring: what still stands of the round wall.
  for (let i = 0; i < 26; i++) {
    if (i % 7 === 3 || i % 11 === 5) continue;
    const a = (i / 26) * Math.PI * 2, h = 0.45 + r() * (Math.sin(a) < -0.2 ? 1.7 : 0.7);
    const x = Math.cos(a) * 3.6, z = Math.sin(a) * 3.6, ry = -a - Math.PI / 2;
    batch.add('stone', walls(0.82, h, 0.34), STONES[i % 3], x, 0.2 + h / 2, z, ry);
    if (h > 1.3) batch.add('flat', new THREE.BoxGeometry(0.36, 0.34, 0.38), STONES[2], x, 0.37 + h, z, ry);
  }
  // The spiral monument on its plinth.
  batch.add('stone', drum(0.75, 0.95, 0.7, 16, 0.4, 0.35), STONES[1], 0, 0.55, -1.2);
  batch.add('stone', new THREE.CylinderGeometry(1.7, 1.7, 0.28, 26), STONES[1], 0, 2.45, -1.38, 0, Math.PI / 2);
  const coil = [];
  for (let i = 0; i < 58; i++) {
    const t = i / 57, a = t * Math.PI * 5.6, d = 1.5 * (1 - t) + 0.1;
    coil.push(new THREE.Vector3(Math.cos(a) * d, 2.45 + Math.sin(a) * d, -1.17));
  }
  batch.add('flat', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 110, 0.11, 7, false), SEAL);
  // Tide shrines, and a drowned tower leaning.
  for (const a of [0.5, Math.PI / 2, Math.PI - 0.5]) torii(batch, Math.cos(a) * 2.9, 0.22, Math.sin(a) * 2.9, 0.8, -a + Math.PI / 2, SEAL);
  batch.add('stone', drum(0.5, 0.62, 2.6, 12, 0.4, 0.45), STONES[0], -2.1, 1.3, -1.5, 0, 0, 0.12);
  batch.add('tile', new THREE.ConeGeometry(0.72, 0.6, 12), 0x9a4a38, -2.3, 2.85, -1.5, 0, 0, 0.2);
  batch.add('stone', drum(0.34, 0.4, 1.9, 10, 0.4, 0.4), STONES[2], 2.0, 0.55, -0.4, 0.6, 0, 1.32);
  tree(rubble, 2.4, 0.2, -1.9, 1.1);
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2, d = 1.2 + r() * 2.8;
    stone(rubble, Math.cos(a) * d, 0.2, Math.sin(a) * d, 0.08 + r() * 0.17, STONES[i % 3]);
  }
  // Fallen blocks in the swell around the island.
  for (let i = 0; i < 12; i++) {
    const a = r() * Math.PI * 2, d = 4.9 + r() * 0.9;
    batch.add('stone', walls(0.5 + r() * 0.5, 0.7, 0.4), STONES[i % 3], Math.cos(a) * d, SEA - main.position.y + 0.1, Math.sin(a) * d, r() * 3, 0, (r() - 0.5) * 0.8);
  }
  batch.finish();
  rubble.finish();
}

const PLANKS = [0xc9a06a, 0xb4875a, 0xd8b682, 0x9c7a56];
const PATCHED = [0x8a6a4c, 0x5f7f82, 0x9a5c42, 0x6e6a5a];

function boat(batch, x, y, z, ry) {
  const hull = new THREE.SphereGeometry(0.34, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.75, 0.6, 0.65);
  batch.add('flat', hull, 0x8a5a34, x, y + 0.2, z, ry);
  batch.add('flat', new THREE.BoxGeometry(1.14, 0.04, 0.38), 0xc99a62, x, y + 0.2, z, ry);
  batch.add('flat', new THREE.CylinderGeometry(0.018, 0.022, 0.75, 5), 0x5a3a28, x, y + 0.57, z);
  batch.add('flat', new THREE.ConeGeometry(0.24, 0.46, 3).scale(1, 1, 0.12), 0xf4ead0, x, y + 0.66, z, ry);
}

export function buildWaveVillage(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Land of Waves');
  const dock = batchFor(detail, 'Land of Waves harbour');
  const r = rng(404);

  paintedGround(main, 'Land of Waves sand', { x: 0, y: 0.05, z: 0, radius: 4.6, lite, draw: (g, random) => {
    g.fillStyle = '#e4cf9a'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.6, ['rgba(244,228,182,.75)', 'rgba(188,160,112,.45)', 'rgba(128,156,92,.35)'], 380, 0.2);
    g.strokeStyle = '#c2a474'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-3.4, 1.8); g.quadraticCurveTo(0, 0.3, 4.4, 2.6); g.stroke();
    // The creek the boats lie in, with its wet edge and a line of foam.
    const shore = () => { g.beginPath(); g.moveTo(-5, 1.15); g.bezierCurveTo(-3.6, 1.35, -3.5, 2.35, -1.8, 2.55); g.bezierCurveTo(-0.2, 2.75, 0.8, 2.7, 1.7, 5); };
    const water = (grow, color) => { shore(); g.lineTo(-5, 5); g.closePath(); g.fillStyle = color; g.fill(); g.strokeStyle = color; g.lineWidth = grow; shore(); g.stroke(); };
    water(0.5, '#bda06c'); water(0.05, '#48a4c0');
    g.strokeStyle = 'rgba(240,253,255,.9)'; g.lineWidth = 0.07; shore(); g.stroke();
    g.lineWidth = 0.04;
    for (let i = 0; i < 22; i++) {
      const x = -4.2 + random() * 4.8, z = 3.0 + random() * 1.5;
      g.beginPath(); g.arc(x, z - 0.1, 0.09 + random() * 0.1, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    }
  } });

  // Weathered shacks, none of them rich, along the lane.
  const placed = [[0, -0.2, 1.0]];
  for (let attempt = 0; attempt < 600 && placed.length < 22; attempt++) {
    const x = (r() - 0.5) * 6.6, z = (r() - 0.62) * 5.6, reach = 0.36 + r() * 0.14;
    const lane = 0.3 + (x > 0 ? x * x * 0.11 : -x * 0.42);
    if (Math.hypot(x, z) > 3.7 || Math.abs(z - lane) < reach + 0.18 || placed.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < reach + pr)) continue;
    placed.push([x, z, reach]);
    house(batch, x, 0, z, { w: reach * 1.5, d: reach * 1.15, h: 0.36 + r() * 0.24, rise: 0.24, wall: PLANKS[placed.length % 4], roof: PATCHED[(placed.length * 3) % 4], ry: (r() - 0.5) * 0.7, sheet: placed.length % 3 ? 'bay' : 'flat' });
  }
  // Tazuna's house, a storey taller than the rest.
  house(batch, 0, 0, -0.45, { w: 1.3, d: 0.9, h: 0.85, rise: 0.5, wall: 0xdcb680, roof: 0x8a5a40 });
  batch.add('stone', walls(0.18, 0.6, 0.18), 0x9a8a7a, 0.42, 1.45, -0.7);

  // Boardwalk, stilt houses, boats and nets on the western shore.
  dock.add('flat', new THREE.BoxGeometry(5.2, 0.09, 0.46), 0xa9794a, -1.4, 0.34, 2.55, 0.12);
  for (let i = 0; i < 9; i++) for (const side of [-0.18, 0.18]) dock.add('flat', new THREE.CylinderGeometry(0.045, 0.055, 0.7, 6), 0x6a4830, -3.8 + i * 0.6, 0.05, 2.27 + i * 0.07 + side);
  [[-3.2, 3.0], [-2.0, 3.15], [-0.7, 3.25], [0.6, 3.3]].forEach(([x, z], i) => {
    for (const [sx, sz] of [[-0.3, -0.22], [0.3, -0.22], [-0.3, 0.22], [0.3, 0.22]]) dock.add('flat', new THREE.CylinderGeometry(0.04, 0.05, 0.75, 6), 0x6a4830, x + sx, 0.28, z + sz);
    house(dock, x, 0.62, z, { w: 0.72, d: 0.52, h: 0.4, wall: PLANKS[i], roof: i % 2 ? 0x3f8c84 : 0x4f7a9a, rise: 0.26 });
  });
  boat(dock, -3.9, 0.1, 1.9, 0.5);
  boat(dock, -3.4, 0.1, 3.9, -0.2);
  boat(dock, -1.5, 0.1, 4.15, 0.15);
  for (const x of [1.7, 2.4]) {
    for (const dx of [-0.3, 0.3]) dock.add('flat', new THREE.CylinderGeometry(0.022, 0.028, 0.7, 5), 0x6a4830, x + dx, 0.35, -2.6);
    for (let k = 0; k < 3; k++) dock.add('flat', new THREE.BoxGeometry(0.62, 0.012, 0.012), 0x8a8a7a, x, 0.4 + k * 0.12, -2.6);
  }
  for (let i = 0; i < 12; i++) dock.add('flat', new THREE.CylinderGeometry(0.09, 0.08, 0.2, 8), 0xa06a3c, 0.9 + r() * 2.2, 0.1, 1.4 + r() * 0.9 + (i % 2) * 0.2);
  for (const [x, z] of [[-3.9, -1.2], [3.7, -1.1], [-2.8, -2.9], [3.2, -2.6]]) tree(dock, x, 0, z, 0.95);
  batch.finish();
  dock.finish();
}

/* The great bridge, drawn in world coordinates from one shore to the other. */
export function buildGreatBridge(home, [ax, az], [bx, bz]) {
  const batch = batchFor(home, 'Great Naruto Bridge');
  const ay = ground.heightAt(ax, az) + 0.45, by = ground.heightAt(bx, bz) + 0.15;
  const run = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
  const tilt = Math.atan2(by - ay, run);
  const at = (t, side = 0) => [ax + (bx - ax) * t + (-(bz - az) / run) * side, ay + (by - ay) * t, az + (bz - az) * t + ((bx - ax) / run) * side];
  const along = (key, geometry, color, [x, y, z]) => batch.add(key, geometry, color, x, y, z, ry, 0, tilt);

  const length = Math.hypot(run, by - ay);
  along('stone', walls(length, 0.24, 1.15), 0xc6c0b0, at(0.5));
  along('flat', new THREE.BoxGeometry(length, 0.04, 0.82), 0xa89c8a, [at(0.5)[0], at(0.5)[1] + 0.13, at(0.5)[2]]);
  for (const side of [-0.54, 0.54]) {
    const [x, y, z] = at(0.5, side);
    along('flat', new THREE.BoxGeometry(length, 0.07, 0.1), 0xded8c6, [x, y + 0.42, z]);
    for (let i = 0; i <= 20; i++) {
      const [px, py, pz] = at(i / 20, side);
      batch.add('flat', new THREE.BoxGeometry(0.08, 0.3, 0.08), 0xcfc8b6, px, py + 0.25, pz, ry);
    }
  }
  // Piers down into the sea, with an arch between each pair.
  const spans = Math.max(3, Math.round(run / 2.1));
  for (let i = 1; i < spans; i++) {
    const [x, y, z] = at(i / spans);
    batch.add('stone', drum(0.3, 0.46, y - SEA + 0.2, 10, 0.4, 0.5), 0xb4ac9a, x, (y + SEA - 0.2) / 2, z);
  }
  for (let i = 0; i < spans; i++) {
    const [x, y, z] = at((i + 0.5) / spans);
    const half = length / spans / 2 - 0.2;
    batch.add('flat', new THREE.TorusGeometry(half, 0.11, 6, 18, Math.PI).scale(1, 0.75, 1), 0xbab2a0, x, y - half * 0.75 - 0.08, z, ry, 0, tilt);
  }
  // The gate towers, and the name on a board at the mainland end.
  const lit = [];
  for (const t of [0.04, 0.96]) {
    for (const side of [-0.66, 0.66]) {
      const [x, y, z] = at(t, side);
      batch.add('stone', walls(0.3, 1.4, 0.3), 0xcdc6b4, x, y + 0.6, z, ry);
      batch.add('tile', new THREE.ConeGeometry(0.3, 0.3, 4), 0x9a4a38, x, y + 1.44, z, ry + Math.PI / 4);
      lit.push([x, y + 1.1, z + 0.17]);
    }
  }
  lamps(home, lit, 0xffc46a, 'Great bridge lanterns', 0.07);
  const [sx, sy, sz] = at(0.04, -1.35);
  beam(batch, [sx, sy - 0.5, sz], [sx, sy + 0.9, sz], 0.05, 0x5a3a28);
  picture(home, new THREE.PlaneGeometry(0.44, 1.5), banner('大橋', '#e8d4a4', '#6a2a1a'), 'Great Naruto Bridge board', sx, sy + 0.62, sz + 0.08);
  batch.finish();
}
