/* ============================================================
   Tour guidé d'onboarding — spotlight + bulles, 6 étapes.
   Se déclenche automatiquement au tout premier lancement
   (flag localStorage 'naruto.tour.done'), et peut être relancé
   depuis le dock (bouton #tour-guide-btn, groupe "Réglages").
   Chargé en dernier : dock.js a déjà fini de tourner, donc
   #dock / #dock-handle / .dock__group existent déjà.
   ============================================================ */
(function(){
  const DONE_KEY = 'naruto.tour.done';
  const MARGIN = 12;
  const GAP = 14;

  function safeGet(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } }
  function safeSet(k, v){ try{ localStorage.setItem(k, v); }catch(_){} }
  function wait(ms){ return new Promise(resolve => setTimeout(resolve, ms)); }

  function findScenesGroup(){
    const groups = document.querySelectorAll('.dock__group');
    for(const g of groups){
      const t = g.querySelector('.dock__title');
      if(t && t.textContent.trim() === 'Scènes') return g;
    }
    return null;
  }

  function findSettingsGroup(){
    const groups = document.querySelectorAll('.dock__group');
    for(const g of groups){
      const t = g.querySelector('.dock__title');
      if(t && t.textContent.trim() === 'Réglages') return g;
    }
    return null;
  }

  async function expandDock(){
    const dock = document.getElementById('dock');
    const handle = document.getElementById('dock-handle');
    if(dock && handle && !dock.classList.contains('is-open')){
      handle.click();
      await wait(420);
    }
  }

  const STEPS = [
    {
      title: 'Le monde ninja',
      text: 'Glisse pour orbiter, molette pour zoomer, clique un lieu pour ouvrir son dossier.',
      target: null,
    },
    {
      title: 'Trois époques',
      text: "Partie I, Shippūden, Boruto : chaque ère a son parcours et ses arcs.",
      target: () => document.querySelector('.phase-nav'),
    },
    {
      title: 'Tout est ici',
      text: 'Explorer, scènes cinématiques et réglages sont regroupés dans cette barre.',
      before: expandDock,
      target: () => document.getElementById('dock'),
    },
    {
      title: 'Les neuf bijū',
      text: 'Les créatures à queues sont posées sur la carte : clique-les pour les identifier et compléter la quête 🏆.',
      target: null,
    },
    {
      title: 'Scènes cinématiques',
      text: "Rejoue l'assaut de Pain, le choc de la Vallée de la Fin ou la Grande Guerre.",
      target: findScenesGroup,
    },
    {
      title: 'Prêt, shinobi',
      text: 'Appuie sur ? à tout moment pour la liste des raccourcis. Bon voyage !',
      target: () => document.getElementById('kbd-toggle'),
    },
  ];

  let overlay, spot, bubble, elCounter, elTitle, elText, btnSkip, btnNext;
  let stepIndex = -1;
  let active = false;
  let resizeTimer = null;

  function ensureDom(){
    if(overlay) return;

    overlay = document.createElement('div');
    overlay.id = 'tour-overlay';

    spot = document.createElement('div');
    spot.id = 'tour-spot';
    overlay.appendChild(spot);

    bubble = document.createElement('div');
    bubble.id = 'tour-bubble';

    elCounter = document.createElement('div');
    elCounter.className = 'tour-bubble__counter';

    elTitle = document.createElement('div');
    elTitle.className = 'tour-bubble__title';

    elText = document.createElement('p');
    elText.className = 'tour-bubble__text';

    const row = document.createElement('div');
    row.className = 'tour-bubble__row';

    btnSkip = document.createElement('button');
    btnSkip.type = 'button';
    btnSkip.className = 'tour-bubble__btn tour-bubble__btn--ghost';
    btnSkip.textContent = 'Passer';
    btnSkip.addEventListener('click', skip);

    btnNext = document.createElement('button');
    btnNext.type = 'button';
    btnNext.className = 'tour-bubble__btn tour-bubble__btn--acc';
    btnNext.textContent = 'Suivant';
    btnNext.addEventListener('click', next);

    row.appendChild(btnSkip);
    row.appendChild(btnNext);

    bubble.appendChild(elCounter);
    bubble.appendChild(elTitle);
    bubble.appendChild(elText);
    bubble.appendChild(row);

    overlay.appendChild(bubble);
    document.body.appendChild(overlay);
  }

  function clamp(v, min, max){ return Math.min(Math.max(v, min), max); }

  function positionSpot(rect){
    if(!rect){
      spot.classList.remove('is-active');
      overlay.classList.add('is-dim');
      return;
    }
    overlay.classList.remove('is-dim');
    const pad = 8;
    spot.style.left = (rect.left - pad) + 'px';
    spot.style.top = (rect.top - pad) + 'px';
    spot.style.width = (rect.width + pad * 2) + 'px';
    spot.style.height = (rect.height + pad * 2) + 'px';
    spot.classList.add('is-active');
  }

  function positionBubble(rect){
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left, top;

    if(!rect){
      left = (vw - bw) / 2;
      top = (vh - bh) / 2;
    } else {
      const candidates = [
        { left: rect.left + rect.width / 2 - bw / 2, top: rect.bottom + GAP },                 // below
        { left: rect.left + rect.width / 2 - bw / 2, top: rect.top - GAP - bh },                // above
        { left: rect.right + GAP, top: rect.top + rect.height / 2 - bh / 2 },                   // right
        { left: rect.left - GAP - bw, top: rect.top + rect.height / 2 - bh / 2 },                // left
      ];
      let chosen = null;
      for(const c of candidates){
        if(c.left >= MARGIN && c.left + bw <= vw - MARGIN && c.top >= MARGIN && c.top + bh <= vh - MARGIN){
          chosen = c;
          break;
        }
      }
      if(!chosen) chosen = candidates[0];
      left = chosen.left;
      top = chosen.top;
    }

    left = clamp(left, MARGIN, Math.max(MARGIN, vw - MARGIN - bw));
    top = clamp(top, MARGIN, Math.max(MARGIN, vh - MARGIN - bh));

    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
  }

  function layout(){
    if(!active || stepIndex < 0) return;
    const step = STEPS[stepIndex];
    const target = step.target ? step.target() : null;
    const rect = target ? target.getBoundingClientRect() : null;
    positionSpot(rect);
    positionBubble(rect);
  }

  async function goStep(idx){
    stepIndex = idx;
    const step = STEPS[idx];

    if(step.before){
      try{ await step.before(); }catch(_){}
      if(!active) return; // tour may have been closed while awaiting
    }

    elCounter.textContent = (idx + 1) + ' / ' + STEPS.length;
    elTitle.textContent = step.title;
    elText.textContent = step.text;
    btnNext.textContent = (idx === STEPS.length - 1) ? 'Terminer' : 'Suivant';

    layout();

    if(window.gsap){
      gsap.killTweensOf(bubble);
      gsap.fromTo(bubble, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out' });
    } else {
      bubble.style.opacity = '1';
      bubble.style.visibility = 'visible';
    }
  }

  function next(){
    if(stepIndex >= STEPS.length - 1){ finish(); return; }
    goStep(stepIndex + 1);
  }

  function skip(){ finish(); }

  function onKeydown(e){
    if(!active) return;
    if(e.key === 'Escape'){ e.preventDefault(); finish(); }
    else if(e.key === 'Enter' || e.key === 'ArrowRight'){ e.preventDefault(); next(); }
  }

  function onResize(){
    if(resizeTimer) return;
    resizeTimer = setTimeout(() => { resizeTimer = null; layout(); }, 120);
  }

  function finish(){
    safeSet(DONE_KEY, '1');
    teardown();
  }

  function teardown(){
    active = false;
    document.removeEventListener('keydown', onKeydown);
    window.removeEventListener('resize', onResize);
    if(resizeTimer){ clearTimeout(resizeTimer); resizeTimer = null; }
    if(overlay){
      overlay.style.pointerEvents = 'none';
      if(window.gsap){
        gsap.killTweensOf(overlay);
        gsap.to(overlay, {
          autoAlpha: 0, duration: 0.25, ease: 'power2.out',
          onComplete: () => { overlay.style.display = 'none'; },
        });
      } else {
        overlay.style.display = 'none';
      }
    }
  }

  function start(){
    ensureDom();
    overlay.style.display = 'block';
    overlay.style.pointerEvents = 'auto';
    overlay.style.opacity = '1';
    overlay.style.visibility = 'visible';
    active = true;
    document.addEventListener('keydown', onKeydown);
    window.addEventListener('resize', onResize);
    goStep(0);
  }

  function addRelaunchButton(attempt){
    attempt = attempt || 0;
    if(document.getElementById('tour-guide-btn')) return;
    const group = findSettingsGroup();
    if(!group){
      if(attempt < 20) setTimeout(() => addRelaunchButton(attempt + 1), 300);
      return;
    }
    const btn = document.createElement('button');
    btn.id = 'tour-guide-btn';
    btn.type = 'button';
    btn.className = 'dock__item';
    btn.textContent = '🎓 Revoir le tour';
    btn.addEventListener('click', () => start());
    group.appendChild(btn);
  }

  function maybeAutoStart(){
    if(safeGet(DONE_KEY)) return;
    const t0 = Date.now();
    const TIMEOUT = 12000;
    (function poll(){
      const loader = document.getElementById('loader');
      if(loader && loader.className.indexOf('is-done') !== -1){
        setTimeout(start, 600);
        return;
      }
      if(Date.now() - t0 > TIMEOUT) return;
      setTimeout(poll, 150);
    })();
  }

  addRelaunchButton();
  maybeAutoStart();
})();
