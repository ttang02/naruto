import assert from 'node:assert/strict';
import test from 'node:test';
import { TOURS } from '../src/data/tours.js';
import { LOCATIONS } from '../src/data/world.js';

const ids = new Set(LOCATIONS.map((place) => place.id));

test('every stop of every tour is a place of the map', () => {
  for (const [kind, { stops }] of Object.entries(TOURS)) {
    assert.ok(stops.length > 1, `${kind} has somewhere to go`);
    for (const id of stops) assert.ok(ids.has(id), `${kind}: ${id} is not a place of the map`);
  }
});

test('the tour of the localities visits each small place once, and only them', () => {
  const stops = TOURS.localities.stops;
  assert.equal(new Set(stops).size, stops.length, 'no place twice');
  const minor = LOCATIONS.filter((place) => place.kind === 'minor').map((place) => place.id);
  assert.deepEqual([...stops].sort(), [...minor].sort(), 'a new small place needs its stop in the tour');
});

test('each tour waits long enough for the camera to arrive', () => {
  for (const [kind, { dwell }] of Object.entries(TOURS)) assert.ok(dwell >= 5000, `${kind} dwells ${dwell} ms`);
});
