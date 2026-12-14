# Odyssée Uzumaki

Atlas 3D interactif du monde ninja : les cinq grandes nations, les villages
cachés, les pays mineurs et le périple d'Uzumaki Naruto de Konoha à la Vallée
de la Fin. Rendu Three.js, interface en français, aucun outil de build.

![La carte](artifacts/naruto-map.png)

## Démarrer

```bash
npm start
```

Sert le dossier à `http://127.0.0.1:8081` (`PORT` et `NARUTO_HOST` sont
configurables). Le serveur envoie `Cache-Control: no-store` : les modifications
sont visibles au rechargement.

Aucune dépendance à installer et **aucune requête sortante** : Three.js, les
addons utilisés, GSAP et les polices de l'interface sont dans `vendor/`. Les
faces Geist sont variables (400→700 en un fichier par sous-ensemble), latin et
latin-ext seulement.

Le japonais n'est pas embarqué : l'atlas affiche 196 glyphes répartis sur 50
des sous-ensembles de Noto Sans JP, soit 3,5 Mo pour de l'ornement. Le jeton
`--ja` nomme donc les polices japonaises que tout système fournit (Hiragino,
Yu Gothic, Meiryo, Noto Sans CJK JP).

```bash
npm run vendor        # rafraîchit vendor/ depuis les versions épinglées
npm run vendor:check  # signale ce qui changerait, n'écrit rien
```

[scripts/vendor-libs.mjs](scripts/vendor-libs.mjs) épingle les versions et suit
les imports relatifs des addons, donc ajouter un addon dans `src/app.js` demande
de l'ajouter à `ADDON_ENTRIES` puis de relancer `npm run vendor`.

## Tester

```bash
npm test
```

148 tests exécutés par le lanceur intégré de Node (`node --test`). Ce sont des
tests de contrat : ils lisent les sources et vérifient les invariants qui ne
survivent pas à une relecture visuelle — budgets géométriques, ordre de
chargement, LOD, structure ARIA, jetons de thème, règles de fusion des
géométries. Ils tournent sans navigateur.

[tests/boot-contract.test.mjs](tests/boot-contract.test.mjs) couvre le
démarrage lui-même : chaque chunk existe, chaque élément cherché par le JS est
dans le DOM, aucun module ne conditionne son initialisation à un paramètre
d'URL, les trois copies de la version de build concordent, et rien ne pointe
hors du dépôt.

[tests/atlas-contrast.test.mjs](tests/atlas-contrast.test.mjs) recompose les
surfaces translucides au-dessus de l'océan et tient les deux thèmes au niveau
AA : le jeu de jetons sombre a été choisi à l'œil, la mesure a trouvé le
compteur de la puce active à 2,2:1.

[tests/reduced-motion.test.mjs](tests/reduced-motion.test.mjs) vérifie que
`prefers-reduced-motion` coupe la descente d'ouverture et les deux effets de
transition de phase — pas seulement leurs durées CSS.

## Architecture

Pas de bundler. `index.html` charge `src/app.js` en module ES. Celui-ci importe
Three.js, GSAP et les modules sans effet de construction (données, états,
politiques), puis `src/core/build-world.js`, qui appelle les quatorze
constructeurs du monde l'un après l'autre. Le terrain en est un à lui seul : un
compositeur (`src/world/terrain.js`) qui appelle neuf parties
(`src/world/terrain/`), et l'interface en est un autre
(`src/features/routes-and-ui.js`, six parties dans `src/features/ui/`).

Tout est module ES, et chaque constructeur est une fonction : elle reçoit ce
qu'elle lit chez les précédents et retourne ce que les suivants lisent chez elle
(`buildTerrain({ stage })`). Importer un fichier ne construit rien ; l'ordre de
construction est écrit à un seul endroit. Entre les constructeurs, ce qui ne
peut pas être un argument est une annonce (`naruto:center-open`…) ; aucun nom
ne passe plus par `window` ou `globalThis` d'un constructeur à l'autre.
[docs/modules-es.md](docs/modules-es.md) tient l'état mesuré, ce qui reste et
l'historique du chantier.

```bash
node scripts/module-graph.mjs   # qui lit quoi chez qui, et ce qui ne colle pas
```

| Dossier | Rôle |
| --- | --- |
| `src/data` | Polygones des continents, palette, liste des lieux et des trajets |
| `src/core` | Scène, caméra, ciel, océan, profils de qualité, boucle de rendu |
| `src/world` | Terrain, biomes, villages canoniques, nations secondaires, cartographie narrative |
| `src/characters` | Acteurs, marqueurs et étiquettes de la carte |
| `src/features` | HUD, trajets, missions, cinématiques, Centre shinobi, effets |

