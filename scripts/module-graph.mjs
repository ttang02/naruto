/* Maps the dependencies the chunk loader leaves implicit.

   Every chunk is a classic script, so its top-level `const`, `let`, `function`
   and `class` land in one shared lexical scope. That is what lets
   `render-loop.js` call `tickTSO()` from `world-effects.js` without an import —
   and what makes the real dependency graph invisible.

   This reads the sources, works out which chunk declares each name and which
   chunks use it, and reports the graph, its cycles, and where the current load
   order disagrees with a topological one.

   node scripts/module-graph.mjs           summary
   node scripts/module-graph.mjs --cycles  every cycle found
   node scripts/module-graph.mjs --json    machine-readable */

import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

// Names the platform or the entry point provides, not another chunk.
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

/* Only declarations made at the top level are shared: anything nested sits
   inside a function or a block and cannot be seen from another chunk.

   Depth has to be tracked across lines rather than guessed per line — plenty
   of declarations here span several lines, and a line-local guess reads the
   continuation as a fresh statement and harvests locals out of it. */
function declarations(source) {
  const names = new Set();
  let depth = 0;
  let pending = '';       // the head of a declaration still being read
  let pendingKind = null;

  /* Splits `a = 1, b = f(x, y), c` into its declarators on the commas that sit
     outside every bracket, then keeps the name in front of each `=`. Reading
     past the `=` is what harvested object-literal keys as if they were
     module-level names. */
  const harvest = (head) => {
    const declarators = [];
    let level = 0;
    let current = '';
    for (const char of head) {
      if ('([{'.includes(char)) level += 1;
      else if (')]}'.includes(char)) level -= 1;
      if (char === ',' && level === 0) { declarators.push(current); current = ''; continue; }
      current += char;
    }
    declarators.push(current);

    for (const declarator of declarators) {
      const binding = declarator.split('=')[0].trim();
      if (/^[[{]/.test(binding)) {
        // Destructuring: every bound name, not the properties it reads from.
        for (const match of binding.matchAll(/([A-Za-z_$][\w$]*)\s*(?:[,}\]]|$)/g)) names.add(match[1]);
        continue;
      }
      const name = binding.match(/^([A-Za-z_$][\w$]*)/);
      if (name) names.add(name[1]);
    }
  };

  for (const raw of source.split(/\r?\n/)) {
    const line = raw
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
      .replace(/`(?:\\.|[^`\\])*`/g, ' ')
      .replace(/'(?:\\.|[^'\\])*'/g, ' ')
      .replace(/"(?:\\.|[^"\\])*"/g, ' ');

    if (depth === 0 && !pending) {
      const fn = line.match(/^(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/)
        || line.match(/^(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/);
      if (fn) names.add(fn[1]);
      const decl = line.match(/^(?:export\s+)?(const|let|var)\s+(.*)$/);
      if (decl) { pendingKind = decl[1]; pending = decl[2]; }
    } else if (pending) {
      pending += ` ${line}`;
    }

    for (const char of line) {
      if ('([{'.includes(char)) depth += 1;
      else if (')]}'.includes(char)) depth -= 1;
    }

    // The statement is complete once the brackets balance again.
    if (pending && depth <= 0) { harvest(pending); pending = ''; pendingKind = null; depth = Math.max(0, depth); }
    depth = Math.max(0, depth);
  }
  return names;
}

/* Strips what would otherwise look like identifiers: comments, strings,
   template literals, regular expressions, and property accesses. */
function identifiers(source) {
  const stripped = source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')
    .replace(/`(?:\\.|\$\{[^}]*\}|[^`\\])*`/g, ' ')
    .replace(/'(?:\\.|[^'\\])*'/g, ' ')
    .replace(/"(?:\\.|[^"\\])*"/g, ' ')
    .replace(/\.\s*[A-Za-z_$][\w$]*/g, '.')      // property access
    .replace(/([A-Za-z_$][\w$]*)\s*:/g, ' ');    // object keys and labels

  const used = new Set();
  for (const match of stripped.matchAll(/\b([A-Za-z_$][\w$]*)\b/g)) {
    const name = match[1];
    if (!KEYWORDS.has(name) && !AMBIENT.has(name)) used.add(name);
  }
  return used;
}

const app = await read('src/app.js');

/* Only the classic chunks share a lexical scope, so only they belong in this
   graph. Anything `app.js` imports is a real module: its top-level names are
   its own, and two modules may use the same name without colliding. Read the
   `chunks` array itself rather than every path-shaped string in the file. */
