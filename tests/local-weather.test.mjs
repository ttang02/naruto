import assert from 'node:assert/strict';
import test from 'node:test';

const { SITES, levelAt, NEAR_CAMERA, FAR_CAMERA } = (await import('../src/features/local-weather.js')).NarutoLocalWeather;
const { LOCATIONS } = await import('../src/data/world.js');

test('every site of weather is a place of the map', () => {
  for (const site of SITES) assert.ok(LOCATIONS.some((place) => place.id === site.id), `${site.id} is not on the map`);
  assert.equal(new Set(SITES.map((site) => site.id)).size, SITES.length, 'one weather per place');
  assert.ok(SITES.every((site) => ['snow', 'mist'].includes(site.kind) && site.radius > 0));
});

test('the weather is in full when the camera has come to the place', () => {
  assert.equal(levelAt({ gap: 0, radius: 14, cameraDistance: 40 }), 1);
  assert.equal(levelAt({ gap: 14 * 1.6, radius: 14, cameraDistance: NEAR_CAMERA }), 1);
});

test('it thins out with the distance of the view from the place, and ends past its edge', () => {
  const at = (gap) => levelAt({ gap, radius: 10, cameraDistance: 40 });
  assert.ok(at(20) > at(26) && at(26) > at(30), 'fading, never rising');
  assert.equal(at(34), 0);
  assert.equal(at(100), 0);
});

test('seen from far, the world has no weather: the overview is as it was', () => {
  assert.equal(levelAt({ gap: 0, radius: 14, cameraDistance: FAR_CAMERA }), 0);
  assert.equal(levelAt({ gap: 0, radius: 14, cameraDistance: 230 }), 0);
  // And in between it is partial, not a switch.
  const half = levelAt({ gap: 0, radius: 14, cameraDistance: (NEAR_CAMERA + FAR_CAMERA) / 2 });
  assert.ok(half > 0.4 && half < 0.6, `half way is half (${half})`);
});

test('a bad number means no weather, not a crash or a full storm', () => {
  assert.equal(levelAt({ gap: NaN, radius: 14, cameraDistance: 40 }), 0);
  assert.equal(levelAt({ gap: 0, radius: 0, cameraDistance: 40 }), 0);
  assert.equal(levelAt({ gap: 0, radius: 14 }), 0);
});

test('the scene draws it only when asked to, and skips the Land of Snow flakes when motion is reduced', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/core/scene-bootstrap.js', import.meta.url), 'utf8');
  assert.match(source, /group\.visible = false/);
  assert.match(source, /if\(level < 0\.01\)/);
  assert.match(source, /if\(!reducedMotion\)\{\s*\n?\s*const n = 130/);
  assert.match(source, /tickLocalWeather\(t, dt\);\s*\r?\n\s*moonHalo/);
});

test('the mist is laid on the real ground, once the relief exists', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/core/scene-bootstrap.js', import.meta.url), 'utf8');
  // The relief is built after the scene, so heights are read at the first showing, not at construction.
  assert.match(source, /if\(!w\.placed\)/);
  assert.match(source, /ground\.heightAt\(v\.bx\+dx, v\.bz\+dz\)/);
  assert.match(source, /v\.m\.position\.y = top \+ v\.lift/);
});
