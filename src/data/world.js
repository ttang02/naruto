const PALETTE = {
  bg: 0xece5d2,         // parchment cream
  water: 0x6ec4d4,      // vivid turquoise shallows
  waterDeep: 0x3a8fa8,  // deep teal
  land: 0x9bb978,       // light sage
  landHi: 0xb1cc8a,
  landLow: 0x7d9a5c,
  shore: 0xd8ca96,      // sand halo
  acc: 0xc15a2c,
  hot: 0xb73838,
  cold: 0x5a8ba6,
};

// scale a polygon outward from its centroid (enlarge an island)
function expandPoly(poly, factor){
  let mx=0, my=0;
  for(const p of poly){ mx+=p[0]; my+=p[1]; }
  mx/=poly.length; my/=poly.length;
  return poly.map(p=>[mx+(p[0]-mx)*factor, my+(p[1]-my)*factor]);
}

// Chaikin corner-cutting — rounds a closed polygon's contour (each pass quadruples points)
function smoothPoly(poly, iters=2){
  let pts = poly.map(p=>[p[0], p[1]]);
  for(let k=0;k<iters;k++){
    const out=[], n=pts.length;
    for(let i=0;i<n;i++){
      const a=pts[i], b=pts[(i+1)%n];
      out.push([a[0]*0.75+b[0]*0.25, a[1]*0.75+b[1]*0.25]);
      out.push([a[0]*0.25+b[0]*0.75, a[1]*0.25+b[1]*0.75]);
    }
    pts=out;
  }
  return pts;
}

// insert a perpendicular-jittered midpoint on every edge → gentle capes & bays (natural coast)
function naturalizePoly(poly, jitter){
  const out=[], n=poly.length;
  for(let i=0;i<n;i++){
    const a=poly[i], b=poly[(i+1)%n];
    out.push([a[0], a[1]]);
    const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
    let dx=b[0]-a[0], dy=b[1]-a[1];
    const len=Math.hypot(dx,dy)||1; dx/=len; dy/=len;
    const d=(Math.random()-0.5)*2*jitter;     // signed perpendicular offset
    out.push([mx - dy*d, my + dx*d]);
  }
  return out;
}

// build a natural rounded coastline: optional jitter pass, then Chaikin smoothing
function coast(poly, jitter=0, iters=2){
  return smoothPoly(jitter>0 ? naturalizePoly(poly, jitter) : poly, iters);
}

// Main continent — Earth+Fire+Wind, with inner sea bay (Uzu) cut into eastern shore
const POLY_MAIN = coast([
  // NW corner of Earth, top edge going east
  [-58, 22],[-54, 26],[-46, 27],[-38, 27],[-30, 27],[-22, 27],[-14, 26],
  // approach top of inner sea
  [-8, 25],[-2, 24],[3, 24],[7, 23],[10, 21],
  // dive south into Uzu bay (west shore of inner sea)
  [12, 17],[12, 13],[11, 8],[9, 4],[10, 0],[12, -4],[11, -7],
  // exit bay south, east coast
  [14, -8],[18, -10],[19, -13],
  // SE Fire / Wave country approach
  [16, -16],[12, -19],[6, -22],[-2, -25],
  // south coast going west
  [-10, -26],[-20, -27],[-30, -26],[-38, -22],[-46, -18],[-52, -12],[-56, -6],
  // west coast going north
  [-58, 2],[-58, 12]
], 1.0, 2);

// Lightning country — NE peninsula (separate) — enlarged so Kumo village fits on land
const POLY_KUMO = coast(expandPoly([
  [17, 20],[20, 25],[26, 28],[36, 28],[46, 27],[52, 24],[54, 20],
  [50, 17],[44, 15],[36, 14],[28, 15],[22, 16]
], 1.22), 0.9, 2);

// Water country — east landmass (separate) — enlarged so Kiri village fits on land
const POLY_MIZU = coast(expandPoly([
  [33, 1],[38, 3],[44, 2],[50, -1],[54, -6],[55, -13],[51, -18],
  [44, -20],[37, -18],[33, -13],[31, -7],[31, -1]
], 1.25), 0.9, 2);

// Kirigakure archipelago — scattered small islands (slightly enlarged)
const POLY_KIRI_ISLANDS = [
  [[24, 4],[27, 6],[29, 5],[27, 2]],
  [[38, 11],[41, 13],[43, 11],[41, 8]],
  [[26, -4],[29, -3],[30, -6],[27, -7]],
  [[58, 1],[62, 2],[62, -3],[58, -4]],
].map(p=>coast(expandPoly(p, 1.4), 0.35, 2));

