/* The address bar as the shareable state of the atlas.

   Selecting a place wrote `#loc=<id>` and nothing else, so a link never
   carried the phase or an open Shinobi Center view: sending someone "look at
   this" meant telling them which buttons to press. The whole view now lives in
   the query string — `?phase=p2&loc=konoha&center=missions` — and a link
   restores exactly what the sender was looking at.

   Reading and writing the state is pure string work, kept separate so Node can
   test it without a document. */

const PHASES = ['p1', 'p2', 'p3', 'all'];
const CENTER_VIEWS = ['explorer', 'missions', 'scenes', 'create', 'world', 'journal'];
const ID = /^[\w-]{1,64}$/;

/* The camera of a shared link: where it looks (x, y, z), then how it sits
   around that point — the compass angle, the height angle in degrees, and the
   distance. The height angle keeps the range `flyTo` accepts, so a link edited
   by hand cannot put the camera under the ground or straight overhead. */
const CAM_LIMITS = { el: [4.6, 88.2], d: [10, 300], span: 4000 };

function parseCamera(text) {
  const parts = String(text ?? '').split(',');
  if (parts.length !== 6) return null;
  const [x, y, z, az, el, d] = parts.map((part) => (part.trim() === '' ? NaN : Number(part)));
  const numbers = [x, y, z, az, el, d];
  if (!numbers.every(Number.isFinite)) return null;
  if ([x, y, z].some((value) => Math.abs(value) > CAM_LIMITS.span)) return null;
  const clamp = (value, [low, high]) => Math.min(high, Math.max(low, value));
  return {
    x, y, z,
    az: ((((az + 180) % 360) + 360) % 360) - 180,
    el: clamp(el, CAM_LIMITS.el),
    d: clamp(d, CAM_LIMITS.d),
  };
}

/* One decimal is a tenth of a unit on a map hundreds wide; whole degrees are
   finer than a hand can set an orbit. */
function formatCamera(cam) {
  const one = (value) => String(Math.round(value * 10) / 10);
  return [cam.x, cam.y, cam.z].map(one).concat(String(Math.round(cam.az)), String(Math.round(cam.el)), one(cam.d)).join(',');
}

/* Turns a camera position and the point it looks at into that description. */
function sampleCamera(position, target) {
  const dx = position.x - target.x;
  const dy = position.y - target.y;
  const dz = position.z - target.z;
  const d = Math.hypot(dx, dy, dz);
  if (!(d > 0)) return null;
  return {
    x: target.x, y: target.y, z: target.z,
    az: Math.atan2(dx, dz) * 180 / Math.PI,
    el: Math.asin(Math.min(1, Math.max(-1, dy / d))) * 180 / Math.PI,
    d,
  };
}

/* Reads the view out of a URL. `hash` keeps the older `#loc=` links working;
   the query wins when both name a place. An unknown value is dropped rather
   than trusted — this is user-supplied text. */
function parseViewState(search = '', hash = '') {
  const params = new URLSearchParams(search);
  const state = {};

  const phase = params.get('phase');
  if (PHASES.includes(phase)) state.phase = phase;

  const loc = params.get('loc') || (String(hash).match(/loc=([\w-]+)/) || [])[1];
  if (loc && ID.test(loc)) state.loc = loc;

  if (params.has('center')) {
    const view = params.get('center');
    state.center = CENTER_VIEWS.includes(view) ? view : 'explorer';
  }

  // An angle only means something around a place, and only a link made by the
  // share button carries one.
  if (state.loc) {
    const cam = parseCamera(params.get('cam'));
    if (cam) state.cam = cam;
  }
  return state;
}

/* Renders the view back into a query string, keeping any parameter the atlas
   does not own (`nobatch`, campaign tags) and a stable key order so the URL
   does not churn between two equivalent states. */
function formatViewState(state = {}, search = '') {
  const params = new URLSearchParams(search);
  for (const key of ['phase', 'loc', 'center', 'cam']) params.delete(key);

  if (PHASES.includes(state.phase)) params.set('phase', state.phase);
  if (state.loc && ID.test(state.loc)) params.set('loc', state.loc);
  if (state.center) params.set('center', CENTER_VIEWS.includes(state.center) ? state.center : 'explorer');
  if (state.loc && ID.test(state.loc) && state.cam) {
    const cam = parseCamera(formatCamera(state.cam));
    if (cam) params.set('cam', formatCamera(cam));
  }

  // A comma is legal in a query; keeping it readable makes the link shorter.
  const rendered = params.toString().replace(/(^|&)(cam=[^&]*)/, (_, lead, pair) => lead + pair.replace(/%2C/gi, ','));
  return rendered ? `?${rendered}` : '';
}

const initial = parseViewState(
  typeof globalThis.location !== 'undefined' ? globalThis.location.search : '',
  typeof globalThis.location !== 'undefined' ? globalThis.location.hash : '',
);

// The address bar follows the phase, the place and the Center view; the camera
// is only ever written into a link made on purpose, never into the live bar.
const current = { ...initial };
delete current.cam;

function writeUrl() {
  if (typeof globalThis.history === 'undefined' || typeof globalThis.location === 'undefined') return;
  const query = formatViewState(current, globalThis.location.search);
  try {
    globalThis.history.replaceState(null, '', globalThis.location.pathname + query);
  } catch (_) { /* a sandboxed frame can refuse; the atlas keeps working */ }
}

/* The link to hand someone else: absolute, and describing what is on screen
   right now rather than what the page was opened with. */
function shareableLink(extra = {}) {
  if (typeof globalThis.location === 'undefined') return '';
  return globalThis.location.origin + globalThis.location.pathname
    + formatViewState({ ...current, ...extra }, globalThis.location.search);
}

if (typeof globalThis.addEventListener === 'function') {
  globalThis.addEventListener('naruto:phase-selected', (event) => {
    current.phase = event.detail?.phase;
    writeUrl();
  });
  globalThis.addEventListener('naruto:location-selected', (event) => {
    current.loc = event.detail?.id;
    writeUrl();
  });
  globalThis.addEventListener('naruto:center-view', (event) => {
    const view = event.detail?.view;
    if (view) current.center = view;
    else delete current.center;
    writeUrl();
  });
}

export const NarutoViewURL = Object.freeze({
  PHASES, CENTER_VIEWS, parseViewState, formatViewState, shareableLink, sampleCamera,
  initial: () => ({ ...initial }),
  current: () => ({ ...current }),
});
