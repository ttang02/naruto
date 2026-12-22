import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('the action inventory covers exploration, scenes, creation, and world controls', async () => {
  const source = await readFile(new URL('src/features/shinobi-actions.js', root), 'utf8');
  const expected = [
    'guided-tour', 'geopolitics', 'war-archives', 'encyclopedia', 'bijuu-quest',
    'scene-war', 'scene-pain', 'scene-clash', 'scene-kurama', 'scene-madara',
    'photo-mode', 'screenshot', 'share-card', 'share-view', 'video-recording', 'export-glb',
    'labels', 'sound', 'day-night', 'quality-auto', 'quality-hd', 'quality-eco',
    'form-base', 'form-sage', 'form-kyubi', 'form-rikudo',
  ];

  for (const id of expected) assert.match(source, new RegExp(`id:\\s*'${id}'`));
  for (const group of ['explorer', 'scenes', 'create', 'world']) {
    assert.match(source, new RegExp(`group:\\s*'${group}'`));
  }
  assert.match(source, /NarutoActionRegistry\.create/);
  assert.match(source, /naruto:actions-changed/);
});

test('legacy floating controls and the obsolete dock are not visible', async () => {
  const css = await readFile(new URL('styles.css', root), 'utf8');
  const app = await readFile(new URL('src/app.js', root), 'utf8');

  for (const id of ['war-btn', 'pain-btn', 'clash-btn', 'wars-btn', 'geo-btn', 'kurama-btn', 'madara-btn', 'glb-btn', 'enc-btn', 'tour-btn', 'rec-btn', 'daynight-btn', 'quest-btn']) {
    assert.match(css, new RegExp(`#${id}`));
  }
  assert.doesNotMatch(app, /features\/dock\.js/);
  assert.doesNotMatch(app, /features\/tour\.js/);
});
