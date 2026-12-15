/* Three places the story passes through: the pleasure town of Tanzaku and its
   castle, the Tenchi bridge over its ravine, and the ruined Uchiha hideout. */
import * as THREE from 'three';
import { rng, batchFor, drum, crag, paintedGround, speckle, picture, lamps, haze, ropeBridge, canvasTexture, house, tier, tree, pine, stone, beam, banner, walls, torii } from './kit.js';
import { ground } from '../environment/ground.js';

// A board with its characters side by side.
const signboard = (text, cloth, ink) => canvasTexture(384, 128, (g) => {
  g.fillStyle = cloth; g.fillRect(0, 0, 384, 128);
  g.strokeStyle = ink; g.lineWidth = 8; g.strokeRect(10, 10, 364, 108);
  g.fillStyle = ink; g.font = '700 80px "Yu Mincho","MS Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 192, 68);
}, { repeat: false });

/* ---------- Tanzaku ---------- */
// An inn of two storeys, its door towards `ry`.
function inn(batch, x, z, ry, { w, d, wall, roof }) {
  house(batch, x, 0.5, z, { w: w * 0.92, d: d * 0.88, h: 0.38, rise: 0.28, wall, roof, ry });
  batch.add('bay', walls(w, 0.5, d), wall, x, 0.25, z, ry);
  batch.add('tile', new THREE.BoxGeometry(w * 1.08, 0.06, d * 1.3), roof, x, 0.52, z, ry);
  batch.add('flat', new THREE.BoxGeometry(w * 0.34, 0.34, 0.03), 0x5a3a28, x + Math.sin(ry) * (d / 2 + 0.01), 0.17, z + Math.cos(ry) * (d / 2 + 0.01), ry);
}

