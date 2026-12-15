import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

/* The page is where the lamps are drawn, and `three` only resolves there (the
   import map); the behaviour of the day and night is written in the source. */
test('a lamp is dull by day and, after dusk, a bright bulb with a glow that follows the night', async () => {
  const kit = await read('src/world/villages/kit.js');
  const lamps = kit.slice(kit.indexOf('export function lamps'));
  assert.match(kit, /import \{ dayNight \} from '\.\.\/\.\.\/core\/day-night\.js'/);
  // A glow of its own, additive and screen-facing, one point for each lamp.
  assert.match(lamps, /new THREE\.Points\(/);
  assert.match(lamps, /blending: THREE\.AdditiveBlending/);
  assert.match(lamps, /points\.flatMap\(/);
  // Dull glass in the day, a brighter colour at night, and nothing drawn of the glow by day.
  assert.match(lamps, /multiplyScalar\(0\.55\)/);
  assert.match(lamps, /multiplyScalar\(1\.6\)/);
  assert.match(lamps, /lerp\(lit, night\)/);
  assert.match(lamps, /light\.visible = night > /);
  // The bulbs read the light when they are drawn, so no frame loop has to know them.
  assert.match(lamps, /bulbs\.onBeforeRender = /);
});

test('the hamlets, shrines, watch posts and farms keep a lamp for the night', async () => {
  const wayside = await read('src/world/places/wayside.js');
  for (const name of ['Hamlet window lamps', 'Shrine lanterns', 'Watch post lantern', 'Farmhouse lamp']) {
    assert.ok(wayside.includes(`'${name}'`), `${name} is lit`);
  }
});
