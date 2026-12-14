/* The Hokage rock: one carved relief with its shading baked into the vertex
   colours, the chiselled lines drawn over it, and the wooded plateau behind. */
import * as THREE from 'three';
import { NarutoKonohaPlan } from '../../data/konoha-plan.js';
import { rng, fbm, noise, smooth, painted, canvasTexture } from './paint.js';

const CX = NarutoKonohaPlan.CENTER.x, GY = NarutoKonohaPlan.GROUND_Y, ZF = -10.62;
const HALF = 8.6;
const FACES = [-4.35, -1.45, 1.45, 4.35];
const FACE_Y = 2.95, FACE_W = 1.16, FACE_H = 1.45;

const g2 = (x, s) => Math.exp(-(x * x) / (s * s));
const tri = (x) => Math.abs((x % 1 + 1) % 1 - 0.5) * 2;

function cliffTop(X) {
  const flank = smooth(5.9, 8.6, Math.abs(X));
  return 5.35 + (fbm(X * 0.55 + 9, 1.7) - 0.5) * 1.5 - flank * 2.7;
}

/* Four stone elders of the atlas's own invention, not portraits of anyone in the
   series. They share one anatomy and differ by these measures, in a face's own
   frame: u across (-1…1), v up (-1…1). */
const PEOPLE = [
  // The matriarch: hair drawn up into a pinned knot, round earrings.
  { w: 0.9, len: 1.0, taper: 0.2, ex: 0.33, ew: 0.16, eh: 0.045, slant: -0.015, brow: 0.0, browThick: 7, mouth: 0.035, mw: 0.2, nose: 0.9 },
  // The patriarch: bald, heavy brows, a long full beard.
  { w: 1.04, len: 0.98, taper: 0.05, ex: 0.34, ew: 0.15, eh: 0.045, slant: 0.0, brow: -0.03, browThick: 17, mouth: -0.02, mw: 0.24, nose: 1.25 },
  // The watcher: deep hood, level stare.
  { w: 0.9, len: 1.02, taper: 0.18, ex: 0.32, ew: 0.17, eh: 0.04, slant: 0.03, brow: 0.07, browThick: 10, mouth: 0.0, mw: 0.2, nose: 1.0 },
  // The youngest: a circlet of leaves and one braid.
  { w: 0.94, len: 0.99, taper: 0.22, ex: 0.34, ew: 0.17, eh: 0.075, slant: 0.01, brow: 0.02, browThick: 7, mouth: 0.05, mw: 0.22, nose: 0.88 },
];
const LEAVES = [-3, -2, -1, 0, 1, 2, 3].map((k) => [k * 0.25, 0.7 - k * k * 0.014]);
const BRAID = [0, 1, 2, 3, 4, 5].map((k) => [1.0 - k * 0.035, 0.2 - k * 0.28]);
const narrow = (p, v) => p.w * (1 - p.taper * smooth(0.05, -1.0, v));
// A soft edge: carved borders that do not climb the grid in stair steps.
const edge = (d) => smooth(-0.04, 0.04, d);

