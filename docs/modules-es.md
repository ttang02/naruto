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

#### 4b — convertir les quatorze fichiers *(à faire)*

La voie est dégagée : le graphe est acyclique, l'ordre de chargement est un
ordre topologique valide, et plus personne n'écrit chez le voisin. Chaque
fichier peut devenir un module à son tour — il importe ce qu'il lit, exporte ce
qu'on lui prend, et continue de s'enregistrer sur `globalThis` pour ceux qui
n'ont pas encore migré.

Le coût est mesuré : 225 liaisons à écrire, de 0 pour `scene-bootstrap.js` à 80
pour `render-loop.js`, qui vient en dernier et lit tout le monde.

### Étape 5 — retirer l'échafaudage

Supprimer la liste `chunks`, le chargeur de scripts classiques, et les
enregistrements sur `globalThis` devenus inutiles. `BUILD_VERSION` ne sert plus
qu'aux deux entrées.

## Règles du chantier

- **Une étape par commit**, suite verte à chaque fois.
- `node scripts/module-graph.mjs` avant et après : les cycles et les
  références en avant ne doivent jamais augmenter.
- Un test verrouille le graphe (`tests/module-graph.test.mjs`) : il échoue si un
  cycle apparaît ou si le nombre de noms partagés remonte.
- La carte se recharge et se compare à l'écran après chaque étape. Les tests de
  contrat lisent les sources ; ils ne voient pas un monde qui ne se construit
  plus.
