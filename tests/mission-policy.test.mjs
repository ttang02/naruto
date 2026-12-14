import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/features/mission-policy.js');

const policy = loaded.NarutoMissionPolicy;

test('completes the Wave escort in stop order', () => {
  let state = policy.start(policy.initialState(), 'waves-escort');
  state = policy.visit(state, 'wave');
  assert.deepEqual(state.completedSteps, []);
  state = policy.visit(state, 'konoha');
  assert.deepEqual(state.completedSteps, ['location:konoha']);
  state = policy.visit(state, 'wave');
  assert.equal(state.activeId, null);
  assert.deepEqual(state.completedMissions, ['waves-escort']);
});

test('war mission requires location stops and scene action', () => {
  let state = policy.start(policy.initialState(), 'shinobi-war');
  state = policy.visit(state, 'turtle');
  state = policy.visit(state, 'battlefield');
  assert.equal(state.activeId, 'shinobi-war');
  state = policy.trigger(state, 'scene-war');
  assert.equal(state.activeId, null);
  assert.deepEqual(state.completedMissions, ['shinobi-war']);
});

test('switching missions preserves completions and resets active steps', () => {
  let state = { activeId: 'waves-escort', completedSteps: ['location:konoha'], completedMissions: ['sage-training'] };
  state = policy.start(state, 'kage-summit');
  assert.deepEqual(state, { activeId: 'kage-summit', completedSteps: [], completedMissions: ['sage-training'] });
});

test('sanitizes corrupt or stale persisted state', () => {
  assert.deepEqual(policy.sanitize(null), policy.initialState());
  assert.deepEqual(policy.sanitize({ activeId: 'unknown', completedSteps: ['bad'], completedMissions: ['unknown'] }), policy.initialState());
  assert.deepEqual(policy.sanitize({
    activeId: 'waves-escort',
    completedSteps: ['location:konoha', 'location:konoha', 12],
    completedMissions: ['sage-training', 'sage-training', 'unknown'],
  }), {
    activeId: 'waves-escort',
    completedSteps: ['location:konoha'],
    completedMissions: ['sage-training'],
  });
});

test('rejects unknown mission ids', () => {
  assert.throws(() => policy.start(policy.initialState(), 'missing'), /Unknown mission: missing/);
});
