/* Everything that stands inside Konoha's wall, and the wall: placed from the
   plan (src/data/konoha-plan.js) and merged into a handful of meshes. The gate,
   the temple and Ichiraku keep their own named group, so a hero asset can still
   take the place of any of them (assets/heroes/heroes.json). */
import * as THREE from 'three';
import { NarutoKonohaPlan as plan } from '../../data/konoha-plan.js';
import { rng, painted, tint, put, bake, facadeTexture, tileTexture, stoneTexture, signTexture, sealTexture, norenTexture, doorTexture } from './paint.js';

const CX = plan.CENTER.x, CZ = plan.CENTER.z, GY = plan.GROUND_Y;
const WALLS = [0xf6e6c2, 0xeec488, 0xfaf3e2, 0xd5e0b4, 0xf0bda2, 0xcfe0e0, 0xe2c294];
const ROOFS = {
  'hip-tile': [0xd25a38, 0xb8402f, 0xdb7a3c],
  'hip-umber': [0x9a613c, 0x7d4e36, 0xc99a3a],
  'gable-slate': [0x4f77a6, 0x3f938a, 0x5f9355],
  'gable-tile': [0xc4503a, 0xa63a2e, 0x3f938a],
};
const BOARDS = [['忍具', '#f3e4c0', '#8a1f16'], ['甘味処', '#b93826', '#fff3d6'], ['湯', '#2f5f8a', '#ffffff'],
  ['薬', '#f7f2e4', '#2f6b3a'], ['酒', '#3a2418', '#f2c65a'], ['団子', '#f0a63a', '#4a1c10'], ['書房', '#e9d9b0', '#27303f'], ['茶', '#4d7d46', '#fff6da']];

// A box whose sides repeat the window bay once per window and per storey.
function walls(w, h, d) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.attributes.uv;
  const spans = [d, d, 0, 0, w, w];
  const storeys = Math.max(1, Math.round(h / 0.24));
  for (let face = 0; face < 6; face++) {
    for (let i = face * 4; i < face * 4 + 4; i++) {
      if (!spans[face]) uv.setXY(i, 0.04, 0.5);
      else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(spans[face] / 0.17)), uv.getY(i) * storeys);
    }
  }
  return geometry;
}

