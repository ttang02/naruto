import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readUi } from './support/ui-source.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

const loaded = await import('../src/features/shortcuts.js');
const { SHORTCUTS } = loaded.NarutoShortcuts;

/* The legend was written by hand beside the panel that drew it and had drifted
   from the code: it offered `K` for "Kanji nations", which nothing binds, and
   never learned about Ctrl+K. A printed shortcut that does nothing is worse
   than an absent one, so each entry is tied to the literal its handler
   compares against. */

test('every advertised key is actually bound', async () => {
  const ui = await readUi();
  const effects = await read('src/features/world-effects.js');
  const handlers = ui + effects;

  for (const shortcut of SHORTCUTS) {
    const compared = handlers.includes(`=== ${shortcut.binding}`) || handlers.includes(`===${shortcut.binding}`);
    // The phase keys are bound through a lookup table rather than a comparison.
    const tabled = handlers.includes(`${shortcut.binding}:`);
    assert.ok(
      compared || tabled,
      `${shortcut.display} claims to bind ${shortcut.binding}, which no handler reads`,
    );
  }
});

test('the shortcuts a reader is most likely to want are listed', () => {
  const shown = SHORTCUTS.map((shortcut) => shortcut.display);
  for (const key of ['Ctrl + K', 'Espace', 'F', 'R', 'Échap']) {
    assert.ok(shown.includes(key), `${key} must be in the legend`);
  }
  // The phantom entry that started this.
  assert.ok(!shown.includes('K'), 'K alone binds nothing');
});

test('every entry carries a key, a binding and a plain description', () => {
  for (const shortcut of SHORTCUTS) {
    assert.ok(shortcut.display && shortcut.label, 'an entry needs both halves');
    assert.match(shortcut.binding, /^'.+'$/, `${shortcut.display} needs a literal binding`);
  }
  const displays = SHORTCUTS.map((shortcut) => shortcut.display);
  assert.equal(new Set(displays).size, displays.length, 'no duplicate keys');
});

test('the legend is generated, not copied', async () => {
  const effects = await read('src/features/world-effects.js');
  assert.match(effects, /NarutoShortcuts\.SHORTCUTS/);
  // The old hand-written array must not come back.
  assert.ok(!effects.includes("['Espace','Lancer le trajet']"));
});

test('the legend is reachable without knowing the shortcut for it', async () => {
  const actions = await read('src/features/shinobi-actions.js');
  assert.match(actions, /id: 'shortcuts', group: 'explorer'/);
  assert.match(actions, /kbd-panel/);
});
