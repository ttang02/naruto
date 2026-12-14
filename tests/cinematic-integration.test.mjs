import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('the render loop delegates cinematic work to one controller', async () => {
  const source = await readFile(new URL('src/core/render-loop.js', root), 'utf8');
  assert.match(source, /cinematicController\.tick\(t, dt\)/);
  for (const fn of ['tickWar', 'tickPain', 'tickClash', 'tickBijudama', 'tickKurama', 'tickMadara']) {
    assert.doesNotMatch(source, new RegExp(`${fn}\\(`));
  }
});

test('Center scene actions use the exclusive cinematic controller', async () => {
  const actions = await readFile(new URL('src/features/shinobi-actions.js', root), 'utf8');
  assert.match(actions, /cinematicController\.toggle\('war'\)/);
  assert.match(actions, /cinematicController\.activate\('pain'\)/);
  assert.match(actions, /cinematicController\.toggle\('madara'\)/);
});

// The effects are built before the cinematics and cannot call them, so a key
// or a button announces the request and the cinematics answer it.
test('the effects ask for a cinematic by announcement, not by name on window', async () => {
  const effects = await readFile(new URL('src/features/world-effects.js', root), 'utf8');
  const cinematics = await readFile(new URL('src/features/cinematics.js', root), 'utf8');
  assert.match(effects, /naruto:cinematic-requested/);
  assert.match(cinematics, /addEventListener\('naruto:cinematic-requested'/);
  assert.match(cinematics, /cinematicController\.toggle\(name\)/);
  assert.match(cinematics, /cinematicController\.activate\(name\)/);
  assert.doesNotMatch(effects, /narutoCinematics/);
});
