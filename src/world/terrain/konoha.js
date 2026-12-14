/* Konoha, painted the way the anime's backgrounds are: the village inside its
   wall, the Hokage rock above it and the forest around it. The art is in
   src/world/konoha/; this part puts it on the map and names its places. */
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import * as THREE from 'three';
import { NarutoKonohaPlan } from '../../data/konoha-plan.js';
import { paintGround } from '../konoha/ground.js';
import { carveHokageRock } from '../konoha/rock.js';
import { raiseVillage } from '../konoha/village.js';
import { plantForest } from '../konoha/forest.js';

export async function buildTerrainKonoha({ stage, breathe }) {
const {
  getSceneQualityTier, scene,
} = stage;

// Phones and the ECO tier get a lighter village: half the trees, a coarser
// rock, a smaller ground sheet and no ink outlines.
const lite = getSceneQualityTier() === 'eco';

// The village is what Pain's assault flattens (features/world-effects.js).
const konohaVillage = new THREE.Group();
scene.add(konohaVillage);
// The ground, the carved rock and the forest outlive it.
const surroundings = new THREE.Group();
surroundings.name = 'Konoha surroundings';
scene.add(surroundings);

// One turn to the page after each of the heavy pieces.
paintGround(surroundings, { lite }); await breathe();
const onPlateau = carveHokageRock(surroundings, { lite }); await breathe();
raiseVillage(konohaVillage, { lite }); await breathe();
plantForest(surroundings, { village: konohaVillage, onPlateau, lite });

/* ---------- names of the village's places (shown only on close zoom) ---------- */
const konohaDetailPos = new THREE.Vector3(NarutoKonohaPlan.CENTER.x, 1.3, NarutoKonohaPlan.CENTER.z);
const konohaDetails = new THREE.Group();
konohaDetails.visible = false;
scene.add(konohaDetails);
const konohaDetailLabels = [];

function addLabel(lot, height, text){
  const el = document.createElement('div');
  el.className = 'vdetail-label';
  el.textContent = text;
  const obj = new CSS2DObject(el);
  const at = NarutoKonohaPlan.toWorld(lot.x, lot.z);
  obj.position.set(at.x, NarutoKonohaPlan.GROUND_Y + height, at.z);
  obj.visible = false;
  konohaDetails.add(obj);
  konohaDetailLabels.push(obj);
}

addLabel(NarutoKonohaPlan.landmark('ichiraku'), 2.1, '一楽 Ichiraku');
addLabel(NarutoKonohaPlan.landmark('academy'), 2.7, '忍者アカデミー Académie');
addLabel(NarutoKonohaPlan.landmark('hospital'), 2.1, '病院 Hôpital');
addLabel(NarutoKonohaPlan.landmark('training-ground'), 1.6, '修行場 Terrain d\'entraînement');

// What the parts after this one read from it.
return {
  konohaDetailLabels, konohaDetailPos, konohaDetails, konohaVillage,
};
}