const chunkList = app.slice(app.indexOf('const chunks = ['), app.indexOf('];', app.indexOf('const chunks = [')));
const order = [...chunkList.matchAll(/'\.\/([\w/-]+\.js)'/g)].map((match) => `src/${match[1]}`);
const moduleImports = [...app.matchAll(/^import\s+(?:[^'"]*from\s+)?'\.\/([\w/-]+\.js)'/gm)]
  .map((match) => `src/${match[1]}`);

/* Every name bound anywhere in a chunk — parameters and locals included. A use
   only crosses a chunk boundary when the name is not bound locally, otherwise
   a local called `scene` reads as a dependency on the scene module. */
function localBindings(source) {
  const names = new Set();
  const patterns = [
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g,
    // The name of a nested function binds locally too. Missing this attributed
    // three files' own `tick` to the render loop's, inventing forward edges.
    /\bfunction\s+([A-Za-z_$][\w$]*)/g,
    /\bfunction\s*[A-Za-z_$\w$]*\s*\(([^)]*)\)/g,
    /\b([A-Za-z_$][\w$]*)\s*=>/g,
    /\(([^)]*)\)\s*=>/g,
    /\bcatch\s*\(\s*([A-Za-z_$][\w$]*)/g,
    /\bfor\s*\(\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g,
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

const chunks = [];
for (const path of order) {
  const source = await read(path);
  const declares = declarations(source);
  const locals = localBindings(source);
  const uses = new Set();
  for (const name of identifiers(source)) {
    // Declared here, at any depth, so any reference resolves locally.
    if (!declares.has(name) && !locals.has(name)) uses.add(name);
  }
  chunks.push({ path, declares, uses });
}

// Which chunk owns each shared name. A name declared twice is reported: in one
// scope that is a redeclaration error waiting to happen.
const owner = new Map();
const duplicated = [];
for (const chunk of chunks) {
  for (const name of chunk.declares) {
    if (owner.has(name)) duplicated.push({ name, first: owner.get(name), second: chunk.path });
    else owner.set(name, chunk.path);
  }
}

const edges = new Map(chunks.map((chunk) => [chunk.path, new Map()]));
for (const chunk of chunks) {
  for (const name of chunk.uses) {
    const from = owner.get(name);
    if (!from || from === chunk.path) continue;
    const bucket = edges.get(chunk.path);
    bucket.set(from, [...(bucket.get(from) || []), name]);
  }
}

/* Tarjan, so a cycle is reported once with all of its members. */
function stronglyConnected() {
  const index = new Map(); const low = new Map(); const stack = []; const onStack = new Set();
  const groups = []; let counter = 0;

  const walk = (node) => {
    index.set(node, counter); low.set(node, counter); counter += 1;
    stack.push(node); onStack.add(node);
    for (const next of edges.get(node).keys()) {
      if (!index.has(next)) { walk(next); low.set(node, Math.min(low.get(node), low.get(next))); }
      else if (onStack.has(next)) low.set(node, Math.min(low.get(node), index.get(next)));
    }
    if (low.get(node) === index.get(node)) {
      const group = [];
      let member;
      do { member = stack.pop(); onStack.delete(member); group.push(member); } while (member !== node);
      if (group.length > 1) groups.push(group);
    }
  };
  for (const chunk of chunks) if (!index.has(chunk.path)) walk(chunk.path);
  return groups;
}

const cycles = stronglyConnected();
const short = (path) => path.replace('src/', '');
const position = new Map(order.map((path, i) => [path, i]));

// An edge pointing forward means a chunk uses a name declared by a chunk that
// has not run yet — safe only if the use is deferred inside a function.
const forward = [];
for (const [path, targets] of edges) {
  for (const [target, names] of targets) {
    if (position.get(target) > position.get(path)) forward.push({ from: short(path), to: short(target), names: [...names] });
  }
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({
    order: order.map(short),
    modules: moduleImports.map(short),
    edges: [...edges].map(([path, targets]) => ({ from: short(path), to: [...targets].map(([t, names]) => ({ chunk: short(t), names })) })),
    cycles: cycles.map((group) => group.map(short)),
    forward,
    duplicated,
  }, null, 2));
} else {
  console.log(`${chunks.length} chunks · ${owner.size} shared names\n`);
  console.log('chunk                              declares  depends on');
  for (const chunk of chunks) {
    const targets = [...edges.get(chunk.path).keys()].map(short);
    console.log(`${short(chunk.path).padEnd(34)} ${String(chunk.declares.size).padStart(8)}  ${targets.length ? targets.join(', ') : '—'}`);
  }
  console.log(`\ncycles: ${cycles.length}`);
  for (const group of cycles) console.log(`  ${group.length} chunks: ${group.map(short).join(' ⇄ ')}`);
  console.log(`\nforward references (used before the declaring chunk runs): ${forward.length}`);
  if (process.argv.includes('--cycles')) {
    for (const entry of forward) console.log(`  ${entry.from} → ${entry.to}: ${entry.names.slice(0, 8).join(', ')}`);
  }
  console.log(`\nnames declared in more than one chunk: ${duplicated.length}`);
  for (const entry of duplicated.slice(0, 10)) console.log(`  ${entry.name}: ${short(entry.first)} and ${short(entry.second)}`);
}
