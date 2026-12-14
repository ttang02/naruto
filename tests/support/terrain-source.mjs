import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

/* The terrain is a composer and nine parts. These tests check what the terrain
   contains, not which file holds it, so they read all of it as one text, in the
   order the composer builds the parts: a test that slices from one function to
   the next one's comment relies on that order. */
const dir = new URL('../../src/world/terrain/', import.meta.url);
const main = new URL('../../src/world/terrain.js', import.meta.url);

const order = (composer) => [...composer.matchAll(/from '\.\/terrain\/([\w-]+\.js)'/g)].map((match) => match[1]);

export async function readTerrain() {
  const composer = await readFile(main, 'utf8');
  const parts = await Promise.all(order(composer).map((name) => readFile(new URL(name, dir), 'utf8')));
  return [composer, ...parts].join('\n');
}

export function readTerrainSync() {
  const composer = readFileSync(main, 'utf8');
  return [composer, ...order(composer).map((name) => readFileSync(new URL(name, dir), 'utf8'))].join('\n');
}
