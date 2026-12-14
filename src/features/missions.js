import { NarutoMissionPolicy } from './mission-policy.js';

const STORAGE_KEY = 'naruto.missions.v1';
const policy = NarutoMissionPolicy;
let state = loadState();
let pendingSwitchId = null;

function loadState() {
  try {
    return policy.sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'));
  } catch {
    return policy.initialState();
  }
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
}

// The Center is built after this module is loaded, so it is told by event.
function centerStatus(message) {
  globalThis.dispatchEvent(new CustomEvent('naruto:center-status', { detail: { message } }));
}

function centerRefresh() {
  globalThis.dispatchEvent(new CustomEvent('naruto:center-refresh'));
}

function notify() {
  saveState();
  globalThis.dispatchEvent(new CustomEvent('naruto:missions-changed', { detail: { state: getState() } }));
  centerRefresh();
}

function getState() {
  return {
    activeId: state.activeId,
    completedSteps: state.completedSteps.slice(),
    completedMissions: state.completedMissions.slice(),
  };
}

function missionById(id) {
  return policy.MISSIONS.find((mission) => mission.id === id) || null;
}

function showCompletion(mission) {
  const toast = document.createElement('div');
  toast.className = 'mission-toast';
  toast.setAttribute('role', 'status');
  toast.innerHTML = `<span class="mission-toast__kicker">Mission accomplie · Rang ${mission.rank}</span><strong class="mission-toast__title">${mission.title}</strong>`;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  globalThis.setTimeout(() => {
    toast.classList.remove('is-visible');
    globalThis.setTimeout(() => toast.remove(), 240);
  }, 3200);
}

function startMission(id) {
  const mission = missionById(id);
  if (!mission) return { ok: false };
  if (state.activeId && state.activeId !== id && pendingSwitchId !== id) {
    pendingSwitchId = id;
    centerStatus('Une mission est déjà active. Appuyez encore pour la remplacer.');
    centerRefresh();
    return { ok: false, needsConfirmation: true };
  }
  state = policy.start(state, id);
  pendingSwitchId = null;
  centerStatus(`Mission acceptée : ${mission.title}`);
  notify();
  return { ok: true };
}

function advance(kind, id) {
  if (!state.activeId) return;
  const activeMission = missionById(state.activeId);
  const previous = JSON.stringify(state);
  const next = kind === 'location' ? policy.visit(state, id) : policy.trigger(state, id);
  if (JSON.stringify(next) === previous) return;
  const completed = state.activeId && next.activeId === null;
  state = next;
  pendingSwitchId = null;
  if (completed) {
    showCompletion(activeMission);
    globalThis.dispatchEvent(new CustomEvent('naruto:mission-completed', { detail: { id: activeMission.id } }));
  } else {
    centerStatus(`Étape validée : ${activeMission.title}`);
  }
  notify();
}

function renderInto(panel) {
  panel.replaceChildren();
  const list = document.createElement('div');
  list.className = 'mission-list';
  policy.MISSIONS.forEach((mission) => {
    const active = state.activeId === mission.id;
    const complete = state.completedMissions.includes(mission.id);
    const doneCount = active ? state.completedSteps.length : complete ? mission.steps.length : 0;
    const card = document.createElement('article');
    card.className = `mission-card${active ? ' is-active' : ''}${complete ? ' is-complete' : ''}`;
    card.dataset.missionId = mission.id;
    const steps = mission.steps.map((step, index) => `<div class="mission-step${index < doneCount ? ' is-done' : ''}"><span class="mission-step__mark" aria-hidden="true"></span><span>${step.label}</span></div>`).join('');
    const isPending = pendingSwitchId === mission.id;
    const buttonLabel = active ? 'Mission active' : isPending ? 'Confirmer' : complete ? 'Rejouer' : 'Accepter';
    card.innerHTML = `<div class="mission-card__head"><span class="mission-card__rank">${mission.rank}</span><span class="mission-card__copy"><strong class="mission-card__title">${mission.title}</strong><span class="mission-card__description">${mission.description}</span></span></div><div class="mission-card__steps">${steps}</div><div class="mission-card__foot"><span class="mission-card__reward">Récompense : ${mission.reward}</span><button class="mission-card__button" type="button" ${active ? 'disabled' : ''}>${buttonLabel}</button></div>`;
    card.querySelector('button').addEventListener('click', () => startMission(mission.id));
    list.appendChild(card);
  });
  panel.appendChild(list);
}

globalThis.addEventListener('naruto:location-selected', (event) => advance('location', event.detail?.id));
globalThis.addEventListener('naruto:action-triggered', (event) => advance('action', event.detail?.id));
export const narutoMissions = Object.freeze({ getState, startMission, renderInto });