// A roof with its ridge along x: gabled when the ridge is as long as the eaves.
function roof(w, d, rise, ridge) {
  const E = [-w / 2, 0, -d / 2], F = [w / 2, 0, -d / 2], G = [w / 2, 0, d / 2], H = [-w / 2, 0, d / 2];
  const R1 = [-ridge / 2, rise, 0], R2 = [ridge / 2, rise, 0];
  const position = [], uv = [];
  const slope = Math.hypot(d / 2, rise) / 0.2;
  const quad = (a, b, c, e, wa, wc) => {
    position.push(...a, ...b, ...c, ...a, ...c, ...e);
    uv.push(0, 0, wa, 0, wc, slope, 0, 0, wc, slope, 0, slope);
  };
  quad(H, G, R2, R1, w / 0.24, ridge / 0.24);
  quad(F, E, R1, R2, w / 0.24, ridge / 0.24);
  for (const [a, b, c] of [[G, F, R2], [E, H, R1]]) {
    position.push(...a, ...b, ...c);
    uv.push(0, 0, d / 0.24, 0, d / 0.48, slope);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

function drum(r0, r1, h, segments = 18) {
  const geometry = new THREE.CylinderGeometry(r0, r1, h, segments, 1);
  const uv = geometry.attributes.uv;
  const around = Math.max(6, Math.round((Math.PI * 2 * r1) / 0.2));
  const storeys = Math.max(1, Math.round(h / 0.3));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * storeys);
  return geometry;
}

export function raiseVillage(parent, { lite }) {
  const r = rng(20261207);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const wall = [], tile = [], flat = [], signs = [], stone = [];
  // The three landmarks that are baked apart from the rest of the village.
  const landmark = (name) => {
    const group = new THREE.Group();
    group.name = name;
    parent.add(group);
    return { group, wall: [], tile: [], flat: [], stone: [] };
  };
  const temple = landmark('Konoha forest temple');
  const ichiraku = landmark('Konoha landmark - Ichiraku');
  const gate = landmark('Konoha landmark - Main Gate');
  // A painted board or disc with its own picture.
  const picture = (target, geometry, map, name, side = THREE.FrontSide) => {
    const mesh = new THREE.Mesh(geometry, painted({ map, vertexColors: false, brush: 0.04, side }));
    mesh.name = name;
    target.add(mesh);
    return mesh;
  };
  const add = (list, geometry, color, x, y, z, ry = 0, rx = 0, rz = 0) => list.push(put(tint(geometry, color), x, y, z, ry, rx, rz));
  // A point given in a house's own frame.
  const local = (house, lx, lz) => {
    const c = Math.cos(house.rot), s = Math.sin(house.rot);
    return [CX + house.x + lx * c + lz * s, CZ + house.z - lx * s + lz * c];
  };

  function tank(x, y, z) {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(flat, new THREE.BoxGeometry(0.015, 0.09, 0.015), 0x5a3a28, x + dx * 0.045, y + 0.045, z + dz * 0.045);
    add(flat, new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12), 0xdfe4da, x, y + 0.16, z);
    add(flat, new THREE.CylinderGeometry(0.089, 0.089, 0.018, 12), 0x8a5a3c, x, y + 0.125, z);
    add(flat, new THREE.ConeGeometry(0.105, 0.075, 12), pick([0xc4503a, 0x4f77a6, 0x5f9355]), x, y + 0.268, z);
  }

  plan.planHouses().forEach((house) => {
    const x = CX + house.x, z = CZ + house.z;
    const w = house.w, d = house.d;
    const h = house.h * 1.18 + (r() < 0.12 ? 0.26 : 0);
    const paint = pick(WALLS);
    if (r() < 0.085 && w > 0.36) {           // a round house under a pointed roof
      const radius = Math.min(w, d) * 0.55;
      add(wall, drum(radius * 0.94, radius, h * 1.15), paint, x, GY + h * 0.575, z);
      add(tile, drum(radius * 0.1, radius * 1.32, radius * 0.85), pick(ROOFS['gable-slate'].concat(ROOFS['hip-tile'])), x, GY + h * 1.15 + radius * 0.42, z);
      add(flat, new THREE.SphereGeometry(radius * 0.14, 8, 6), 0xf2c65a, x, GY + h * 1.15 + radius * 0.9, z);
      return;
    }
    add(wall, walls(w, h, d), paint, x, GY + h / 2, z, house.rot);
    add(flat, new THREE.BoxGeometry(w + 0.012, 0.035, d + 0.012), 0x8a6246, x, GY + 0.018, z, house.rot);
    if (house.roof === 'flat') {
      add(flat, new THREE.BoxGeometry(w + 0.07, 0.04, d + 0.07), 0xb9977a, x, GY + h + 0.02, z, house.rot);
      add(flat, new THREE.BoxGeometry(w - 0.02, 0.012, d - 0.02), 0xe6d6b2, x, GY + h + 0.045, z, house.rot);
      if (house.tank) { const [tx, tz] = local(house, w * 0.18, d * 0.12); tank(tx, GY + h + 0.045, tz); }
      else {
        const [tx, tz] = local(house, -w * 0.14, 0);
        add(wall, walls(w * 0.5, 0.2, d * 0.6), pick(WALLS), tx, GY + h + 0.145, tz, house.rot);
        add(tile, roof(w * 0.66, d * 0.8, 0.11, w * 0.3), pick(ROOFS['hip-tile']), tx, GY + h + 0.245, tz, house.rot);
      }
    } else {
      const gable = house.roof.startsWith('gable');
      const rise = gable ? 0.14 + d * 0.2 : 0.13 + w * 0.17;
      const color = pick(ROOFS[house.roof]);
      const rw = w * 1.18, rd = d * 1.26, ridge = gable ? rw : Math.max(0.05, rw - rd * 0.85);
      add(tile, roof(rw, rd, rise, ridge), color, x, GY + h, z, house.rot);
      add(flat, new THREE.BoxGeometry(rw, 0.028, rd), 0x6a4030, x, GY + h - 0.012, z, house.rot);
      add(flat, new THREE.BoxGeometry(ridge + 0.04, 0.032, 0.04), 0x5a352a, x, GY + h + rise, z, house.rot);
    }
    // The street side is the one the visitor sees: the face turned south.
    const front = Math.cos(house.rot) >= 0 ? 1 : -1;
    if (r() < 0.2) {
      const [sx, sz] = local(house, w * (r() < 0.5 ? -0.34 : 0.34), front * (d / 2 + 0.022));
      const board = Math.floor(r() * BOARDS.length);
      const geometry = new THREE.PlaneGeometry(0.09, 0.24);
      const uv = geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (board + uv.getX(i)) / BOARDS.length);
      add(signs, geometry, 0xffffff, sx, GY + h * 0.62, sz, house.rot + (front > 0 ? 0 : Math.PI));
    }
    if (r() < 0.24) {
      const [ax, az] = local(house, 0, front * (d / 2 + 0.055));
      add(flat, new THREE.BoxGeometry(w * 0.82, 0.014, 0.12), pick([0xd2432f, 0x2f7f8a, 0xf0a63a, 0x4d7d46]), ax, GY + 0.19, az, house.rot, front * 0.42);
    }
  });

  // Round civic towers with their domes.
  plan.CIVIC.forEach((civic, i) => {
    const h = 0.9 + (i % 3) * 0.26;
    const x = CX + civic.x, z = CZ + civic.z;
    const color = civic.dome === 'green' ? 0x5f9a5c : 0x4b7fae;
    add(wall, drum(civic.r * 0.84, civic.r * 0.96, h), pick(WALLS), x, GY + h / 2, z);
    add(tile, drum(civic.r * 0.9, civic.r * 1.24, 0.1), color, x, GY + h + 0.03, z);
    add(flat, new THREE.SphereGeometry(civic.r * 0.88, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), color, x, GY + h + 0.07, z);
    add(flat, new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), 0x5a352a, x, GY + h + civic.r * 0.88 + 0.12, z);
  });

  /* The Hokage residence: a red drum, tiled eaves, a dome and its annexes. */
  add(flat, new THREE.CylinderGeometry(1.62, 1.72, 0.14, 40), 0xcbb48a, CX, GY + 0.07, CZ);
  add(wall, drum(1.36, 1.44, 0.62, 40), 0xe0603c, CX, GY + 0.45, CZ);
  add(tile, drum(1.3, 1.66, 0.2, 40), 0x8e4a34, CX, GY + 0.84, CZ);
  add(wall, drum(1.14, 1.2, 1.5, 40), 0xdc4f33, CX, GY + 1.68, CZ);
  add(flat, new THREE.CylinderGeometry(1.24, 1.24, 0.07, 40), 0xf4e4bc, CX, GY + 2.46, CZ);
  add(tile, drum(0.96, 1.5, 0.26, 40), 0x8e4a34, CX, GY + 2.62, CZ);
  add(wall, drum(0.9, 0.94, 0.46, 40), 0xe6673f, CX, GY + 2.96, CZ);
  add(flat, new THREE.SphereGeometry(1.04, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), 0xc9492f, CX, GY + 3.17, CZ);
  for (let i = 0; i < 6; i++) add(flat, new THREE.TorusGeometry(1.05, 0.028, 6, 28, Math.PI), 0xf4e4bc, CX, GY + 3.17, CZ, (i / 6) * Math.PI);
  picture(parent, new THREE.CircleGeometry(0.46, 36), sealTexture('火', true), 'Konoha fire emblem')
    .position.set(CX, GY + 1.75, CZ + 1.23);
  add(flat, new THREE.CylinderGeometry(1.08, 1.08, 0.06, 36), 0xf4e4bc, CX, GY + 3.19, CZ);
  add(flat, new THREE.SphereGeometry(0.14, 12, 8), 0xf2c65a, CX, GY + 4.28, CZ);
  add(flat, new THREE.ConeGeometry(0.05, 0.42, 8), 0x5a352a, CX, GY + 4.55, CZ);
  for (const [ax, az, ar, ah, color] of [[-1.5, 0.35, 0.46, 1.25, 0x4f8f8a], [1.52, 0.3, 0.42, 1.05, 0x4b7fae], [-1.05, -1.2, 0.4, 1.5, 0x5f9a5c], [1.1, -1.15, 0.44, 1.35, 0xc4503a]]) {
    add(wall, drum(ar * 0.94, ar, ah, 20), 0xf2dfb8, CX + ax, GY + ah / 2, CZ + az);
    add(tile, drum(ar * 0.2, ar * 1.3, ar * 0.7, 20), color, CX + ax, GY + ah + ar * 0.33, CZ + az);
  }

  /* The landmarks of the plan. */
  const at = (lot) => ({ x: CX + lot.x, z: CZ + lot.z, lot });
  { // Academy
    const { x, z } = at(plan.landmark('academy'));
    add(wall, walls(2.3, 1.05, 1.3), 0xf2dba8, x, GY + 0.52, z - 0.2);
    add(tile, roof(2.65, 1.66, 0.55, 1.5), 0xc4503a, x, GY + 1.05, z - 0.2);
    add(wall, drum(0.42, 0.45, 1.75, 20), 0xf6e6c2, x - 0.1, GY + 0.87, z + 0.4);
    add(tile, drum(0.06, 0.62, 0.46, 20), 0x9a3a2c, x - 0.1, GY + 1.97, z + 0.4);
    for (const side of [-1, 1]) {
      add(wall, walls(0.55, 0.72, 0.9), 0xeec488, x + side * 1.18, GY + 0.36, z + 0.32);
      add(tile, roof(0.75, 1.12, 0.27, 0.75), 0x4f77a6, x + side * 1.18, GY + 0.72, z + 0.32);
    }
  }
  { // Hospital
    const { x, z, lot } = at(plan.landmark('hospital'));
    add(wall, walls(lot.hx * 1.8, 1.15, lot.hz * 1.4), 0xfbf6ea, x, GY + 0.57, z);
    add(flat, new THREE.BoxGeometry(lot.hx * 1.86, 0.07, lot.hz * 1.48), 0x6fa0a0, x, GY + 1.18, z);
    add(wall, walls(0.9, 0.5, 0.8), 0xfbf6ea, x, GY + 1.46, z);
    add(tile, roof(1.1, 1.0, 0.28, 0.5), 0x3f938a, x, GY + 1.71, z);
  }
  { // The temple among the trees
    const { x, z } = at(plan.landmark('forest-temple'));
    for (let i = 0; i < 4; i++) {
      const s = 1 - i * 0.17, y = GY + i * 0.52;
      add(temple.wall, walls(0.86 * s, 0.36, 0.86 * s), 0xcf4b35, x, y + 0.18, z);
      add(temple.tile, roof(1.4 * s, 1.4 * s, 0.22, 0.34 * s), 0x3f6f66, x, y + 0.34, z);
    }
    add(temple.flat, new THREE.ConeGeometry(0.05, 0.5, 8), 0xf2c65a, x, GY + 2.25, z);
  }
  { // Ichiraku: a stall, its curtain and its lanterns
    const { x, z } = at(plan.landmark('ichiraku'));
    add(ichiraku.wall, walls(1.5, 0.62, 0.55), 0xc9915a, x, GY + 0.31, z - 0.12);
    add(ichiraku.flat, new THREE.BoxGeometry(1.6, 0.06, 0.2), 0x8a5a34, x, GY + 0.4, z + 0.28);
    add(ichiraku.tile, roof(1.95, 1.1, 0.34, 1.7), 0xc4503a, x, GY + 0.68, z);
    for (const dx of [-0.82, 0.82]) {
      add(ichiraku.flat, new THREE.CylinderGeometry(0.022, 0.022, 0.66, 8), 0x6a4030, x + dx, GY + 0.33, z + 0.48);
      add(ichiraku.flat, new THREE.SphereGeometry(0.095, 12, 10), 0xf05a34, x + dx, GY + 0.56, z + 0.55);
    }
    picture(ichiraku.group, new THREE.PlaneGeometry(1.5, 0.3), norenTexture(), 'Ichiraku curtain', THREE.DoubleSide)
      .position.set(x, GY + 0.54, z + 0.5);
  }
  { // Training ground
    const { x, z } = at(plan.landmark('training-ground'));
    for (const dx of [-0.5, 0, 0.5]) {
      add(flat, new THREE.CylinderGeometry(0.085, 0.1, 0.55, 10), 0x9a6a40, x + dx, GY + 0.27, z);
      add(flat, new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10), 0xe0bd86, x + dx, GY + 0.56, z);
    }
  }

  // Footbridges and the red bridge over the canal.
  const seen = new Set();
  plan.bridges().forEach((bridge) => {
    const key = `${bridge.x.toFixed(2)},${bridge.z.toFixed(2)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const color = bridge.kind === 'avenue' ? 0xc4402c : 0x9a6a40;
    add(flat, new THREE.BoxGeometry(plan.CANAL.half * 2 + 0.34, 0.05, bridge.half * 2 + 0.06), 0xc9a070, CX + bridge.x, GY + 0.07, CZ + bridge.z, -bridge.angle);
    const px = -Math.sin(bridge.angle) * bridge.half, pz = Math.cos(bridge.angle) * bridge.half;
    for (const side of [-1, 1]) add(flat, new THREE.BoxGeometry(plan.CANAL.half * 2 + 0.36, 0.05, 0.035), color, CX + bridge.x + side * px, GY + 0.17, CZ + bridge.z + side * pz, -bridge.angle);
  });

  /* The wall: stone, with a tiled coping, open at the great gate. */
  const N = 120;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
    const p = [Math.cos(a) * plan.RX, Math.sin(a) * plan.RZ], q = [Math.cos(b) * plan.RX, Math.sin(b) * plan.RZ];
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    if (mz > 0 && Math.abs(mx) < 1.75) continue;           // the gate
    if (mz < -5.4 && Math.abs(mx) < 8) continue;           // the cliff closes the north
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.04;
    const ry = -Math.atan2(q[1] - p[1], q[0] - p[0]);
    const block = new THREE.BoxGeometry(length, 0.82, 0.32);
    const uv = block.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * length / 0.9);
    add(stone, block, 0xffffff, CX + mx, GY + 0.41, CZ + mz, ry);
    add(tile, roof(length, 0.56, 0.17, length), 0x5b6f78, CX + mx, GY + 0.82, CZ + mz, ry);
    if (i % 6 === 0) {
      add(wall, drum(0.3, 0.34, 1.35, 14), 0xeadbb4, CX + mx, GY + 0.67, CZ + mz);
      add(tile, drum(0.05, 0.5, 0.36, 14), 0xc4503a, CX + mx, GY + 1.52, CZ + mz);
    }
  }

  /* The great gate: red posts, two open green doors marked あ and ん. */
  const gz = CZ + plan.landmark('main-gate').z + 0.05;
  for (const side of [-1, 1]) {
    add(gate.flat, new THREE.BoxGeometry(0.34, 2.15, 0.42), 0xb7432e, CX + side * 1.36, GY + 1.07, gz);
    add(gate.stone, new THREE.BoxGeometry(0.52, 1.5, 0.62), 0xffffff, CX + side * 1.72, GY + 0.75, gz);
    add(gate.tile, roof(0.74, 0.9, 0.26, 0.3), 0x3f6f66, CX + side * 1.72, GY + 1.5, gz);
    const leaf = picture(gate.group, new THREE.BoxGeometry(1.16, 1.9, 0.09), doorTexture(side < 0 ? 'あ' : 'ん'), 'Konoha gate door');
    const swing = side * 0.55;
    leaf.position.set(CX + side * (1.2 - Math.cos(swing) * 0.58), GY + 0.95, gz + Math.sin(Math.abs(swing)) * 0.58);
    leaf.rotation.y = swing;
    leaf.castShadow = true;
  }
  add(gate.flat, new THREE.BoxGeometry(3.2, 0.26, 0.5), 0xb7432e, CX, GY + 2.22, gz);
  add(gate.tile, roof(3.8, 1.1, 0.46, 3.0), 0x3f6f66, CX, GY + 2.35, gz);
  add(gate.flat, new THREE.BoxGeometry(3.05, 0.04, 0.06), 0xf2c65a, CX, GY + 2.83, gz);
  picture(gate.group, new THREE.CircleGeometry(0.27, 28), sealTexture('忍'), 'Konoha gate crest')
    .position.set(CX, GY + 2.28, gz + 0.27);

  const materials = {
    wall: painted({ map: facadeTexture(), brush: 0.09, boost: 1.32 }),
    tile: painted({ map: tileTexture(), brush: 0.12, boost: 1.32, side: THREE.DoubleSide }),
    flat: painted({ brush: 0.1 }),
    stone: painted({ map: stoneTexture(), brush: 0.14 }),
  };
  const INK = { wall: 0.42, tile: 0.55, flat: 0.3, stone: 0.4 };
  const bakeInto = (target, lists, label) => {
    for (const kind of Object.keys(materials)) {
      bake(target, lists[kind], materials[kind], `${label} - ${kind}`, { lines: lite ? 0 : INK[kind] });
    }
  };
  bakeInto(parent, { wall, tile, flat, stone }, 'Konoha');
  for (const part of [temple, ichiraku, gate]) bakeInto(part.group, part, part.group.name);
  bake(parent, signs, painted({ map: signTexture(BOARDS), brush: 0.04, side: THREE.DoubleSide }), 'Konoha shop signs', { cast: false });
}
