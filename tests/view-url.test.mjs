import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/features/view-url.js');
const { parseViewState, formatViewState, sampleCamera, PHASES, CENTER_VIEWS } = loaded.NarutoViewURL;

test('a link carries the phase, the place and the open Center view', () => {
  assert.deepEqual(
    parseViewState('?phase=p2&loc=konoha&center=missions'),
    { phase: 'p2', loc: 'konoha', center: 'missions' },
  );
});

test('older #loc= links still open their place', () => {
  assert.deepEqual(parseViewState('', '#loc=vallee-fin'), { loc: 'vallee-fin' });
  // An explicit query wins over a hash left over from an older link.
  assert.equal(parseViewState('?loc=konoha', '#loc=suna').loc, 'konoha');
});

test('values that are not ours are dropped rather than trusted', () => {
  // URL text is written by whoever sends the link.
  assert.deepEqual(parseViewState('?phase=p9&loc=' + encodeURIComponent('<script>')), {});
  assert.deepEqual(parseViewState('?loc=' + 'x'.repeat(80)), {});
  // A Center view we do not know still opens the Center, on its default view.
  assert.equal(parseViewState('?center=nope').center, 'explorer');
  assert.equal(parseViewState('?center=').center, 'explorer');
  assert.equal(parseViewState('').center, undefined);
});

test('writing the view keeps parameters the atlas does not own', () => {
  const query = formatViewState({ phase: 'p3', loc: 'kumo' }, '?nobatch=1&utm=mail');
  const params = new URLSearchParams(query);

  assert.equal(params.get('nobatch'), '1');
  assert.equal(params.get('utm'), 'mail');
  assert.equal(params.get('phase'), 'p3');
  assert.equal(params.get('loc'), 'kumo');
});

test('a written view reads back as itself', () => {
  for (const state of [
    { phase: 'p1', loc: 'konoha', center: 'world' },
    { phase: 'all', loc: 'suna' },
    { loc: 'iwa' },
    {},
  ]) {
    assert.deepEqual(parseViewState(formatViewState(state)), state);
  }
});

test('an empty view leaves the address bar clean', () => {
  assert.equal(formatViewState({}), '');
  assert.equal(formatViewState({ phase: 'nope', loc: '' }), '');
});

test('the vocabulary matches the interface', () => {
  assert.deepEqual(PHASES, ['p1', 'p2', 'p3', 'all']);
  assert.deepEqual(CENTER_VIEWS, ['explorer', 'missions', 'scenes', 'create', 'world', 'journal']);
});

test('a link can carry the camera around its place', () => {
  const state = parseViewState('?loc=tanzaku&cam=10.5,0,-20,40,35,60');
  assert.deepEqual(state.cam, { x: 10.5, y: 0, z: -20, az: 40, el: 35, d: 60 });
  assert.equal(new URLSearchParams(formatViewState(state)).get('cam'), '10.5,0,-20,40,35,60');
  assert.equal(formatViewState(state), '?loc=tanzaku&cam=10.5,0,-20,40,35,60');
});

test('an angle without a place, or one that is not ours, is dropped', () => {
  assert.equal(parseViewState('?cam=1,2,3,4,5,6').cam, undefined);
  for (const bad of ['', '1,2,3', '1,2,3,4,5,6,7', 'a,b,c,d,e,f', '1,2,3,4,5,', '1e9,0,0,0,30,50', 'Infinity,0,0,0,30,50']) {
    assert.equal(parseViewState(`?loc=kumo&cam=${bad}`).cam, undefined, bad);
  }
});

test('a camera that would go under the ground or too far is brought back in range', () => {
  const state = parseViewState('?loc=kumo&cam=0,0,0,540,-30,9000');
  assert.equal(state.cam.az, -180);
  assert.equal(state.cam.el, 4.6);
  assert.equal(state.cam.d, 300);
  assert.equal(parseViewState('?loc=kumo&cam=0,0,0,0,120,2').cam.el, 88.2);
  assert.equal(parseViewState('?loc=kumo&cam=0,0,0,0,40,2').cam.d, 10);
});

test('the camera of a link is never written into the address bar by itself', () => {
  // An old `cam` left in the query must not stay behind once the view moves on.
  const query = formatViewState({ loc: 'iwa' }, '?loc=kumo&cam=0,0,0,0,30,50&utm=mail');
  const params = new URLSearchParams(query);
  assert.equal(params.get('cam'), null);
  assert.equal(params.get('utm'), 'mail');
});

test('a camera is read back from where it stands', () => {
  // The same placement `flyTo` uses: height angle from the ground, compass angle around.
  const az = 40 * Math.PI / 180, el = 35 * Math.PI / 180, d = 60;
  const target = { x: 10, y: 1, z: -20 };
  const position = {
    x: target.x + Math.sin(az) * Math.cos(el) * d,
    y: target.y + Math.sin(el) * d,
    z: target.z + Math.cos(az) * Math.cos(el) * d,
  };
  const cam = sampleCamera(position, target);
  assert.ok(Math.abs(cam.az - 40) < 1e-9 && Math.abs(cam.el - 35) < 1e-9 && Math.abs(cam.d - 60) < 1e-9);
  assert.equal(sampleCamera(target, target), null);
});
