/* Konoha's layout, as data.

   The village used to be built by scattering 640 buildings at random inside
   the wall: identical red pyramids that crossed the streets, buried the rivers
   and ran through the Academy, the hospital and Ichiraku, because nothing knew
   where anything else stood. Four files placed Konoha's landmarks, each with
   its own hard-coded offsets.

   This is the plan they now share, in the order WorldClaw's pipeline uses —
   intent, semantic layout, then placement: the streets and the canal first,
   then the landmarks, then houses on whatever lots remain. Placement is pure
   arithmetic on a seeded generator, so Node can check that no house stands in
   a street, in the canal, in a landmark or in another house.

   Coordinates are village-local: x east, z toward the main gate (south), in
   world units, origin at the Hokage tower. `toWorld` converts. */

const CENTER = Object.freeze({ x: -3, z: -4 });
const GROUND_Y = 1.2;

// The wall is an ellipse; houses keep this much clear of it.
const RX = 9;
const RZ = 9 * 0.78;
const WALL_MARGIN = 0.38;

/* Streets are capsules: a polyline with a half-width. The avenue runs from the
   main gate to the tower and on to the stairs under the Hokage rock; the cross
   street joins the east and west gates; four lanes cut the rest into blocks. */
const STREETS = Object.freeze([
  { id: 'avenue', kind: 'avenue', half: 0.4, points: [[0, 1.75], [0, RZ - 0.05]] },
  { id: 'rock-stairs', kind: 'avenue', half: 0.3, points: [[0, -1.75], [0, -5.05]] },
  { id: 'cross-west', kind: 'street', half: 0.3, points: [[-RX + 0.05, 0], [-1.75, 0]] },
  { id: 'cross-east', kind: 'street', half: 0.3, points: [[1.75, 0], [RX - 0.05, 0]] },
  { id: 'west-lane', kind: 'lane', half: 0.22, points: [[-4.6, -4.7], [-4.6, 5.7]] },
  { id: 'east-lane', kind: 'lane', half: 0.22, points: [[4.6, -4.7], [4.6, 5.7]] },
  { id: 'north-lane', kind: 'lane', half: 0.22, points: [[-7.3, -3.4], [7.3, -3.4]] },
  { id: 'south-lane', kind: 'lane', half: 0.22, points: [[-7.45, 3.7], [7.45, 3.7]] },
].map(Object.freeze));

// One canal crosses the village west to east, south of the tower plaza, and
// passes under the wall at both ends.
const CANAL = Object.freeze({
  id: 'canal', half: 0.2,
  points: [[-8.8, 1.4], [-6, 2.15], [-3, 1.95], [0, 2.2], [3, 2.45], [6, 2.05], [8.75, 2.5]],
});

/* Everything that is not a house. `rect` is axis-aligned with half extents;
   `circle` has a radius. The rock's foot is here so houses stop short of the
   carved faces rather than growing out of them. */
const LANDMARKS = Object.freeze([
  { id: 'hokage-tower', shape: 'circle', x: 0, z: 0, r: 1.75 },
  { id: 'hokage-rock', shape: 'rect', x: 0, z: -6.35, hx: 7, hz: 1.15 },
  { id: 'main-gate', shape: 'rect', x: 0, z: 6.75, hx: 1.9, hz: 0.6 },
  { id: 'ichiraku', shape: 'rect', x: -3, z: -0.85, hx: 0.95, hz: 0.48 },
  { id: 'academy', shape: 'rect', x: 6.4, z: -1.75, hx: 1.35, hz: 1.05 },
  { id: 'hospital', shape: 'rect', x: -2.25, z: 4.95, hx: 1.5, hz: 0.95 },
  { id: 'training-ground', shape: 'circle', x: 2.35, z: 5.05, r: 1.1 },
  { id: 'forest-temple', shape: 'circle', x: -6.4, z: -1.9, r: 0.9 },
].map(Object.freeze));

// The round civic buildings with blue and green domes, at block corners.
const CIVIC = Object.freeze([
  [-2.4, -2.4], [2.45, -2.35], [-2.3, 1.05], [2.35, 1.05], [-5.6, -4.05],
  [5.6, -4.05], [-5.5, 4.35], [5.5, 4.35], [-7.4, -0.9], [7.4, 1.05],
].map(([x, z], i) => Object.freeze({ id: `civic-${i + 1}`, x, z, r: 0.36, dome: i % 3 === 0 ? 'green' : 'blue' })));

