/* The keyboard shortcuts, in one place.

   The legend used to be written out by hand next to the panel that draws it,
   and it had drifted: it advertised `K` for "Kanji nations", which nothing
   binds, and it never learned about Ctrl+K. A list that lies is worse than no
   list, so the legend is generated from here and a test checks every entry
   against the handler that actually binds it. */

// `binding` is the literal the keydown handler compares against, which is
// what lets the test tie a printed key to real code.
const SHORTCUTS = [
  { display: 'Espace', binding: "' '", label: 'Lancer le trajet' },
  { display: '1 · 2 · 3 · 0', binding: "'1'", label: 'Époques, puis tout' },
  { display: 'Ctrl + K', binding: "'k'", label: 'Rechercher un lieu ou une commande' },
  { display: '/', binding: "'/'", label: 'Rechercher' },
  { display: 'F', binding: "'f'", label: 'Suivre Naruto' },
  { display: 'L', binding: "'l'", label: 'Noms des lieux' },
  { display: 'R', binding: "'r'", label: 'Recentrer' },
  { display: 'P', binding: "'p'", label: 'Mode photo' },
  { display: 'V', binding: "'v'", label: 'Sharingan' },
  { display: 'M', binding: "'m'", label: 'Souvenir' },
  { display: '`', binding: "'`'", label: 'Compteur de performances' },
  { display: 'H', binding: "'h'", label: 'Cette liste' },
  { display: 'Échap', binding: "'Escape'", label: 'Fermer' },
];

export const NarutoShortcuts = Object.freeze({ SHORTCUTS });

// Still read by the classic chunks; removed with the loader (docs/modules-es.md).
globalThis.NarutoShortcuts = NarutoShortcuts;
