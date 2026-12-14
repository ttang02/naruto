/* Ranking for the command palette.

   The palette searched places and nothing else, so the twenty-five commands in
   the Shinobi Center were reachable only by opening the right drawer and
   reading down a list. Typing "photo" or "guerre" now finds them, and typing a
   view name opens the Center there.

   Ranking is pure string work so the ordering can be checked without a DOM. */
(function registerPaletteSearch(global) {
  'use strict';

  // A place is what most searches are for, so it outranks a command on a tie.
  const KIND_BONUS = { place: 3, view: 1, action: 0 };
  const LIMIT = 8;

  /* Folds accents and case so "vallee" finds "Vallée" and "chunin" finds
     "Chūnin" — the interface is French and Romanised Japanese, and nobody
     types the diacritics into a search box. */
  function fold(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();
  }

  /* Where the query hits decides the rank: the start of the entry beats the
     start of a later word, which beats a hit in the middle of one. */
  function scoreText(haystack, needle) {
    if (!needle) return 0;
    const index = haystack.indexOf(needle);
    if (index === -1) return -1;
    if (index === 0) return 100;
    // A match right after a space or a separator still reads as a word start.
    if (/[\s·'’\-(]/.test(haystack[index - 1])) return 70;
    return 40;
  }

  /* An entry matches on any of its terms — a place on its name, its Japanese
     reading and its nation; a command on its label and its description. */
  function scoreEntry(entry, needle) {
    let best = -1;
    for (const term of entry.terms || []) {
      const score = scoreText(fold(term), needle);
      if (score > best) best = score;
    }
    if (best < 0) return -1;
    return best + (KIND_BONUS[entry.kind] || 0);
  }

  /* Ranks the entries for a query. An empty query returns the openers a reader
     is most likely to want rather than an arbitrary slice of the world. */
  function search(query, entries = [], limit = LIMIT) {
    const needle = fold(query);
    if (!needle) {
      return entries.filter((entry) => entry.featured).slice(0, limit);
    }

    const scored = [];
    for (const entry of entries) {
      const score = scoreEntry(entry, needle);
      if (score >= 0) scored.push({ entry, score });
    }
    // Stable within a score: the caller's order is the editorial order.
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((item) => item.entry);
  }

  global.NarutoPaletteSearch = Object.freeze({ KIND_BONUS, LIMIT, fold, scoreText, scoreEntry, search });
})(globalThis);