/* Roof kinds and how often each appears. Konoha mixes red-brown tile with
   blue-grey slate, and its flat roofs carry the round water tanks that make
   the skyline recognisable. */
const ROOF_KINDS = Object.freeze([
  { id: 'hip-tile', weight: 0.3 },
  { id: 'hip-umber', weight: 0.16 },
  { id: 'gable-slate', weight: 0.2 },
  { id: 'gable-tile', weight: 0.12 },
  { id: 'flat', weight: 0.22 },
]);

function toWorld(x, z) {
  return { x: CENTER.x + x, z: CENTER.z + z };
}

function landmark(id) {
  return LANDMARKS.find((item) => item.id === id) || null;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distanceToSegment(px, pz, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lengthSq)) : 0;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function distanceToPolyline(px, pz, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    best = Math.min(best, distanceToSegment(px, pz, points[i], points[i + 1]));
  }
  return best;
}

// How far a disc of radius r sits outside a landmark; negative means overlap.
function clearanceFrom(item, x, z, r) {
  if (item.shape === 'circle') return Math.hypot(x - item.x, z - item.z) - item.r - r;
  const dx = Math.max(0, Math.abs(x - item.x) - item.hx);
  const dz = Math.max(0, Math.abs(z - item.z) - item.hz);
  return Math.hypot(dx, dz) - r;
}

function insideWall(x, z, r = 0) {
  const ex = RX - WALL_MARGIN - r, ez = RZ - WALL_MARGIN - r;
  return ex > 0 && ez > 0 && (x / ex) ** 2 + (z / ez) ** 2 <= 1;
}

/* Is a disc of radius r free of the wall, the streets, the canal, the
   landmarks and the civic buildings? `gap` is the breathing room kept on top. */
function isFree(x, z, r, gap = 0.06) {
  if (!insideWall(x, z, r)) return false;
  for (const street of STREETS) {
    if (distanceToPolyline(x, z, street.points) < street.half + r + gap) return false;
  }
  if (distanceToPolyline(x, z, CANAL.points) < CANAL.half + r + gap) return false;
  for (const item of LANDMARKS) if (clearanceFrom(item, x, z, r) < gap) return false;
  for (const item of CIVIC) if (Math.hypot(x - item.x, z - item.z) < item.r + r + gap) return false;
  return true;
}

/* The house-sized version of the same question. A house fronts its street, so
   what has to clear the street is its depth across it, not the disc around
   its corners: the disc would push every house a third of its width back from
   the kerb and leave the blocks half empty. */
function reachAcross(box, angle) {
  const hx = (box.maxX - box.minX) / 2, hz = (box.maxZ - box.minZ) / 2;
  return Math.abs(Math.sin(angle)) * hx + Math.abs(Math.cos(angle)) * hz;
}

function clearOfPolyline(box, points, half, gap) {
  const x = (box.minX + box.maxX) / 2, z = (box.minZ + box.maxZ) / 2;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1];
    const angle = Math.atan2(bz - az, bx - ax);
    if (distanceToSegment(x, z, points[i], points[i + 1]) < half + reachAcross(box, angle) + gap) return false;
  }
  return true;
}

// Distance between a box and a landmark; negative when they overlap.
function boxClearance(item, box) {
  if (item.shape === 'circle') {
    const nx = Math.max(box.minX, Math.min(item.x, box.maxX));
    const nz = Math.max(box.minZ, Math.min(item.z, box.maxZ));
    return Math.hypot(item.x - nx, item.z - nz) - item.r;
  }
  const sx = Math.max(item.x - item.hx - box.maxX, box.minX - (item.x + item.hx));
  const sz = Math.max(item.z - item.hz - box.maxZ, box.minZ - (item.z + item.hz));
  if (sx < 0 && sz < 0) return Math.max(sx, sz);
  return Math.hypot(Math.max(0, sx), Math.max(0, sz));
}

