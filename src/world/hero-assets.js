/* Loads the hero assets listed in assets/heroes/heroes.json and stands them
   on the map (docs/hero-assets.md).

   Runs after the world is built and the first frame is on its way, and never
   blocks it: an asset that fails to load is reported on the console and the
   procedural object it was meant to replace stays where it is. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { NarutoHeroManifest } from '../data/hero-manifest.js';
import { NarutoKonohaPlan } from '../data/konoha-plan.js';

const FOLDER = new URL('../../assets/heroes/', import.meta.url);

function versioned(name, version) {
  const url = new URL(name, FOLDER);
  if (version) url.searchParams.set('v', version);
  return url.href;
}

/* Generated colours are baked per vertex and come out soft; flat shading and
   the atlas's roughness make them sit with the procedural art. A tint swaps
   them for one palette colour. */
function dress(root, tint) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    const vertexColors = !tint && Boolean(child.geometry.getAttribute('color'));
    child.material = new THREE.MeshStandardMaterial({
      color: tint ?? 0xffffff,
      vertexColors,
      roughness: 0.86,
      flatShading: true,
    });
    child.castShadow = true;
    child.receiveShadow = true;
  });
}

export async function loadHeroAssets(scene, { version } = {}) {
  let manifest;
  try {
    const response = await fetch(versioned('heroes.json', version));
    if (!response.ok) return { placed: [] };
    manifest = await response.json();
  } catch (_) {
    return { placed: [] };
  }

  const { placements, rejected } = NarutoHeroManifest.resolve(manifest, NarutoKonohaPlan);
  for (const { id, reason } of rejected) console.warn(`hero asset ${id}: ${reason}`);
  if (!placements.length) return { placed: [] };

  const loader = new GLTFLoader();
  const group = new THREE.Group();
  group.name = 'Hero assets';
  scene.add(group);

  const placed = [];
  await Promise.all(placements.map(async (placement) => {
    try {
      const gltf = await loader.loadAsync(versioned(placement.file, version));
      const asset = gltf.scene;
      asset.name = `Hero asset - ${placement.id}`;
      dress(asset, placement.tint);
      asset.position.set(...placement.position);
      asset.rotation.y = placement.rotationY;
      asset.scale.setScalar(placement.scale);
      group.add(asset);
      // Only once the replacement is on the map does the original go.
      for (const name of placement.replaces) {
        const original = scene.getObjectByName(name);
        if (original) original.visible = false;
        else console.warn(`hero asset ${placement.id}: nothing named "${name}" to replace`);
      }
      placed.push(placement.id);
    } catch (error) {
      console.warn(`hero asset ${placement.id}: ${error.message}`);
    }
  }));

  if (globalThis.narutoRenderer?.shadowMap) globalThis.narutoRenderer.shadowMap.needsUpdate = true;
  globalThis.NarutoHeroAssets = Object.freeze({ placed: [...placed], rejected });
  return { placed };
}
