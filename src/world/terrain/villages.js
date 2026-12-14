/* The four other hidden villages: Suna, Iwa, Kumo and Kiri, each drawn by its
   own file in ../villages/. `breathe` is called between two of them. */
import * as THREE from 'three';
import { raiseSuna } from '../villages/suna.js';
import { raiseIwa } from '../villages/iwa.js';
import { raiseKumo } from '../villages/kumo.js';
import { raiseKiri } from '../villages/kiri.js';

export async function buildTerrainVillages({ stage, breathe }) {
const {
  getSceneQualityTier, scene,
} = stage;
const lite = getSceneQualityTier() === 'eco';

const sunaVillage = new THREE.Group();
const iwaVillage = new THREE.Group();
const kumoVillage = new THREE.Group();
const kiriVillage = new THREE.Group();
scene.add(sunaVillage, iwaVillage, kumoVillage, kiriVillage);

raiseSuna(sunaVillage, { lite }); await breathe();
raiseIwa(iwaVillage, { lite }); await breathe();
raiseKumo(kumoVillage, { lite }); await breathe();
raiseKiri(kiriVillage, { lite });

// What the parts after this one read from it.
return {
  iwaVillage, kiriVillage, kumoVillage, sunaVillage,
};
}
