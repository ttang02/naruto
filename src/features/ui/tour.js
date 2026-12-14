/* The guided tours: each visits a list of places in turn, until the visitor takes over. */

import { TOURS } from '../../data/tours.js';

export function buildUiTour({ stage, core }) {
const { canvas } = stage;

/* ---------- guided tours — auto-visit a list of places ---------- */
let _tourKind = null, _tourIdx = -1, _tourTimer = null;
/* The button offers the tour last taken, the villages one to begin with. */
let _lastKind = 'villages';
const tourBtn = document.createElement('button');
tourBtn.id = 'tour-btn';
tourBtn.textContent = '▶ ' + TOURS.villages.label;
tourBtn.setAttribute('aria-label', TOURS.villages.ariaLabel);
tourBtn.style.cssText='position:fixed;left:60px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);letter-spacing:.02em';
document.body.appendChild(tourBtn);
function tourStep(){
  _tourIdx++;
  const tour = TOURS[_tourKind];
  if(!tour || _tourIdx >= tour.stops.length){ stopTour(); return; }
  core.selectLocation(tour.stops[_tourIdx], true);
  _tourTimer = setTimeout(tourStep, tour.dwell);
}
/* Starting one tour while the other runs switches to it. */
function startTour(kind = 'villages'){
  if(!TOURS[kind]) return;
  clearTimeout(_tourTimer);
  _tourKind = _lastKind = kind;
  _tourIdx = -1;
  tourBtn.textContent = '⏸ Stop tour';
  tourBtn.setAttribute('aria-label', TOURS[kind].ariaLabel);
  tourStep();
}
function stopTour(){
  clearTimeout(_tourTimer); _tourTimer = null; _tourIdx = -1; _tourKind = null;
  tourBtn.textContent = '▶ ' + TOURS[_lastKind].label;
  tourBtn.setAttribute('aria-label', TOURS[_lastKind].ariaLabel);
}
tourBtn.addEventListener('click', ()=>{ _tourTimer ? stopTour() : startTour(_lastKind); });
// any manual canvas interaction cancels the tour
canvas.addEventListener('pointerdown', ()=>{ if(_tourTimer) stopTour(); });

return {
  get _tourKind() { return _tourKind; },
  startTour, stopTour,
};
}
