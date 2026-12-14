/* Which declarations could leave a chunk today.

   Step 2 of docs/modules-es.md empties the five-file cycle from below: pull out
   the pieces that depend on nothing shared, and the tangle shrinks without
   having to be untangled. The question is which pieces those are, and reading
   a three-thousand-line file to guess is how you pull out the wrong one.

   This splits a chunk into its top-level declarations, asks each one what it
   references beyond its own body, and sorts them into what can move now, what
   would move with its neighbours, and what is genuinely tied to the scene.

   node scripts/extractable.mjs src/world/terrain.js
   node scripts/extractable.mjs src/world/terrain.js --names   list every dependency */

import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

const AMBIENT = new Set([
  'THREE', 'OrbitControls', 'CSS2DRenderer', 'CSS2DObject', 'EffectComposer', 'RenderPass',
  'UnrealBloomPass', 'GLTFExporter', 'BufferGeometryUtils', 'gsap',
  'window', 'document', 'globalThis', 'console', 'performance', 'localStorage', 'location',
  'history', 'navigator', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout',
  'clearTimeout', 'setInterval', 'clearInterval', 'matchMedia', 'fetch', 'URL', 'URLSearchParams',
  'Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Date', 'Map', 'Set', 'WeakMap',
  'Promise', 'Error', 'RegExp', 'Float32Array', 'Uint16Array', 'Uint32Array', 'Int32Array',
  'CustomEvent', 'Event', 'KeyboardEvent', 'HTMLElement', 'HTMLInputElement', 'HTMLCanvasElement',
  'Image', 'Blob', 'FileReader', 'AudioContext', 'webkitAudioContext', 'MediaRecorder',
  'Infinity', 'NaN', 'undefined', 'null', 'true', 'false', 'this', 'arguments',
]);

const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'class', 'return', 'if', 'else', 'for', 'while', 'do',
  'switch', 'case', 'break', 'continue', 'new', 'typeof', 'instanceof', 'in', 'of', 'delete',
  'void', 'try', 'catch', 'finally', 'throw', 'await', 'async', 'yield', 'export', 'import',
  'default', 'extends', 'super', 'static', 'get', 'set', 'from', 'as',
]);

// The names already living in modules: depending on one is not a blocker, it is
// an import waiting to be written.
const MODULE_NAMES = new Set([
  'PALETTE', 'expandPoly', 'smoothPoly', 'naturalizePoly', 'coast', 'ovalPoly',
  'LOCATIONS', 'ROUTES', 'SASUKE_ROUTES',
  'POLY_MAIN', 'POLY_KUMO', 'POLY_MIZU', 'POLY_KIRI_ISLANDS', 'POLY_S_ISLAND',
  'POLY_GLACIER_W', 'POLY_GLACIER_E', 'POLY_WATER_SPINE', 'POLY_BAMBOO_EAST',
  'POLY_TEA_PENINSULA', 'POLY_FROST_FANG', 'POLY_SEA_COUNTRY', 'POLY_MOON_COUNTRY',
  'POLY_ATLAS_ISLANDS',
  'NarutoQualityPolicy', 'NarutoActionRegistry', 'NarutoMissionPolicy', 'NarutoMediaPolicy',
  'NarutoJournalPolicy', 'NarutoJourneyProgress', 'NarutoPaletteSearch', 'NarutoShortcuts',
  'NarutoViewURL', 'NarutoStaticBatcher', 'narutoMissions',
]);

