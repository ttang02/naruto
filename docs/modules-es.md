# Chantier : passage aux modules ES

## Ce qu'on répare

`src/app.js` charge vingt-six fichiers en **scripts classiques**, dans un ordre
qui compte. Les scripts classiques partagent une portée lexicale globale : les
`const`, `let`, `function` et `class` de premier niveau de chaque fichier sont
visibles depuis tous les suivants. C'est ce qui permet à `render-loop.js`
d'appeler `tickTSO()` défini dans `world-effects.js` sans un seul `import`.

Le coût : **701 noms partagés**, aucune déclaration de dépendance, et un ordre
de chargement dont rien ne dit pourquoi il est comme ça. Ajouter une ligne au
mauvais endroit casse le démarrage sans message utile.

```bash
node scripts/module-graph.mjs           # le graphe, les cycles, l'ordre
node scripts/module-graph.mjs --cycles  # les références en avant
node scripts/module-graph.mjs --json    # pour outiller
```

L'outil lit les sources, attribue chaque nom partagé au fichier qui le déclare,
et n'attribue une *utilisation* que si le nom n'est lié nulle part localement —
sinon une variable locale nommée `scene` passerait pour une dépendance.

## L'état mesuré

| | |
| --- | --- |
| Fichiers | 26 |
| Noms partagés | 701 |
| Noms déclarés deux fois | **0** |
| Cycles | **1**, de 5 fichiers |
| Références en avant | 7 |

Le cycle :

```
terrain.js ⇄ routes-and-ui.js ⇄ actors-and-markers.js ⇄ world-effects.js ⇄ scene-bootstrap.js
```

Ces cinq fichiers déclarent **672 des 701 noms**. Tout le problème est là ; les
vingt et un autres sont des feuilles ou des consommateurs.

Les 7 références en avant sont toutes différées — `tick`, `selectLocation`,
`fireBijudama` sont *nommées* avant que leur fichier ne s'exécute, mais
*appelées* longtemps après. C'est pour ça que l'application démarre.

## Pourquoi une conversion mécanique échoue

Les modules ES gèrent les cycles, mais pas de la même façon selon ce qu'on en
fait. Les `function` sont hissées, donc un cycle qui n'échange que des fonctions
tient. Les `const` non : y toucher pendant l'évaluation d'un module lève une
`ReferenceError` (zone morte temporelle).

Or ces cinq fichiers **font leur travail à l'évaluation** : ils construisent la
scène, le terrain, les acteurs au premier niveau, en lisant les `const` les uns
des autres. Convertir tel quel remplace un ordre implicite qui marche par une
`ReferenceError` au chargement.

Le vrai remède n'est pas mécanique : **séparer la définition de l'exécution**.
Chaque module exporte des constructeurs et des données ; un orchestrateur —
`app.js` — appelle les constructions dans l'ordre. C'est un changement
d'architecture, pas un remplacement de `const` par `export const`.

## Le plan

### Étape 1 — les onze feuilles *(faite)*

Onze fichiers ne déclarent aucun nom partagé et n'en utilisent aucun : ils
s'enregistrent déjà sur `globalThis` et sont lus par des recherches tardives.
Ce sont des modules qui s'ignorent.

`quality-policy`, `action-registry`, `mission-policy`, `media-policy`,
`missions`, `journal-policy`, `journey-progress`, `view-url`, `palette-search`,
`shortcuts`, `static-batcher`.

Ils deviennent de vrais modules ES avec des exports nommés, importés par
`app.js`. Ils **continuent** de s'enregistrer sur `globalThis` tant que des
scripts classiques les lisent — le registre disparaîtra à l'étape 5.

Sans risque : `app.js` étant un module, ses `import` s'exécutent avant son
corps, donc avant le chargement des scripts classiques. L'ordre est préservé.

**Fait.** Le chargeur passe de 26 fichiers à 15. Les cycles, les références en
avant et les noms partagés ne bougent pas : cette étape sort des fichiers du
paquet, elle n'y touche pas.

Deux choses ont résisté et méritent d'être notées. `static-batcher.js` soudait
la scène en effet de bord du chargement, or un module s'évalue bien avant que
la scène existe : il exporte `runStaticBatch(scene)`, et `app.js` l'appelle
entre le dernier constructeur et la boucle. Et un `const` de premier niveau
d'un script classique est invisible depuis un module, donc
`scene-bootstrap.js` publie `globalThis.narutoScene`.

### Étape 2 — vider le cycle par le bas

Les cinq fichiers du cycle contiennent beaucoup de code qui ne dépend de rien :
fabriques de géométrie, tables de couleurs, utilitaires de courbe. Sortir ces
morceaux dans de nouvelles feuilles réduit le cycle sans avoir à le rompre, et
chaque extraction est vérifiable isolément.

Cible : faire passer les 672 noms sous 300.

**En cours.** `data/world.js` est sorti le premier : il ne lit rien, et huit
fichiers le lisent. Les polygones, les lieux et les trajets sont un module ; les
scripts classiques les lisent encore comme des noms nus, donc ils restent aussi
sur l'objet global jusqu'à l'étape 5.

Puis `src/data/atlas-layout.js` : les spécifications de terres, les points de
relief, les sites de village, les tracés de rivières et de routes, et les deux
courbes du champ de hauteur. 77 lignes de données et d'arithmétique pures
sorties de `terrain.js`, et les spécifications de terres se retrouvent enfin à
côté des polygones dont elles sont faites plutôt que mille lignes plus loin.
C'est aussi la première vraie chaîne d'`import` du dossier `world`.

