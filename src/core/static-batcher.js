/* Static geometry batcher.

   The world is authored as thousands of small meshes — every wall panel, roof
   tile, crate and rock is its own `THREE.Mesh`. That reads well in the source
   and costs one draw call each: the atlas opens at roughly three thousand.
   Nothing in a village moves, so meshes that share a material can be welded
   into a single buffer once the world is built.

   The planning half is pure data so Node can test it without a WebGL context;
   `batchScene` is the part that touches THREE. */
(function registerStaticBatcher(global) {
  'use strict';

  // Roots rebuilt at runtime: welding them would be undone on the next route.
  const DEFAULT_SKIP = new Set([
    'Atlas painterly river network', 'Atlas trade road network',
  ]);

  /* A mesh may join a batch only if nothing else can be holding on to it and
     nothing about its draw depends on being a separate object.

     A name normally disqualifies a mesh, because a name is how other code finds
     one. Some layers name every piece as documentation and never look one up;
     those declare `namesAreDecorative` on their root and pass `allowNamed`. */
  function isBatchable(mesh, allowNamed = false) {
    if (!mesh || !mesh.isMesh) return false;
    if (mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.isBatchedMesh) return false;
    if (mesh.children.length) return false;
    if (!mesh.visible) return false;
    if (mesh.name && !allowNamed) return false;
    if (mesh.userData && Object.keys(mesh.userData).length) return false;
    const material = mesh.material;
    if (!material || Array.isArray(material)) return false;
    // Transparent draws are sorted per object; welding them would freeze the
    // order and show through walls.
    if (material.transparent || material.depthWrite === false) return false;
    const geometry = mesh.geometry;
    if (!geometry || !geometry.attributes || !geometry.attributes.position) return false;
    if (geometry.morphAttributes && Object.keys(geometry.morphAttributes).length) return false;
    return true;
  }

  /* Two meshes can share a buffer only when every piece of draw state matches,
     the material included — merged geometry keeps one material for the lot. */
  function batchKey(descriptor) {
    return [
      descriptor.material,
      descriptor.attributes.slice().sort().join(','),
      descriptor.indexed ? 'i' : 'n',
      descriptor.castShadow ? 'c' : '-',
      descriptor.receiveShadow ? 'r' : '-',
      descriptor.renderOrder || 0,
      descriptor.frustumCulled === false ? 'u' : 'f',
    ].join('|');
  }

  /* Groups descriptors by draw state. Singletons are dropped: merging one mesh
     saves nothing and only loses its individual frustum culling. */
  function planBatches(descriptors, minimum = 2) {
    const groups = new Map();
    for (const descriptor of descriptors) {
      if (!descriptor) continue;
      const key = batchKey(descriptor);
      const bucket = groups.get(key);
      if (bucket) bucket.push(descriptor.id);
      else groups.set(key, [descriptor.id]);
    }
    const batches = [];
    for (const [key, ids] of groups) {
      if (ids.length >= minimum) batches.push({ key, ids });
    }
    return batches;
  }

  function describe(mesh, id) {
    return {
      id,
      material: mesh.material.uuid,
      attributes: Object.keys(mesh.geometry.attributes),
      indexed: Boolean(mesh.geometry.index),
      castShadow: mesh.castShadow,
      receiveShadow: mesh.receiveShadow,
      renderOrder: mesh.renderOrder,
      frustumCulled: mesh.frustumCulled,
    };
  }

  /* Geometry instances are shared: the ink outlines reuse their source mesh's
     buffers, and the village builders hand the same box to dozens of walls.
     Counting every reference in the scene first means a welded mesh only
     disposes buffers that nothing else still draws. */
  function countGeometryUse(scene) {
    const usage = new Map();
    scene.traverse((object) => {
      const geometry = object.geometry;
      if (!geometry || !geometry.uuid) return;
      usage.set(geometry.uuid, (usage.get(geometry.uuid) || 0) + 1);
    });
    return usage;
  }

  function releaseGeometry(geometry, usage) {
    if (!geometry) return;
    if (!usage) return;
    const left = (usage.get(geometry.uuid) || 1) - 1;
    usage.set(geometry.uuid, left);
    if (left <= 0) geometry.dispose();
  }

  /* Objects a module still addresses by reference — the actor rigs hold their
     limbs in `userData` so the walk cycle can rotate them, and the truth-seeking
     orbs are parked there as a list for the same reason. Welding one would
     silently freeze the animation — or drop it entirely, since code that walks
     `children[i]` would then find one merged mesh where six orbs used to be —
     so they are collected up front, along with everything under them. */
  function collectPreserved(scene) {
    const preserved = new Set();
    const keep = (value) => {
      if (!value) return;
      if (value.isObject3D) value.traverse((child) => preserved.add(child));
      else if (Array.isArray(value)) value.forEach(keep);
    };
    scene.traverse((object) => {
      if (object.userData) Object.values(object.userData).forEach(keep);
    });
    return preserved;
  }

  /* Welds the meshes that sit directly under one parent. Batching per parent
     rather than per subtree keeps the hierarchy intact, which matters because
     the camera LOD hides whole sub-groups: flattening them into the root would
     make those groups impossible to hide. */
  function batchParent(parent, three, mergeGeometries, minimum, usage, preserved, allowNamed) {
    const candidates = parent.children.filter(
      (child) => isBatchable(child, allowNamed) && !(preserved && preserved.has(child)),
    );
    if (candidates.length < minimum) return { merged: 0, removed: 0 };

    const batches = planBatches(candidates.map(describe), minimum);
    if (!batches.length) return { merged: 0, removed: 0 };

    parent.updateWorldMatrix(true, true);
    const toParentSpace = new three.Matrix4().copy(parent.matrixWorld).invert();
    const local = new three.Matrix4();
    let merged = 0;
    let removed = 0;

    for (const batch of batches) {
      const meshes = batch.ids.map((id) => candidates[id]);
      const geometries = meshes.map((mesh) => {
        const geometry = mesh.geometry.clone();
        local.copy(toParentSpace).multiply(mesh.matrixWorld);
        geometry.applyMatrix4(local);
        return geometry;
      });
      const combined = mergeGeometries(geometries, false);
      geometries.forEach((geometry) => geometry.dispose());
      if (!combined) continue;

      const reference = meshes[0];
      const batchedMesh = new three.Mesh(combined, reference.material);
      batchedMesh.castShadow = reference.castShadow;
      batchedMesh.receiveShadow = reference.receiveShadow;
      batchedMesh.renderOrder = reference.renderOrder;
      batchedMesh.frustumCulled = reference.frustumCulled;
      batchedMesh.name = `Batched ${meshes.length}x ${reference.material.name || reference.material.type}`;
      batchedMesh.userData.staticBatch = meshes.length;
      parent.add(batchedMesh);

      for (const mesh of meshes) {
        mesh.removeFromParent();
        releaseGeometry(mesh.geometry, usage);
        removed += 1;
      }
      merged += 1;
    }
    return { merged, removed };
  }

  /* Sweeps every group in the scene. A root is left alone when it is hidden
     (nothing to save) or named in the skip list; inside a root, each group is
     welded on its own so nothing moves between parents. */
  function batchScene(scene, options = {}) {
    const three = options.THREE || global.THREE;
    const utils = options.BufferGeometryUtils || global.BufferGeometryUtils;
    const mergeGeometries = utils && (utils.mergeGeometries || utils.mergeBufferGeometries);
    if (!scene || !three || !mergeGeometries) return { roots: 0, merged: 0, removed: 0 };

    const skip = options.skip instanceof Set ? options.skip : DEFAULT_SKIP;
    const minimum = options.minimum || 2;
    const totals = { roots: 0, merged: 0, removed: 0 };
    const traversable = typeof scene.traverse === 'function';
    const usage = traversable ? countGeometryUse(scene) : null;
    const preserved = traversable ? collectPreserved(scene) : null;

    for (const root of scene.children.slice()) {
      if (!root.isObject3D || root.isMesh || root.isLine || root.isPoints) continue;
      if (skip.has(root.name)) continue;
      // A hidden root is not skipped: the actors and the tailed beasts start
      // hidden and are shown later, and they are the ones worth welding.
      // A hidden *mesh* is still skipped — see isBatchable.

      const parents = [];
      root.traverse((object) => {
        if (object.children.length && !object.isMesh) parents.push(object);
      });

      // A layer that names its pieces for documentation only says so here.
      const allowNamed = Boolean(root.userData && root.userData.namesAreDecorative);

      let rootMerged = 0;
      for (const parent of parents) {
        const result = batchParent(parent, three, mergeGeometries, minimum, usage, preserved, allowNamed);
        rootMerged += result.merged;
        totals.merged += result.merged;
        totals.removed += result.removed;
      }
      if (rootMerged) totals.roots += 1;
    }
    return totals;
  }

  global.NarutoStaticBatcher = Object.freeze({
    DEFAULT_SKIP, isBatchable, batchKey, planBatches, countGeometryUse, collectPreserved, batchScene,
  });

  // ?nobatch renders the world as authored, one mesh per draw — the reference
  // image when a batch is suspected of changing what the atlas looks like.
  const disabled = typeof global.location !== 'undefined'
    && new URLSearchParams(global.location.search).has('nobatch');

  if (!disabled && typeof scene !== 'undefined' && global.THREE && global.BufferGeometryUtils) {
    const result = batchScene(scene);
    global.NarutoStaticBatchReport = Object.freeze(result);
  }
})(globalThis);
