import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

async function sourceFiles(dir = 'src/') {
  const entries = await readdir(new URL(dir, root), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) files.push(...await sourceFiles(`${dir}${entry.name}/`));
    else if (entry.name.endsWith('.js')) files.push(`${dir}${entry.name}`);
  }
  return files;
}

const paths = await sourceFiles();
const sources = new Map(await Promise.all(paths.map(async (path) => [path, await read(path)])));
const allSource = [...sources.values()].join('\n');
const html = await read('index.html');

// The chunks are plain scripts loaded by URL. A typo or a moved file fails at
// runtime only, and the boot catch swallows it into a generic error screen.
test('every chunk the bootstrap loads exists on disk', async () => {
  const app = await read('src/app.js');
  const chunks = [...app.matchAll(/'\.\/([\w/-]+\.js)'/g)].map((match) => match[1]);

  assert.ok(chunks.length > 15, 'the chunk list should not have shrunk to nothing');
  for (const chunk of chunks) {
    assert.ok(sources.has(`src/${chunk}`), `src/app.js loads src/${chunk}, which is missing`);
  }
});

// Every element the modules reach for must be in the markup or built by a
// module. A lookup that silently returns null is how a feature goes quiet.
test('every element the modules look up exists', () => {
  const declared = new Set([...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]));
  for (const source of sources.values()) {
    for (const match of source.matchAll(/\.id\s*=\s*['"`]([\w-]+)['"`]/g)) declared.add(match[1]);
    for (const match of source.matchAll(/id=["']([\w-]+)["']/g)) declared.add(match[1]);
  }

  const missing = [];
  for (const [path, source] of sources) {
    const looked = [
      ...[...source.matchAll(/getElementById\(\s*['"`]([\w-]+)['"`]/g)].map((m) => m[1]),
      ...[...source.matchAll(/(?:querySelector|\$)\(\s*['"`]#([\w-]+)['"`]/g)].map((m) => m[1]),
    ];
    for (const id of new Set(looked)) {
      if (!declared.has(id)) missing.push(`${path} looks up #${id}`);
    }
  }
  assert.deepEqual(missing, []);
});

// The Shinobi Center shipped behind `?center` and its five views stayed empty
// in every normal page load. A feature must not depend on a query parameter to
// come up at all.
test('no module gates its own initialisation on a query parameter', () => {
  const offenders = [];
  for (const [path, source] of sources) {
    for (const line of source.split(/\r?\n/)) {
      const guard = line.trim();
      if (!guard.startsWith('if (') && !guard.startsWith('if(')) continue;
      if (!guard.endsWith('return;') && !guard.endsWith('return')) continue;
      if (/[Pp]arams?\b|searchParams|location\.search/.test(guard)) offenders.push(`${path}: ${guard}`);
    }
  }
  assert.deepEqual(offenders, []);
});

// A stale stylesheet or module graph hides a fix rather than showing it, so the
// three copies of the build version have to agree.
test('the build version matches across the entry points', async () => {
  const app = await read('src/app.js');
  const version = app.match(/const BUILD_VERSION = '([^']+)'/)?.[1];

  assert.ok(version, 'src/app.js must declare BUILD_VERSION');
  assert.match(html, new RegExp(`styles\\.css\\?v=${version}"`), 'index.html must version styles.css to match');
  assert.match(html, new RegExp(`src/app\\.js\\?v=${version}"`), 'index.html must version src/app.js to match');
});

// Classic scripts share one lexical scope, so a name used before its chunk runs
// is a boot-order error rather than a resolvable import.
test('the bootstrap keeps the order the world is built in', async () => {
  const app = await read('src/app.js');
  const chunkList = app.slice(app.indexOf('const chunks = ['), app.indexOf('];', app.indexOf('const chunks = [')));
  const order = [...chunkList.matchAll(/'\.\/([\w/-]+\.js)'/g)].map((match) => match[1]);
  const position = (name) => order.findIndex((chunk) => chunk.endsWith(name));

  // The world data is a module: imported, so it evaluates before any chunk.
  assert.ok(app.includes("import './data/world.js'"), 'the world data must be imported');
  // Exact path: 'world.js' also ends 'secondary-world.js'.
  assert.ok(!order.includes('data/world.js'), 'the world data must have left the chunk list');
  assert.ok(position('scene-bootstrap.js') < position('terrain.js'), 'the scene before the terrain');
  assert.ok(position('terrain.js') < position('actors-and-markers.js'), 'the terrain before the markers');
  assert.ok(position('actors-and-markers.js') < position('routes-and-ui.js'), 'the markers before the routes');
  assert.ok(position('shinobi-actions.js') < position('shinobi-center.js'), 'the actions before the Center');
  // The loop runs last, on a world that is built and welded.
  assert.equal(position('render-loop.js'), order.length - 1);
  // Welding is orchestrated between the last builder and the loop, from app.js.
  assert.match(app, /runStaticBatch\(globalThis\.narutoScene\)/);
  assert.ok(app.indexOf('runStaticBatch') < app.indexOf('await loadClassicScript(chunk)'));
});

// A comment pointing at a file that no longer exists sends the next reader
// looking for code that was deleted.
test('nothing still points at the removed modules', () => {
  assert.ok(!allSource.includes('features/dock.js'));
  assert.ok(!allSource.includes('features/tour.js'));
});

// The engine used to come from a CDN, so no network meant no map — only the
// boot error screen. Everything it needs is in vendor/ now.
test('the engine loads from the repository, not a CDN', async () => {
  const importmap = html.slice(html.indexOf('<script type="importmap">'), html.indexOf('</script>', html.indexOf('<script type="importmap">')));

  assert.doesNotMatch(importmap, /https?:/, 'the importmap must not reach for a CDN');
  for (const specifier of ['three', 'three/addons/', 'gsap']) {
    assert.ok(importmap.includes(`"${specifier}": "./vendor/`), `${specifier} must resolve inside vendor/`);
  }

  const three = await read('vendor/three/three.module.js');
  assert.match(three, /REVISION\s*=\s*'160'/);
  for (const addon of ['controls/OrbitControls.js', 'utils/BufferGeometryUtils.js', 'postprocessing/UnrealBloomPass.js']) {
    await assert.doesNotReject(read(`vendor/three/addons/${addon}`), `vendor/three/addons/${addon} is missing`);
  }
  await assert.doesNotReject(read('vendor/gsap/gsap.esm.js'));
});

// Every addon the entry points pull in has to be on disk, transitively.
test('the vendored addons resolve without reaching out', async () => {
  const { readdir } = await import('node:fs/promises');
  const dirs = ['controls', 'renderers', 'postprocessing', 'exporters', 'utils', 'shaders'];
  const present = new Set();
  for (const dir of dirs) {
    for (const name of await readdir(new URL(`vendor/three/addons/${dir}/`, root))) present.add(`${dir}/${name}`);
  }

  for (const [file] of [...present].map((f) => [f])) {
    const source = await read(`vendor/three/addons/${file}`);
    for (const match of source.matchAll(/from\s+'([^']+)'/g)) {
      const specifier = match[1];
      if (specifier === 'three') continue;
      assert.ok(specifier.startsWith('.'), `${file} imports ${specifier}, which is not vendored`);
    }
  }
});

// Fonts were the last thing reaching outside the repository. The interface
// faces are vendored; Japanese falls back to the system stack on purpose.
test('the page loads no stylesheet from outside the repository', () => {
  const links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map((match) => match[0]);
  assert.ok(links.length > 0, 'the page must load a stylesheet');
  for (const link of links) {
    assert.doesNotMatch(link, /https?:/, `${link} reaches outside the repository`);
  }
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});

test('the vendored font sheet names only local files', async () => {
  const fonts = await read('vendor/fonts/fonts.css');
  const sources = [...fonts.matchAll(/url\(([^)]+)\)/g)].map((match) => match[1]);

  assert.ok(sources.length >= 2, 'the sheet must declare faces');
  for (const source of sources) {
    assert.match(source, /^\.\/[\w-]+\.woff2$/, `${source} is not a local woff2`);
    await assert.doesNotReject(read(`vendor/fonts/${source.slice(2)}`), `${source} is missing`);
  }
  // Variable faces, so one file per subset covers 400 through 700.
  assert.match(fonts, /font-weight:\s*400 700/);
});

test('Japanese has a system fallback, since it is not vendored', async () => {
  const css = await read('styles.css');
  const stack = css.match(/--ja:([^;]+);/)[1];

  assert.match(stack, /'Noto Sans JP'/);
  for (const face of ['Hiragino Sans', 'Yu Gothic', 'Meiryo', 'Noto Sans CJK JP']) {
    assert.ok(stack.includes(face), `the Japanese stack must name ${face}`);
  }
});

// The dossier fades its text out, swaps it, and fades back. If the timer and
// the CSS transition disagree, the swap lands mid-fade and the panel never
// reaches full opacity.
test('the dossier crossfade timer matches its stylesheet', async () => {
  const ui = await read('src/features/routes-and-ui.js');
  const css = await read('styles.css');

  const ms = Number(ui.match(/const DOSSIER_SWAP_MS = (\d+);/)[1]);
  const rule = css.slice(css.indexOf('.dossier__head,.dossier__meta,.dossier__body'));
  const transition = Number(rule.match(/transition:opacity (\d+)ms/)[1]);

  assert.equal(transition, ms, 'the fade and the swap must take the same time');
  assert.match(ui, /setTimeout\([\s\S]{0,160}DOSSIER_SWAP_MS\)/);
  // A route selects a place at every checkpoint, faster than one crossfade.
  assert.match(ui, /_tooSoon/);
});