function boxInsideWall(box) {
  const ex = RX - WALL_MARGIN, ez = RZ - WALL_MARGIN;
  for (const x of [box.minX, box.maxX]) for (const z of [box.minZ, box.maxZ]) {
    if ((x / ex) ** 2 + (z / ez) ** 2 > 1) return false;
  }
  return true;
}

function isLotFree(box, gap = 0.06) {
  if (!boxInsideWall(box)) return false;
  for (const street of STREETS) if (!clearOfPolyline(box, street.points, street.half, gap)) return false;
  if (!clearOfPolyline(box, CANAL.points, CANAL.half, gap)) return false;
  for (const item of LANDMARKS) if (boxClearance(item, box) < gap) return false;
  for (const item of CIVIC) if (boxClearance({ shape: 'circle', ...item }, box) < gap) return false;
  return true;
}

// The direction of the nearest street, so a ridge can run along it.
function nearestStreetAngle(x, z) {
  let best = Infinity, angle = 0;
  for (const street of STREETS) {
    const { points } = street;
    for (let i = 0; i < points.length - 1; i++) {
      const d = distanceToSegment(x, z, points[i], points[i + 1]);
      if (d < best) {
        best = d;
        angle = Math.atan2(points[i + 1][1] - points[i][1], points[i + 1][0] - points[i][0]);
      }
    }
  }
  return angle;
}

function pickRoof(u) {
  let total = 0;
  for (const kind of ROOF_KINDS) {
    total += kind.weight;
    if (u < total) return kind.id;
  }
  return ROOF_KINDS[ROOF_KINDS.length - 1].id;
}

/* The axis-aligned box around a rotated house. Houses follow their street, so
   they are all within a few degrees of square to the grid and the box is
   tight. */
function footprint(x, z, w, d, rot) {
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot));
  const hx = (c * w + s * d) / 2, hz = (s * w + c * d) / 2;
  return { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz };
}

function overlaps(a, b, gap = 0) {
  return a.minX < b.maxX + gap && b.minX < a.maxX + gap && a.minZ < b.maxZ + gap && b.minZ < a.maxZ + gap;
}

/* Houses in three passes, all seeded. First the frontage: every street is
   lined on both sides by houses facing it, which is what makes a street read
   as a street from above. Then the infill: a jittered grid fills what the
   blocks have left, each house turned to its nearest street. Then the back
   lots, smaller still.

   Every slot draws the same number of values whether or not its house is
   kept, so moving a landmark changes the houses around it and leaves the rest
   of the village where it was. */
function planHouses(seed = 7) {
  const houses = [];

  function place(x, z, w, d, rot, rolls) {
    const box = footprint(x, z, w, d, rot);
    if (!isLotFree(box, 0.03)) return;
    if (houses.some((house) => overlaps(house.box, box, 0.035))) return;
    // Downtown stands taller than the edge of the village.
    const centrality = 1 - Math.min(1, Math.hypot(x / RX, z / RZ));
    const roof = pickRoof(rolls.roof);
    houses.push({
      x, z, w, d, rot, box,
      r: Math.hypot(w, d) / 2,
      h: 0.3 + rolls.height * 0.22 + centrality * 0.28,
      roof,
      tank: roof === 'flat' && rolls.tank < 0.8,
    });
  }

  const front = mulberry32(seed);
  for (const street of STREETS) {
    for (let i = 0; i < street.points.length - 1; i++) {
      const [ax, az] = street.points[i], [bx, bz] = street.points[i + 1];
      const length = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / length, uz = (bz - az) / length;
      const angle = Math.atan2(uz, ux);
      for (const side of [-1, 1]) {
        for (let t = 0.15; t < length - 0.3;) {
          const w = 0.36 + front() * 0.2;
          const d = 0.32 + front() * 0.14;
          const rolls = { height: front(), roof: front(), tank: front() };
          const along = t + w / 2;
          const offset = street.half + d / 2 + 0.05;
          place(ax + ux * along - uz * offset * side, az + uz * along + ux * offset * side, w, d, -angle, rolls);
          t += w + 0.07;
        }
      }
    }
  }

  const fill = mulberry32(seed + 1);
  const step = 0.56;
  for (let gz = -RZ; gz <= RZ; gz += step) {
    for (let gx = -RX; gx <= RX; gx += step) {
      const x = gx + (fill() - 0.5) * 0.16;
      const z = gz + (fill() - 0.5) * 0.16;
      const w = 0.34 + fill() * 0.16;
      const d = 0.3 + fill() * 0.14;
      const rolls = { height: fill(), roof: fill(), tank: fill() };
      const jitter = (fill() - 0.5) * 0.08;
      place(x, z, w, d, -nearestStreetAngle(x, z) + jitter, rolls);
    }
  }

  // Back lots: a finer grid of smaller houses for the gaps the first two
  // passes leave inside the blocks, so a block reads as built-up rather than
  // as a lawn with a fringe of houses.
  const back = mulberry32(seed + 2);
  const fine = 0.4;
  for (let gz = -RZ; gz <= RZ; gz += fine) {
    for (let gx = -RX; gx <= RX; gx += fine) {
      const x = gx + (back() - 0.5) * 0.12;
      const z = gz + (back() - 0.5) * 0.12;
      const w = 0.26 + back() * 0.12;
      const d = 0.24 + back() * 0.1;
      const rolls = { height: back() * 0.6, roof: back(), tank: back() };
      const jitter = (back() - 0.5) * 0.08;
      place(x, z, w, d, -nearestStreetAngle(x, z) + jitter, rolls);
    }
  }
  return houses;
}