function face(index, u, v) {
  const p = PEOPLE[index];
  const uu = u / narrow(p, v), vv = v / p.len;
  const au = Math.abs(uu);
  const e = Math.sqrt(uu * uu + (vv / 1.08) ** 2);
  let z = e < 1 ? Math.sqrt(1 - e * e) * 0.5 + 0.2 : 0.2 * smooth(1.3, 1.0, e);
  if (e < 1.04) {
    const du = au - p.ex;
    const tilt = (au - p.ex) * -p.brow;
    z += g2(vv - 0.27 - tilt, 0.07) * smooth(0.8, 0.55, au) * 0.17;                 // brow
    const dv = vv - 0.1 - du * p.slant;
    z -= 0.21 * Math.exp(-((du / 0.2) ** 2) - (dv / 0.11) ** 2);                    // eye socket
    z += 0.12 * Math.exp(-((du / (p.ew * 0.75)) ** 2) - (dv / (p.eh * 1.1)) ** 2);  // eyeball
    const along = smooth(0.34, 0.18, vv) * smooth(-0.36, -0.24, vv);
    z += g2(uu, (0.075 + (0.2 - vv) * 0.05) * p.nose) * along * (0.1 + (0.2 - vv) * 0.4);
    z += 0.1 * Math.exp(-((uu / (0.14 * p.nose)) ** 2) - ((vv + 0.27) / 0.065) ** 2);
    z -= 0.07 * g2(vv + 0.38, 0.03) * g2(uu, 0.15);
    const lips = vv + 0.55 - p.mouth * (uu / p.mw) ** 2;
    z -= 0.09 * g2(lips, 0.028) * smooth(p.mw + 0.1, p.mw - 0.04, au);              // mouth
    z += 0.06 * g2(lips + 0.085, 0.045) * g2(uu, p.mw * 0.8) + 0.04 * g2(lips - 0.075, 0.03) * g2(uu, p.mw * 0.9);
    z += 0.1 * Math.exp(-((uu / 0.24) ** 2) - ((vv + 0.83) / 0.12) ** 2);           // chin
    z += 0.05 * Math.exp(-(((au - 0.56) / 0.2) ** 2) - ((vv + 0.16) / 0.2) ** 2);   // cheek
    if (index === 0) {            // the hollow cheeks and folds of old age
      z -= 0.06 * Math.exp(-(((au - 0.5) / 0.16) ** 2) - ((vv + 0.33) / 0.17) ** 2);
      z -= 0.03 * g2(au - 0.18 - (-0.25 - vv) * 0.55, 0.03) * smooth(-0.2, -0.28, vv) * smooth(-0.62, -0.52, vv);
    }
  }
  const hu = u / p.w, ah = Math.abs(hu);
  let hair = 0;
  const lock = (value, mask) => {
    if (mask <= 0 || value <= z) return;
    z += (value - z) * mask;
    hair = Math.max(hair, mask);
  };
  const grooves = Math.sin(hu * 26 + v * 5) * 0.028 + Math.sin(hu * 11 - v * 3) * 0.018;
  // A rounded boss of stone: a knot, an earring, a leaf, a link of the braid.
  const boss = (x, y, rx, ry, base, height) => {
    const d = Math.hypot((hu - x) / rx, (v - y) / ry);
    if (d < 1.3) lock(base + Math.sqrt(Math.max(0, 1 - d * d)) * height, edge((1 - d) * 0.15));
  };
  if (index === 0) {            // combed back into a knot, with a pin through it
    lock(0.64 - (e / 1.25) ** 4 * 0.34 + grooves, edge(v - 0.62 + ah * ah * 0.2) * edge(1.18 - e));
    boss(0, 1.3, 0.4, 0.27, 0.5, 0.24);
    lock(0.76, edge(0.075 - Math.abs(v - 1.3)) * edge(0.7 - ah));
    for (const side of [-1, 1]) boss(side * 1.02, -0.34, 0.15, 0.12, 0.45, 0.14);
  } else if (index === 1) {     // side tufts, moustache and a beard to the chest
    lock(0.54 + grooves, edge(ah - 0.84) * edge(1.14 - ah) * edge(0.42 - v) * edge(v + 0.5));
    lock(0.68 - hu * hu * 0.4 + grooves,
      edge(0.82 * smooth(-1.52, -0.55, v) - ah) * edge(-0.68 + ah * ah * 0.9 - v) * edge(v + 1.45));
    lock(0.76, edge(0.06 - Math.abs(v + 0.45 + ah * 0.4)) * edge(0.48 - ah));
  } else if (index === 2) {     // the hood, peaked above the brow
    const rim = Math.hypot(hu, (v - 0.08) / 1.02);
    const peak = Math.max(0, v - 0.6) * Math.max(0, 1 - ah * 1.6) * 0.4;
    lock(0.78 - ((rim - 1.08) / 0.32) ** 2 * 0.2 + Math.sin(rim * 30 + v * 4) * 0.018,
      edge(rim - 0.9) * edge(1.3 + peak - rim) * edge(v + 1.15));
  } else {                      // short hair, the circlet and the braid
    lock(0.6 + grooves, edge(v - 0.68) * edge(1.14 - e));
    for (const [x, y] of LEAVES) boss(x, y, 0.16, 0.09, 0.62, 0.12);
    for (const [x, y] of BRAID) boss(x, y, 0.18, 0.19, 0.56, 0.18);
  }
  return { z, hair, inside: smooth(1.35, 1.0, e) };
}

