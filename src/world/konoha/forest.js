/* The forest around Konoha, inside the walls and on top of the rock: three
   families of painted crowns, instanced. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NarutoKonohaPlan as plan } from '../../data/konoha-plan.js';
import { LOCATIONS, POLY_MAIN } from '../../data/world.js';
import { ATLAS_RIVER_PATHS, ATLAS_ROAD_PATHS } from '../../data/atlas-layout.js';
import { rng, noise, fbm, smooth, painted, canvasTexture } from './paint.js';

const CX = plan.CENTER.x, CZ = plan.CENTER.z, GY = plan.GROUND_Y;

// POLY_MAIN is in map coordinates: y is north, the world's -z.
function onLand(x, z) {
  const y = -z;
  let inside = false;
  for (let i = 0, j = POLY_MAIN.length - 1; i < POLY_MAIN.length; j = i++) {
    const [ax, ay] = POLY_MAIN[i], [bx, by] = POLY_MAIN[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

/* A tree crown: a few lumpy balls, shaded as if each were round, dark below
   and sunlit on top — the way foliage is painted in the backgrounds. */
function crownGeometry(seed, low, mid, high, sprigsPerClump, sprigSize) {
  const r = rng(seed);
  const parts = [];
  const cLow = new THREE.Color(low), cMid = new THREE.Color(mid), cHigh = new THREE.Color(high);
  const clumps = [[0, 0.34, 0, 0.36], [-0.24, 0.24, 0.1, 0.25], [0.25, 0.25, 0.05, 0.26], [0.04, 0.55, -0.03, 0.24], [0.02, 0.24, -0.24, 0.23]];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  for (const [cx, cy, cz, radius] of clumps) {
    const g = new THREE.IcosahedronGeometry(radius * 0.88, 1);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3), normals = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const bump = 1 + (noise(v.x * 17 + cx * 31 + seed, v.y * 17 + v.z * 13) - 0.5) * 0.62;
      v.multiplyScalar(bump);
      n.copy(v).normalize();
      v.add(new THREE.Vector3(cx, cy, cz));
      pos.setXYZ(i, v.x, v.y, v.z);
      n.y += 0.25; n.normalize();
      normals.set([n.x, n.y, n.z], i * 3);
      const height = smooth(0.05, 0.75, v.y + (bump - 1) * 0.35 + (r() - 0.5) * 0.08);
      if (height < 0.55) c.copy(cLow).lerp(cMid, height / 0.55);
      else c.copy(cMid).lerp(cHigh, (height - 0.55) / 0.45);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    parts.push(g);
  }
  // Sprigs of leaves around each clump: a soft scalloped silhouette.
  const leaf = [], leafColor = [], leafNormal = [], leafUv = [];
  const side = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3(), flat = new THREE.Vector3();
  for (const [cx, cy, cz, radius] of clumps) {
    for (let i = 0; i < sprigsPerClump; i++) {
      n.set(r() - 0.5, r() * 0.85 - 0.28, r() - 0.5).normalize();
      at.copy(n).multiplyScalar(radius * (0.92 + r() * 0.16)).add(new THREE.Vector3(cx, cy, cz));
      // The sprig mostly follows the surface, tipped at random.
      flat.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.1).add(n).normalize();
      side.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(flat).normalize();
      up.copy(flat).cross(side).normalize();
      const size = sprigSize * (1 + r() * 0.53);
      const corner = (a, b) => at.clone().addScaledVector(side, a * size).addScaledVector(up, b * size);
      const height = smooth(0.05, 0.75, at.y + (r() - 0.4) * 0.14);
      if (height < 0.55) c.copy(cLow).lerp(cMid, height / 0.55);
      else c.copy(cMid).lerp(cHigh, (height - 0.55) / 0.45);
      const normal = n.clone(); normal.y += 0.3; normal.normalize();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        const point = corner(a, b);
        leaf.push(point.x, point.y, point.z);
        leafColor.push(c.r, c.g, c.b);
        leafNormal.push(normal.x, normal.y, normal.z);
        leafUv.push((a + 1) / 4, (b + 1) / 2);
      }
    }
  }
  const sprigs = new THREE.BufferGeometry();
  sprigs.setAttribute('position', new THREE.Float32BufferAttribute(leaf, 3));
  sprigs.setAttribute('color', new THREE.Float32BufferAttribute(leafColor, 3));
  sprigs.setAttribute('normal', new THREE.Float32BufferAttribute(leafNormal, 3));
  sprigs.setAttribute('uv', new THREE.Float32BufferAttribute(leafUv, 2));
  // The solid core reads the opaque half of the leaf sheet.
  parts.forEach((part) => {
    const uv = part.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.75, 0.5);
  });
  parts.push(sprigs);
  return mergeGeometries(parts, false);
}

// Left half: a sprig of rounded leaves on nothing. Right half: solid.
function leafSheet() {
  return canvasTexture(256, 128, (g) => {
    const r = rng(808);
    g.fillStyle = '#ffffff'; g.fillRect(128, 0, 128, 128);
    for (let i = 0; i < 22; i++) {
      const angle = r() * Math.PI * 2, reach = Math.sqrt(r()) * 38;
      const x = 64 + Math.cos(angle) * reach, y = 64 + Math.sin(angle) * reach;
      const shade = Math.round(205 + r() * 50);
      g.save();
      g.translate(x, y); g.rotate(angle + (r() - 0.5));
      g.fillStyle = `rgb(${shade},${shade},${shade})`;
      g.beginPath(); g.moveTo(-17, 0); g.quadraticCurveTo(-2, -14, 21, 0); g.quadraticCurveTo(-2, 14, -17, 0); g.fill();
      g.restore();
    }
  }, { repeat: false });
}

