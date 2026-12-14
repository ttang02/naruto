import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readUi } from './support/ui-source.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

/* `prefers-reduced-motion` was honoured in the stylesheet and in the camera
   fly-to, but the two loudest moments — the opening descent and the full-screen
   wash on a phase change — ran regardless. The CSS rule made the wash worse,
   not better: zeroing its transition turns a fade into a hard flash frame. */

test('the preference is read once and shared', async () => {
  const scene = await read('src/core/scene-bootstrap.js');
  assert.match(scene, /const reducedMotion = .*matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/);
});

test('the opening camera descent is skipped, not merely shortened', async () => {
  const loop = await read('src/core/render-loop.js');
  const intro = loop.slice(loop.indexOf('// cinematic intro'), loop.indexOf('const _linkedLocation'));

  assert.match(intro, /if\(reducedMotion\)/);
  // The reader still arrives at the same viewpoint.
  assert.match(intro, /camera\.position\.set\(16, 220, 75\)/);
  assert.match(intro, /gsap\.to\(camera\.position/);
  assert.ok(
    intro.indexOf('if(reducedMotion)') < intro.indexOf('gsap.to(camera.position'),
    'the guard must come before the tween',
  );
});

test('the phase transition effects bail out entirely', async () => {
  const ui = await readUi();
  const flash = ui.slice(ui.indexOf('function phaseFlash'), ui.indexOf('function applyPhase'));
  assert.match(flash, /if\(reducedMotion\) return;/);

  const scene = await read('src/core/scene-bootstrap.js');
  const shunshin = scene.slice(scene.indexOf('function playShunshin'), scene.indexOf('function playShunshin') + 200);
  assert.match(shunshin, /if\(reducedMotion\) return;/);
});

test('the stylesheet still neutralises transitions and the marker ping', async () => {
  const css = await read('styles.css');
  const block = css.slice(css.indexOf('@media (prefers-reduced-motion:reduce)'));

  assert.match(block, /animation-duration:0\.01ms !important/);
  assert.match(block, /transition-duration:0\.01ms !important/);
  assert.match(block, /\.wmark__pin::after\{display:none\}/);
});