/* The chiselled lines, drawn once on a sheet laid over the whole cliff. */
const SHEET_TOP = 6.6;
function linework(lite) {
  const ppu = 119, scale = lite ? 0.5 : 1;
  const W = Math.round(HALF * 2 * ppu * scale), H = Math.round(SHEET_TOP * ppu * scale);
  return canvasTexture(W, H, (g) => {
    const r = rng(515);
    g.scale(scale, scale);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W / scale, H / scale);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const px = (X) => (X + HALF) * ppu, py = (Y) => (SHEET_TOP - Y) * ppu;
    // Cracks in the raw rock, away from the heads.
    g.strokeStyle = 'rgba(88,56,32,.38)';
    for (let i = 0; i < 260; i++) {
      let X = (r() - 0.5) * HALF * 2, Y = r() * 5.6;
      if (Y > 0.9 && FACES.some((fx) => Math.abs(X - fx) < 1.45)) continue;
      g.lineWidth = 1 + r() * 2.2;
      g.beginPath(); g.moveTo(px(X), py(Y));
      for (let k = 0; k < 5; k++) { X += (r() - 0.5) * 0.16; Y -= 0.08 + r() * 0.16; g.lineTo(px(X), py(Y)); }
      g.stroke();
    }
    FACES.forEach((fx, index) => {
      const p = PEOPLE[index];
      // A point of the anatomy, and a point of the hair.
      const A = (uu, vv) => { const v = vv * p.len; return [px(fx + uu * narrow(p, v) * FACE_W), py(FACE_Y + v * FACE_H)]; };
      const B = (hu, v) => [px(fx + hu * p.w * FACE_W), py(FACE_Y + v * FACE_H)];
      const stroke = (points, width, alpha = 0.8, map = A) => {
        g.strokeStyle = `rgba(96,62,36,${alpha * 0.78})`; g.lineWidth = width * 0.88;
        g.beginPath(); g.moveTo(...map(...points[0]));
        if (points.length === 3) g.quadraticCurveTo(...map(...points[1]), ...map(...points[2]));
        else points.slice(1).forEach((point) => g.lineTo(...map(...point)));
        g.stroke();
      };
      for (const side of [-1, 1]) {
        const inner = [side * (p.ex - p.ew), 0.1 - p.ew * p.slant], outer = [side * (p.ex + p.ew), 0.1 + p.ew * p.slant * 1.6];
        const top = [side * p.ex, 0.1 + p.eh * 1.9];
        // The white of the eye reads light, the iris dark: it looks out.
        g.fillStyle = 'rgba(255,248,230,.55)';
        g.beginPath(); g.moveTo(...A(...inner)); g.quadraticCurveTo(...A(...top), ...A(...outer));
        g.quadraticCurveTo(...A(side * p.ex, 0.1 - p.eh * 1.1), ...A(...inner)); g.fill();
        const [ix, iy] = A(side * p.ex, 0.1 + p.eh * 0.2);
        g.fillStyle = 'rgba(104,74,48,.62)';
        g.beginPath(); g.arc(ix, iy, Math.min(p.eh * FACE_H * ppu * 0.95, 9), 0, Math.PI * 2); g.fill();
        stroke([inner, top, outer], 7, 0.9);
        stroke([inner, [side * p.ex, 0.1 - p.eh * 1.1], outer], 2.5, 0.6);
        stroke([[side * 0.1, 0.265 - p.brow], [side * 0.36, 0.34 + Math.max(0, p.brow) * 0.3], [side * 0.62, 0.25 + p.brow]], p.browThick, 0.55);
        // The jaw, where no beard or hood covers it.
        if (index === 0 || index === 3) stroke([[side * 0.95, 0.2], [side * 0.9, -0.55], [side * 0.2, -0.95]], 3, 0.3);
      }
      stroke([[0.04, 0.17], [0.065, -0.05], [0.1 * p.nose, -0.22]], 3.5, 0.5);
      stroke([[-0.12 * p.nose, -0.27], [0, -0.37], [0.12 * p.nose, -0.27]], 4, 0.65);
      stroke([[-p.mw, -0.55 + p.mouth], [0, -0.55 - p.mouth], [p.mw, -0.55 + p.mouth]], 6, 0.85);
      if (index !== 1) stroke([[-p.mw * 0.45, -0.665], [0, -0.69], [p.mw * 0.45, -0.665]], 3, 0.45);
      if (index === 0) {
        // Strands rising to the knot, the pin, and the lines of age.
        for (const side of [-1, 1]) {
          for (let k = 0; k < 5; k++) stroke([[side * (0.12 + k * 0.18), 0.68 - k * k * 0.018], [side * (0.1 + k * 0.14), 0.94], [side * k * 0.07, 1.06]], 3, 0.45, B);
          stroke([[side * 0.04, 1.14], [side * 0.3, 1.24], [side * 0.16, 1.5]], 3, 0.45, B);
          stroke([[side * 0.19, -0.27], [side * 0.34, -0.42], [side * 0.36, -0.6]], 3, 0.45);
          stroke([[side * 0.62, 0.08], [side * 0.74, 0.12]], 2.2, 0.5);
        }
        stroke([[-0.7, 1.3], [0.7, 1.3]], 6, 0.65, B);
      } else if (index === 1) {
        for (let k = -5; k <= 5; k++) {
          const x = k * 0.11;
          stroke([[x, -0.72 + x * x * 0.7], [x * 0.9, -1.04], [x * 0.35, -1.4 + Math.abs(k) * 0.045]], 3, 0.5, B);
        }
        for (const side of [-1, 1]) stroke([[side * 0.03, -0.45], [side * 0.26, -0.49], [side * 0.47, -0.65]], 4, 0.65);
        for (const v of [0.46, 0.58]) stroke([[-0.4, v - 0.015], [0, v + 0.02], [0.4, v - 0.015]], 2.6, 0.5);
      } else if (index === 2) {
        for (const side of [-1, 1]) {
          stroke([[0, 1.04], [side * 0.84, 0.82], [side * 0.9, 0.0]], 7, 0.65, B);
          stroke([[side * 0.9, 0.0], [side * 0.88, -0.6], [side * 0.6, -1.0]], 7, 0.65, B);
          stroke([[side * 0.1, 1.34], [side * 1.0, 0.98], [side * 1.16, 0.1]], 3, 0.45, B);
          stroke([[side * 1.16, 0.1], [side * 1.2, -0.6], [side * 1.0, -1.06]], 3, 0.45, B);
        }
      } else {
        for (const [x, y] of LEAVES) stroke([[x - 0.11, y - 0.035], [x + 0.11, y + 0.035]], 3, 0.6, B);
        for (const [x, y] of BRAID) stroke([[x - 0.14, y + 0.09], [x, y - 0.05], [x + 0.14, y + 0.09]], 3.5, 0.55, B);
        for (let k = -5; k <= 5; k++) stroke([[k * 0.1, 0.8], [k * 0.13, 0.95], [k * 0.12 + 0.12, 1.06]], 2.6, 0.4, B);
      }
    });
  }, { repeat: false, anisotropy: 16 });
}

