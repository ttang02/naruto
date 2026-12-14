import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/features/view-url.js');
const { parseViewState, formatViewState, PHASES, CENTER_VIEWS } = loaded.NarutoViewURL;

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
