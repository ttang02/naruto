/* Where hero assets go, and how big they are.

   A hero asset is a mesh generated from one of your images by
   scripts/hero-assets/generate.py: one unit tall, standing on its base. This
   reads assets/heroes/heroes.json and turns each entry into a placement the
   loader can apply without thinking. Pure, so Node checks it.

   An entry:
     { "id": "gate", "file": "gate.glb",
       "konoha": [0, 6.75],          village-local, from src/data/konoha-plan.js
       "world": [x, z],              or world coordinates instead
       "y": 1.2,                     optional; defaults to the ground
       "height": 3.2,                world units
       "rotationY": 0,               degrees
       "tint": "#b04a30",            optional; one flat colour in place of the
                                     generated vertex colours
       "replaces": ["Konoha landmark - Main Gate"],   procedural objects to hide
       "enabled": true }

   Anything malformed is dropped with a reason rather than half-placed. */

const ID = /^[\w-]{1,64}$/;
const FILE = /^[\w-]{1,64}\.glb$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const DEFAULT_Y = 1.2;

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function pair(value) {
  return Array.isArray(value) && value.length === 2 && value.every(finite);
}

/* Returns { placements, rejected }. `plan` is the Konoha plan, passed in so
   this module stays a leaf. */
function resolve(manifest, plan) {
  const placements = [];
  const rejected = [];
  const entries = Array.isArray(manifest?.assets) ? manifest.assets : [];
  const seen = new Set();

  for (const entry of entries) {
    const id = entry?.id;
    const reject = (reason) => rejected.push({ id: id ?? '(no id)', reason });
    if (!ID.test(id ?? '')) { reject('id must be letters, digits, - or _'); continue; }
    if (seen.has(id)) { reject('duplicate id'); continue; }
    seen.add(id);
    if (entry.enabled === false) continue;
    if (!FILE.test(entry.file ?? '')) { reject('file must be a .glb name in assets/heroes'); continue; }
    if (!finite(entry.height) || entry.height <= 0 || entry.height > 40) { reject('height must be between 0 and 40'); continue; }

    let x, z;
    if (pair(entry.konoha)) {
      if (!plan) { reject('konoha placement needs the Konoha plan'); continue; }
      ({ x, z } = plan.toWorld(entry.konoha[0], entry.konoha[1]));
    } else if (pair(entry.world)) {
      [x, z] = entry.world;
    } else {
      reject('needs "konoha": [x, z] or "world": [x, z]');
      continue;
    }
    if (entry.tint !== undefined && !COLOR.test(entry.tint)) { reject('tint must be #rrggbb'); continue; }

    placements.push({
      id,
      file: entry.file,
      position: [x, finite(entry.y) ? entry.y : (plan?.GROUND_Y ?? DEFAULT_Y), z],
      rotationY: (finite(entry.rotationY) ? entry.rotationY : 0) * Math.PI / 180,
      scale: entry.height,
      tint: entry.tint ?? null,
      replaces: Array.isArray(entry.replaces) ? entry.replaces.filter((name) => typeof name === 'string') : [],
    });
  }
  return { placements, rejected };
}

export const NarutoHeroManifest = Object.freeze({ resolve, DEFAULT_Y });