export function buildTanzaku(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Tanzaku quarters');
  const life = batchFor(detail, 'Tanzaku street life');

  paintedGround(main, 'Tanzaku paving', { x: 0, y: 0.05, z: 0, radius: 4.2, lite, draw: (g, random) => {
    g.fillStyle = '#cdb584'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.2, ['rgba(232,214,170,.6)', 'rgba(150,126,90,.4)', 'rgba(126,162,82,.35)'], 340, 0.2);
    // The main street and the lane from the road.
    g.fillStyle = '#e6d3a4'; g.fillRect(-0.52, -3.2, 1.04, 6.6);
    g.fillRect(-3.9, 1.95, 3.9, 0.55);
    g.strokeStyle = 'rgba(150,126,90,.55)'; g.lineWidth = 0.03;
    for (let z = -3; z < 3.3; z += 0.34) { g.beginPath(); g.moveTo(-0.52, z); g.lineTo(0.52, z); g.stroke(); }
  } });

  const WALLS = [0xf6e4bc, 0xf0c9a0, 0xfaf0d6, 0xe8b894];
  const ROOFS = [0xb8442f, 0x3f7a74, 0x8a3e58, 0x5a6a9a];
  [-1.9, -0.7, 0.5, 1.5].forEach((z, i) => {
    for (const side of [-1, 1]) {
      const k = (i * 2 + (side > 0 ? 1 : 0)) % 4;
      inn(batch, side * 1.02, z, -side * Math.PI / 2, { w: 0.9, d: 0.68, wall: WALLS[(k + 1) % 4], roof: ROOFS[k] });
    }
  });
  [[-2.25, -1.4, 0xc0603c], [-2.3, -0.1, 0x4f8a6a], [-2.15, 1.15, 0x9a4a4a], [-1.4, -2.9, 0x5c7aa0], [1.4, -2.85, 0xb8723c], [2.2, 1.7, 0x7a5a8a]]
    .forEach(([x, z, roof], i) => house(batch, x, 0, z, { w: 0.72, d: 0.56, h: 0.46, wall: WALLS[i % 4], roof, ry: x < 0 ? Math.PI / 2 : -Math.PI / 2 }));

  // The castle on its stone base.
  const cx = 2.75, cz = -0.75;
  const keep = { wall: 0xfaf6ea, roof: 0x4a6a8a, trim: 0x8a3a2c };
  batch.add('stone', drum(1.16, 1.42, 0.6, 4, 0.42, 0.3), 0xb4ac9a, cx, 0.3, cz, Math.PI / 4);
  tier(batch, cx, 0.6, cz, { w: 1.45, h: 0.62, rise: 0.3, ...keep });
  tier(batch, cx, 1.55, cz, { w: 1.08, h: 0.5, rise: 0.3, ...keep });
  tier(batch, cx, 2.38, cz, { w: 0.74, h: 0.44, rise: 0.52, ...keep });
  for (const side of [-1, 1]) batch.add('flat', new THREE.ConeGeometry(0.06, 0.26, 6), 0xe8bc3c, cx + side * 0.1, 3.5, cz, 0, 0, -side * 0.5);

  // The way in from the south, under its name.
  for (const x of [-0.66, 0.66]) {
    batch.add('flat', new THREE.CylinderGeometry(0.07, 0.085, 1.7, 8), 0xc8402c, x, 0.85, 2.75);
    stone(batch, x, -0.04, 2.75, 0.14, 0xa8a090);
  }
  batch.add('tile', new THREE.BoxGeometry(1.8, 0.12, 0.16), 0x3a4452, 0, 1.74, 2.75);
  picture(main, new THREE.PlaneGeometry(1.2, 0.4), signboard('短冊街', '#f6ecd0', '#8a2418'), 'Tanzaku signboard', 0, 1.45, 2.8);

  // Cloth signs at the doors, and strings of lanterns across the street.
  [['賭', '#8a2430', -1, -0.7], ['酒', '#2f5f8a', 1, 0.5], ['湯', '#2f6a5a', -1, 1.5], ['宿', '#6a3a7a', 1, -1.9]].forEach(([character, cloth, side, z]) => {
    picture(detail, new THREE.PlaneGeometry(0.26, 0.52), banner(character, cloth), `Tanzaku sign ${character}`, side * 0.6, 0.62, z + 0.36);
    beam(life, [side * 0.6, 0, z + 0.36], [side * 0.6, 0.94, z + 0.36], 0.02, 0x5a3a28);
  });
  const red = [], gold = [];
  [-1.3, -0.1, 1.0, 2.1].forEach((z) => {
    beam(life, [-0.62, 1.12, z], [0.62, 1.12, z], 0.008, 0x4a3430);
    for (let i = 0; i < 5; i++) (i % 2 ? gold : red).push([-0.44 + i * 0.22, 1.02 - Math.sin(((i + 0.5) / 5) * Math.PI) * 0.05, z, 1, 1.3, 1]);
  });
  lamps(detail, red, 0xff4a2c, 'Tanzaku red lanterns', 0.062);
  lamps(detail, gold, 0xffc23c, 'Tanzaku gold lanterns', 0.062);

  // Cherry and maple behind the houses.
  [[-3.1, -0.8, 0.9], [-3.0, 0.5, 0.75], [3.1, 0.8, 0.95], [0.1, -3.55, 0.85], [-2.5, -2.4, 0.8], [3.0, -2.2, 0.8]]
    .forEach(([x, z, size], i) => tree(life, x, 0, z, size, i % 2 ? [0xc86a8a, 0xee94ac, 0xfabccc] : [0xb8542e, 0xe07a34, 0xf0a040]));
  batch.finish();
  life.finish();
}

/* ---------- the Tenchi bridge ---------- */
const GORGE = { base: 0x9a8670, light: 0xc2ac8c, dark: 0x6a5a4e, top: 0x72a448 };

