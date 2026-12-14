import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

import { journeyState } from '../src/core/journey-state.js';
import { renderState } from '../src/core/render-state.js';
import { uiState } from '../src/core/ui-state.js';

/* What several files read and write lives in three holders. A misspelled
   property reads as `undefined` and a missing import throws only when the line
   runs — a map mode nobody clicked in a test, for instance. Both are checked
   here for every line of every source file. */
const holders = { journeyState, renderState, uiState };
const src = new URL('../src/', import.meta.url);
const files = (await readdir(src, { recursive: true })).filter((file) => file.endsWith('.js'));
const code = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
const sources = await Promise.all(files.map(async (file) => {
  const name = file.replaceAll('\\', '/');
  return [name, code(await readFile(new URL(name, src), 'utf8'))];
}));

test('every property read on a shared holder is one it declares', () => {
  const unknown = [];
  for (const [file, source] of sources) {
    for (const [, holder, property] of source.matchAll(/(?<![\w$.])(journeyState|renderState|uiState)\.([A-Za-z_$][\w$]*)/g)) {
      if (!Object.hasOwn(holders[holder], property)) unknown.push(`${file}: ${holder}.${property}`);
    }
  }
  assert.deepEqual(unknown, []);
});

test('a file that uses a holder imports it', () => {
  const missing = [];
  for (const [file, source] of sources) {
    for (const holder of Object.keys(holders)) {
      if (!new RegExp(`(?<![\\w$.])${holder}\\.`).test(source)) continue;
      if (!new RegExp(`import\\s*\\{[^}]*\\b${holder}\\b[^}]*\\}\\s*from`).test(source)) missing.push(`${file}: ${holder}`);
    }
  }
  assert.deepEqual(missing, []);
});
