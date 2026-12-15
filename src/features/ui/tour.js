/* The guided tours: each visits a list of places in turn, until the visitor takes over. */

import { TOURS } from '../../data/tours.js';

export function buildUiTour({ stage, core }) {
const { canvas } = stage;

/* ---------- guided tours — auto-visit a list of places ---------- */
let _tourKind = null, _tourIdx = -1, _tourTimer = null;
/* The button offers the tour last taken, the villages one to begin with. */
let _lastKind = 'villages', _paused = false;
const tourBtn = document.createElement('button');
tourBtn.id = 'tour-btn';
tourBtn.textContent = '▶ ' + TOURS.villages.label;
tourBtn.setAttribute('aria-label', TOURS.villages.ariaLabel);
tourBtn.style.cssText='position:fixed;left:60px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);letter-spacing:.02em';
document.body.appendChild(tourBtn);

/* What a visitor sees while a tour runs: where it is, and how to hold or end it.
   The button above stays out of the plain map view, so this is the visible one. */
const hud = document.createElement('div');
hud.id = 'tour-hud';
hud.hidden = true;
hud.setAttribute('role', 'group');
hud.setAttribute('aria-label', 'Visite guidée');
hud.innerHTML = '<span class="tour-hud__name"></span><span class="tour-hud__count" aria-live="polite"></span>'
  + '<button type="button" class="tour-hud__pause"></button>'
  + '<button type="button" class="tour-hud__stop" aria-label="Arrêter la visite" title="Arrêter la visite">✕</button>';
document.body.appendChild(hud);
const hudName = hud.querySelector('.tour-hud__name'), hudCount = hud.querySelector('.tour-hud__count');
const hudPause = hud.querySelector('.tour-hud__pause'), hudStop = hud.querySelector('.tour-hud__stop');
function renderHud(){
  const tour = TOURS[_tourKind];
  hud.hidden = !tour;
  if(!tour) return;
  hudName.textContent = tour.label;
  hudCount.textContent = `${Math.max(1, _tourIdx + 1)}/${tour.stops.length}`;
  hudPause.textContent = _paused ? '▶' : '⏸';
  hudPause.setAttribute('aria-label', _paused ? 'Reprendre la visite' : 'Mettre la visite en pause');
  hudPause.title = hudPause.getAttribute('aria-label');
}
function tourStep(){
  _tourIdx++;
  const tour = TOURS[_tourKind];
  if(!tour || _tourIdx >= tour.stops.length){ stopTour(); return; }
  // A tour is a walk past the places, not a way to find them: it leaves the notebook alone.
  core.selectLocation(tour.stops[_tourIdx], true, { discover: false });
  renderHud();
  _tourTimer = setTimeout(tourStep, tour.dwell);
}
/* Starting one tour while the other runs switches to it. */
function startTour(kind = 'villages'){
  if(!TOURS[kind]) return;
  clearTimeout(_tourTimer);
  _tourKind = _lastKind = kind;
  _tourIdx = -1;
  _paused = false;
  tourBtn.textContent = '⏸ Stop tour';
  tourBtn.setAttribute('aria-label', TOURS[kind].ariaLabel);
  tourStep();
}
function stopTour(){
  clearTimeout(_tourTimer); _tourTimer = null; _tourIdx = -1; _tourKind = null; _paused = false;
  renderHud();
  tourBtn.textContent = '▶ ' + TOURS[_lastKind].label;
  tourBtn.setAttribute('aria-label', TOURS[_lastKind].ariaLabel);
}
/* Held, a tour waits where it is: resuming moves on to the next place. */
function pauseTour(){
  if(!_tourKind || _paused) return;
  clearTimeout(_tourTimer); _tourTimer = null; _paused = true;
  renderHud();
}
function resumeTour(){
  if(!_tourKind || !_paused) return;
  _paused = false;
  tourStep();
}
function toggleTourPause(){ _paused ? resumeTour() : pauseTour(); }
tourBtn.addEventListener('click', ()=>{ _tourKind ? stopTour() : startTour(_lastKind); });
hudPause.addEventListener('click', toggleTourPause);
hudStop.addEventListener('click', stopTour);
// A drag of the map ends a tour that is running; a held one lets the visitor look around.
canvas.addEventListener('pointerdown', ()=>{ if(_tourKind && !_paused) stopTour(); });

// The Center holds and resumes a tour by announcement, as it closes by announcement.
window.addEventListener('naruto:tour-pause', toggleTourPause);
// Stepping to a place by hand holds a running tour, where a click on the map would stop it.
window.addEventListener('naruto:place-step', ()=>{ if(_tourKind && !_paused) toggleTourPause(); });

/* Which tour runs (null when none), whether it is held, and how far it has come. */
function tourState(){
  return {
    kind: _tourKind, paused: _paused,
    at: Math.max(1, _tourIdx + 1), total: _tourKind ? TOURS[_tourKind].stops.length : 0,
  };
}

return {
  startTour, stopTour, tourState,
};
}
