/* Maps the dependencies between the world builders.

   Each builder is a function (`buildTerrain({ stage })`) that receives what it
   reads from the builders before it and returns what the builders after it
   read from it. `src/core/build-world.js` calls them in order, so the graph is
   written down in one place; this reads it from there, then reads each builder
   to find out what it asks for and what it hands back.

   A builder can itself be a composer: `src/world/terrain.js` calls nine parts
   in order, and is read the same way, one level down.

   What it can catch that the language cannot: destructuring a name the other
   builder does not return gives `undefined`, not an error, and the line that
   uses it fails minutes later, on the first click that reaches it.

   node scripts/module-graph.mjs           summary
   node scripts/module-graph.mjs --json    machine-readable */

import { readFile } from 'node:fs/promises';
import { posix } from 'node:path';

const root = new URL('../', import.meta.url);
const read = async (path) => (await readFile(new URL(path, root), 'utf8')).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

// Passed along by the caller, not produced by a builder.
const AMBIENT = new Set(['breathe']);

/* A comment or a string that says `terrain.js` is not a read of `terrain`. */
const code = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1')
  .replace(/'(?:\\.|[^'\\\n])*'/g, "''");

/* Is `name` used in `body` outside the span of its own destructuring? A property
   key (`camera: '<path…>'`) is a different `camera`, so it does not count. */
function mentions(body, name, from, to) {
  const found = new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g');
  for (const match of body.matchAll(found)) {
    if (match.index >= from && match.index < to) continue;
    const before = body.slice(0, match.index).trimEnd();
    const after = body.slice(match.index + name.length).trimStart();
    const isKey = after[0] === ':' && after[1] !== ':' && /[{,]$/.test(before);
    if (!isKey) return true;
  }
  return false;
}

/* The names a builder hands back: `return { a, b, get c() { return c; } };`.
   A plain builder's own return sits at column 0 (nested returns are indented);
   a composer is an async function whose return is indented by two. */
function returned(source, composer) {
  let marker = composer ? '\n  return {' : '\nreturn {';
  // A builder whose body is indented (shinobi-actions) ends the same way a
  // composer does: the last statement, closed by the function's own brace.
  if (!composer && !source.includes(marker)) {
    const last = source.lastIndexOf('\n  return {');
    if (last > -1 && /^\n  return \{(?:[^\n]*\};|[\s\S]*?\n  \};)\s*\n\}\s*$/.test(source.slice(last))) marker = '\n  return {';
  }
  const found = source.lastIndexOf(marker) + 1;
  if (found < 1) return [];
  const start = source.indexOf('{', found);
  let depth = 0, end = start;
  for (; end < source.length; end++) {
    if (source[end] === '{') depth++;
    if (source[end] === '}' && --depth === 0) break;
  }
  const names = [];
  let nest = 0, item = '';
  for (const ch of source.slice(start + 1, end)) {
    if (ch === '(' || ch === '{') nest++;
    if (ch === ')' || ch === '}') nest--;
    if (ch === ',' && nest === 0) { names.push(item); item = ''; } else item += ch;
  }
  names.push(item);
  return names.map((entry) => entry.trim().match(/^(?:get\s+)?([\w$]+)/)?.[1]).filter(Boolean);
}

/* Reads one composer file: which builders it imports, in which order it calls
   them, and what each one asks for and returns. Recurses into any of them that
   is a composer in turn. */
