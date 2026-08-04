import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('travel dossier exposes persistent discovery progress', async () => {
  const [html, source, css] = await Promise.all([
    readFile(new URL('index.html', root), 'utf8'),
    readFile(new URL('src/features/routes-and-ui.js', root), 'utf8'),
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
