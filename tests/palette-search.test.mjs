import assert from 'node:assert/strict';
import test from 'node:test';

const loaded = await import('../src/features/palette-search.js');
const { search, fold, scoreText } = loaded.NarutoPaletteSearch;

const entries = [
  { kind: 'place', id: 'valley-end', label: 'Vallée de la Fin', terms: ['Vallée de la Fin', '終末の谷', 'Frontière du Son'], featured: true },
  { kind: 'place', id: 'konoha', label: 'Konohagakure', terms: ['Konohagakure', '木ノ葉隠れの里', 'Pays du Feu'], featured: true },
  { kind: 'place', id: 'kiri', label: 'Kirigakure', terms: ['Kirigakure', 'Pays de l’Eau'] },
  { kind: 'action', id: 'photo-mode', label: 'Mode photo', terms: ['Mode photo', 'Masquer l’interface pour une capture'] },
  { kind: 'action', id: 'war-archives', label: 'Archives des guerres', terms: ['Archives des guerres', 'Parcourir les quatre grandes guerres shinobi'] },
  { kind: 'view', id: 'journal', label: 'Carnet de voyage', terms: ['Carnet de voyage'] },
];

test('a query reaches commands, not only places', () => {
  assert.deepEqual(search('photo', entries).map((e) => e.id), ['photo-mode']);
  assert.deepEqual(search('carnet', entries).map((e) => e.id), ['journal']);
  // The description counts as a term, so the words a reader remembers work.
  assert.deepEqual(search('capture', entries).map((e) => e.id), ['photo-mode']);
});

test('accents and long vowels are not required', () => {
  assert.equal(fold('Vallée de la Fin'), 'vallee de la fin');
  assert.equal(fold('Chūnin'), 'chunin');
  assert.deepEqual(search('vallee', entries).map((e) => e.id), ['valley-end']);
});

test('a match at the start outranks one in the middle', () => {
  assert.equal(scoreText('konohagakure', 'kono'), 100);
  assert.equal(scoreText('vallee de la fin', 'fin'), 70, 'a word start');
  assert.equal(scoreText('konohagakure', 'gakure'), 40, 'inside a word');
  assert.equal(scoreText('konohagakure', 'zzz'), -1);

  // "ki" starts Kirigakure and sits inside nothing else here.
  assert.equal(search('ki', entries)[0].id, 'kiri');
});

test('a place wins a tie against a command', () => {
  const tied = [
    { kind: 'action', id: 'action-a', label: 'Archive', terms: ['Archive'] },
    { kind: 'place', id: 'place-a', label: 'Archive', terms: ['Archive'] },
  ];
  assert.equal(search('archive', tied)[0].id, 'place-a');
});

test('an empty query offers the featured entries, not a random slice', () => {
  const empty = search('', entries);
  assert.deepEqual(empty.map((e) => e.id), ['valley-end', 'konoha']);
  assert.deepEqual(search('   ', entries).map((e) => e.id), ['valley-end', 'konoha']);
});

test('the list is capped and nothing unmatched leaks in', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ kind: 'place', id: `p${i}`, label: `Pays ${i}`, terms: [`Pays ${i}`] }));
  assert.equal(search('pays', many).length, 8);
  assert.equal(search('pays', many, 3).length, 3);
  assert.deepEqual(search('introuvable', entries), []);
});

test('an entry with no terms is simply not found', () => {
  assert.deepEqual(search('x', [{ kind: 'place', id: 'empty' }]), []);
});