// South tiny island (波 wave) — enlarged into a real island
const POLY_S_ISLAND = coast(expandPoly([[6, -28],[11, -27],[13, -30],[9, -31]], 1.7), 0.5, 2);

const LOCATIONS = [
  // big kanji labels
  {id:'lbl-tsuchi', ja:'土', size:'mega', x:-46, z:18, type:'glyph'},
  {id:'lbl-kaminari', ja:'雷', size:'mega', x:40, z:22, type:'glyph'},
  {id:'lbl-mizu', ja:'水', size:'mega', x:46, z:-8, type:'glyph'},
  {id:'lbl-hi', ja:'火', size:'mega', x:6, z:5, type:'glyph'},
  {id:'lbl-kaze', ja:'風', size:'mega', x:-28, z:-15, type:'glyph'},
  {id:'lbl-tani', ja:'谷川', size:'mid', x:-16, z:-19, type:'glyph'},
  {id:'lbl-tanzaku', ja:'短冊街', size:'mid', x:-2, z:-7, type:'glyph'},
  {id:'lbl-shimo', ja:'霜', size:'big', x:4, z:22, type:'glyph'},
  {id:'lbl-shinobi', ja:'忍', size:'mid', x:32, z:20, type:'glyph'},
  {id:'lbl-momo', ja:'桃', size:'big', x:-22, z:-7, type:'glyph'},
  {id:'lbl-wave', ja:'波', size:'mid', x:0, z:-22, type:'glyph'},
  {id:'lbl-uzu', ja:'元・渦', size:'mid', x:25, z:-7, type:'glyph'},

  // great nations (interactive)
  {id:'konoha', name:'Konohagakure', ja:'木ノ葉隠れの里', nation:'Pays du Feu', elt:'Feu', x:-3, z:5, kind:'major',
    body:"Cœur narratif du monde ninja. Forêts denses, climat tempéré. Naruto y naît, y est rejeté pour son fardeau de Jinchūriki, puis y règne en Septième Hokage.", strip:[['Élément','Feu'],['Kage','Hokage'],['Status','Allié']]},
  {id:'suna', name:'Sunagakure', ja:'砂隠れの里', nation:'Pays du Vent', elt:'Vent', x:-32, z:-15, kind:'major',
    body:"Désert d'or et oasis isolées. Hôte de Gaara, Jinchūriki de Shukaku. Réconciliation diplomatique avec Konoha après le sauvetage du Kazekage.", strip:[['Élément','Vent'],['Kage','Kazekage'],['Status','Allié']]},
  {id:'iwa', name:'Iwagakure', ja:'岩隠れの里', nation:'Pays de la Terre', elt:'Terre', x:-36, z:14, kind:'major',
    body:"Forteresse de pierre nichée dans des chaînes rocheuses. Phénomène local de pluie de roches. Tensions historiques apaisées par la diplomatie tardive de Naruto.", strip:[['Élément','Terre'],['Kage','Tsuchikage'],['Status','Allié']]},
  {id:'kumo', name:'Kumogakure', ja:'雲隠れの里', nation:'Pays de la Foudre', elt:'Foudre', x:35, z:19, kind:'major',
    body:"Pics nuageux et orages perpétuels. Patrie de Killer Bee. Naruto y noue une fraternité jinchūriki décisive pour la guerre.", strip:[['Élément','Foudre'],['Kage','Raikage'],['Status','Allié']]},
  {id:'kiri', name:'Kirigakure', ja:'霧隠れの里', nation:'Pays de l\'Eau', elt:'Eau', x:42, z:-7, kind:'major',
    body:"Archipel brumeux dit « Village du Brouillard Sanglant », marqué par des purges. Patrie d'origine de Zabuza et Haku, ninjas renégats affrontés au Pays des Vagues.", strip:[['Élément','Eau'],['Kage','Mizukage'],['Status','Allié']]},

  // minor / story
  {id:'wave', name:'Pays des Vagues', ja:'波の国', nation:'Pays mineur', elt:'—', x:1, z:-21, kind:'minor',
    body:"Île pauvre reconnectée au continent par le pont Naruto. Premier combat décisif de l'équipe 7 contre Zabuza et Haku.", strip:[['Arc','Prologue'],['Épisodes','7–19'],['Étape','01']]},
  {id:'valley-end', name:'Vallée de la Fin', ja:'終末の谷', nation:'Frontière du Son', elt:'—', x:11, z:11, kind:'battle',
    body:"Statues colossales de Hashirama et Madara surplombent la cascade. Première rupture entre Naruto et Sasuke à la frontière du Pays du Son.", strip:[['Arc','Récupération'],['Épisodes','107–135'],['Issue','Rupture']]},
  {id:'tenchi', name:'Pont Tenchi', ja:'天地橋', nation:'Pays de l\'Herbe', elt:'—', x:-22, z:9, kind:'minor',
    body:"Pont frontalier où Yamato, déguisé en Sasori, rencontre l'espion Kabuto pour le compte de l'équipe Kakashi. Premier vrai affrontement de la Partie II contre Orochimaru et Sasuke.", strip:[['Arc','Pont Tenchi'],['Épisodes','33–53'],['Étape','03']]},
  {id:'myoboku', name:'Mont Myōboku', ja:'妙木山', nation:'Sanctuaire crapaud', elt:'Senjutsu', x:-12, z:-17, kind:'minor',
    body:"Montagne sacrée des crapauds. Naruto y maîtrise le mode Ermite avant l'invasion de Pain.", strip:[['Arc','Senjutsu'],['Épisodes','152–175'],['Étape','04']]},
  {id:'iron', name:'Pays du Fer', ja:'鉄の国', nation:'Samouraï', elt:'—', x:-4, z:24, kind:'minor',
    body:"Montagnes enneigées gouvernées par les samouraïs sous Mifune. Sommet des Cinq Kage. Naruto y plaide pour Sasuke.", strip:[['Arc','Sommet 5 Kage'],['Épisodes','197–214'],['Étape','05']]},
  {id:'turtle', name:'Île Tortue', ja:'島亀', nation:'Refuge Kumo', elt:'Eau', x:48, z:18, kind:'minor',
    body:"Tortue géante au large de Kumo. Confinement de Naruto pour maîtriser Kurama dans la Chute de la Vérité.", strip:[['Arc','Jinchūriki'],['Épisodes','243–275'],['Étape','06']]},
  {id:'battlefield', name:'Champ de bataille', ja:'忍界大戦', nation:'Front allié', elt:'—', x:33, z:18, kind:'battle',
    body:"Lignes de front de la Quatrième Grande Guerre Ninja. Confrontation finale contre Madara, Obito, puis Kaguya.", strip:[['Arc','4ème Guerre'],['Épisodes','276–479'],['Étape','07']]},
  {id:'fire-temple', name:'Temple du Feu', ja:'火の寺', nation:'Pays du Feu', elt:'Feu', x:-9, z:-11, kind:'minor',
    body:"Monastère gardé par les moines du Pays du Feu. Asuma Sarutobi y tombe face aux immortels Hidan et Kakuzu de l'Akatsuki ; l'équipe 10 les venge.", strip:[['Arc','Immortels'],['Épisodes','72–88'],['Étape','03']]},
  {id:'uchiha-hideout', name:'Repaire Uchiha', ja:'うちは隠れ家', nation:'Frontière du Son', elt:'—', x:4, z:-14, kind:'battle',
    body:"Ancien repaire d'Orochimaru. Sasuke absorbe son maître puis traque et défait Itachi ; la vérité sur le massacre du clan Uchiha est révélée.", strip:[['Arc','Poursuite Itachi'],['Épisodes','113–143'],['Étape','04']]},
  {id:'earth-boruto', name:'Pays de la Terre', ja:'土の国', nation:'Diplomatie', elt:'Terre', x:-30, z:8, kind:'minor',
    body:"Crise diplomatique autour de la disparition de Mitsuki. Naruto, Hokage, y intervient en médiateur.", strip:[['Arc','Boruto'],['Épisodes','—'],['Étape','08']]},
  // — Les trois terres sages (les Trois Voies du Senjutsu) —
  {id:'ryuchi', name:'Grotte Ryūchi', ja:'龍地洞', nation:'Sanctuaire serpent', elt:'Senjutsu', x:-46, z:-22, kind:'minor',
    body:"Antre des serpents sacrés. Le Sage Blanc y accorde le mode Ermite du serpent ; Sasuke et Anko y reçoivent l'enseignement de la Reine Serpent.", strip:[['Voie','Serpent'],['Senjutsu','Ermite'],['Sage','Hakuja Sennin']]},
  {id:'shikkotsu', name:'Forêt Shikkotsu', ja:'湿骨林', nation:'Sanctuaire limace', elt:'Senjutsu', x:-54, z:14, kind:'minor',
    body:"Forêt mystique des limaces, refuge de Katsuyu, invocation de Tsunade et Sakura. Troisième des grandes terres sages, source du Senjutsu de guérison.", strip:[['Voie','Limace'],['Senjutsu','Soin'],['Sage','Katsuyu']]},
];

