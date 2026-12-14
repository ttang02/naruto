/* Lore that belongs to the world, not to the panel that renders it.

   The signature technique and emblematic ninja of a place, and the kanji and
   colour of each element for the Kage medallion. Both sat in the middle of
   routes-and-ui.js, which is a 1 800-line interface file; they are data, and
   they now live with the rest of it (step 2 of docs/modules-es.md). */

const LORE = {
  konoha:{jutsu:'Rasengan',hero:'Naruto · Sasuke'},
  suna:{jutsu:'Sable absolu',hero:'Gaara'},
  iwa:{jutsu:'Style Poussière',hero:'Ōnoki'},
  kumo:{jutsu:'Armure Foudre',hero:'Killer Bee · A'},
  kiri:{jutsu:'Brume meurtrière',hero:'Zabuza · Mei'},
  'valley-end':{jutsu:'Rasengan vs Chidori',hero:'Naruto vs Sasuke'},
  myoboku:{jutsu:'Mode Ermite',hero:'Jiraiya · Fukasaku'},
  battlefield:{jutsu:'Susanoo · Bijūdama',hero:'Madara · Kaguya'},
};

// element → kanji + color, for the Kage medallion in the dossier
const ELKANJI = {
  Feu:{k:'火',c:'#c15a2c'}, Vent:{k:'風',c:'#c2a060'}, Terre:{k:'土',c:'#7a6a4a'},
  Foudre:{k:'雷',c:'#d4a838'}, Eau:{k:'水',c:'#4a90b0'},
};

/* Read as bare names by the classic chunks until the loader goes. */
export { LORE, ELKANJI };

Object.assign(globalThis, { LORE, ELKANJI });
