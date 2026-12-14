import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/features/journal-policy.js');
const { summarise, rankFor, remainingForNextRank, RANKS } = loaded.NarutoJournalPolicy;

const places = [
  { id: 'konoha', name: 'Konohagakure', nation: 'Pays du Feu', kind: 'major' },
  { id: 'tanzaku', name: 'Quartiers de Tanzaku', nation: 'Pays du Feu', kind: 'minor' },
  { id: 'valley-end', name: 'Vallée de la Fin', nation: 'Pays du Feu', kind: 'battle' },
  { id: 'suna', name: 'Sunagakure', nation: 'Pays du Vent', kind: 'major' },
  { id: 'lbl-hi', ja: '火', kind: undefined, nation: 'Pays du Feu' },
  { id: 'region-cha', name: 'Pays du Thé', nation: 'Pays du Thé' },
];

test('only the places a reader can open are counted', () => {
  // Region glyphs and decorative labels are not discoveries.
  assert.equal(summarise(places, []).total, 4);
});

test('the rank ladder matches the one the dossier shows', () => {
  assert.deepEqual(RANKS.map((rank) => rank.label), ['Genin', 'Chūnin', 'Jōnin', 'Hokage']);
  assert.equal(rankFor(0).label, 'Genin');
  assert.equal(rankFor(0.32).label, 'Genin');
  assert.equal(rankFor(0.33).label, 'Chūnin');
  assert.equal(rankFor(0.66).label, 'Jōnin');
  assert.equal(rankFor(1).label, 'Hokage');
});

test('the distance to the next rank never reads as zero while it is unreached', () => {
  // 1 of 4 is 25%: short of Chūnin, so at least one more place.
  assert.equal(remainingForNextRank(1, 4), 1);
  // From nothing, one place is still only 25%: Chūnin needs two.
  assert.equal(remainingForNextRank(0, 4), 2);
  assert.equal(remainingForNextRank(2, 4), 1);
  // Hokage is the end of the ladder.
  assert.equal(remainingForNextRank(4, 4), 0);
  assert.equal(remainingForNextRank(0, 0), 0);
});

test('the summary reports progress and the rank in reach', () => {
  const summary = summarise(places, ['konoha', 'suna']);

  assert.equal(summary.found, 2);
  assert.equal(summary.total, 4);
  assert.equal(summary.ratio, 0.5);
  assert.equal(summary.rank.label, 'Chūnin');
  assert.equal(summary.nextRank.label, 'Jōnin');
  assert.equal(summary.remainingForNextRank, 1);
});

test('nations with something left to find are listed first', () => {
  const summary = summarise(places, ['suna']);

  assert.deepEqual(summary.nations.map((group) => group.nation), ['Pays du Feu', 'Pays du Vent']);
  assert.equal(summary.nations[0].found, 0);
  assert.equal(summary.nations[1].found, 1);
  assert.deepEqual(
    summary.nations[0].places.map((place) => place.found),
    [false, false, false],
  );
});

test('a place with no nation still has somewhere to sit', () => {
  const summary = summarise([{ id: 'turtle', name: 'Île Tortue', kind: 'minor' }], []);
  assert.equal(summary.nations[0].nation, 'Territoires isolés');
});

test('discoveries that are no longer places are ignored', () => {
  // A stored id from an older build must not inflate the count.
  const summary = summarise(places, ['konoha', 'village-supprime']);
  assert.equal(summary.found, 1);
});
