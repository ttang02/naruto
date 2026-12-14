import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('the Shinobi Center exposes one accessible dialog and six views', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');

  assert.equal((html.match(/id="shinobi-center-trigger"/g) || []).length, 1);
  assert.match(html, /id="shinobi-center"[^>]*role="dialog"[^>]*aria-hidden="true"/);
  assert.match(html, /id="shinobi-center-scrim"/);
  assert.match(html, /role="tablist"/);
  for (const view of ['explorer', 'missions', 'scenes', 'create', 'world', 'journal']) {
    assert.match(html, new RegExp(`data-center-tab="${view}"`));
    assert.match(html, new RegExp(`data-center-panel="${view}"`));
  }
  assert.match(html, /id="shinobi-center-status"[^>]*role="status"/);
});

test('the Shinobi Center is transform-driven and responsive', async () => {
  const css = await readFile(new URL('styles.css', root), 'utf8');

  assert.match(css, /\.shinobi-center\s*\{[^}]*width:\s*360px/s);
  assert.match(css, /max-height:\s*78dvh/);
  assert.match(css, /transform:\s*translate(?:X|Y)\(/);
  assert.doesNotMatch(css, /\.shinobi-center[^}]*transition:\s*all/s);
});

test('the Shinobi Center manages focus and pauses map controls', async () => {
  const source = await readFile(new URL('src/features/shinobi-center.js', root), 'utf8');

  assert.match(source, /function openShinobiCenter/);
  assert.match(source, /function closeShinobiCenter/);
  assert.match(source, /Escape/);
  assert.match(source, /previousFocus/);
  assert.match(source, /controls\.enabled/);
  assert.match(source, /URLSearchParams/);
  assert.match(source, /center/);
});