Puis `src/data/lore.js` : la technique signature et le ninja emblématique de
chaque lieu, et le kanji et la couleur de chaque élément pour la médaille de
Kage. C'étaient des données au milieu d'un fichier d'interface de 1 800 lignes.

Au passage, `discoveryRank` recopiait l'échelle Genin → Hokage que
`journal-policy.js` définit déjà. Deux copies avaient de quoi diverger ; il n'y
en a plus qu'une.

| | à l'ouverture | maintenant |
| --- | --- | --- |
| Scripts classiques | 26 | **14** |
| Modules ES | 0 | **14** |
| Noms partagés | 701 | **670** |
| `terrain.js` | 3 028 lignes | **2 950** |
| `routes-and-ui.js` | 1 838 lignes | **1 817** |
| Usages qui franchissent une frontière | 234 | 234 |
| Cycles | 1 (5 fichiers) | 1 (5 fichiers) |

Les usages traversants ne bougent pas, et c'est attendu : sortir une feuille
retire un fichier du paquet sans toucher aux arêtes entre les cinq qui restent.
Ce chiffre ne baissera qu'à l'étape 3.

Pour choisir quoi sortir ensuite :

```bash
node scripts/extractable.mjs src/world/terrain.js --names
```

Il découpe un fichier en déclarations de premier niveau et demande à chacune ce
dont elle a besoin au-delà de son propre corps. Trois seaux : libre, groupée
avec ses voisines, ou vraiment attachée à la scène.

### Étape 3 — rompre le cycle *(faite)*

Le cycle ne tenait qu'à **trois arêtes en avant** : trois endroits où un fichier
lisait un nom déclaré par un fichier chargé plus tard. Toutes les autres arêtes
suivent l'ordre de construction et ne posent aucun problème.

**L'horloge.** `clock`, `prevTime` et `_frame` étaient déclarés dans
`world-effects.js` et lus uniquement par `render-loop.js` — plus un gestionnaire
`visibilitychange` dans `scene-bootstrap.js`, qui faisait dépendre le **premier**
fichier du chargement du **dernier**. L'état de la boucle appartient à la
boucle : les trois déclarations et le gestionnaire ont déménagé.
Le cycle passe de 5 fichiers à 3.

**Le marqueur.** `actors-and-markers.js` appelait `selectLocation`, `showTip` et
`hideTip` dans ses gestionnaires de clic et de survol. Le marqueur dit
maintenant ce qui lui arrive — `naruto:place-activated`, `place-entered`,
`place-left` — et le dossier décide de ce que ça veut dire. De 3 fichiers à 2.

**La Bijūdama.** Un seul appel, `fireBijudama(hit)`. Cliquer un démon à queues
est remarqué par l'interface ; le souffle appartient aux effets. L'interface
annonce `naruto:bijuu-struck`, les effets répondent.

| | à l'ouverture | maintenant |
| --- | --- | --- |
| Cycles | **1** (5 fichiers) | **0** |
| Références en avant | 7 | **4** |
| Usages qui franchissent une frontière | 234 | **225** |

Les 4 références restantes sont inoffensives et attendront l'étape 4 : trois
fichiers nomment `tick` et un nomme `nightLevel` avant que leur fichier ne
s'exécute, mais ne les appellent qu'une fois la boucle lancée.

Un test verrouille les trois coutures (`tests/module-graph.test.mjs`) : rappeler
directement remettrait le cycle sans que rien d'autre ne s'en aperçoive.

### Étape 4 — le cœur

#### 4a — nommer l'état partagé *(faite)*

Avant de convertir quoi que ce soit, il fallait régler un blocage dur :
**un module ES interdit d'assigner une liaison importée.** Or dix-neuf endroits
écrivaient le `let` d'un autre fichier. Ce n'est pas du rangement, c'est la
condition d'existence de l'étape.

Trois porteurs, un par sujet :

- `src/core/day-night.js` — `level` (où en est la nuit) et `mode` (ce que le
  lecteur a demandé). Le Centre shinobi écrit le mode, l'interface le lit.
- `src/core/journey-state.js` — la progression sur le trajet : `t`,
  `previousT`, `walking`, `animating`, `following`, `speed`, `form`. Six
  fichiers lisent, trois écrivent.
- `src/core/render-state.js` — `quality`, `adaptive`, les deux budgets de tick
  et `fps`.

| | avant | après |
| --- | --- | --- |
| Écritures croisées | 19 | **0** |
| Cycles | 0 | 0 |
| Références en avant | 0 | 0 |

Deux pièges, tous deux attrapés par la mesure et non par la relecture :

Le premier porteur s'appelait `journey`, et `routes-and-ui.js` a déjà un
`const journey` pour les éléments du panneau d'itinéraire. Dans ce fichier, le
local masquait le porteur : dix lectures renommées désignaient silencieusement
des nœuds du DOM. Le graphe a signalé un cycle et une référence en avant surgis
de nulle part.

Le second : supprimer les déclarations a emporté leur initialiseur.
`adaptiveQualityState` était **créé** à sa déclaration ; sans elle, la boucle
appelait `pushFrame` sur `null` à la première image. Restauré explicitement.

#### 4b — convertir les quatorze fichiers *(faite)*

Plus aucun script classique : les quatorze constructeurs sont des modules ES.
Chacun importe ce qu'il lit et exporte ce qu'on lui prend. `app.js` les charge
un par un, par `await import(chunk)`, toujours dans l'ordre de la liste : ils
construisent encore à l'évaluation, et le soudage statique doit passer entre le
dernier constructeur et la boucle.

