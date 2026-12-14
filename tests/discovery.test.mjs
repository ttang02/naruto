import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { readUi } from './support/ui-source.mjs';

const root = new URL('../', import.meta.url);

test('travel dossier exposes persistent discovery progress', async () => {
  const [html, source, css] = await Promise.all([
    readFile(new URL('index.html', root), 'utf8'),
    readUi(),
    readFile(new URL('styles.css', root), 'utf8'),
  ]);

  assert.match(html, /id="discovery-progress"/);
  assert.match(html, /id="discovery-fill"/);
  assert.match(source, /naruto\.discovered/);
  assert.match(source, /function markLocationDiscovered\(/);
  assert.match(source, /is-discovered/);
  assert.match(source, /marker\.data\.id/);
  assert.match(css, /\.discovery__fill/);
  assert.match(source, /style\.transform = `scaleX/);
});

// The count used to show 0 until the next new find, however many places the
// last visit had saved.
test('the saved discoveries are drawn when the page loads', async () => {
  const source = await readFile(new URL('src/features/ui/discovery.js', root), 'utf8');
  const load = source.indexOf("localStorage.getItem('naruto.discovered')");
  const first = source.search(/^updateDiscoveryUI\(\);/m);

  assert.ok(load > 0 && first > load, 'the badge must be drawn after the saved list is read');
});
