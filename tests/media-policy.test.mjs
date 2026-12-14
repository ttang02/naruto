import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/features/media-policy.js');
const policy = loaded.NarutoMediaPolicy;

test('selects the first supported WebM recording format', () => {
  const recorder = { isTypeSupported: (mime) => mime.includes('vp8') };
  assert.equal(policy.pickRecordingMime(recorder), 'video/webm;codecs=vp8');
  assert.equal(policy.pickRecordingMime(null), '');
});

test('builds stable timestamped download names', () => {
  const date = new Date('2026-07-26T14:03:09Z');
  assert.equal(policy.fileName('Odyssée Uzumaki', 'png', date), 'odyssee-uzumaki-20260726-140309.png');
});

test('sanitizes arbitrary model names', () => {
  assert.equal(policy.slug('Shukaku / 一尾'), 'shukaku');
  assert.equal(policy.slug(''), 'export');
});
