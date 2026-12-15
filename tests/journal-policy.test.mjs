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

/* ---------- the hints of the places not yet found ---------- */
const konoha = { id: 'konoha', name: 'Konohagakure', nation: 'Pays du Feu', kind: 'major', x: -3, z: 5 };
const hint = (place) => loaded.NarutoJournalPolicy.hintFor(place, konoha);

test('a hint gives the kind, the direction from Konoha and the arc, never the name', () => {
  const tanzaku = { id: 'tanzaku', name: 'Quartiers de Tanzaku', kind: 'minor', x: -1, z: -9.8, strip: [['Arc', 'Tsunade'], ['Épisodes', '81–100']] };
  assert.equal(hint(tanzaku), 'Un lieu des petits pays, au sud de Konoha · arc « Tsunade », épisodes 81–100');
  assert.ok(!hint(tanzaku).includes('Tanzaku'));
});

test('north is where z is larger, east where x is larger', () => {
  const at = (x, z, kind = 'minor') => hint({ id: 'p', kind, x, z });
  assert.match(at(-3, 30), /au nord de Konoha/);
  assert.match(at(30, 5), /à l’est de Konoha/);
  assert.match(at(-30, 5), /à l’ouest de Konoha/);
  assert.match(at(20, 25), /au nord-est de Konoha/);
  assert.match(at(-20, -25), /au sud-ouest de Konoha/);
});

test('a place close to Konoha is near it, and a far one is far', () => {
  assert.match(hint({ id: 'p', kind: 'minor', x: 0, z: 8 }), /près de Konoha/);
  assert.match(hint({ id: 'p', kind: 'minor', x: -3, z: 60 }), /tout au nord de Konoha/);
});

test('a place with no arc or no coordinates still has a hint', () => {
  assert.equal(hint({ id: 'p', kind: 'battle' }), 'Un champ de bataille');
  assert.equal(hint({ id: 'p', kind: 'major', x: 40, z: 5 }), 'Un grand village, tout à l’est de Konoha');
  // An arc with no episodes ("—") keeps its name and drops the empty range.
  assert.equal(hint({ id: 'p', kind: 'minor', strip: [['Arc', 'Boruto'], ['Épisodes', '—']] }), 'Un lieu des petits pays · arc « Boruto »');
});

test('every place of the summary carries its hint', () => {
  const summary = summarise([konoha, ...places.slice(1)], []);
  for (const group of summary.nations) for (const place of group.places) assert.equal(typeof place.hint, 'string');
});

test('an arc named like the place is left out of its hint, so it does not give the place away', () => {
  const tenchi = { id: 'tenchi', name: 'Pont Tenchi', kind: 'minor', x: -23.5, z: 16, strip: [['Arc', 'Pont Tenchi'], ['Épisodes', '33–53']] };
  assert.ok(!hint(tenchi).includes('Tenchi'));
  assert.match(hint(tenchi), /^Un lieu des petits pays, /);
});

test('no hint of the real map contains the name of the place it is for', async () => {
  const { LOCATIONS } = await import('../src/data/world.js');
  const origin = LOCATIONS.find((place) => place.id === 'konoha');
  for (const place of LOCATIONS.filter((entry) => loaded.NarutoJournalPolicy.KINDS.includes(entry.kind))) {
    // The kind of place ("un champ de bataille") is the one thing every hint says.
    const hintText = loaded.NarutoJournalPolicy.hintFor(place, origin).toLowerCase().replace(/^un [^,·]*?(?=,| ·|$)/, '');
    assert.ok(!hintText.includes((place.name || '').toLowerCase()), `${place.id} is not given away by its own hint`);
  }
});
