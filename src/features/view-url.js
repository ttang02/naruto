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
  return state;
}

/* Renders the view back into a query string, keeping any parameter the atlas
   does not own (`nobatch`, campaign tags) and a stable key order so the URL
   does not churn between two equivalent states. */
function formatViewState(state = {}, search = '') {
  const params = new URLSearchParams(search);
  for (const key of ['phase', 'loc', 'center']) params.delete(key);

  if (PHASES.includes(state.phase)) params.set('phase', state.phase);
  if (state.loc && ID.test(state.loc)) params.set('loc', state.loc);
  if (state.center) params.set('center', CENTER_VIEWS.includes(state.center) ? state.center : 'explorer');

  const rendered = params.toString();
  return rendered ? `?${rendered}` : '';
}

const initial = parseViewState(
  typeof globalThis.location !== 'undefined' ? globalThis.location.search : '',
  typeof globalThis.location !== 'undefined' ? globalThis.location.hash : '',
);

const current = { ...initial };

function writeUrl() {
  if (typeof globalThis.history === 'undefined' || typeof globalThis.location === 'undefined') return;
  const query = formatViewState(current, globalThis.location.search);
  try {
    globalThis.history.replaceState(null, '', globalThis.location.pathname + query);
  } catch (_) { /* a sandboxed frame can refuse; the atlas keeps working */ }
}

/* The link to hand someone else: absolute, and describing what is on screen
   right now rather than what the page was opened with. */
function shareableLink() {
  if (typeof globalThis.location === 'undefined') return '';
  return globalThis.location.origin + globalThis.location.pathname + formatViewState(current, globalThis.location.search);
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
  PHASES, CENTER_VIEWS, parseViewState, formatViewState, shareableLink,
  initial: () => ({ ...initial }),
  current: () => ({ ...current }),
});

// Still read by the classic chunks; removed with the loader (docs/modules-es.md).
globalThis.NarutoViewURL = NarutoViewURL;
