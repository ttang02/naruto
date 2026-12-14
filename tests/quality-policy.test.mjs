import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/core/quality-policy.js');

const policy = loaded.NarutoQualityPolicy;

test('normalizes persisted quality values', () => {
  assert.equal(policy.normalizeMode('hd'), 'hd');
  assert.equal(policy.normalizeMode('eco'), 'eco');
  assert.equal(policy.normalizeMode('auto'), 'auto');
  assert.equal(policy.normalizeMode('invalid'), 'auto');
  assert.equal(policy.normalizeMode(null), 'auto');
});

test('AUTO starts conservatively on constrained displays', () => {
  assert.equal(policy.selectInitialTier({
    mode: 'auto', width: 390, coarsePointer: true, devicePixelRatio: 3,
  }), 'eco');
  assert.equal(policy.selectInitialTier({
    mode: 'auto', width: 1440, coarsePointer: false, devicePixelRatio: 1.25,
  }), 'hd');
  assert.equal(policy.selectInitialTier({
    mode: 'eco', width: 1440, coarsePointer: false, devicePixelRatio: 1,
  }), 'eco');
});

test('AUTO downgrades sustained slow frames and upgrades only after recovery', () => {
  const state = policy.createAdaptiveState({
    initialTier: 'hd',
    downgradeSamples: 12,
    upgradeSamples: 24,
    cooldownFrames: 10,
  });

  let transition = null;
  for (let i = 0; i < 12; i++) transition = state.pushFrame(30);
  assert.equal(transition, 'eco');
  assert.equal(state.getTier(), 'eco');

  for (let i = 0; i < 9; i++) assert.equal(state.pushFrame(16), null);
  for (let i = 0; i < 24; i++) transition = state.pushFrame(16);
  assert.equal(transition, 'hd');
  assert.equal(state.getTier(), 'hd');
});

test('explicit modes never auto-switch', () => {
  for (const mode of ['hd', 'eco']) {
    const state = policy.createAdaptiveState({ mode, initialTier: mode, downgradeSamples: 4, upgradeSamples: 4 });
    for (let i = 0; i < 20; i++) assert.equal(state.pushFrame(mode === 'hd' ? 40 : 10), null);
    assert.equal(state.getTier(), mode);
  }
});
