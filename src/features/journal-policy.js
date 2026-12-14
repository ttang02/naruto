/* The travel journal: what the reader has found, and what is left.

   Discoveries were already counted and stored — every place opened raises the
   count and the rank on the dossier — but there was nowhere to see the
   collection itself. This turns that stored set into the shape the Carnet view
   renders: a rank with the distance to the next one, and the places grouped by
   nation so the gaps are obvious.

   Pure data, so the thresholds can be checked without a scene. */
(function registerJournalPolicy(global) {
  'use strict';

  // The same ladder the dossier badge has always shown.
  const RANKS = [
    { id: 'genin', label: 'Genin', at: 0 },
    { id: 'chunin', label: 'Chūnin', at: 0.33 },
    { id: 'jonin', label: 'Jōnin', at: 0.66 },
    { id: 'hokage', label: 'Hokage', at: 1 },
  ];

  const KINDS = ['major', 'minor', 'battle'];

  function rankFor(ratio) {
    let reached = RANKS[0];
    for (const rank of RANKS) if (ratio >= rank.at) reached = rank;
    return reached;
  }

  function nextRankFor(ratio) {
    return RANKS.find((rank) => ratio < rank.at) || null;
  }

  /* How many more places the next rank needs. Ranks are ratios, so this rounds
     up: being one place short of a threshold must read as 1, never 0. */
  function remainingForNextRank(found, total) {
    const ratio = total ? found / total : 0;
    const next = nextRankFor(ratio);
    if (!next || !total) return 0;
    return Math.max(1, Math.ceil(next.at * total) - found);
  }

  /* Groups the discoverable places by nation, marking each as found or not, so
     the view can show which nation still hides something. */
  function summarise(locations = [], discovered = []) {
    const found = new Set(discovered);
    const places = locations.filter((location) => KINDS.includes(location.kind));
    const nations = new Map();

    for (const place of places) {
      const nation = place.nation || 'Territoires isolés';
      if (!nations.has(nation)) nations.set(nation, { nation, places: [], found: 0 });
      const group = nations.get(nation);
      const isFound = found.has(place.id);
      group.places.push({ id: place.id, name: place.name || place.ja || place.id, kind: place.kind, found: isFound });
      if (isFound) group.found += 1;
    }

    const total = places.length;
    const discoveredCount = places.filter((place) => found.has(place.id)).length;
    const ratio = total ? discoveredCount / total : 0;

    return {
      total,
      found: discoveredCount,
      ratio,
      rank: rankFor(ratio),
      nextRank: nextRankFor(ratio),
      remainingForNextRank: remainingForNextRank(discoveredCount, total),
      // Nations with something left to find come first: that is the thing to act on.
      nations: [...nations.values()].sort((a, b) => {
        const left = (group) => group.places.length - group.found;
        return left(b) - left(a) || a.nation.localeCompare(b.nation, 'fr');
      }),
    };
  }

  global.NarutoJournalPolicy = Object.freeze({ RANKS, KINDS, rankFor, nextRankFor, remainingForNextRank, summarise });
})(globalThis);