La conversion est mécanique, et c'est l'étape 3 qui le permet : sur un graphe
acyclique, évaluer un module évalue d'abord ses dépendances. L'ordre topologique
que la liste suivait par convention, les imports l'imposent maintenant.

Trois pièges, tous attrapés avant le navigateur.

**L'identité d'un module, c'est son URL.** Le chargeur ajoutait `?v=` à chaque
script. Un module chargé par `terrain.js?v=…` et importé ailleurs par
`terrain.js` serait évalué deux fois, et le monde construit deux fois. Les
constructeurs sont donc importés sans paramètre, comme les autres modules ; le
serveur de développement répond déjà en `no-store`, et `BUILD_VERSION` ne
version plus que les deux entrées.

**L'outil sous-estimait.** Il ignore les noms dans les gabarits `${…}` et
prend `a ? scene : b` pour une clé d'objet. Les imports ont été calculés plus
large que le graphe : quelques imports inutiles valent mieux qu'une
`ReferenceError` au premier clic. Le graphe signalait 225 liaisons ; il y en a
232. Un BOM en tête de trois fichiers lui cachait aussi leur première
déclaration : corrigé, d'où 660 noms au lieu de 656.

**Un test qui chargeait un fichier du cœur.** `cinematic-controller.js` était à
la fois un contrôleur pur, testé dans Node, et son câblage aux effets de la
scène. Ses imports tiraient la scène entière dans Node. Le contrôleur reste une
feuille ; le câblage est devenu `features/cinematics.js`.

Ce qu'un module change par ailleurs a été vérifié : les quatorze fichiers
passent en mode strict (`node --check`), aucun `this` au premier niveau, aucune
variable globale implicite. Chaque nom libre restant a été confronté à l'objet
global de la page convertie. Rien hors des quatorze fichiers ne lisait leurs
`function` sur `window`.

| | avant | après |
| --- | --- | --- |
| Scripts classiques | 14 | **0** |
| Liaisons explicites | 0 | **232** |
| Cycles | 0 | 0 |
| Références en avant | 0 | 0 |

Le monde construit est le même. La construction contient du hasard, donc la
comparaison porte sur des fourchettes : 2 032 à 2 035 objets, environ 700 000
triangles et environ 350 lots soudés, avant comme après. Le tour du Centre
shinobi, ses six onglets, les cinq cinématiques, la recherche, les raccourcis et
le trajet tournent sans une erreur.

Un test verrouille le résultat : toute utilisation qu'un fichier fait d'un nom
déclaré ailleurs doit être un `import` depuis ce fichier-là
(`tests/module-graph.test.mjs`). Retirer un import le fait échouer, au lieu
d'attendre le premier clic qui passe par cette ligne.

### Étape 5 — retirer l'échafaudage

Le chargeur de scripts classiques est parti avec l'étape 4b.

#### 5a — plus rien par nom nu *(faite)*

Les constructeurs lisaient encore, sans import, ce que les modules sans effet
de construction avaient posé sur `globalThis` : `THREE`, `gsap` et les addons
(posés sur `window` par `app.js`), les polygones et les lieux, les tables de
lore, les états partagés, les politiques. Tout cela est maintenant importé, et
les enregistrements correspondants ont disparu — 57 noms qui ne sont plus sur
l'objet global. Les tests lisaient ces modules par `globalThis` ; ils
importent.

Trois détails :

- `static-batcher.js` reste testable dans Node : il ne peut pas importer
  `three`, qui n'existe pour le navigateur que par l'import map. `app.js` lui
  passe `THREE` et `BufferGeometryUtils` en argument, comme les tests le font.
- `app.js` lit `scene` et `renderer` dans le module `scene-bootstrap.js`
  lui-même, et les donne au batcher et au chargeur des objets générés.
  `narutoScene` et `narutoRenderer` n'existent plus.
- Un import en trop est inoffensif ; une lecture sans import est une
  `ReferenceError`. Le calcul reste donc volontairement large.

#### 5b — les constructeurs deviennent des fonctions *(faite)*

Chacun des quatorze fichiers exporte une seule chose, `export function buildX()`,
et n'exécute rien à l'import. `src/core/build-world.js` les appelle dans l'ordre,
passe à chacun les résultats de ceux dont il dépend, soude les maillages statiques
entre le dernier constructeur et la boucle, et rend la scène. `app.js` l'importe
dans son `try` : un module qui ne charge pas, ou un constructeur qui lance, tombe
dans le `catch` et montre l'écran d'erreur.

```js
const terrain = buildTerrain({ stage });
const ui = buildRoutesAndUi({ stage, terrain, actors });
```

La liste `chunks` et son `await import(chunk)` ont disparu : l'ordre est celui des
appels, et un constructeur appelé avant ce qu'il lit lèverait une
`ReferenceError`, au lieu de lire un module à moitié évalué.

Le corps de chaque fichier n'a pas été ré-indenté : il est devenu le corps de la
fonction, et `git blame` continue de montrer qui a écrit chaque ligne. Les sept
fichiers qui s'enveloppaient déjà dans une fonction immédiate l'ont perdue : la
fonction de construction est la portée. L'import d'un nom n'est plus un `import`
mais une ligne `const { … } = terrain;` en tête de fonction ; le retour tient
lieu du bloc `export`.

