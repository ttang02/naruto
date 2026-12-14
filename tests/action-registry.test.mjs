import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/features/action-registry.js');

const { create } = loaded.NarutoActionRegistry;

test('lists actions by group and executes a supported action', async () => {
  const events = [];
  const registry = create([{
    id: 'tour',
    group: 'explorer',
    label: 'Tour guide',
    description: 'Visit villages',
    icon: 'route',
    run: () => 7,
    isSupported: () => true,
  }], { emit: (name, detail) => events.push({ name, detail }) });

  assert.equal(registry.list('explorer').length, 1);
  assert.deepEqual(await registry.execute('tour'), { ok: true, id: 'tour', value: 7 });
  assert.deepEqual(events, [{ name: 'naruto:action-triggered', detail: { id: 'tour' } }]);
});

test('does not emit for unsupported or failed actions', async () => {
  const events = [];
  const registry = create([
    { id: 'video', group: 'create', label: 'Video', description: '', icon: 'record', run() {}, isSupported: () => false },
    { id: 'broken', group: 'create', label: 'Broken', description: '', icon: 'alert', run: () => { throw new Error('boom'); } },
  ], { emit: (...args) => events.push(args) });

  assert.equal((await registry.execute('video')).unsupported, true);
  assert.equal((await registry.execute('broken')).error.message, 'boom');
  assert.equal(events.length, 0);
});

test('rejects duplicate ids and reports an unknown action', async () => {
  const action = { id: 'same', group: 'world', label: 'Same', description: '', icon: 'dot', run() {} };
  assert.throws(() => create([action, action]), /Duplicate action id: same/);

  const result = await create([]).execute('missing');
  assert.equal(result.ok, false);
  assert.equal(result.id, 'missing');
  assert.match(result.error.message, /Unknown action: missing/);
});

test('returns immutable metadata while preserving executable callbacks', () => {
  const registry = create([{
    id: 'labels', group: 'world', label: 'Labels', description: 'Toggle labels', icon: 'label',
    run() {}, isActive: () => true,
  }]);
  const action = registry.get('labels');
  assert.equal(action.isActive(), true);
  assert.equal(Object.isFrozen(action), true);
  assert.throws(() => { action.label = 'Changed'; }, TypeError);
});
