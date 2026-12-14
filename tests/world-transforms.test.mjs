import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

/* The world builders take transforms as arrays, and callers pass `[]` to mean
   "leave this one alone". A default parameter only fills in `undefined`, so
   spreading an empty array called `set()` with no arguments: Vector3 keeps z
   and writes NaN to x and y. 167 meshes in the reference board carried a NaN
   scale, which leaves a mesh with no usable bounding sphere — three.js logs on
   every frame, frustum culling stops working for it, and it is not drawn where
   it was placed. */

const BUILDERS = [
  'src/world/reference-world-design.js',
  'src/world/secondary-world.js',
  'src/world/canonical-village-art.js',
];

test('every builder normalises a transform before spreading it', async () => {
  for (const path of BUILDERS) {
    const source = await read(path);
    const lines = source.split(/\r?\n/);
    const spreads = [...source.matchAll(/(position|rotation|scale)\.set\(\.\.\.([\w.]+)\)/g)];
    assert.ok(spreads.length > 0, `${path} should place meshes`);

    for (const [, channel, variable] of spreads) {
      // The spread argument must be assigned from something length-checked,
      // whether that is its own declaration or one of several in a comma list.
      const assigns = new RegExp(String.raw`\b${variable}\s*=`);
      const declarations = lines.filter((line) => assigns.test(line));
      assert.ok(
        declarations.length && declarations.some((line) => line.includes('.length')),
        `${path}: ${channel}.set(...${variable}) is not length-guarded`,
      );
    }
  }
});

test('the guards fall back to an identity transform', async () => {
  const source = await read('src/world/reference-world-design.js');
  const helper = source.slice(source.indexOf('function mesh(parent,geometry'), source.indexOf('function groupAt'));

  assert.match(helper, /\[0,0,0\]/);
  assert.match(helper, /\[1,1,1\]/);
  // Three numbers from a caller must still be honoured.
  assert.match(helper, /length===3/);
});