function segmentIntersection([ax, az], [bx, bz], [cx, cz], [dx, dz]) {
  const denominator = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
  if (Math.abs(denominator) < 1e-9) return null;
  const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / denominator;
  const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / denominator;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return [ax + t * (bx - ax), az + t * (bz - az)];
}

// Where a street crosses the canal, something has to carry it over.
function bridges() {
  const found = [];
  for (const street of STREETS) {
    for (let i = 0; i < street.points.length - 1; i++) {
      for (let j = 0; j < CANAL.points.length - 1; j++) {
        const hit = segmentIntersection(street.points[i], street.points[i + 1], CANAL.points[j], CANAL.points[j + 1]);
        if (!hit) continue;
        const along = Math.atan2(street.points[i + 1][1] - street.points[i][1], street.points[i + 1][0] - street.points[i][0]);
        found.push({ street: street.id, kind: street.kind, x: hit[0], z: hit[1], half: street.half, angle: along });
      }
    }
  }
  return found;
}

/* The painted surroundings (src/world/konoha/): the forest takes this ellipse
   around the village, so the atlas's own trees stay out of it, and stays clear
   of the places that stand inside it. World coordinates. */
const FOREST = Object.freeze({ rx: 17, rz: 14 });
const CLEARINGS = Object.freeze([
  { id: 'takigakure', x: -15, z: 8, r: 4.4 },
  { id: 'tanzaku', x: -1, z: 9.8, r: 4 },
  { id: 'kusagakure', x: -19, z: -8, r: 3 },
  { id: 'yugakure', x: 8, z: -17, r: 2.4 },
  { id: 'valley-of-the-end', x: 11, z: -11, r: 3.9 },
].map(Object.freeze));

function inForest(x, z) {
  return ((x - CENTER.x) / FOREST.rx) ** 2 + ((z - CENTER.z) / FOREST.rz) ** 2 < 1;
}

/* Rivers, roads and what travels on them float above the atlas. The ground
   around Konoha is painted flat, so there they come down to `low` above it.
   Returns the height to use instead of `y`. */
function settle(x, z, y, low) {
  const near = ((x - CENTER.x) / 15) ** 2 + ((z - CENTER.z) / 12) ** 2;
  const t = Math.min(1, Math.max(0, (1.4 - near) / 0.5));
  return y + (Math.min(y, GROUND_Y + low) - y) * t * t * (3 - 2 * t);
}

export const NarutoKonohaPlan = Object.freeze({
  FOREST, CLEARINGS, inForest, settle,
  CENTER, GROUND_Y, RX, RZ, WALL_MARGIN, STREETS, CANAL, LANDMARKS, CIVIC, ROOF_KINDS,
  toWorld, landmark, distanceToSegment, distanceToPolyline, clearanceFrom, insideWall, isFree,
  footprint, overlaps, boxClearance, boxInsideWall, isLotFree, planHouses, bridges,
});