Un seul piège de fond, attrapé par l'analyse avant le navigateur : **un `let`
réassigné ne se copie pas**. Avec des `import`, `warOn` ou `activeRoute` étaient
des liaisons vivantes ; une destructuration en prendrait une photo, et la boucle
lirait une route qui n'existe plus. Vingt-trois noms sont dans ce cas. Ils sont
retournés par des accesseurs (`get warOn() { return warOn; }`) et lus chez le
fournisseur (`effects.warOn`), jamais copiés. Le même calcul a trouvé un nom
masqué par la portée de l'ancienne fonction immédiate (`mistMat`) : dans la même
portée, il aurait été une erreur de syntaxe.

`scripts/module-graph.mjs` a été réécrit : il ne mesure plus une portée partagée,
qui n'existe plus, mais le câblage. Il lit `build-world.js`, puis chaque
constructeur, et vérifie quatre choses que le langage ne vérifie pas :

- ce qu'un constructeur lit chez un autre, cet autre le retourne (une
  destructuration d'un nom absent donne `undefined`, pas une erreur : la ligne qui
  s'en sert échoue à la première pression, des minutes plus tard) ;
- rien n'est donné à un constructeur avant d'être construit ;
- les paramètres du constructeur sont ceux que `build-world.js` lui passe ;
- rien n'est retourné que personne ne lise.

| | avant | après |
| --- | --- | --- |
| Liste `chunks` + import dynamique | 14 | **0** |
| Code exécuté à l'import d'un constructeur | tout | **rien** |
| Noms lus entre constructeurs | 232 | **230** |
| Noms retournés mais jamais lus | — | **0** |

Le monde est le même : 2 021 objets, 700 099 triangles et 352 lots soudés, contre
2 020, 700 571 et 351 pour le commit précédent, mesurés l'un et l'autre dans la
même page avec le même `gate.glb`. L'écart est celui du hasard de la construction.

`scripts/extractable.mjs` ne trouve plus rien : il découpe un fichier en
déclarations de premier niveau, et il n'y en a plus.

#### 5c — découper `terrain.js` *(faite)*

`terrain.js` faisait 3 000 lignes et une seule fonction. Il tient maintenant en
44 lignes : un compositeur qui appelle neuf parties, rangées dans
`src/world/terrain/`, avec un `breathe()` entre chacune.

| Partie | Lignes | Ce qu'elle pose |
| --- | ---: | --- |
| `land` | 450 | les masses terrestres, leurs côtes, le relief, la brume, `onLand` |
| `forests` | 117 | le pigment des arbres et les forêts autour des villages |
| `waterways` | 277 | les rivières et les routes |
| `hamlets` | 136 | les deux cascades et les petits hameaux |
| `landmarks` | 784 | le désert, le Pays du Fer, la Vallée de la Fin, les Vagues, le pont… |
| `peaks` | 136 | les chaînes de montagnes et les couronnes polaires |
| `konoha` | 482 | Konoha et sa couche de détail |
| `villages` | 560 | Suna, Iwa, Kumo et Kiri |
| `overlay` | 96 | l'icône de montagne, les frontières, les nuages |

Le découpage a été calculé, pas deviné : un outil coupe le corps en unités de
premier niveau (une fonction, une constante, une instruction), calcule qui lit
quoi, et range chaque unité. Les instructions qui *posent* quelque chose
(`scene.add(…)`) vont à la partie de leur thème, dans leur ordre d'origine. Une
fonction ou une constante va avec son premier utilisateur ; tout ce qui précède
le pigment des arbres reste dans `land`, parce que `onLand` est lu par trois
autres parties. Chaque partie reçoit ce qu'elle lit chez les précédentes et
retourne ce que les suivantes lisent chez elle, comme les quatorze constructeurs.
Le compositeur rend les treize noms que les autres constructeurs lisaient déjà :
rien ne change hors de `terrain.js`.

Le découpage seul n'a pas suffi. Le temps par partie, mesuré :

| | durée |
| --- | ---: |
| `land` | **843 ms** |
| `landmarks` | 76 |
| `konoha` | 70 |
| `villages` | 61 |
| les six autres | 9 à 18 |

C'est `land` qui était la tâche de 0,8 s, et à l'intérieur : les îles (155 ms,
`makeLand` une fois par masse) et surtout le relief (416 ms, une boucle sur les
masses). Les deux boucles rendent maintenant la main après chaque masse, ce qui
fait de `buildTerrainLand` une fonction asynchrone. Après : la plus longue étape
de toute la construction est de **236 ms** (le relief de la masse principale, qui
est un seul maillage), contre 843 ms.

Le piège du déplacement : les fichiers sont descendus d'un dossier et gardaient
leur `../data/…`, qui pointait un niveau trop haut. L'analyse syntaxique ne le
voit pas et la page ne le dit pas (le `catch` du démarrage affiche un écran
générique) : un test vérifie maintenant que chaque import relatif de `src/`
désigne un fichier.

Les huit tests qui lisent le code du terrain par expressions régulières le lisent
par `tests/support/terrain-source.mjs`, qui rassemble le compositeur et les neuf
parties dans l'ordre de construction. Un test qui découpe « de cette fonction au
commentaire suivant » en dépend.

Le monde est le même, dans la marge du hasard de la construction : 2 018 à
2 025 objets, 696 000 à 701 000 triangles, 347 à 352 lots, sur trois mesures du
commit précédent et deux de celui-ci.

#### 5d — `routes-and-ui.js`, découpé à moitié *(faite en partie)*

`routes-and-ui.js` faisait 1 865 lignes et une seule fonction. Il tient en 67
lignes : un compositeur qui appelle quatre parties (cinq depuis 5k), rangées dans
`src/features/ui/`.