const blank = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
  .replace(/`(?:\\.|[^`\\])*`/g, ' ')
  .replace(/'(?:\\.|[^'\\])*'/g, ' ')
  .replace(/"(?:\\.|[^"\\])*"/g, ' ');

function identifiers(source) {
  const stripped = blank(source)
    .replace(/\.\s*[A-Za-z_$][\w$]*/g, '.')
    .replace(/([A-Za-z_$][\w$]*)\s*:/g, ' ');
  const used = new Set();
  for (const match of stripped.matchAll(/\b([A-Za-z_$][\w$]*)\b/g)) {
    if (!KEYWORDS.has(match[1]) && !AMBIENT.has(match[1])) used.add(match[1]);
  }
  return used;
}

function localBindings(source) {
  const names = new Set();
  const patterns = [
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g,
    // A nested function's name binds locally too, not just its parameters.
    /\bfunction\s+([A-Za-z_$][\w$]*)/g,
    /\bfunction\s*[A-Za-z_$\w$]*\s*\(([^)]*)\)/g,
    /\b([A-Za-z_$][\w$]*)\s*=>/g,
    /\(([^)]*)\)\s*=>/g,
    /\bcatch\s*\(\s*([A-Za-z_$][\w$]*)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      for (const part of match[1].split(',')) {
        const name = part.trim().replace(/^\.\.\./, '').match(/^([A-Za-z_$][\w$]*)/);
        if (name) names.add(name[1]);
      }
    }
  }
  return names;
}

/* Each top-level declaration with the source that belongs to it. A declaration
   ends where its brackets balance again, which is what keeps a multi-line
   factory in one piece. */
function topLevelBlocks(source) {
  const blocks = [];
  let depth = 0;
  let current = null;
  let line = 0;

  for (const raw of source.split(/\r?\n/)) {
    line += 1;
    if (depth === 0 && !current) {
      const match = raw.match(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/)
        || raw.match(/^class\s+([A-Za-z_$][\w$]*)/)
        || raw.match(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/);
      if (match) current = { name: match[1], line, text: '' };
    }
    if (current) current.text += `${raw}\n`;

    for (const char of blank(raw)) {
      if ('([{'.includes(char)) depth += 1;
      else if (')]}'.includes(char)) depth -= 1;
    }
    depth = Math.max(0, depth);
    if (current && depth === 0) { blocks.push(current); current = null; }
  }
  return blocks;
}

const target = process.argv[2];
if (!target) {
  console.error('usage: node scripts/extractable.mjs src/world/terrain.js [--names]');
  process.exit(1);
}

const source = await readFile(new URL(target, root), 'utf8');
const blocks = topLevelBlocks(source);
const own = new Set(blocks.map((block) => block.name));

const rows = blocks.map((block) => {
  const locals = localBindings(block.text);
  const needs = [...identifiers(block.text)]
    .filter((name) => name !== block.name && !locals.has(name) && !MODULE_NAMES.has(name));
  return {
    ...block,
    lines: block.text.split('\n').length - 1,
    siblings: needs.filter((name) => own.has(name)),
    outside: needs.filter((name) => !own.has(name)),
  };
});

const free = rows.filter((row) => !row.siblings.length && !row.outside.length);
const withSiblings = rows.filter((row) => row.siblings.length && !row.outside.length);
const tied = rows.filter((row) => row.outside.length);

const report = (title, list) => {
  const lines = list.reduce((total, row) => total + row.lines, 0);
  console.log(`\n${title}: ${list.length} declarations, ${lines} lines`);
  for (const row of list.slice(0, 24)) {
    const detail = process.argv.includes('--names')
      ? `  needs: ${[...row.siblings, ...row.outside].join(', ') || '—'}`
      : '';
    console.log(`  ${String(row.line).padStart(5)}  ${row.name.padEnd(30)} ${String(row.lines).padStart(4)}l${detail}`);
  }
  if (list.length > 24) console.log(`  … and ${list.length - 24} more`);
};

console.log(`${target}: ${blocks.length} top-level declarations, ${source.split('\n').length} lines`);
report('Free — depends on nothing but modules and the platform', free);
report('Clustered — depends only on siblings in this file', withSiblings);
console.log(`\nTied to the shared scope: ${tied.length} declarations, ${tied.reduce((t, r) => t + r.lines, 0)} lines`);
if (process.argv.includes('--names')) {
  const outside = new Map();
  for (const row of tied) for (const name of row.outside) outside.set(name, (outside.get(name) || 0) + 1);
  const ranked = [...outside].sort((a, b) => b[1] - a[1]).slice(0, 15);
  console.log('  most-wanted from elsewhere: ' + ranked.map(([name, count]) => `${name}(${count})`).join(', '));
}