function relief(X, Y, t) {
  let faceZ = 0, hair = 0, inside = 0;
  FACES.forEach((fx, i) => {
    const u = (X - fx) / FACE_W, v = (Y - FACE_Y) / FACE_H;
    if (Math.abs(u) > 1.4 || v > 1.65 || v < -1.55) return;
    const f = face(i, u, v);
    if (f.z > faceZ) { faceZ = f.z; hair = f.hair; }
    inside = Math.max(inside, f.inside);
  });
  const columns = (fbm(X * 1.25, Y * 0.22) - 0.5) * 1.05;
  const grain = (fbm(X * 4.2 + 3, Y * 3.4) - 0.5) * 0.2;
  const ledge = (tri(Y * 0.85 + noise(X * 0.8, 4) * 0.7) - 0.5) * 0.14;
  const rock = (columns + ledge) * (1 - inside * 0.92) + grain * (1 - inside * 0.8);
  const sides = (Math.max(0, Math.abs(X) - 6.2) / 2.4) ** 2 * 2.3;
  const crown = smooth(0.84, 1, t) * 0.8;
  const foot = smooth(0.2, 0, t) * 0.35;
  return { z: ZF + rock + faceZ * 0.95 * smooth(0.02, 0.16, t) - sides - crown + foot, hair, inside };
}

/* Returns where a tree can stand on top: X across the cliff, s from the crest
   (0) to the foot of the far slope (1). */
