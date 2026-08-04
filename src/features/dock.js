/* ============================================================
   Dock unifié — regroupe tous les boutons flottants épars
   dans une seule colonne rétractable ancrée à gauche.
   Chargé en dernier : tous les boutons existent déjà et sont
   simplement re-parentés (aucune logique métier dupliquée).
   ============================================================ */
(function(){
  const GROUPS = [
    { title:'Explorer', ids:['wars-btn','geo-btn','enc-btn','quest-btn','team7-btn'] },
    { title:'Scènes',   ids:['tour-btn','war-btn','pain-btn','clash-btn','kurama-btn','madara-btn'] },
    { title:'Réglages', ids:['daynight-btn','quality-btn','rec-btn','glb-btn','bloom-ctl','kbd-toggle'] },
  ];
  // panneaux ouverts par ces boutons — un seul visible à la fois
  const PANELS = ['wars-panel','quest-panel','kbd-panel','scenes-panel'];

  const dock = document.createElement('div');
  dock.id = 'dock';
  dock.setAttribute('aria-label','Barre d’outils');

  const handle = document.createElement('button');
  handle.id = 'dock-handle';
  handle.type = 'button';
  handle.textContent = '☰';
  handle.setAttribute('aria-label','Afficher ou masquer la barre d’outils');
  handle.setAttribute('aria-expanded','true');

  document.body.appendChild(handle);
  document.body.appendChild(dock);

  // ---- remplissage : on déplace les boutons existants dans le dock ----
  let moved = 0;
  for(const grp of GROUPS){
    const section = document.createElement('div');
    section.className = 'dock__group';
    const title = document.createElement('span');
    title.className = 'dock__title';
    title.textContent = grp.title;
    section.appendChild(title);

    let filled = 0;
    for(const id of grp.ids){
      const el = document.getElementById(id);
      if(!el) continue;                       // bouton absent → on ignore
      // neutralise le positionnement flottant d'origine
      el.style.position = 'static';
      el.style.left = el.style.right = el.style.top = el.style.bottom = '';
      el.style.margin = '0';
      el.style.width = '100%';
      el.style.textAlign = 'left';
      el.style.backdropFilter = el.style.webkitBackdropFilter = 'none';
      el.classList.add('dock__item');
      section.appendChild(el);
      filled++; moved++;
    }
    if(filled) dock.appendChild(section);     // pas de section vide
  }

  // l'ancien déclencheur du menu Scènes fait doublon avec le dock
  const oldToggle = document.getElementById('scenes-toggle');
  if(oldToggle) oldToggle.remove();
  const oldScenesPanel = document.getElementById('scenes-panel');
  if(oldScenesPanel) oldScenesPanel.style.display = 'none';

  // ---- un seul panneau ouvert à la fois, positionné à côté du dock ----
  function closeOthers(keepId){
    for(const pid of PANELS){
      if(pid === keepId) continue;
      const p = document.getElementById(pid);
      if(p) p.style.display = 'none';
    }
  }
  // le placement est géré en CSS (voir styles.css #wars-panel/#quest-panel/#kbd-panel) :
  // on neutralise seulement les positions inline posées par les modules d'origine
  const placePanel = (p)=>{
    if(!p) return;
    p.style.left = p.style.right = p.style.top = p.style.bottom = '';
    p.style.transform = '';
  };
  // quel bouton pilote quel panneau (pour ne fermer que les autres)
  const OWNER = { 'wars-btn':'wars-panel', 'quest-btn':'quest-panel', 'kbd-toggle':'kbd-panel' };
  dock.addEventListener('click', (e)=>{
    const btn = e.target.closest('button');
    if(!btn) return;
    // laisse le handler d'origine s'exécuter, puis on range l'affichage
    setTimeout(()=>{
      const mine = OWNER[btn.id];
      if(mine){
        const p = document.getElementById(mine);
        const visible = p && getComputedStyle(p).display !== 'none';
        if(visible){ closeOthers(mine); placePanel(p); }
        return;
      }
      // bouton sans panneau propre : referme tout panneau resté ouvert
      closeOthers(null);
    }, 0);
  });

  // ---- repli / dépli, mémorisé ----
  let open = localStorage.getItem('naruto.dock') !== 'closed';
  function render(anim){
    handle.setAttribute('aria-expanded', open ? 'true' : 'false');
    dock.classList.toggle('is-open', open);
    if(anim && window.gsap){
      gsap.killTweensOf(dock);
      gsap.fromTo(dock,
        { x: open ? -18 : 0, autoAlpha: open ? 0 : 1 },
        { x: open ? 0 : -18, autoAlpha: open ? 1 : 0, duration: 0.35, ease: 'power3.out' });
    }
    if(!open) closeOthers(null);
  }
  handle.addEventListener('click', ()=>{
    open = !open;
    localStorage.setItem('naruto.dock', open ? 'open' : 'closed');
    render(true);
  });
  render(false);

  console.info('[dock] ' + moved + ' contrôles regroupés');
})();
