import assert from 'node:assert/strict';
import test from 'node:test';

const { neighbour, arrowDirection } = (await import('../src/features/place-navigation.js')).NarutoPlaceNavigation;

// On the ground plane, the camera looks toward -z (north on the map): up the screen is -z.
const north = { x: 0, z: -1 };
const places = [
  { id: 'centre', x: 0, z: 0 },
  { id: 'n', x: 0, z: -10 },
  { id: 'ne', x: 9, z: -9 },
  { id: 'e', x: 12, z: 0 },
  { id: 's', x: 0, z: 14 },
  { id: 'w', x: -20, z: 1 },
];
const from = places[0];
const go = (key, forward = north) => neighbour({ places, from, dir: arrowDirection(key, forward), exclude: 'centre' });

test('the arrows go to the nearest place in their direction', () => {
  assert.equal(go('ArrowUp'), 'n');
  assert.equal(go('ArrowRight'), 'e');
  assert.equal(go('ArrowDown'), 's');
  assert.equal(go('ArrowLeft'), 'w');
});

test('a place straight ahead beats one slightly nearer but well off to the side', () => {
  const crowded = [{ id: 'near-side', x: 7, z: -6 }, { id: 'ahead', x: 0, z: -9 }];
  assert.equal(neighbour({ places: crowded, from: { x: 0, z: 0 }, dir: north }), 'ahead');
});

test('right is the right of the screen, however the camera is turned', () => {
  // Looking east (+x): up the screen is east, right is south (+z).
  assert.equal(go('ArrowUp', { x: 1, z: 0 }), 'e');
  assert.equal(go('ArrowRight', { x: 1, z: 0 }), 's');
  assert.equal(go('ArrowLeft', { x: 1, z: 0 }), 'n');
  // Looking south: the map is upside down.
  assert.equal(go('ArrowUp', { x: 0, z: 1 }), 's');
  assert.equal(go('ArrowRight', { x: 0, z: 1 }), 'w');
});

test('nothing lies beyond the edge of the map: no place is chosen', () => {
  const lone = [{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 0, z: 10 }];
  assert.equal(neighbour({ places: lone, from: lone[0], dir: north, exclude: 'a' }), null);
});

test('a place more than 60 degrees off the direction is not "that way"', () => {
  const side = [{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 10, z: -9 }]; // 48 degrees east of north: in
  assert.equal(neighbour({ places: side, from: side[0], dir: north, exclude: 'a' }), 'b');
  const wide = [{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 10, z: -4 }]; // 68 degrees: out
  assert.equal(neighbour({ places: wide, from: wide[0], dir: north, exclude: 'a' }), null);
});

test('the place the reader stands on is never its own neighbour', () => {
  assert.notEqual(go('ArrowUp'), 'centre');
  assert.equal(neighbour({ places: [{ id: 'a', x: 0, z: 0 }], from: { x: 0, z: 0 }, dir: north }), null);
});

test('looking straight down still gives the arrows a meaning (north is up)', () => {
  assert.deepEqual(arrowDirection('ArrowUp', { x: 0, z: 0 }), { x: 0, z: -1 });
  assert.equal(arrowDirection('Enter', north), null);
});

test('every place of the real map can be reached by the arrows from Konoha', async () => {
  const { LOCATIONS } = await import('../src/data/world.js');
  const all = LOCATIONS.filter((l) => ['major', 'minor', 'battle'].includes(l.kind)).map((l) => ({ id: l.id, x: l.x, z: -l.z }));
  const reached = new Set(['konoha']);
  const queue = ['konoha'];
  while (queue.length) {
    const id0 = queue.shift();
    const current = all.find((p) => p.id === id0);
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      const id = neighbour({ places: all, from: current, dir: arrowDirection(key, north), exclude: current.id });
      if (id && !reached.has(id)) { reached.add(id); queue.push(id); }
    }
  }
  const lost = all.filter((p) => !reached.has(p.id)).map((p) => p.id);
  assert.deepEqual(lost, [], 'places no sequence of arrows leads to');
});
