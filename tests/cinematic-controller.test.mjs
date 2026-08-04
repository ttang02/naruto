import assert from 'node:assert/strict';
import test from 'node:test';

await import('../src/features/cinematic-controller.js');
const { create } = globalThis.NarutoCinematicController;

test('activating a scene stops the previous scene first', () => {
  const calls = [];
  const controller = create({
    war: { start: () => calls.push('war:start'), stop: () => calls.push('war:stop') },
    pain: { start: () => calls.push('pain:start'), stop: () => calls.push('pain:stop') },
  });
  controller.activate('war');
  controller.activate('pain');
  assert.deepEqual(calls, ['war:start', 'war:stop', 'pain:start']);
  assert.equal(controller.activeId(), 'pain');
});

test('toggle and tick only operate on the active scene', () => {
  const calls = [];
  const controller = create({
    clash: { start() {}, stop: () => calls.push('stop'), tick: (t, dt) => calls.push([t, dt]) },
  });
  controller.toggle('clash');
  controller.tick(4, 0.02);
  controller.toggle('clash');
  controller.tick(5, 0.02);
  assert.deepEqual(calls, [[4, 0.02], 'stop']);
  assert.equal(controller.activeId(), null);
});

test('unknown scene ids are rejected', () => {
  const controller = create({});
  assert.throws(() => controller.activate('missing'), /Unknown cinematic/);
});
