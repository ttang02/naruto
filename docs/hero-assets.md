# Objets générés à partir de tes images

L'atlas est procédural : chaque bâtiment est écrit en code. Ce pipeline permet
d'y ajouter quelques pièces maîtresses reconstruites en 3D à partir d'une
image — le mont des Hokage, les statues de la Vallée de la Fin, une porte —
et de les poser aux coordonnées du plan, en remplaçant au besoin la version
procédurale.

Le générateur est **TripoSR** (licence MIT, utilisable partout), qui tourne en
local sur la carte graphique. Rien ne part sur le réseau à la génération, et
l'atlas reste 100 % hors ligne : les GLB sont des fichiers du dépôt.

## Installer (une fois)

```bash
bash scripts/hero-assets/setup.sh
```

Environ 5 Go dans `.gen3d/` (ignoré par git) : PyTorch 2.7.1 + CUDA 11.8 — la
dernière version qui gère les GTX 10xx —, TripoSR, ses poids (1,7 Go) et
`rembg` pour le détourage.

## Générer

1. Dépose une image par objet dans `assets/heroes/sources/` : `gate.png`,
   `valley-statue.jpg`… Le nom du fichier devient l'identifiant.
2. Lance :

   ```bash
   .gen3d/venv/Scripts/python.exe scripts/hero-assets/generate.py           # toutes
   .gen3d/venv/Scripts/python.exe scripts/hero-assets/generate.py gate      # une seule
   ```

   Une minute par image environ sur une GTX 1070. Chaque image donne
   `assets/heroes/<nom>.glb` : debout sur sa base, haut d'une unité, réduit à
   6 000 triangles (`--faces` pour changer), couleurs conservées.

**Ce qui donne de bons résultats :** un seul objet, entier, vu de trois quarts
légèrement en hauteur, sur un fond uni. Pas de scène, pas de personnage coupé
par le cadre. TripoSR invente le dos de l'objet : plus l'image en montre, moins
il invente.

**Ce qu'il ne faut pas attendre :** du détail fin. Les formes sont justes, les
surfaces approximatives. À la distance où l'atlas se regarde, c'est souvent
suffisant ; de près, le procédural reste plus net.

## Poser sur la carte

Rien n'apparaît tant que `assets/heroes/heroes.json` ne le dit pas.

La porte, le temple de la forêt et Ichiraku sont désactivés : Konoha est dessiné
à la main (`src/world/konoha/`) et ces trois modèles juraient avec le reste. Les
fichiers sont gardés ; `"enabled": true` les repose.

Exemple d'entrée :

```json
{
  "assets": [
    {
      "id": "gate",
      "file": "gate.glb",
      "konoha": [0, 6.75],
      "height": 3.2,
      "rotationY": 0,
      "replaces": ["Konoha landmark - Main Gate"]
    }
  ]
}
```

| Champ | |
| --- | --- |
| `konoha` | `[x, z]` dans le repère du plan (`src/data/konoha-plan.js`) : origine à la tour du Hokage, `z` vers la grande porte |
| `world` | `[x, z]` en coordonnées du monde, à la place de `konoha` |
| `y` | hauteur du socle ; par défaut, le sol |
| `height` | taille finale en unités du monde |
| `rotationY` | en degrés |
| `tint` | `#rrggbb` : une couleur unie de la palette à la place des couleurs générées |
| `replaces` | noms d'objets procéduraux à masquer une fois l'objet chargé |
| `enabled` | `false` pour le garder sans l'afficher |

Une entrée mal formée est refusée avec sa raison dans la console, jamais posée
à moitié. Si un GLB ne se charge pas, l'objet procédural qu'il devait remplacer
reste en place.

## Comment c'est branché

- `scripts/hero-assets/generate.py` — image → GLB.
- `src/data/hero-manifest.js` — lit le manifeste et calcule les placements ;
  pur, testé dans Node (`tests/hero-manifest.test.mjs`).
- `src/world/hero-assets.js` — charge les GLB après la construction du monde,
  sans jamais retarder la première image.
- `GLTFLoader` est vendorisé avec les autres modules de Three
  (`npm run vendor`).