// Where the atlas's rivers and roads run, sampled near enough to keep trees off.
function waterAndRoads() {
  const samples = [];
  const walk = (paths, reach, ...curveOptions) => {
    for (const path of paths) {
      const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, 0, -y)), false, ...curveOptions);
      for (const p of curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.3))) {
        if (plan.inForest(p.x, p.z)) samples.push([p.x, p.z, reach * reach]);
      }
    }
  };
  walk(ATLAS_RIVER_PATHS, 0.7, 'centripetal', 0.45);
  walk(ATLAS_ROAD_PATHS, 0.55);
  return samples;
}

// The trees inside the walls go to `village`: what flattens it takes them too.
export function plantForest(parent, { village, onPlateau, lite }) {
  const r = rng(4242);
  const lanes = waterAndRoads();
  const places = LOCATIONS.filter((l) => l.id !== 'konoha').map((l) => [l.x, -l.z]);

  const free = (x, z) => {
    if (!onLand(x, z) || !onLand(x + 0.5, z) || !onLand(x - 0.5, z) || !onLand(x, z + 0.5)) return false;
    if (lanes.some(([px, pz, reach]) => (px - x) ** 2 + (pz - z) ** 2 < reach)) return false;
    if (places.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 2.6)) return false;
    return !plan.CLEARINGS.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < c.r * c.r);
  };

  const forest = [[], [], []], gardens = [[], [], []];
  const dummy = new THREE.Object3D();
  const plant = (x, y, z, size, into = forest) => {
    const family = fbm(x * 0.28, z * 0.28) > 0.56 ? 1 : r() < 0.22 ? 2 : 0;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, r() * Math.PI * 2, 0);
    dummy.scale.set(size, size * (0.85 + r() * 0.4), size);
    dummy.updateMatrix();
    into[family].push(dummy.matrix.clone());
  };

  // The ECO forest has half as many trees, each a little wider.
  const step = lite ? 0.72 : 0.5, spread = lite ? 1.22 : 1;
  for (let gz = -17; gz < 16; gz += step) {
    for (let gx = -19; gx < 19; gx += step) {
      const lx = gx + (r() - 0.5) * step, lz = gz + (r() - 0.5) * step;
      const inner = (lx / (plan.RX + 0.75)) ** 2 + (lz / (plan.RZ + 0.75)) ** 2;
      const outer = (lx / (plan.FOREST.rx - 0.5)) ** 2 + (lz / (plan.FOREST.rz - 0.5)) ** 2;
      if (inner < 1 || outer > 1) continue;
      if (lz > 6 && Math.abs(lx + 0.4 * Math.sin(lz * 0.6)) < 1.3) continue;       // the road from the gate
      if (lz < -5.6 && lz > -11.6 && Math.abs(lx) < 8.9) continue;                 // the cliff
      if (r() < smooth(0.45, 1, outer) * 0.9) continue;                            // thinning out
      const x = CX + lx, z = CZ + lz;
      if (!free(x, z)) continue;
      plant(x, GY - 0.05, z, (0.62 + r() * 0.55 + (fbm(lx * 0.4, lz * 0.4) - 0.5) * 0.5) * spread);
    }
  }
  // Greenery inside the walls, on whatever the plan leaves free.
  for (let i = 0, kept = 0; i < 6000 && kept < (lite ? 120 : 260); i++) {
    const lx = (r() - 0.5) * plan.RX * 2, lz = (r() - 0.5) * plan.RZ * 2;
    if (!plan.isFree(lx, lz, 0.14, 0.02)) continue;
    plant(CX + lx, GY - 0.03, CZ + lz, 0.26 + r() * 0.18, gardens);
    kept++;
  }
  // The crest and the back of the cliff.
  for (let i = 0; i < (lite ? 240 : 520); i++) {
    const X = (r() - 0.5) * 16.6, s = 0.04 + r() * 0.94;
    const p = onPlateau(X, s);
    plant(p.x, p.y, p.z, (0.36 + r() * 0.42) * spread);
  }

  const material = painted({ map: leafSheet(), brush: 0.2, scale: 7, boost: 1.36, side: THREE.DoubleSide });
  material.alphaTest = 0.35;
  // A leaf seen from behind is lit like its front: it belongs to a round crown.
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    compile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n        normal *= gl_FrontFacing ? 1.0 : -1.0;');
  };
  material.customProgramCacheKey = () => 'painted-crown';
  const families = [
    [11, 0x1f4a34, 0x3f7d3c, 0x86b548],
    [23, 0x35592c, 0x6f9a3a, 0xc3cf5c],
    [37, 0x17403c, 0x2f6a50, 0x62a066],
  ];
  families.forEach(([seed, low, mid, high], i) => {
    const crown = crownGeometry(seed, low, mid, high, lite ? 10 : 30, lite ? 0.12 : 0.075);
    for (const [trees, target, name] of [[forest, parent, 'forest'], [gardens, village, 'garden']]) {
      const mesh = new THREE.InstancedMesh(crown, material, trees[i].length);
      trees[i].forEach((m, k) => mesh.setMatrixAt(k, m));
      mesh.name = `Konoha ${name} ${i + 1}`;
      mesh.castShadow = !lite;
      mesh.receiveShadow = true;
      target.add(mesh);
    }
  });
}