export function buildTenchiBridge(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Tenchi bridge');
  const scrub = batchFor(detail, 'Tenchi ravine growth');
  const r = rng(53);

  paintedGround(main, 'Tenchi ravine floor', { x: 0, y: 0.05, z: 0, radius: 4.8, lite, draw: (g, random) => {
    g.fillStyle = '#86ac54'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.8, ['rgba(170,200,96,.55)', 'rgba(86,126,70,.45)'], 260, 0.22);
    const river = (width, color) => {
      g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(0.35, -5);
      g.bezierCurveTo(-0.9, -2, 0.9, 1.2, -0.3, 5); g.stroke();
    };
    river(1.75, '#cbb98e'); river(1.35, '#3a8cb0'); river(0.8, '#2c7098');
    // Eddies, scattered across the current.
    g.strokeStyle = 'rgba(235,252,255,.8)'; g.lineWidth = 0.045;
    for (let i = 0; i < 30; i++) {
      const z = -4.6 + random() * 9.2, x = Math.sin(z * 1.1) * -0.28 + (random() - 0.5) * 0.8;
      g.beginPath(); g.arc(x, z - 0.1, 0.1 + random() * 0.1, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    }
  } });

  // The two lips of the ravine, higher towards the back.
  const rock = (x, z, base, crown, height, seed, rough = 0.24) => batch.raw('rock', crag(x, z, { base, crown, height, floor: -0.4, seed, palette: GORGE, sides: 14, levels: 6, rough }));
  for (const side of [-1, 1]) {
    rock(side * 2.95, 0.1, 2.0, 1.72, 2.5, side + 4);
    rock(side * 2.75, -2.2, 1.45, 0.9, 3.4, side + 9, 0.42);
    rock(side * 3.9, 1.5, 1.1, 0.6, 1.7, side + 14, 0.42);
    rock(side * 2.0, 2.4, 0.7, 0.35, 0.95, side + 19, 0.42);
  }

  // The bridge: planks on their ropes, hung from a gate at each end.
  const deck = 2.14;
  ropeBridge(batch, [-1.55, deck, 0.1], [1.55, deck, 0.1], { width: 0.62, sag: 0.24, plank: 0xb4844e });
  for (const side of [-1, 1]) {
    const x = side * 1.62;
    for (const z of [-0.26, 0.46]) batch.add('flat', new THREE.CylinderGeometry(0.065, 0.085, 1.15, 8), 0x7a4a30, x, deck + 0.5, z);
    batch.add('flat', new THREE.BoxGeometry(0.16, 0.12, 1.02), 0x8a3a28, x, deck + 1.02, 0.1);
    batch.add('flat', new THREE.BoxGeometry(0.22, 0.07, 1.16), 0x4a3430, x, deck + 1.14, 0.1);
    for (const z of [-0.23, 0.43]) {
      // The main rope falls from the post towards the middle of the span.
      beam(batch, [x, deck + 0.96, z], [side * 0.85, deck + 0.28, z], 0.018, 0x5a3a28);
      beam(batch, [side * 0.85, deck + 0.28, z], [0, deck - 0.1, z], 0.018, 0x5a3a28);
      beam(batch, [x, deck + 0.96, z], [side * 2.5, deck, z], 0.018, 0x5a3a28);
    }
    // Struts under the deck, braced against the rock.
    for (const z of [-0.18, 0.38]) beam(batch, [side * 1.75, deck - 0.9, z], [side * 0.95, deck - 0.2, z], 0.045, 0x6a4630);
    // The beaten path across the top of each lip.
    batch.add('flat', new THREE.BoxGeometry(1.5, 0.04, 0.6), 0xd2b47a, side * 2.45, deck - 0.02, 0.1);
  }
  batch.add('stone', walls(0.18, 0.9, 0.34), 0xb8b0a0, -2.1, deck + 0.42, 0.78);
  picture(main, new THREE.PlaneGeometry(0.24, 0.66), banner('天地橋', '#c8c0ae', '#3a3028'), 'Tenchi bridge marker', -2.1, deck + 0.46, 0.96);

  for (const [x, z, size] of [[-3.3, -0.7, 0.9], [-2.4, -1.0, 0.6], [3.4, -0.6, 0.95], [2.7, 1.0, 0.55], [-3.6, 0.8, 0.6]]) pine(scrub, x, deck - 0.05, z, size);
  for (let i = 0; i < 18; i++) {
    const x = (r() - 0.5) * 1.8, z = -3.6 + r() * 7.2;
    stone(scrub, x, -0.03, z, 0.07 + r() * 0.14, 0xa89c88);
  }
  for (const [x, z] of [[-4.4, -1.6], [4.5, -1.2], [-3.2, 3.0], [3.4, 2.9]]) tree(scrub, x, 0, z, 1.0 + r() * 0.3);
  haze(detail, [[0.1, 0.5, -1.8, 1.9, 0.5, 1.4], [-0.2, 0.4, 1.7, 1.7, 0.45, 1.5]], 'Tenchi river mist', 0.22);
  batch.finish();
  scrub.finish();
}

