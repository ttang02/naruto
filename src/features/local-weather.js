/* The weather of a few small countries, and when it is there to be seen.

   The map keeps its sky calm: seen whole, nothing falls or drifts, and that is
   by design. The weather of a place belongs to the place, so it appears only
   when the camera has come to it, and fades in and out with the distance, which
   leaves the overview and its cost exactly as they were. This file decides
   where it is and how strong it is; the scene draws it. */

// `radius` is the size of the place on the map; the weather reaches about
// twice as far and thins out towards its edge.
const SITES = [
  { id: 'snow-country', kind: 'snow', radius: 14 },
  { id: 'earth-boruto', kind: 'mist', radius: 12 },
  { id: 'taki', kind: 'mist', radius: 9 },
];

// Seen from farther than this the camera is looking at the world, not a place.
const NEAR_CAMERA = 90;
const FAR_CAMERA = 150;

const clamp01 = (value) => Math.min(1, Math.max(0, value));

/* How present the weather of a site is, from 0 (not at all) to 1 (in full).
   `gap` is how far the view's centre lies from the site, on the ground;
   `cameraDistance` is how far the camera stands from that centre. Both fall
   short of the full effect smoothly, so nothing pops in. */
function levelAt({ gap, radius, cameraDistance }) {
  if (![gap, radius, cameraDistance].every(Number.isFinite) || radius <= 0) return 0;
  const near = clamp01((radius * 3.4 - gap) / (radius * 1.8));
  const close = clamp01((FAR_CAMERA - cameraDistance) / (FAR_CAMERA - NEAR_CAMERA));
  return near * close;
}

export const NarutoLocalWeather = Object.freeze({ SITES, levelAt, NEAR_CAMERA, FAR_CAMERA });
