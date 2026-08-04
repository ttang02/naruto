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
  assert.match(actions, /narutoCinematics\.toggle\('war'\)/);
  assert.match(actions, /narutoCinematics\.activate\('pain'\)/);
  assert.match(actions, /narutoCinematics\.toggle\('madara'\)/);
});