/* ---------- the Uchiha hideout ---------- */
// The clan's round fan, red over white, carved in a stone roundel.
const fanCrest = () => canvasTexture(256, 256, (g) => {
  g.fillStyle = '#b4acb0'; g.fillRect(0, 0, 256, 256);
  const disc = () => { g.beginPath(); g.arc(128, 108, 80, 0, Math.PI * 2); };
  g.fillStyle = '#f4eee0'; disc(); g.fill(); g.fillRect(113, 176, 30, 60);
  g.fillStyle = '#c4281c'; g.beginPath(); g.arc(128, 108, 80, Math.PI, Math.PI * 2); g.quadraticCurveTo(128, 148, 48, 108); g.fill();
  g.strokeStyle = '#2c2430'; g.lineWidth = 7; disc(); g.stroke(); g.strokeRect(113, 187, 30, 49);
}, { repeat: false });

export function buildUchihaHideout(main, detail) {
  const lite = ground.lite;
  const batch = batchFor(main, 'Uchiha hideout');
  const ruin = batchFor(detail, 'Uchiha hideout rubble');
  const r = rng(113);
  const granite = 0xa49ca4, shade = 0x7e7684;

  paintedGround(main, 'Uchiha hideout scorched court', { x: 0, y: 0.05, z: 0, radius: 4.3, lite, draw: (g, random) => {
    g.fillStyle = '#9a928a'; g.fillRect(-5, -5, 10, 10);
    speckle(g, random, 4.3, ['rgba(182,172,160,.55)', 'rgba(98,86,100,.45)', 'rgba(124,148,86,.35)'], 340, 0.22);
    speckle(g, random, 2.6, ['rgba(40,30,48,.35)'], 36, 0.28);
  } });

  [[-1.9, -3.0, 2.5, 1.15], [-0.4, -3.4, 3.9, 1.35], [1.5, -3.2, 3.4, 1.3], [3.0, -2.2, 2.3, 1.1]]
    .forEach(([x, z, height, base], i) => batch.raw('rock', crag(x, z, { base, crown: base * 0.4, height, floor: -0.5, seed: i * 11 + 6, palette: { base: 0x827a8c, light: 0xa49cac, dark: 0x564e62, top: 0x6a8450 }, sides: 11, levels: 5 })));

  // The terrace and its steps.
  batch.add('stone', walls(3.7, 0.42, 1.9), granite, 0, 0.21, -1.15);
  for (let i = 0; i < 3; i++) batch.add('flat', new THREE.BoxGeometry(1.5 + i * 0.22, 0.14, 0.24), granite, 0, 0.35 - i * 0.14, -0.08 + i * 0.24);

  // The great wall, broken along its top, and the crest on it.
  [[-1.3, 1.55], [-0.65, 2.45], [0, 2.7], [0.65, 2.3], [1.3, 1.25]].forEach(([x, h]) => {
    batch.add('stone', walls(0.66, h, 0.34), granite, x, 0.42 + h / 2, -1.86);
    batch.add('flat', new THREE.BoxGeometry(0.72, 0.09, 0.42), shade, x, 0.42 + h, -1.86, 0, 0, (r() - 0.5) * 0.18);
  });
  picture(main, new THREE.CircleGeometry(0.72, 32), fanCrest(), 'Uchiha fan crest', 0, 2.13, -1.68);
  batch.add('flat', new THREE.TorusGeometry(0.74, 0.07, 8, 32), shade, 0, 2.13, -1.67);

  // The empty stone seat.
  batch.add('flat', new THREE.BoxGeometry(0.66, 0.3, 0.46), shade, 0, 0.57, -1.35);
  batch.add('flat', new THREE.BoxGeometry(0.58, 0.72, 0.14), shade, 0, 1.06, -1.55);
  for (const side of [-1, 1]) batch.add('flat', new THREE.BoxGeometry(0.12, 0.22, 0.46), granite, side * 0.36, 0.82, -1.35);

  // Pillars, most of them snapped; one lies where it fell.
  [[-1.65, -0.45, 1.6], [1.65, -0.45, 0.85], [-2.35, 0.6, 0.7], [2.35, 0.6, 1.9], [-2.45, -1.4, 2.2]].forEach(([x, z, h]) => {
    batch.add('flat', new THREE.BoxGeometry(0.44, 0.14, 0.44), shade, x, 0.07, z);
    batch.add('stone', drum(0.15, 0.18, h, 9, 0.2, 0.3), granite, x, h / 2 + 0.1, z);
    batch.add('flat', new THREE.DodecahedronGeometry(0.17, 0), granite, x, h + 0.12, z, h * 3, h);
  });
  batch.add('stone', drum(0.15, 0.17, 1.4, 9, 0.2, 0.3), granite, 1.75, 0.16, 1.5, 0.7, 0, Math.PI / 2);
  // What is left of the round tower.
  batch.add('stone', drum(0.7, 0.82, 1.5, 14, 0.3, 0.3), granite, 2.65, 0.75, -0.9);
  for (let i = 0; i < 7; i++) {
    const a = (i / 9) * Math.PI * 2 + 2.2, h = 0.22 + r() * 0.5;
    batch.add('flat', new THREE.BoxGeometry(0.3, h, 0.18), shade, 2.65 + Math.cos(a) * 0.62, 1.5 + h / 2, -0.9 + Math.sin(a) * 0.62, -a + Math.PI / 2);
  }

  // The black fire still burning in the corners: tongues leaning off a violet heart.
  // Rounded, ending in a small tip: a blunt flame, not a spike.
  const tongue = [[0, 0], [0.1, 0.03], [0.14, 0.12], [0.125, 0.22], [0.09, 0.31], [0.055, 0.39], [0.025, 0.45], [0, 0.48]].map(([x, y]) => new THREE.Vector2(x, y));
  const flame = (w, h) => {
    const geometry = new THREE.LatheGeometry(tongue, 10).scale(w, h, w);
    const at = geometry.attributes.position;
    for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) + Math.sin((at.getY(i) / h) * 7) * 0.035 * (at.getY(i) / h));
    geometry.computeVertexNormals();
    return geometry;
  };
  [[-2.0, -0.2], [1.2, 1.0], [-1.1, 1.8]].forEach(([x, z]) => {
    ruin.add('flat', new THREE.IcosahedronGeometry(0.24, 1).scale(1.3, 0.3, 1.2), 0x4a2c68, x, 0.05, z);
    for (let i = 0; i < 7; i++) {
      const dx = (r() - 0.5) * 0.46, dz = (r() - 0.5) * 0.46;
      ruin.add('flat', flame(0.7 + r() * 0.6, 0.7 + r() * 0.8), i % 3 ? 0x140e1e : 0x34204c, x + dx, 0.02, z + dz, r() * 6, dz * 0.5, -dx * 0.5);
    }
  });
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = 1.5 + r() * 2.2, x = Math.cos(a) * d, z = Math.max(-1.0, Math.sin(a) * d);
    stone(ruin, x, -0.03, z, 0.07 + r() * 0.17, r() < 0.5 ? granite : shade);
  }
  for (const [x, z] of [[-3.2, 0.2], [3.4, 0.9], [-2.9, 2.2]]) {
    beam(ruin, [x, 0, z], [x + 0.08, 1.2, z], 0.07, 0x5a4a44);
    beam(ruin, [x + 0.05, 0.7, z], [x - 0.36, 1.2, z + 0.1], 0.04, 0x5a4a44);
    beam(ruin, [x + 0.08, 0.95, z], [x + 0.42, 1.35, z - 0.12], 0.035, 0x5a4a44);
  }
  const flames = [];
  for (const x of [-1.15, 1.15]) {
    batch.add('stone', drum(0.12, 0.17, 0.5, 8, 0.2, 0.2), shade, x, 0.67, -0.5);
    flames.push([x, 1.0, -0.5, 1, 1.4, 1]);
  }
  lamps(main, flames, 0xff6a2c, 'Uchiha hideout braziers', 0.1);
  torii(batch, 0, 0, 3.0, 0.9, 0, 0x6a5a68);
  batch.finish();
  ruin.finish();
}
