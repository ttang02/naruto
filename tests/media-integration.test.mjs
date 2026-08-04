import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('recording stops media tracks and delays URL cleanup', async () => {
  const routes = await readFile(new URL('src/features/routes-and-ui.js', root), 'utf8');
  assert.match(routes, /getTracks\(\)/);
  assert.match(routes, /NarutoMediaPolicy\.pickRecordingMime/);
  assert.match(routes, /NarutoMediaPolicy\.deferRevoke/);
});

test('GLB export is callable directly from the action inventory', async () => {
  const effects = await readFile(new URL('src/features/world-effects.js', root), 'utf8');
  const actions = await readFile(new URL('src/features/shinobi-actions.js', root), 'utf8');
  assert.match(effects, /function exportSelectedBijuu/);
  assert.match(effects, /NarutoMediaPolicy\.deferRevoke/);
  assert.match(actions, /run:\s*\(\)\s*=>\s*\{\s*exportSelectedBijuu\(\)/);
  assert.doesNotMatch(actions, /glbBtn\.click\(\)/);
});
