import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { readUi } from './support/ui-source.mjs';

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

// A typo or a moved file fails at runtime only, and the boot catch swallows it
// into a generic error screen.
test('every module the bootstrap loads exists on disk', async () => {
  const app = await read('src/app.js');
  const world = await read('src/core/build-world.js');
  const from = (source, base) => [...source.matchAll(/(?:^import\s[^'"]*|import\()\s*'(\.{1,2}\/[\w/-]+\.js)'/gm)]
    .map((match) => new URL(match[1], new URL(base, root)).pathname.slice(root.pathname.length));
  const loaded = [...from(app, 'src/app.js'), ...from(world, 'src/core/build-world.js')];

  assert.ok(loaded.length > 30, 'the bootstrap should not have shrunk to nothing');
  for (const path of loaded) assert.ok(sources.has(path), `the bootstrap loads ${path}, which is missing`);
});

// A part that moves down a folder keeps its `../` and quietly points one level
// too high; the module fails to load, and the boot catch hides which.
test('every relative import in src resolves to a file', () => {
  const missing = [];
  for (const [path, source] of sources) {
    if (!path.startsWith('src/')) continue;
    for (const match of source.matchAll(/(?:^|\s)(?:import|export)\s[^'"]*?from\s*'(\.{1,2}\/[^']+)'|^import\s*'(\.{1,2}\/[^']+)'/gm)) {
      const spec = match[1] ?? match[2];
      const target = new URL(spec, new URL(path, root)).pathname.slice(root.pathname.length);
      if (!sources.has(target)) missing.push(`${path} imports ${spec}`);
    }
  }
  assert.deepEqual(missing, []);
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

// The builders run in the order build-world.js calls them, and a builder only
// receives what exists by then. The graph tool reads that order and checks it.
test('the world is built in an order where every builder has what it reads', async () => {
  const app = await read('src/app.js');
  const world = await read('src/core/build-world.js');
  const order = [...world.matchAll(/(build[A-Z]\w+)\(\{?/g)].map((match) => match[1]).filter((name) => name !== 'buildWorld');
  const position = (name) => order.indexOf(name);

  // The world data is a module: imported, so it evaluates before any builder.
  assert.ok(app.includes("import './data/world.js'"), 'the world data must be imported');
  assert.equal(order.length, 14);
  assert.ok(position('buildSceneBootstrap') < position('buildTerrain'), 'the scene before the terrain');
  assert.ok(position('buildTerrain') < position('buildActorsAndMarkers'), 'the terrain before the markers');
  assert.ok(position('buildActorsAndMarkers') < position('buildRoutesAndUi'), 'the markers before the routes');
  assert.ok(position('buildShinobiActions') < position('buildShinobiCenter'), 'the actions before the Center');
  // The loop runs last, on a world that is built and welded.
  assert.equal(position('buildRenderLoop'), order.length - 1);
  assert.match(world, /runStaticBatch\(stage\.scene, \{ THREE, BufferGeometryUtils \}\)/);
  assert.ok(world.indexOf('runStaticBatch(') < world.indexOf('await buildRenderLoop('));
  assert.ok(world.indexOf('buildShinobiCenter({') < world.indexOf('runStaticBatch('));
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
  const ui = await readUi();
  const css = await read('styles.css');

  const ms = Number(ui.match(/const DOSSIER_SWAP_MS = (\d+);/)[1]);
  const rule = css.slice(css.indexOf('.dossier__head,.dossier__meta,.dossier__body'));
  const transition = Number(rule.match(/transition:opacity (\d+)ms/)[1]);

  assert.equal(transition, ms, 'the fade and the swap must take the same time');
  assert.match(ui, /setTimeout\([\s\S]{0,160}DOSSIER_SWAP_MS\)/);
  // A route selects a place at every checkpoint, faster than one crossfade.
  assert.match(ui, /_tooSoon/);
});

// The builders used to find each other on globalThis; once the cycle between
// them was cut, the names that were left became arguments and announcements.
// A name set on globalThis again is a hidden dependency the graph cannot see.
test('the builders no longer talk through globalThis', () => {
  const late = ['narutoCinematics', 'shinobiActionRegistry', 'shinobiActions', 'openShinobiCenter', 'closeShinobiCenter', 'renderShinobiCenter', 'setShinobiCenterStatus',
    'AtlasVillageLOD', 'AtlasBijuuLOD', 'CanonicalVillageArt', 'SecondaryWorld', 'ReferenceWorldDesign', 'StoryCartography', 'narutoDiscoveries',
    '_lastBijuu', '__initialMapLocation', '_ambience'];
  const offenders = [];
  for (const [path, source] of sources) {
    for (const name of late) {
      // String.raw: in a plain template `\b` is a backspace and the test checks nothing.
      if (new RegExp(String.raw`(?:globalThis|window|global)\.${name}\b`).test(source)) offenders.push(`${path} uses ${name}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('the Center and the missions are reached by announcement', () => {
  const center = sources.get('src/features/shinobi-center.js');
  const missions = sources.get('src/features/missions.js');
  const actions = sources.get('src/features/shinobi-actions.js');
  for (const name of ['open', 'close', 'status', 'refresh']) {
    assert.ok(center.includes(`naruto:center-${name}`), `the Center must answer naruto:center-${name}`);
  }
  assert.ok(missions.includes('naruto:center-status') && missions.includes('naruto:center-refresh'));
  // The actions only close the Center; the status line is the missions' and the Center's own.
  assert.ok(actions.includes('naruto:center-close'));
  // The actions are handed to the Center and to the palette by build-world.
  const world = sources.get('src/core/build-world.js');
  assert.match(world, /ui\.connectActions\(shinobiActions\.actionRegistry\)/);
  assert.match(world, /buildShinobiCenter\(\{ stage, ui, shinobiActions \}\)/);
});
