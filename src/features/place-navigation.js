/* Moving between places with the arrow keys.

   A reader without a mouse could open any place from the palette, but could
   not walk the map: each place had to be searched for by name. The arrow keys
   now go to the nearest place in the direction pressed, as the map looks on
   screen, so "right" is the right of the picture however the camera is turned.

   This file only chooses the place. Which way is right on screen, and what
   opening a place does, belong to the scene. */

// A place counts as "in that direction" within 60 degrees of it. Wider and
// "right" starts picking places that are mostly above or below.
const COS_LIMIT = Math.cos(Math.PI / 3);

/* The nearest place in a direction, tilted a little against the ones that lie
   off to the side: a place straight ahead at 12 beats one at 10 but 55 degrees
   away. `dir` is a unit vector on the same plane as the places. Returns null
   when nothing lies that way, which is the end of the map, not an error. */
function neighbour({ places, from, dir, exclude }) {
  let best = null;
  let bestScore = Infinity;
  for (const place of places) {
    if (place.id === exclude) continue;
    const dx = place.x - from.x, dz = place.z - from.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-3) continue;
    const cos = (dx * dir.x + dz * dir.z) / distance;
    if (cos < COS_LIMIT) continue;
    const score = distance * (1 + 2 * (1 - cos));
    if (score < bestScore) { bestScore = score; best = place.id; }
  }
  return best;
}

/* The four arrows as directions on the ground, given where the camera looks.
   `forward` is the ground direction up the screen. */
function arrowDirection(key, forward) {
  const length = Math.hypot(forward.x, forward.z);
  // Looking straight down there is no "up the screen": fall back to north,
  // which is -z on the map.
  const f = length > 1e-3 ? { x: forward.x / length, z: forward.z / length } : { x: 0, z: -1 };
  switch (key) {
    case 'ArrowUp': return f;
    case 'ArrowDown': return { x: -f.x, z: -f.z };
    case 'ArrowRight': return { x: -f.z, z: f.x };
    case 'ArrowLeft': return { x: f.z, z: -f.x };
    default: return null;
  }
}

export const NarutoPlaceNavigation = Object.freeze({ neighbour, arrowDirection, COS_LIMIT });
