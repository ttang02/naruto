import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

// The atlas hid every panel because the parchment HUD was unreadable over the
// dark ocean art. The interface is back; these tests keep it back.
test('atlas mode reveals the command surfaces instead of hiding them', async () => {
  const css = await read('styles.css');
  const hidden = css
    .split(/\r?\n/)
    .filter((line) => line.startsWith('body.map-only') && !line.includes('{'))
    .concat(css.split(/\r?\n/).filter((line) => /^body\.map-only[^{]*\{display:none/.test(line)));

  for (const selector of ['.hud', '.dossier', '.journey', '.shinobi-center', '#cmdk', '#tip', '.route-progress']) {
    assert.ok(
      !hidden.some((line) => line.trim().replace(/,$/, '') === `body.map-only ${selector}`),
      `${selector} must stay visible in atlas mode`,
    );
  }
});

test('atlas mode swaps the parchment tokens for the dark ink set', async () => {
  const css = await read('styles.css');
  const block = css.slice(css.indexOf('body.map-only{'), css.indexOf('}', css.indexOf('body.map-only{')));

  for (const token of ['--surface', '--surface-strong', '--surface-panel', '--ink', '--ink-2', '--ink-3', '--line', '--tint-2', '--scrim', '--panel-shadow']) {
    assert.match(block, new RegExp(`${token}:`), `atlas tokens must redefine ${token}`);
  }
});

test('HUD panels read surface tokens rather than hardcoded parchment', async () => {
  const css = await read('styles.css');
  for (const selector of ['.brand{', '.phase-nav{', '.hud-tools{', '.dossier{', '.journey{']) {
    const start = css.indexOf(`\n${selector}`);
    assert.ok(start > -1, `${selector} rule is missing`);
    const rule = css.slice(start, css.indexOf('}', start));
    assert.match(rule, /background:var\(--surface/, `${selector} must paint with a surface token`);
  }
});

test('legacy floating triggers stay hidden while their panels remain reachable', async () => {
  const css = await read('styles.css');
  const start = css.indexOf('Legacy floating triggers');
  assert.ok(start > -1, 'the legacy hide list must document itself');
  const block = css.slice(start, css.indexOf('display:none!important', start));

  for (const id of ['#tour-btn', '#war-btn', '#geo-btn', '#glb-btn', '#enc-btn', '#quest-btn']) {
    const selector = `body.map-only ${id}`;
    assert.ok(block.includes(`${selector},`) || block.includes(`${selector}{`), `${id} must stay hidden`);
  }
  // The Shinobi Center opens these, so hiding them would make its actions inert.
  for (const id of ['#quest-panel', '#wars-panel', '#scenes-panel', '#enc-modal', '#kbd-panel']) {
    assert.ok(!block.includes(`${id}{`) && !block.includes(`${id},`), `${id} must remain reachable`);
  }
});

test('the Shinobi Center boots without a query flag', async () => {
  const source = await read('src/features/shinobi-center.js');
  const guardStart = source.indexOf('if (!center');
  const guard = source.slice(guardStart, source.indexOf(';', guardStart));

  assert.ok(guardStart > -1, 'the DOM guard must stay');
  assert.ok(!guard.includes('centerParams'), 'the Center must not be gated behind ?center');
  // The query parameter survives as a deep link into one view.
  assert.ok(source.includes("centerParams.has('center')"));
  assert.ok(source.includes("openShinobiCenter(centerParams.get('center')"));
});
