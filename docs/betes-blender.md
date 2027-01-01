# Sculpter une bête à queues dans Blender

Le renard à neuf queues peut venir de Blender au lieu du code.

1. Sculpte dans `art/blender/renard-base.blend`, puis enregistre.
2. Exporte (le `.blend` n'est pas modifié) :

   ```powershell
   & "E:\Blender\blender.exe" --background art\blender\renard-base.blend --python art\blender\exporter_renard.py
   ```

   Cela allège le modèle et écrit `assets/beasts/renard.glb`.
3. Lance l'atlas et ouvre-le avec `?sculpt=1` dans l'adresse pour voir ta version.
   Sans ce paramètre, le renard dessiné en code reste affiché.
4. Quand elle est prête pour tout le monde, mets `"enabled": true` dans
   `assets/beasts/beasts.json`.

L'atlas ajoute l'ombrage anime et le contour d'encre, balance les queues et fait
briller les yeux. Pour cela, il a besoin que :

- les queues s'appellent `Queue_1` à `Queue_9`, avec leur pivot à la racine ;
- la matière des yeux garde un nom qui commence par `Lueur` ;
- le corps et les queues soient peints en *Vertex Paint* (calque `Couleur`) : les
  textures sont ignorées, tout comme les squelettes et les animations.

Si le fichier manque ou s'il n'a pas ses neuf queues, l'atlas garde le renard
dessiné et l'explique dans la console du navigateur.
