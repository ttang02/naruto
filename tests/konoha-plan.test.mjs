import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTerrainSync } from './support/terrain-source.mjs';

const { NarutoKonohaPlan: plan } = await import('../src/data/konoha-plan.js');
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const houses = plan.planHouses();

test('the village is built up, and the same every time', () => {
  // The old scatter put 640 roofs in; the plan puts fewer, but none of them
  // in a street. Below this the blocks read as lawns again.
  assert.ok(houses.length >= 170, `only ${houses.length} houses`);
  assert.deepEqual(plan.planHouses(), houses, 'a fixed seed must give a fixed village');
  assert.notDeepEqual(plan.planHouses(8), houses, 'the seed must matter');
});

test('every house stands inside the wall', () => {
  for (const house of houses) assert.ok(plan.boxInsideWall(house.box), `house at ${house.x.toFixed(2)},${house.z.toFixed(2)}`);
});

test('no house stands in a street or in the canal', () => {
  for (const house of houses) {
    for (const street of [...plan.STREETS, plan.CANAL]) {
      const distance = plan.distanceToPolyline(house.x, house.z, street.points);
      // The centre must clear the street by at least the house's smaller half-side.
      assert.ok(distance >= street.half + Math.min(house.w, house.d) / 2,
        `house at ${house.x.toFixed(2)},${house.z.toFixed(2)} is in ${street.id}`);
    }
  }
});

test('no house stands on a landmark or a civic building', () => {
  for (const house of houses) {
    for (const item of plan.LANDMARKS) {
      assert.ok(plan.boxClearance(item, house.box) > 0, `house at ${house.x.toFixed(2)},${house.z.toFixed(2)} is on ${item.id}`);
    }
    for (const civic of plan.CIVIC) {
      assert.ok(plan.boxClearance({ shape: 'circle', ...civic }, house.box) > 0, `house on ${civic.id}`);
    }
  }
});

test('no two houses overlap', () => {
  for (let i = 0; i < houses.length; i++) {
    for (let j = i + 1; j < houses.length; j++) {
      assert.ok(!plan.overlaps(houses[i].box, houses[j].box), `houses ${i} and ${j} overlap`);
    }
  }
});

test('the skyline mixes every roof kind, and flat roofs carry tanks', () => {
  for (const kind of plan.ROOF_KINDS) {
    const share = houses.filter((house) => house.roof === kind.id).length / houses.length;
    assert.ok(share >= 0.05, `${kind.id} is ${Math.round(share * 100)}%`);
  }
  assert.ok(houses.some((house) => house.tank), 'no water tanks');
  assert.ok(houses.every((house) => !house.tank || house.roof === 'flat'), 'a tank on a pitched roof');
});

test('civic buildings clear the streets, the canal, the landmarks and the wall', () => {
  for (const civic of plan.CIVIC) {
    assert.ok(plan.insideWall(civic.x, civic.z, civic.r), `${civic.id} is in the wall`);
    for (const street of [...plan.STREETS, plan.CANAL]) {
      assert.ok(plan.distanceToPolyline(civic.x, civic.z, street.points) >= street.half + civic.r, `${civic.id} is in ${street.id}`);
    }
    for (const item of plan.LANDMARKS) assert.ok(plan.clearanceFrom(item, civic.x, civic.z, civic.r) > 0, `${civic.id} is on ${item.id}`);
  }
});

test('landmarks inside the wall stay off the streets and inside the wall', () => {
  // Sample each footprint's outline; the tower, the gate and the rock's foot
  // meet the streets by design.
  for (const id of ['ichiraku', 'academy', 'hospital', 'training-ground', 'forest-temple']) {
    const item = plan.landmark(id);
    const outline = item.shape === 'circle'
      ? Array.from({ length: 12 }, (_, i) => [item.x + Math.cos(i * Math.PI / 6) * item.r, item.z + Math.sin(i * Math.PI / 6) * item.r])
      : [-1, 0, 1].flatMap((sx) => [-1, 0, 1].map((sz) => [item.x + sx * item.hx, item.z + sz * item.hz]));
    for (const [x, z] of outline) {
      assert.ok(plan.insideWall(x, z), `${id} reaches past the wall at ${x.toFixed(2)},${z.toFixed(2)}`);
      for (const street of [...plan.STREETS, plan.CANAL]) {
        assert.ok(plan.distanceToPolyline(x, z, street.points) > street.half, `${id} reaches into ${street.id}`);
      }
    }
  }
});

test('the avenue crosses the canal exactly once, on a bridge', () => {
  const avenue = plan.bridges().filter((bridge) => bridge.street === 'avenue');
  const unique = new Set(avenue.map((bridge) => `${bridge.x.toFixed(3)},${bridge.z.toFixed(3)}`));
  assert.equal(unique.size, 1);
  const [bridge] = avenue;
  assert.equal(bridge.x, 0);
  assert.ok(bridge.z > plan.landmark('hokage-tower').r, 'the bridge is under the tower');
});

test('every Konoha builder takes its positions from the plan', () => {
  const terrain = readTerrainSync();
  for (const id of ['ichiraku', 'academy', 'hospital', 'training-ground']) {
    assert.match(terrain, new RegExp(`NarutoKonohaPlan\\.landmark\\('${id}'\\)`), `${id} has its own coordinates again`);
  }
  assert.match(terrain, /plan\.planHouses\(\)/);
  assert.doesNotMatch(terrain, /riverPaths/, 'the random rivers are back');
  const reference = read('src/world/reference-world-design.js');
  assert.match(reference, /konohaPlan\.landmark\('forest-temple'\)/);
  assert.match(reference, /konohaPlan\.bridges\(\)/);
  assert.match(read('src/app.js'), /import '\.\/data\/konoha-plan\.js';/);
});

test('the roads out of Konoha start at its gates, not at the tower', () => {
  const layout = read('src/data/atlas-layout.js');
  const block = layout.slice(layout.indexOf('const ATLAS_ROAD_PATHS'), layout.indexOf('];', layout.indexOf('const ATLAS_ROAD_PATHS')));
  const roads = [...block.matchAll(/\[\[.*?\]\](?=,?\s*\n)/g)].map((match) => JSON.parse(match[0]));
  for (const road of roads) {
    for (const [x, y] of road) {
      // Road points are [x, north]; the village's local z points south.
      const local = { x: x - plan.CENTER.x, z: -y - plan.CENTER.z };
      assert.ok(!plan.insideWall(local.x, local.z, -plan.WALL_MARGIN + 0.3), `road point ${x},${y} is inside Konoha`);
    }
  }
});