async function analyse(path, level = 0, inherited = []) {
  const source = await read(path);
  const dir = posix.dirname(path);
  const fileOf = new Map();
  for (const match of source.matchAll(/^import\s*\{\s*(build\w+)\s*\}\s*from\s*'(\.{1,2}\/[\w/-]+\.js)'/gm)) {
    fileOf.set(match[1], posix.normalize(posix.join(dir, match[2])));
  }
  // const terrain = await buildTerrain({ stage, breathe });   buildSecondaryWorld({ stage, terrain });
  const steps = [...source.matchAll(/^\s*(?:const\s+(\w+)\s*=\s*)?(?:await\s+)?(build\w+)\((?:\{([^}]*)\})?\)/gm)]
    .filter((match) => fileOf.has(match[2]))
    .map((match) => ({
      result: match[1] || null,
      fn: match[2],
      file: fileOf.get(match[2]),
      args: (match[3] ?? '').split(',').map((part) => part.trim()).filter(Boolean),
    }));
  const producer = new Map(steps.filter((step) => step.result).map((step) => [step.result, step]));
  const position = new Map(steps.map((step, at) => [step.fn, at]));

  const builders = [];
  for (const step of steps) {
    const text = await read(step.file);
    const body = code(text);
    const params = text.match(new RegExp(`export\\s+(?:async\\s+)?function\\s+${step.fn}\\(\\{([^}]*)\\}`))?.[1]
      ?.split(',').map((part) => part.trim().split('=')[0].trim()).filter(Boolean) ?? [];
    const asked = new Map();   // param -> names read from it
    const want = (param, name) => { if (!asked.has(param)) asked.set(param, new Set()); asked.get(param).add(name); };
    const idle = [];           // asked for in the destructuring, never used below it
    for (const match of body.matchAll(/^ {0,2}const\s*\{([^}]*)\}\s*=\s*(\w+);/gm)) {
      if (!params.includes(match[2])) continue;
      for (const item of match[1].split(',').map((part) => part.trim()).filter(Boolean)) {
        const [name, local = name] = item.split('=')[0].split(':').map((part) => part.trim());
        want(match[2], name);
        if (!mentions(body, local, match.index, match.index + match[0].length)) idle.push(`${match[2]}.${name}`);
      }
    }
    // Names that change after the build are read as `param.name`, never copied.
    for (const param of params) {
      for (const match of body.matchAll(new RegExp(`(?<![\\w$.])${param}\\.([A-Za-z_$][\\w$]*)`, 'g'))) want(param, match[1]);
    }
    const parts = text.match(/^import\s*\{\s*build\w+\s*\}\s*from\s*'\.\//m) ? await analyse(step.file, level + 1, params) : null;
    // What the parts read from what the composer was itself given is read, for the
    // level above, from the composer.
    if (parts) for (const [param, names] of parts.passedUp) for (const name of names) want(param, name);
    builders.push({ ...step, params, asked, idle, returns: returned(text, Boolean(parts)), parts });
  }

  // A composer also reads the results of the builders it calls: `land.mist`.
  const reads = new Map();
  for (const match of code(source).matchAll(/(?<![\w$.])(\w+)\.([A-Za-z_$][\w$]*)/g)) {
    if (producer.has(match[1])) { if (!reads.has(match[1])) reads.set(match[1], new Set()); reads.get(match[1]).add(match[2]); }
  }

  const missing = [], forward = [], mismatched = [];
  const used = new Set();
  const ownersReturns = (fn) => new Set(builders.find((other) => other.fn === fn).returns);
  for (const builder of builders) {
    const wanted = builder.args.filter((arg) => !AMBIENT.has(arg));
    const takes = builder.params.filter((param) => !AMBIENT.has(param));
    if (wanted.join() !== takes.join()) {
      mismatched.push(`${builder.fn}: ${path} passes {${builder.args}} but it takes {${builder.params}}`);
    }
    for (const arg of wanted) {
      const made = producer.get(arg);
      if (inherited.includes(arg)) continue;
      if (!made || position.get(made.fn) >= position.get(builder.fn)) forward.push(`${builder.fn} is given ${arg} before it exists`);
    }
    for (const [param, names] of builder.asked) {
      const made = producer.get(param);
      if (!made) continue;
      const have = ownersReturns(made.fn);
      for (const name of names) {
        used.add(`${made.fn}.${name}`);
        if (!have.has(name)) missing.push(`${builder.fn} reads ${param}.${name}, which ${made.fn} does not return`);
      }
    }
  }
  for (const [param, names] of reads) {
    const made = producer.get(param);
    const have = ownersReturns(made.fn);
    for (const name of names) {
      used.add(`${made.fn}.${name}`);
      if (!have.has(name)) missing.push(`${path} reads ${param}.${name}, which ${made.fn} does not return`);
    }
  }
  const passedUp = new Map();
  for (const builder of builders) {
    for (const [param, names] of builder.asked) {
      if (!inherited.includes(param) || producer.has(param)) continue;
      if (!passedUp.has(param)) passedUp.set(param, new Set());
      names.forEach((name) => passedUp.get(param).add(name));
    }
  }
  const unused = builders.flatMap((builder) => builder.returns.filter((name) => !used.has(`${builder.fn}.${name}`)).map((name) => `${builder.fn}.${name}`));
  const uses = builders.reduce((total, builder) => total + [...builder.asked].filter(([param]) => producer.has(param)).reduce((sum, [, names]) => sum + names.size, 0), 0)
    + [...reads.values()].reduce((sum, names) => sum + names.size, 0);

  // The composer's own return is read by the builders after it, one level up,
  // so only the parts' returns are checked here.
  const idle = builders.flatMap((builder) => builder.idle.map((name) => `${builder.fn} takes ${name} and never uses it`));
  return { path, level, builders, missing, forward, mismatched, unused, idle, uses, passedUp };
}

const top = await analyse('src/core/build-world.js');

// What the level above reads of a composer is checked there; here only the parts.
const flat = (group) => [group, ...group.builders.flatMap((builder) => (builder.parts ? flat(builder.parts) : []))];
const groups = flat(top);
const files = (group) => group.builders.flatMap((builder) => [builder.file, ...(builder.parts ? files(builder.parts) : [])]);

const sum = (key) => groups.flatMap((group) => group[key]);
const result = {
  order: top.builders.map((builder) => builder.file),
  builders: top.builders.map((builder) => ({
    fn: builder.fn,
    file: builder.file,
    result: builder.result,
    needs: [...builder.asked].map(([param, names]) => ({ from: [...groups.flatMap((g) => g.builders)].find((b) => b.result === param)?.fn ?? param, names: [...names].sort() })),
    returns: builder.returns,
    parts: builder.parts ? builder.parts.builders.map((part) => part.fn) : undefined,
  })),
  files: files(top),
  crossBuilderUses: top.uses,
  crossPartUses: groups.slice(1).reduce((total, group) => total + group.uses, 0),
  missing: sum('missing'), forward: sum('forward'), mismatched: sum('mismatched'), unused: sum('unused'), idle: sum('idle'),
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(result));
} else {
  console.log(`${top.builders.length} builders · ${top.uses} names read across builders · ${result.crossPartUses} across parts\n`);
  console.log('builder'.padEnd(28), 'needs'.padEnd(46), 'returns');
  for (const builder of result.builders) {
    const needs = builder.needs.map((need) => `${need.from.replace(/^build/, '')}(${need.names.length})`).join(' ') || '—';
    console.log(builder.fn.padEnd(28), needs.padEnd(46), builder.returns.length, builder.parts ? `  = ${builder.parts.length} parts` : '');
  }
  for (const [title, list] of [['asked for but not returned', result.missing], ['used before it is built', result.forward], ['arguments that do not match the signature', result.mismatched], ['returned and never read', result.unused], ['taken and never used', result.idle]]) {
    console.log(`\n${title} (${list.length})`);
    for (const line of list) console.log('  ' + line);
  }
}