`src/core/static-batcher.js` s'exécute une fois le monde construit et fusionne
les maillages statiques qui partagent un matériau : le monde est écrit un objet
par maillage (chaque tuile, chaque caisse), ce qui coûtait 3 114 appels de
rendu à l'ouverture, ramenés à ~1 190 pour le même nombre de triangles. La
fusion se fait par groupe parent, jamais entre parents, pour que les LOD qui
masquent un sous-groupe continuent de fonctionner. Sont épargnés : les
matériaux transparents, les maillages nommés, ceux qui portent un `userData`,
et **tout objet déposé dans le `userData` d'un parent**.

Cette dernière règle est le contrat à respecter : si votre code garde une
référence directe vers un enfant — pour le déplacer, l'animer, le lire par
`children[i]` — déposez-la dans le `userData` du parent, sinon le batcher la
soudera et l'animation disparaîtra sans erreur. Les bras des personnages et les
sphères de Vérité-Recherchée le font déjà. `?nobatch` rend le monde tel qu'il
est écrit, un maillage par appel, pour comparer.

L'ordre des appels dans `src/core/build-world.js` est significatif : le terrain doit exister
avant les marqueurs, les marqueurs avant les trajets, les trajets avant la
cartographie narrative. Plusieurs tests verrouillent cet ordre.

### Version de build

`BUILD_VERSION` dans `src/app.js` est écrit sur `<html data-build>`.
`index.html` porte la même chaîne en query sur `styles.css`, sur les polices et
sur `src/app.js`. **Elles doivent rester synchronisées** : sinon un navigateur
peut servir une feuille de style ou un point d'entrée périmé et masquer
silencieusement une correction. Les autres modules sont identifiés par leur URL
seule, sans query.

### Présentation atlas

`<body class="map-only">` est le mode de présentation par défaut. Il redéfinit
les jetons de surface (`--surface`, `--ink`, `--line`, `--scrim`…) en encre et
braise pour que le HUD reste lisible au-dessus de l'océan sombre, masque les
boutons flottants hérités que le Centre shinobi remplace, et pilote le LOD des
étiquettes (`data-atlas-lod`). Retirer la classe rend le thème parchemin clair.

## Interface

- **Barre haute** — phases du récit (Partie I, Shippūden, Boruto), rejouer le
  trajet, recentrer, suivre Naruto, vitesse, Centre shinobi.
- **Dossier** (gauche) — fiche du lieu sélectionné et carnet de découvertes.
- **Itinéraire** (droite) — étapes de la phase active, arcs et épisodes.
- **Centre shinobi** — 26 commandes en six vues : Explorer, Missions, Scènes,
  Créer, Monde, Carnet.
- **Carnet de voyage** — la collection des lieux ouverts, par nation, avec le
  rang atteint et ce qu'il reste à trouver ; un lieu découvert s'y rouvre d'un
  clic. Un lieu non découvert garde son nom : la carte est le seul moyen de le
  trouver.
- **Palette** — `ctrl`/`cmd` + `K` ou `/`. Cherche les lieux, les six vues du
  Centre et les 25 commandes ensemble : « photo », « guerre », « carnet ».
  Les accents et les voyelles longues sont facultatifs (« vallee », « chunin »).
- **Lien partageable** — l'adresse porte la vue complète
  (`?phase=p2&loc=ame&center=journal`) et la rouvre à l'identique ; « Copier le
  lien de la vue » est dans Explorer. Un lien reçu prime sur la session locale.
- **Raccourcis** — `H` ouvre la liste, également dans Explorer. Elle est
  générée depuis [src/features/shortcuts.js](src/features/shortcuts.js) et un
  test vérifie que chaque touche affichée est réellement liée : la version
  écrite à la main annonçait `K` pour une fonction inexistante.

Sous 920px le dossier devient une feuille basse et la barre haute passe à deux
rangées ; la vitesse de trajet et les indications clavier, sans objet au doigt,
disparaissent.

## Qualité de rendu

Trois profils : `AUTO`, `HD`, `ECO`. En `AUTO`, la boucle de rendu mesure le
temps par image et descend d'un cran si le budget est dépassé. Les villages,
les Bijuu, les micro-détails et les étiquettes ont chacun leur seuil de LOD,
piloté par la distance caméra.