const ROUTES = {
  p1: {
    title:"Partie I · L'émergence",
    sub:"Du Pays des Vagues à la Vallée de la Fin",
    color: 0xd97548,
    stops:['konoha','wave','konoha','tanzaku','valley-end'],
    steps:[
      {n:'01', t:"Mission Tazuna", l:"Pays des Vagues", ep:"7–19", id:'wave'},
      {n:'02', t:"Examen Chūnin · Invasion", l:"Konohagakure", ep:"20–80", id:'konoha'},
      {n:'03', t:"Recherche de Tsunade", l:"Quartiers de Tanzaku", ep:"81–100", id:'tanzaku'},
      {n:'04', t:"Récupération de Sasuke", l:"Vallée de la Fin", ep:"107–135", id:'valley-end'},
    ],
    stat:{arcs:'04', eps:'7–135', km:'~1 480'},
  },
  p2: {
    title:"Shippūden · L'ascension",
    sub:"Du sauvetage de Gaara à la Quatrième Grande Guerre",
    color: 0xe89472,
    stops:['konoha','suna','tenchi','fire-temple','uchiha-hideout','myoboku','konoha','iron','turtle','battlefield'],
    steps:[
      {n:'01', t:"Sauvetage du Kazekage", l:"Sunagakure", ep:"1–32", id:'suna'},
      {n:'02', t:"Pont Tenchi", l:"Pays de l'Herbe", ep:"33–53", id:'tenchi'},
      {n:'03', t:"Hidan & Kakuzu", l:"Temple du Feu", ep:"72–88", id:'fire-temple'},
      {n:'04', t:"Poursuite d'Itachi", l:"Repaire Uchiha", ep:"113–143", id:'uchiha-hideout'},
      {n:'05', t:"Entraînement Senjutsu", l:"Mont Myōboku", ep:"152–169", id:'myoboku'},
      {n:'06', t:"Assaut de Pain", l:"Konohagakure", ep:"159–175", id:'konoha'},
      {n:'07', t:"Sommet des Cinq Kage", l:"Pays du Fer", ep:"197–214", id:'iron'},
      {n:'08', t:"Confinement Jinchūriki", l:"Île Tortue", ep:"243–275", id:'turtle'},
      {n:'09', t:"4ème Grande Guerre", l:"Champ de bataille", ep:"276–479", id:'battlefield'},
    ],
    stat:{arcs:'09', eps:'1–479', km:'~6 220'},
  },
  p3: {
    title:"Boruto · L'héritage",
    sub:"Hokage en exercice, déplacements diplomatiques",
    color: 0xc1aa6a,
    stops:['konoha','earth-boruto','konoha'],
    steps:[
      {n:'01', t:"Disparition de Mitsuki", l:"Pays de la Terre", ep:"—", id:'earth-boruto'},
      {n:'02', t:"Médiation continue", l:"Konohagakure", ep:"—", id:'konoha'},
    ],
    stat:{arcs:'02', eps:'—', km:'~960'},
  },
};

