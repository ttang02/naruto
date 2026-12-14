import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

/* The route and interface layer is a composer and six parts. These tests check
   what the layer contains, not which file holds it, so they read all of it as
   one text, composer first and then the parts in the order it builds them. */
const dir = new URL('../../src/features/ui/', import.meta.url);
const main = new URL('../../src/features/routes-and-ui.js', import.meta.url);

const order = (composer) => [...composer.matchAll(/from '\.\/ui\/([\w-]+\.js)'/g)].map((match) => match[1]);

export async function readUi() {
  const composer = await readFile(main, 'utf8');
  const parts = await Promise.all(order(composer).map((name) => readFile(new URL(name, dir), 'utf8')));
  return [composer, ...parts].join('\n');
}

export function readUiSync() {
  const composer = readFileSync(main, 'utf8');
  return [composer, ...order(composer).map((name) => readFileSync(new URL(name, dir), 'utf8'))].join('\n');
}