| Partie | Lignes | Ce qu'elle pose |
| --- | ---: | --- |
| `discovery` | 60 | les lieux trouvés, le rang du voyageur |
| `core` | 1 505 | les routes, le dossier, la sélection, les commandes, la recherche, la vue, les outils |
| `daylight` | 100 | le cycle jour et nuit |
| `nightlife` | 256 | lampes, étoiles, kanji, lanternes, aurore, lave, pluie, sable, cerisiers |

Ce découpage est plus petit que celui du terrain, et c'est voulu. Le même outil,
appliqué en treize parties thématiques, a échoué : le fichier est un nœud de
`let` que plusieurs blocs lisent *et écrivent* (`activeRoute`, `routeProgress`,
`selectedId`, `currentPhase`, `cmdkActive`, `_questFound`…). Une partie ne peut
pas réassigner le `let` d'une autre, et un groupe de fonctions qui se rappellent
l'une l'autre ne se range pas dans deux fichiers. Les composantes fortement
connexes couvrent 852 des 1 825 lignes ; fusionnées, elles reforment un bloc.
Seuls trois blocs sont acycliques, et c'est ce qui est sorti : `discovery`,
`daylight` et `nightlife`. Rien d'autre ne l'est sans changer le code, pas
seulement sa place.

Contrairement au terrain, ce découpage ne change rien au chargement : le
constructeur dure environ 8 ms. Il ne sert qu'à la lecture et à la propriété des
fichiers.

