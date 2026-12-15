import { NarutoJournalPolicy } from './journal-policy.js';
import { narutoMissions } from './missions.js';
import { LOCATIONS } from '../data/world.js';

export function buildShinobiCenter({ stage, ui, shinobiActions }) {
  const {
    controls,
  } = stage;
  const {
    actionRegistry,
  } = shinobiActions;
  const {
    listDiscoveries, selectLocation,
  } = ui;
  const global = window;
  const center = document.getElementById('shinobi-center');
  const trigger = document.getElementById('shinobi-center-trigger');
  const closeButton = document.getElementById('shinobi-center-close');
  const scrim = document.getElementById('shinobi-center-scrim');
  const status = document.getElementById('shinobi-center-status');
  const tabs = Array.from(document.querySelectorAll('[data-center-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-center-panel]'));
  const centerParams = new URLSearchParams(global.location.search);
  const iconPaths = {
    route: '<path d="M5 18c2.5-7 5-7 7-3s4 3 7-8M6 7h.01M18 18h.01"/>',
    map: '<path d="m4 6 5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>',
    target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',
    camera: '<path d="M4 8h4l1.5-2h5L16 8h4v10H4z"/><circle cx="12" cy="13" r="3"/>',
    record: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>',
    download: '<path d="M12 4v10m-4-4 4 4 4-4M5 19h14"/>',
    eye: '<path d="M3 12s3.5-5 9-5 9 5 9 5-3.5 5-9 5-9-5-9-5z"/><circle cx="12" cy="12" r="2"/>',
    sound: '<path d="M4 10h4l4-4v12l-4-4H4zM16 9a4 4 0 0 1 0 6"/>',
    sun: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
    spark: '<path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5z"/>',
    book: '<path d="M4 5h6a2 2 0 0 1 2 2v12a3 3 0 0 0-3-3H4zM20 5h-6a2 2 0 0 0-2 2v12a3 3 0 0 1 3-3h5z"/>',
  };
  let previousFocus = null;
  let previousControlsEnabled = true;
  let activeView = 'explorer';

  if (!center || !trigger || !closeButton || !scrim) return;

  function getRegistry() {
    return actionRegistry || null;
  }

  function setStatus(message) {
    if (status) status.textContent = message || '';
  }

  // The address bar mirrors the open view so a link can restore it.
  function announceView() {
    const open = center.classList.contains('is-open');
    global.dispatchEvent(new CustomEvent('naruto:center-view', {
      detail: { view: open ? activeView : null },
    }));
  }

  function iconMarkup(name) {
    const body = iconPaths[name] || iconPaths.spark;
    return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
  }

  function selectView(view) {
    const known = panels.some((panel) => panel.dataset.centerPanel === view);
    activeView = known ? view : 'explorer';
    tabs.forEach((tab) => {
      const selected = tab.dataset.centerTab === activeView;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.centerPanel !== activeView;
    });
    announceView();
    renderShinobiCenter();
  }

  function actionState(action) {
    try {
      const label = typeof action.stateLabel === 'function' ? action.stateLabel() : '';
      if (label) return label;
      return typeof action.isActive === 'function' && action.isActive() ? 'ACTIF' : '';
    } catch { return ''; }
  }

  function renderActionGroup(panel, group) {
    const registry = getRegistry();
    const actions = registry ? registry.list(group) : [];
    panel.replaceChildren();
    if (!actions.length) {
      const empty = document.createElement('p');
      empty.className = 'shinobi-center__empty';
      empty.textContent = group === 'missions'
        ? 'Aucune mission active. Les ordres de mission seront disponibles ici.'
        : 'Aucune commande disponible dans cette section.';
      panel.appendChild(empty);
      return;
    }

    const list = document.createElement('div');
    list.className = 'shinobi-action-list';
    actions.forEach((action) => {
      const button = document.createElement('button');
      const active = actionState(action);
      const supported = typeof action.isSupported !== 'function' || action.isSupported();
      button.type = 'button';
      button.className = `shinobi-action${active ? ' is-active' : ''}`;
      button.dataset.actionId = action.id;
      button.disabled = !supported;
      button.innerHTML = `<span class="shinobi-action__icon">${iconMarkup(action.icon)}</span><span class="shinobi-action__copy"><span class="shinobi-action__label">${action.label}</span><span class="shinobi-action__description">${action.description}</span></span><span class="shinobi-action__state">${supported ? active : 'INDISP.'}</span>`;
      button.addEventListener('click', async () => {
        button.disabled = true;
        setStatus(`Exécution : ${action.label}`);
        const result = await registry.execute(action.id);
        setStatus(result.ok ? `${action.label} terminé.` : `${action.label} indisponible.`);
        renderShinobiCenter();
      });
      list.appendChild(button);
    });
    panel.appendChild(list);
  }

  /* The travel journal. Discoveries were already counted and stored; this is
     where the collection itself is finally readable. Selecting a place from
     here flies to it, so the view doubles as an index of the world. */
  function renderJournal(panel) {
    const policy = NarutoJournalPolicy;
    const locations = LOCATIONS;
    if (!policy || !Array.isArray(locations)) {
      renderActionGroup(panel, 'journal');
      return;
    }
    const summary = policy.summarise(locations, listDiscoveries());
    panel.replaceChildren();

    const header = document.createElement('div');
    header.className = 'journal__head';
    const goal = summary.nextRank
      ? `Encore ${summary.remainingForNextRank} lieu${summary.remainingForNextRank > 1 ? 'x' : ''} pour ${summary.nextRank.label}.`
      : 'Le monde entier est parcouru.';
    header.innerHTML = `<div class="journal__rank"><strong>${summary.rank.label}</strong><span>${summary.found} / ${summary.total} lieux</span></div>`
      + `<div class="journal__track"><span style="transform:scaleX(${summary.ratio})"></span></div>`
      + `<p class="journal__goal">${goal}</p>`;
    panel.appendChild(header);

    for (const group of summary.nations) {
      const section = document.createElement('section');
      section.className = 'journal__nation';
      section.innerHTML = `<h3>${group.nation}<span>${group.found}/${group.places.length}</span></h3>`;
      const list = document.createElement('ul');
      for (const place of group.places.filter((entry) => entry.found)) {
        const item = document.createElement('li');
        item.className = 'journal__place is-found';
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.journalPlace = place.id;
        button.textContent = place.name;
        item.appendChild(button);
        list.appendChild(item);
      }
      // Undiscovered places keep their names, but each gives a hint: its kind, where it
      // lies from Konoha and the arc that passes through it. The map is the way to find it.
      for (const place of group.places.filter((entry) => !entry.found)) {
        const item = document.createElement('li');
        item.className = 'journal__place';
        const hint = document.createElement('span');
        hint.className = 'journal__unknown';
        hint.textContent = place.hint;
        item.appendChild(hint);
        list.appendChild(item);
      }
      section.appendChild(list);
      panel.appendChild(section);
    }
  }

  function renderShinobiCenter() {
    const panel = panels.find((item) => item.dataset.centerPanel === activeView);
    if (!panel) return;
    if (activeView === 'missions' && narutoMissions.renderInto) {
      narutoMissions.renderInto(panel);
      return;
    }
    if (activeView === 'journal') {
      renderJournal(panel);
      return;
    }
    renderActionGroup(panel, activeView);
  }

  function focusableElements() {
    return Array.from(center.querySelectorAll('button:not(:disabled),[href],input:not(:disabled),select:not(:disabled),[tabindex]:not([tabindex="-1"])'))
      .filter((element) => !element.closest('[hidden]'));
  }

  function openShinobiCenter(view = activeView) {
    if (center.classList.contains('is-open')) {
      selectView(view);
      return;
    }
    previousFocus = document.activeElement;
    if (typeof controls !== 'undefined') {
      previousControlsEnabled = controls.enabled;
      controls.enabled = false;
    }
    scrim.hidden = false;
    center.setAttribute('aria-hidden', 'false');
    trigger.setAttribute('aria-expanded', 'true');
    document.body.classList.add('shinobi-center-open');
    center.classList.add('is-open');
    scrim.classList.add('is-open');
    selectView(view);
    (tabs.find((tab) => tab.dataset.centerTab === activeView) || closeButton).focus();
  }

  function closeShinobiCenter() {
    if (!center.classList.contains('is-open')) return;
    center.classList.remove('is-open');
    scrim.classList.remove('is-open');
    center.setAttribute('aria-hidden', 'true');
    trigger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('shinobi-center-open');
    announceView();
    if (typeof controls !== 'undefined') controls.enabled = previousControlsEnabled;
    window.setTimeout(() => { scrim.hidden = true; }, 170);
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  }

  function handleKeydown(event) {
    if (!center.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeShinobiCenter();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = focusableElements();
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // Delegated once: renderJournal replaces the panel's children on every open.
  const journalPanel = panels.find((panel) => panel.dataset.centerPanel === 'journal');
  journalPanel?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-journal-place]');
    if (!button || typeof selectLocation !== 'function') return;
    selectLocation(button.dataset.journalPlace, true);
    closeShinobiCenter();
  });

  trigger.addEventListener('click', () => openShinobiCenter());
  closeButton.addEventListener('click', closeShinobiCenter);
  scrim.addEventListener('click', closeShinobiCenter);
  document.addEventListener('keydown', handleKeydown);
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectView(tab.dataset.centerTab));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      tabs[(index + direction + tabs.length) % tabs.length].click();
      tabs[(index + direction + tabs.length) % tabs.length].focus();
    });
  });
  global.addEventListener('naruto:actions-changed', renderShinobiCenter);

  // ?center=missions deep-links straight into a view; a bare ?center opens
  // the Center on its default view.
  if (centerParams.has('center')) {
    openShinobiCenter(centerParams.get('center') || activeView);
  } else {
    selectView(activeView);
  }

  // What the builders before this one, and the missions, ask of the Center.
  global.addEventListener('naruto:center-open', (event) => openShinobiCenter(event.detail?.view));
  global.addEventListener('naruto:center-close', closeShinobiCenter);
  global.addEventListener('naruto:center-status', (event) => setStatus(event.detail?.message));
  global.addEventListener('naruto:center-refresh', renderShinobiCenter);
}
