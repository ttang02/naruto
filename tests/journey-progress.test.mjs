import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/features/journey-progress.js');
const { stepIndexForProgress, describeStep, labelForProgress } = loaded.NarutoJourneyProgress;

// Partie I: five stops, so four arcs, with checkpoints at 0.25 / 0.5 / 0.75 / 1.
const route = {
  stops: ['konoha', 'wave', 'konoha', 'tanzaku', 'valley-end'],
  steps: [
    { n: '01', t: 'Mission Tazuna', l: 'Pays des Vagues', ep: '7–19', id: 'wave' },
    { n: '02', t: 'Examen Chūnin · Invasion', l: 'Konohagakure', ep: '20–80', id: 'konoha' },
    { n: '03', t: 'Recherche de Tsunade', l: 'Quartiers de Tanzaku', ep: '81–100', id: 'tanzaku' },
    { n: '04', t: 'Récupération de Sasuke', l: 'Vallée de la Fin', ep: '107–135', id: 'valley-end' },
  ],
};

test('progress lands on the arc the marker is travelling', () => {
  assert.equal(stepIndexForProgress(5, 0), 0);
  assert.equal(stepIndexForProgress(5, 0.1), 0);
  // On a checkpoint the label names the arc that just finished.
  assert.equal(stepIndexForProgress(5, 0.25), 0);
  assert.equal(stepIndexForProgress(5, 0.26), 1);
  assert.equal(stepIndexForProgress(5, 0.75), 2);
  assert.equal(stepIndexForProgress(5, 1), 3);
});

test('the ends stay inside the route', () => {
  assert.equal(stepIndexForProgress(5, -4), 0);
  assert.equal(stepIndexForProgress(5, 9), 3);
  assert.equal(stepIndexForProgress(5, NaN), 0);
  // A route with nowhere to go has no arc to name.
  assert.equal(stepIndexForProgress(1, 0.5), -1);
  assert.equal(stepIndexForProgress(0, 0.5), -1);
});

test('an arc reads as its title and its episodes', () => {
  assert.equal(describeStep(route.steps[2]), 'Recherche de Tsunade · ép. 81–100');
  assert.equal(describeStep({ t: 'Sans épisodes' }), 'Sans épisodes');
  assert.equal(describeStep({ ep: '1–2' }), '');
  assert.equal(describeStep(null), '');
});

test('the scrubber label follows the journey', () => {
  assert.equal(labelForProgress(route, 0), 'Mission Tazuna · ép. 7–19');
  assert.equal(labelForProgress(route, 0.6), 'Recherche de Tsunade · ép. 81–100');
  assert.equal(labelForProgress(route, 1), 'Récupération de Sasuke · ép. 107–135');
});

test('a route without data labels nothing rather than guessing', () => {
  assert.equal(labelForProgress(null, 0.5), '');
  assert.equal(labelForProgress({ stops: ['a', 'b'] }, 0.5), '');
  assert.equal(labelForProgress({ steps: [] }, 0.5), '');
});
