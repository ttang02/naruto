/* The guided tour: visits every major site in turn, until the visitor takes over. */

export function buildUiTour({ stage, core }) {
const { canvas } = stage;

/* ---------- guided tour — auto-visit every major site ---------- */
const TOUR_STOPS = ['konoha','suna','iwa','kumo','kiri','wave','valley-end'];
let _tourIdx = -1, _tourTimer = null;
const tourBtn = document.createElement('button');
tourBtn.id = 'tour-btn';
tourBtn.textContent = '▶ Tour guidé';
tourBtn.setAttribute('aria-label','Tour guidé des villages');
tourBtn.style.cssText='position:fixed;left:60px;bottom:18px;z-index:65;padding:8px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);letter-spacing:.02em';
document.body.appendChild(tourBtn);
function tourStep(){
  _tourIdx++;
  if(_tourIdx >= TOUR_STOPS.length){ stopTour(); return; }
  core.selectLocation(TOUR_STOPS[_tourIdx], true);
  _tourTimer = setTimeout(tourStep, 5000);
}
function startTour(){
  _tourIdx = -1;
  tourBtn.textContent = '⏸ Stop tour';
  tourStep();
}
function stopTour(){
  clearTimeout(_tourTimer); _tourTimer = null; _tourIdx = -1;
  tourBtn.textContent = '▶ Tour guidé';
}
tourBtn.addEventListener('click', ()=>{ _tourTimer ? stopTour() : startTour(); });
// any manual canvas interaction cancels the tour
canvas.addEventListener('pointerdown', ()=>{ if(_tourTimer) stopTour(); });

return {
  get _tourTimer() { return _tourTimer; },
  startTour, stopTour,
};
}