export function carveHokageRock(parent, { lite }) {
  const NX = lite ? 220 : 400, NY = lite ? 90 : 160;
  const count = (NX + 1) * (NY + 1);
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const depth = new Float32Array(count);
  const meta = new Float32Array(count * 2);
  const index = [];
  for (let j = 0; j <= NY; j++) {
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const X = -HALF + (i / NX) * HALF * 2;
      const t = j / NY;
      const Y = t * cliffTop(X);
      const r = relief(X, Y, t);
      position.set([CX + X, GY + Y, r.z], k * 3);
      uv.set([i / NX, Y / SHEET_TOP], k * 2);
      depth[k] = r.z;
      meta.set([r.hair, r.inside], k * 2);
      if (i < NX && j < NY) index.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1);
    }
  }
  // Ambient occlusion baked from the relief: hollows darker, ridges lighter.
  const base = new THREE.Color(0xc2a077), light = new THREE.Color(0xe3cca2), dark = new THREE.Color(0x8d6f53);
  const mix = new THREE.Color();
  // Each vertex against the mean depth of its neighbours, read from a table of
  // running sums so the width of the neighbourhood costs nothing.
  const R = lite ? 3 : 6, W = NX + 2;
  const sums = new Float64Array(W * (NY + 2));
  for (let j = 0; j <= NY; j++) {
    for (let i = 0, row = 0; i <= NX; i++) {
      row += depth[j * (NX + 1) + i];
      sums[(j + 1) * W + i + 1] = sums[j * W + i + 1] + row;
    }
  }
  for (let j = 0; j <= NY; j++) {
    const low = Math.max(0, j - R), high = Math.min(NY, j + R) + 1;
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i;
      const left = Math.max(0, i - R), right = Math.min(NX, i + R) + 1;
      const total = sums[high * W + right] - sums[low * W + right] - sums[high * W + left] + sums[low * W + left];
      const hollow = depth[k] - total / ((high - low) * (right - left));
      const X = position[k * 3] - CX, Y = position[k * 3 + 1] - GY;
      const strata = fbm(X * 0.25, Y * 2.1 + fbm(X, Y) * 0.8);
      const streak = fbm(X * 3.1, Y * 0.35);
      mix.copy(base).lerp(light, smooth(0.45, 0.75, strata)).lerp(dark, smooth(0.52, 0.8, streak) * 0.65 * (1 - meta[k * 2 + 1] * 0.7));
      if (meta[k * 2 + 1] > 0.5) mix.lerp(light, 0.22);
      let shade = Math.min(1.28, Math.max(0.46, 1 + hollow * 3.6));
      if (meta[k * 2]) shade *= 0.86;
      shade *= 0.8 + 0.2 * smooth(0, 1.1, Y);
      color.set([mix.r * shade, mix.g * shade, mix.b * shade], k * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = painted({ brush: 0.08, scale: 3.4, boost: 1.24 });
  const cliff = new THREE.Mesh(geometry, painted({ map: linework(lite), brush: 0.08, scale: 3.4, boost: 1.24 }));
  cliff.name = 'Konoha Hokage rock';
  cliff.castShadow = true;           // its shading is baked: no shadow acne
  parent.add(cliff);
  // The plateau behind the crest, falling away to the north.
  const px = 90, pz = 22;
  const top = [], tone = [], tris = [];
  const grass = new THREE.Color(0x6f9a42), rock = new THREE.Color(0xa9763f);
  for (let j = 0; j <= pz; j++) {
    for (let i = 0; i <= px; i++) {
      const X = -HALF + (i / px) * HALF * 2;
      const s = j / pz;
      const lip = relief(X, cliffTop(X), 1).z;
      const y = GY + cliffTop(X) * (1 - s * s) + (fbm(X * 0.9, s * 6) - 0.5) * 0.9 * Math.sin(Math.PI * s);
      top.push(CX + X, y, lip - s * 4.6);
      const c = s < 0.07 ? rock : grass;
      const shade = 0.85 + fbm(X * 2, s * 9) * 0.3;
      tone.push(c.r * shade, c.g * shade, c.b * shade);
      const k = j * (px + 1) + i;
      if (i < px && j < pz) tris.push(k, k + 1, k + px + 2, k, k + px + 2, k + px + 1);
    }
  }
  const plateau = new THREE.BufferGeometry();
  plateau.setAttribute('position', new THREE.Float32BufferAttribute(top, 3));
  plateau.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
  plateau.setIndex(tris);
  plateau.computeVertexNormals();
  const hill = new THREE.Mesh(plateau, material);
  hill.name = 'Konoha Hokage rock plateau';
  hill.castShadow = hill.receiveShadow = true;
  parent.add(hill);

  return (X, s) => ({
    x: CX + X,
    y: GY + cliffTop(X) * (1 - s * s) - 0.1,
    z: relief(X, cliffTop(X), 1).z - s * 4.6,
  });
}
