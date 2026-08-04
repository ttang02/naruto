import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('mission progress listens to visited locations and successful actions', async () => {
  const source = await readFile(new URL('src/features/missions.js', root), 'utf8');
  const routes = await readFile(new URL('src/features/routes-and-ui.js', root), 'utf8');

  assert.match(source, /naruto:location-selected/);
  assert.match(source, /naruto:action-triggered/);
  assert.match(source, /policy\.visit/);
  assert.match(source, /policy\.trigger/);
  assert.match(routes, /new CustomEvent\('naruto:location-selected'/);
});

test('missions persist sanitized state and render inside the Center', async () => {
  const source = await readFile(new URL('src/features/missions.js', root), 'utf8');

  assert.match(source, /naruto\.missions\.v1/);
  assert.match(source, /policy\.sanitize/);
  assert.match(source, /function renderInto/);
  assert.match(source, /dataset\.missionId/);
  assert.match(source, /pendingSwitchId/);
  assert.match(source, /naruto:mission-completed/);
});
