/* Puts the beasts sculpted in Blender in place of the ones drawn in code
   (docs/betes-blender.md).

   Runs after the world is built and never holds it back. The beast keeps its
   group, so everything that follows it (clicks, seal, halo, bobbing) goes on
   working; only what the group holds is swapped, and only once the new model
   has loaded and been checked. Any failure leaves the drawn beast as it was. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { NarutoBeastManifest } from '../data/beast-manifest.js';
import { INK, ramp } from './bijuu-models.js';

const FOLDER = new URL('../../assets/beasts/', import.meta.url);
const INK_WIDTH = 0.014;
const TAIL = /^Queue_(\d+)$/;
const GLOW = /^Lueur/;

function versioned(name, version) {
  const url = new URL(name, FOLDER);
  if (version) url.searchParams.set('v', version);
  return url.href;
}

function toon(source, glowing) {
  const vertexColors = Boolean(source.vertexColors);
  const glow = GLOW.test(source.name);
  const material = new THREE.MeshToonMaterial({
    color: source.color,
    gradientMap: ramp(),
    vertexColors,
    // Painted surfaces cannot glow in their own colour, so they are lifted instead.
    emissive: vertexColors ? 0x000000 : source.color,
    emissiveIntensity: glow ? 0.6 : 0.12,
  });
  if (vertexColors) material.color.multiplyScalar(1.12);
  if (glow) glowing.push(material);
  return material;
}

/* The shape pushed outwards, for the ink line. A .glb splits its vertices where
   colours or normals change; those copies must move together or the line tears,
   so each point follows the average of the normals met there. */
function inkShell(geometry, width) {
  const from = geometry.attributes.position, normal = geometry.attributes.normal;
  const sums = new Map(), keys = [];
  for (let i = 0; i < from.count; i++) {
    const key = `${Math.round(from.getX(i) * 1e4)},${Math.round(from.getY(i) * 1e4)},${Math.round(from.getZ(i) * 1e4)}`;
    keys.push(key);
    if (!sums.has(key)) sums.set(key, new THREE.Vector3());
    const sum = sums.get(key);
    sum.x += normal.getX(i); sum.y += normal.getY(i); sum.z += normal.getZ(i);
  }
  for (const sum of sums.values()) sum.normalize();
  const points = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i++) {
    const n = sums.get(keys[i]);
    points.set([from.getX(i) + n.x * width, from.getY(i) + n.y * width, from.getZ(i) + n.z * width], i * 3);
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.BufferAttribute(points, 3));
  shell.setIndex(geometry.index);
  return shell;
}

/* Turns a loaded scene into what the render loop expects of a beast: its parts,
   the tails it swings and the materials it pulses. */
function dress(root, expectedTails) {
  const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide, toneMapped: false });
  const materials = new Map(), glowing = [], meshes = [];
  root.traverse((child) => { if (child.isMesh) meshes.push(child); });
  if (!meshes.length) throw new Error('the file holds no mesh');
  for (const mesh of meshes) {
    if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals();
    if (!materials.has(mesh.material)) materials.set(mesh.material, toon(mesh.material, glowing));
    // The body and the tails are painted on their vertices; eyes, claws and
    // whiskers are not, and are too thin to carry a line of their own.
    const outlined = Boolean(mesh.material.vertexColors);
    mesh.material = materials.get(mesh.material);
    mesh.castShadow = true;
    if (outlined) mesh.add(new THREE.Mesh(inkShell(mesh.geometry, INK_WIDTH), ink));
  }
  const tails = root.children
    .filter((child) => TAIL.test(child.name))
    .sort((a, b) => TAIL.exec(a.name)[1] - TAIL.exec(b.name)[1])
    .map((mesh) => ({ mesh, ry: mesh.rotation.y, rz: mesh.rotation.z }));
  if (tails.length !== expectedTails) throw new Error(`${expectedTails} objects named Queue_1 to Queue_${expectedTails} expected, ${tails.length} found`);
  return { parts: [...root.children], tails, mats: glowing };
}

function swap(beast, { parts, tails, mats }) {
  beast.m.traverse((child) => { if (child.isMesh) child.geometry.dispose(); });
  beast.m.clear();
  beast.m.add(...parts);
  beast.tails = beast.m.userData.tails = tails;
  beast.mats = beast.m.userData.mats = mats;
}

export async function loadBeastAssets(beasts, { renderer, version } = {}) {
  let manifest;
  try {
    const response = await fetch(versioned('beasts.json', version));
    if (!response.ok) return;
    manifest = await response.json();
  } catch (_) {
    return;
  }
  const preview = NarutoBeastManifest.wantsPreview(globalThis.location.search);
  const { models, rejected } = NarutoBeastManifest.resolve(manifest, { preview });
  for (const { tails, reason } of rejected) console.warn(`beast ${tails}: ${reason}`);

  const loader = new GLTFLoader();
  const placed = [];
  await Promise.all(models.map(async ({ tails, file }) => {
    try {
      const gltf = await loader.loadAsync(versioned(file, version));
      swap(beasts.find((beast) => beast.no === tails), dress(gltf.scene, tails));
      placed.push(tails);
    } catch (error) {
      console.warn(`beast ${tails}: ${error.message}; the drawn one stays`);
    }
  }));
  if (placed.length && renderer?.shadowMap) renderer.shadowMap.needsUpdate = true;
  globalThis.NarutoBeastAssets = Object.freeze({ placed, rejected });
}