Un détail que l'outil ne voyait pas : `$` n'est pas un mot pour son expression
régulière (`\b` ne l'accepte pas), si bien que `discovery` a d'abord été écrit
sans `$`, que `core` définit plus loin. Le test ne le dit pas ; la page affichait
l'écran d'erreur. `discovery` définit maintenant son propre `$`.

Un défaut qui préexistait a été corrigé au passage, dans son propre commit : le
compteur de lieux découverts affichait 0 au chargement, quelle que soit la
sauvegarde, jusqu'à la prochaine nouvelle découverte, car `updateDiscoveryUI()`
n'était appelée qu'au moment de découvrir. `discovery` la lance maintenant une
fois la liste sauvegardée lue.

Les onze tests qui lisent le code de l'interface par expressions régulières le
lisent par `tests/support/ui-source.mjs`, comme pour le terrain.

#### 5e — les liaisons tardives par `globalThis` *(faite)*

Sept noms passaient par `globalThis` parce qu'un import, ou un paramètre, aurait
créé un cycle entre constructeurs. Il n'en reste aucun ; chacun est devenu soit
un argument, soit une annonce, selon qui est construit avant qui :

| Avant | Maintenant |
| --- | --- |
| `narutoCinematics` lu par les actions | `buildShinobiActions` reçoit `cinematics` |
| `narutoCinematics` lu par `world-effects` (touches, boutons) | l'événement `naruto:cinematic-requested` ; `cinematics.js` l'écoute |
| `shinobiActionRegistry` lu par le Centre | `buildShinobiCenter` reçoit `shinobiActions.actionRegistry` |
| `shinobiActionRegistry` lu par la palette (`ui/core.js`, construit avant) | `ui.connectActions(registry)`, appelé par `build-world.js` |
| `openShinobiCenter` appelé par la palette | l'événement `naruto:center-open` |
| `closeShinobiCenter` appelé par les actions | l'événement `naruto:center-close` |
| `setShinobiCenterStatus`, `renderShinobiCenter` appelés par les missions et les actions | les événements `naruto:center-status` et `naruto:center-refresh` |

`global.shinobiActions` (la liste des actions figée) n'était lue par personne ;
elle est supprimée. Un argument quand l'ordre le permet, une annonce quand le
constructeur qui appelle est construit avant celui qui répond : c'est la règle
des trois coutures de l'étape 4, étendue.

L'outil de graphe lit maintenant aussi un constructeur dont le corps est indenté
(`shinobi-actions.js`) : son `return` final ferme la fonction. La surface
partagée monte de 4 noms (231 → 235) : ce sont les lectures qui remplacent les
globales, désormais visibles au graphe. Un test refuse qu'un de ces sept noms
revienne sur `globalThis` ou `window`.

Vérifié dans la page : la touche G lance et arrête la guerre, le Centre s'ouvre
et se ferme par le bouton, par Échap et par une action de scène, la palette
ouvre une vue du Centre et exécute une action, et une mission acceptée affiche
son statut et rafraîchit sa carte.

#### 5f — les calques et le Carnet *(faite)*

Six calques se publiaient sur `globalThis` et la boucle de rendu les lisait avec
`?.` : si l'un manquait, elle continuait sans le dire. Ils sont maintenant
retournés par leur constructeur, et `build-world.js` les passe à qui les lit :

| Avant | Maintenant |
| --- | --- |
| `AtlasVillageLOD`, `AtlasBijuuLOD` | `buildAtlasDesign` retourne `tickVillageLod`, `tickBijuuLod` (`atlas`) |
| `CanonicalVillageArt` (lu par la boucle et par l'interface) | `buildCanonicalVillageArt` retourne `focusVillage`, `focusLandmark`, `blurVillage`, `tickVillageArt` (`canonical`) |
| `SecondaryWorld` (lu par la boucle et par `reference-world-design`) | `buildSecondaryWorld` retourne `landmarkLayer`, `tick` (`secondary`) |
| `ReferenceWorldDesign`, `StoryCartography` | chacun retourne `tick` (`reference`, `story`) |
| `narutoDiscoveries` (lu par le Carnet du Centre) | `ui.listDiscoveries`, retourné par `ui/discovery.js` |

Les lectures n'ont plus de `?.` : un calque absent est maintenant une erreur au
démarrage (l'écran d'erreur), pas une absence silencieuse. `reference-world-design`
reçoit `secondary` en argument. Les publications sur `globalThis` sont
supprimées, car personne d'autre ne les lisait. La surface partagée monte de 235
à 246 noms : ce sont les lectures qui passaient par les globales, désormais
visibles au graphe. Le test qui refuse les sept noms de l'étape 5e en refuse
maintenant quatorze.

Les deux dernières vraies lectures par `window` suivent : `__initialMapLocation`
(le lieu du `#loc=` de l'adresse) est calculé par l'interface et retourné comme
`ui.initialMapLocation`, que la boucle lit ; `_lastBijuu` (le dernier Bijū
touché, que l'export GLB propose) n'avait pas besoin de passer par l'interface,
puisque les effets écoutent déjà `naruto:bijuu-struck` : ils retiennent
eux-mêmes le dernier. Quatorze noms deviennent seize dans le test qui les
refuse, et la surface partagée passe à 247.

Vérifié dans la page : le monde se construit sans erreur, les villages se
sélectionnent et se cadrent, le Carnet affiche les lieux sauvegardés, et la
boucle tourne. Un piège de la mesure : un onglet du volet navigateur laissé
caché voit ses minuteurs étranglés, et la construction (13 pauses) n'en finit
plus ; elle ne se termine que dans un onglet visible. Ce n'est pas un défaut de
la page, mais ça ressemble à une régression, et j'ai comparé au commit
précédent pour m'en assurer.

#### 5g — les deux tâches après la construction *(mesurées)*

Après la dernière partie du monde, deux tâches longues restent. Je les ai
attribuées avec des repères `performance.mark` dans une copie jetable du dépôt
(rien n'est resté dans les sources), un onglet visible, et l'observateur de
tâches longues. Deux chargements à froid, puis un troisième avec `?nobatch`.

| Étape | Mesure 1 | Mesure 2 |
| --- | ---: | ---: |
| soudage statique (`runStaticBatch`) | 225 ms | 228 ms |
| préparation de la boucle, jusqu'à `compileAsync` | 99 | 28 |
| `compileAsync`, partie synchrone | ~237 | ~239 |
| **tâche A** (les trois ensemble, une seule tâche longue) | **561** | **495** |
| attente de la compilation des shaders (hors fil principal) | ~190 | ~190 |
| **tâche B** : le premier `renderer.render` | **463** | **463** |
| deuxième et troisième images | 75 puis 31 | 75 puis 31 |

Donc les deux tâches ne sont pas « inconnues » : **A** est le soudage plus le
départ de la compilation, **B** est la première image, où le moteur envoie au
GPU les tampons et les textures de toute la scène. Le décodage des modèles
(`loadHeroAssets`) n'y est pour rien : il commence après, et il est asynchrone.

Le soudage se rembourse. Sans lui (`?nobatch`), la partie synchrone de la
compilation passe de ~240 à 389 ms et la première image de 463 à 756 ms : on
perd 150 + 290 ms pour en gagner 228. Il ne faut pas le retirer.

Ce que cela dit pour la suite, sans l'avoir fait :

- **B** est le plus gros gain possible et le plus difficile : la première image
  paie l'envoi au GPU de toute la scène. On pourrait l'étaler en montrant la
  scène par groupes sur les premières images, ou envoyer les textures d'avance
  (`renderer.initTexture`) ; les tampons de géométrie n'ont pas d'équivalent.
  Le loader reste affiché pendant ce temps, donc le coût est de la saccade
  sous le loader, pas de l'attente en plus.
- **A** est moins accessible : `runStaticBatch` est un calcul synchrone sur toute
  la scène, et la partie synchrone de `compileAsync` dépend du nombre de
  programmes distincts.

Limites de la mesure : un seul poste, deux chargements par cas, et la
construction contient du hasard ; les ordres de grandeur sont stables, pas les
millisecondes.

#### 5h — les destructurations en trop *(faite)*

Les noms qu'un constructeur demande à un autre sans s'en servir comptaient dans
la surface partagée. Un balayage des 54 blocs `const { … } = param` de `src/`
(244 noms) n'en trouve que trois :

| Où | Nom | Pourquoi il traînait |
| --- | --- | --- |
| `shinobi-center.js` | `stage.camera`, `stage.sun` | le mot ne revenait que comme clé d'objet (`camera: '<path…>'` dans les icônes) |
| `terrain/hamlets.js` | `stage.water` | même chose : `water:` n'était qu'une clé des matériaux de cascade |

Le piège est là : un nom qui réapparaît comme **clé** n'est pas utilisé. Un
simple « le mot apparaît ailleurs » les laissait passer. La surface partagée
redescend de 247 à 245 noms.

Aucun import inutile, et aucun paramètre de constructeur inutilisé : balayés
aussi, rien trouvé. Le graphe signale maintenant « taken and never used » (champ
`idle` du JSON), et un test échoue si la liste n'est pas vide : un nom demandé
puis oublié est visible tout de suite, pas au prochain nettoyage.

#### 5i — la première image, étalée *(faite)*

La tâche **B** de 5g (le premier `renderer.render`, ~460 ms d'un bloc sous le
loader) est découpée. `warmUpFirstFrame()`, dans `render-loop.js`, entre
`compileAsync` et le premier `tick()` : elle cache les objets de premier niveau
de la scène, puis les remontre par tranches de poids égal (le nombre de sommets,
huit tranches), dessine après chaque tranche, et rend la main (`breathe`). Le
moteur envoie au GPU les tampons et les textures de ce qui est visible et de ce
qui est neuf seulement : le coût se répartit sur les tranches.

Trois précautions, chacune apprise en route :

- **Ce qui porte une lumière reste visible.** Une lumière qui disparaît change
  l'éclairage de tous les matériaux, donc les programmes à compiler : le
  préchauffage aurait compilé des variantes qui ne servent plus.
- **La carte d'ombres est redemandée à la fin** (`shadowMap.needsUpdate`),
  car elle n'est redessinée que sur demande et les tranches l'ont dessinée avec
  une scène partielle.
- **Le bloom compile ses propres programmes** à son premier dessin : un tour de
  `composer.render()` est fait aussi, si le bloom est actif.

Le tout est dans un `try/finally` : la visibilité est rétablie même si un rendu
échoue, et un échec du préchauffage n'est pas fatal (la première image refait ce
qui manque, comme avant).

Mesures à chaud, onglet visible, alternées (tâches longues après le soudage) :

| | sans préchauffage | avec |
| --- | --- | --- |
| tâche A | 564 · 442 ms | 423 · 443 ms |
| première image | **365 · 378 ms** d'un bloc | tranches de **≤ 111 ms** |
| soudage → fin du loader | 1 084 · 1 025 ms | 1 313 · 1 213 ms |

Lecture honnête : la tâche B disparaît, mais **la tâche A (~430–560 ms) reste la
plus longue**, et le loader reste affiché environ 200 ms de plus : on échange un
gel contre un peu d'attente sous un loader qui continue d'animer. Un rendu à
vide avant les tranches a été essayé : sur deux mesures, il ne montre pas de
gain net, il n'est donc pas retenu. Limite : un poste ; à froid (cache GPU
vide), les premières tranches ont montré des arrêts de plusieurs secondes qui
n'ont rien à voir avec le code, et qu'il ne faut pas lire comme une mesure.

#### 5j — une prise retirée, un test qui ne vérifiait rien *(faite)*

Des cinq prises de débogage sur `window`, une seule n'avait aucune raison
d'être : `window._ambience` (les nœuds audio), qui doublait la variable locale
`soundNodes`, sans test ni lecteur. Elle est retirée. Les quatre autres restent :
deux sont verrouillées par des tests de rendu (`AtlasRiverNetwork`,
`AtlasRoadNetwork`), les deux autres (`NarutoStaticBatchReport`,
`NarutoHeroAssets`) servent de rapport à la console. Ce sont une interface de
débogage assumée, pas des dépendances entre constructeurs.

Trouvé en route : le test « the builders no longer talk through globalThis »
**ne vérifiait rien**. Il construisait sa regex dans un gabarit de chaîne, où
`\b` devient un retour-arrière : l'expression ne correspondait jamais, quelle que
soit la source. Même piège que celui du graphe (5a), cette fois sans que rien ne
l'ait signalé. Corrigé avec `String.raw` ; vérifié qu'il détecte maintenant
`window._lastBijuu = 1` et ignore `windowed._lastBijuuX`, et que le dépôt n'a
aucun contrevenant réel. `_ambience` rejoint la liste surveillée.

#### 5k — le lecteur vidéo sort de `ui/core.js` *(faite)*

`ui/core.js` est une seule fonction à ~45 `let` partagés ; un découpage en gros
demande d'abord un objet d'état (5d). Mais certains blocs ne partagent rien :
le **lecteur vidéo** (bouton REC, `MediaRecorder`, ses cinq `let`) ne touche que
`renderer` et la politique média. Il devient la cinquième partie du composeur :
`ui/recorder.js`, `buildUiRecorder({ stage })`, qui rend `startRecording`,
`stopRecording`, `_recFormatTime` et deux lecteurs (`_mediaRecorder`,
`_recSeconds`). `core.js` perd 72 lignes (1 511 → 1 438), le composeur route
les mêmes noms qu'avant : rien ne change pour `shinobi-actions`.

Mécanique : le bloc est découpé par un script entre ses deux commentaires-titres,
pas retapé. Les tests suivent : 28 fichiers (au lieu de 27), préchargement de
`recorder.js` dans `index.html`, version `.14` ; la surface partagée est
inchangée (245 noms entre constructeurs, 71 entre parties).

Vérifié dans la page : REC passe à `⏺ 00:02` deux secondes après le clic, sans
erreur ; l'arrêt n'a pas été exercé (il déclenche un téléchargement). Une
différence assumée : le bouton REC est maintenant ajouté au DOM après ceux de
`core.js` (il l'était avant le bouton jour/nuit) ; ils sont tous en `position:
fixed`, seul l'ordre de tabulation entre ces deux boutons change.

Reste du même genre : le tour guidé (traité en 5m) et le mode jour/nuit manuel
(5l).

#### 5l — le mode jour/nuit manuel rejoint `daylight.js` *(faite)*

Le bouton jour/nuit (trois fonctions, aucun `let` partagé) ne dépendait que de
`dayNight`, le module que `ui/daylight.js` consomme déjà pour le cycle : il y est
rangé, avec `_daynightLabel` et `daynightBtn`. Aucun nouveau fichier : le
préchargement, le nombre de fichiers (28) et la surface partagée (245 / 71) ne
bougent pas ; `core.js` perd 17 lignes et l'import de `dayNight`. Le composeur
route les mêmes noms depuis `daylight`. Vérifié dans la page : Jour → Nuit →
Cycle → Jour, sans erreur ; version `.15`.

#### 5m — le tour guidé sort de `ui/core.js` *(faite)*

Le tour (bouton « Tour guidé », sept étapes toutes les 5 s, annulé par un clic
sur la carte) devient la sixième partie : `ui/tour.js`,
`buildUiTour({ stage, core })`. Il garde ses deux `let` (`_tourIdx`,
`_tourTimer`) et rend `startTour`, `stopTour` et un lecteur de `_tourTimer`.
Contrairement au lecteur vidéo (5k), il appelle une fonction de `core.js`,
`selectLocation`, qu'il lit maintenant comme `core.selectLocation` : **une
lecture de plus entre parties, 71 → 72**. Le budget du test est relevé d'un cran,
exprès : la dépendance existait déjà, cachée dans une même fonction ; elle est
écrite, et le graphe la compte.

Préchargement ajouté, 29 fichiers, version `.16`. Vérifié dans la page : le
clic lance le tour (`⏸ Stop tour`, `loc=konoha`), 5 s plus tard `loc=suna`, un
`pointerdown` sur la carte l'arrête (`▶ Tour guidé`). L'erreur
`setPointerCapture` de la console vient de l'événement synthétique du test
(OrbitControls réclame un vrai pointeur), pas du tour. `core.js` : 1 389 lignes.

Ce qui reste dans `core.js` est fait de blocs qui se parlent par des `let`
partagés (dossier, route, phase, minimap, palette de commandes, photo…) : la
suite demande l'objet d'état de 5d, pas une extraction mécanique de plus.

#### 5n — la tâche A coupée en deux *(faite)*

La tâche **A** de 5g réunissait le soudage statique, la préparation de la boucle
et la partie synchrone de `compileAsync`, parce que rien ne rendait la main entre
`runStaticBatch` et `buildRenderLoop`. Une pause (`await breathe()`) à cet
endroit suffit ; c'est la seule ligne de code ajoutée, et un test la verrouille.

Trois chargements avant, trois après, même poste, onglet visible :

| | avant | après |
| --- | --- | --- |
| tâche A | 859 · 469 · 531 ms d'un bloc | 228 + 271 · 207 + 267 · 207 + 241 ms |
| fin du loader | 8,9 · 8,6 · 9,6 s | 8,6 · 8,0 · 8,1 s |

La tâche la plus longue après la construction passe d'environ 500 ms à environ
270 ms, sans allonger le chargement (l'écart sur la fin du loader est dans le
bruit : le 9,6 s contient une tâche parasite de 1,5 s). Aucune erreur console ;
version `.17`. Les deux morceaux restants sont chacun un calcul synchrone d'un
seul tenant (le soudage, la préparation des programmes) : les couper demanderait
de rendre `runStaticBatch` interruptible, pour ~230 ms sous un loader.

#### 5o — l'état partagé de l'interface *(faite)*

Le filet d'abord : `npm run test:behaviour` pilote la vraie page dans un Chrome
ou un Edge installé (17 scénarios, sans dépendance). En figeant tour à tour à sa
valeur de départ chacune des huit liaisons que `ui/core.js` exposait par un
accesseur, au moins un scénario échoue à chaque fois.

Puis les huit `let` réellement partagés ont rejoint des porteurs :

| avant, dans `ui/core.js` | maintenant |
| --- | --- |
| `currentPhase` | `journeyState.phase` |
| `activeRoute`, `sasukeRoute`, `routeStartT` | `journeyState.*` |
| `labelsOn`, `soundOn`, `perfVisible`, `_questFound` | `uiState.*` (`src/core/ui-state.js`) |

Deux restes morts sont partis avec : `routeProgress` (écrit, jamais lu) et
`flyAnim` (toujours `null`, que la boucle testait à chaque image). Les noms lus
entre constructeurs passent de 245 à 234, entre parties de 72 à 63. Version
`.19`.

`tests/shared-state.test.mjs` complète les scénarios là où ils ne vont pas : une
propriété mal orthographiée sur un porteur, ou un porteur utilisé sans être
importé, fait échouer `npm test`.

Le filet a trouvé un vrai défaut au passage : après Ctrl+K, le champ de la
palette ne prenait pas le clavier (corrigé en `.18`).

#### Ce qui reste

- **Quatre prises de débogage sur `window`** (5j), gardées volontairement.
- **`ui/core.js`** (1 371 lignes) reste une seule fonction. Ses `let` restants
  sont privés à un bloc chacun : un découpage par blocs devient envisageable, à
  décider — ce n'est plus l'état partagé qui l'empêche, mais ce n'est pas
  vérifié bloc par bloc.
- **Après la construction** : les tâches B (5i) et A (5n) sont étalées ; les
  plus longues restantes font ~270 ms.

## Règles du chantier

- **Une étape par commit**, suite verte à chaque fois.
- `node scripts/module-graph.mjs` avant et après : rien ne doit apparaître sous
  « asked for but not returned » ni « used before it is built ».
- Un test verrouille le graphe (`tests/module-graph.test.mjs`) : il échoue si un
  constructeur lit ce que l'autre ne retourne pas, ou si le nombre de noms lus
  entre constructeurs remonte.
- La carte se recharge et se compare à l'écran après chaque étape. Les tests de
  contrat lisent les sources ; ils ne voient pas un monde qui ne se construit
  plus.