// Sasuke's own divergent path (defection arc). Points are location ids or {x,z} literals.
const SASUKE_ROUTES = {
  // P1 (canon defection): leaves Konoha → fights Naruto at the Valley of the End → only THEN
  // is carried east to Orochimaru's Sound hideout. Konoha → Fire forest → Valley → Son.
  p1: ['konoha', {x:5, z:9}, 'valley-end', {x:24, z:22}, {x:33, z:30}],
  // P2: roams as avenger — Tenchi bridge, Itachi hideout, crashes the Kage summit (Iron), then the war
  p2: [{x:33, z:30}, 'tenchi', {x:8, z:16}, 'iron', 'battlefield'],
  // P3: wandering shinobi / scout, returns to confer at Konoha
  p3: ['konoha', {x:42, z:-30}, 'konoha'],
};

// helper add Tanzaku as a referenced point (was glyph only):
LOCATIONS.push({id:'tanzaku', name:'Tanzaku Quarters', ja:'短冊街', nation:'Pays du Feu (frontière)', elt:'—', x:-2, z:-7, kind:'minor', body:"Cité de jeu et de loisirs où Naruto, accompagné de Jiraiya, retrouve Tsunade. Première démonstration aboutie du Rasengan.", strip:[['Arc','Tsunade'],['Épisodes','81–100'],['Étape','03']]});

/* ---------- bootstrap ---------- */

