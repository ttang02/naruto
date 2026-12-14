(function registerShinobiActions(global) {
  'use strict';

  function announceChange() {
    global.dispatchEvent(new CustomEvent('naruto:actions-changed'));
  }

  function closeCenter() {
    if (typeof global.closeShinobiCenter === 'function') global.closeShinobiCenter();
  }

  function togglePanel(panel, beforeOpen) {
    const willOpen = panel.style.display === 'none' || !panel.style.display;
    if (willOpen && beforeOpen) beforeOpen();
    panel.style.display = willOpen ? 'flex' : 'none';
    if (willOpen) closeCenter();
    return willOpen;
  }

  function cycleDayNight() {
    dayNight.mode = dayNight.mode === 'auto' ? 'day' : dayNight.mode === 'day' ? 'night' : 'auto';
    daynightBtn.textContent = _daynightLabel();
    return dayNight.mode;
  }

  const actions = [
    {
      id: 'guided-tour', group: 'explorer', label: 'Tour guidé', icon: 'route',
      description: 'Visiter automatiquement les grands villages.',
      run: () => { const starting = !_tourTimer; starting ? startTour() : stopTour(); closeCenter(); return starting; },
      isActive: () => Boolean(_tourTimer), stateLabel: () => _tourTimer ? 'EN COURS' : '',
    },
    {
      id: 'geopolitics', group: 'explorer', label: 'Géopolitique', icon: 'map',
      description: 'Afficher les alliances et rivalités de la période.',
      run: () => toggleGeo(), isActive: () => geoOn,
    },
    {
      id: 'war-archives', group: 'explorer', label: 'Archives des guerres', icon: 'book',
      description: 'Parcourir les quatre grandes guerres shinobi.',
      run: () => togglePanel(warsPanel), isActive: () => warsPanel.style.display === 'flex',
    },
    {
      id: 'encyclopedia', group: 'explorer', label: 'Encyclopédie', icon: 'book',
      description: 'Consulter personnages, clans et techniques.',
      run: () => { renderEnc(); encModal.style.display = 'flex'; closeCenter(); },
      isActive: () => encModal.style.display === 'flex',
    },
    {
      id: 'shortcuts', group: 'explorer', label: 'Raccourcis clavier', icon: 'book',
      description: 'Afficher la liste des touches.',
      run: () => {
        const panel = document.getElementById('kbd-panel');
        if (!panel) return false;
        const opening = panel.style.display === 'none' || !panel.style.display;
        panel.style.display = opening ? 'flex' : 'none';
        if (opening) closeCenter();
        return opening;
      },
      isActive: () => document.getElementById('kbd-panel')?.style.display === 'flex',
    },
    {
      id: 'share-view', group: 'explorer', label: 'Copier le lien de la vue', icon: 'map',
      description: 'Une adresse qui rouvre la phase, le lieu et la vue ouverts.',
      run: async () => {
        const link = global.NarutoViewURL.shareableLink();
        try {
          await global.navigator.clipboard.writeText(link);
          if (typeof global.setShinobiCenterStatus === 'function') {
            global.setShinobiCenterStatus('Lien copié dans le presse-papiers.');
          }
        } catch (_) {
          // Clipboard access can be refused; showing the link still lets the
          // reader copy it by hand.
          if (typeof global.setShinobiCenterStatus === 'function') {
            global.setShinobiCenterStatus(link);
          }
        }
        return link;
      },
      isSupported: () => Boolean(global.NarutoViewURL),
    },
    {
      id: 'bijuu-quest', group: 'explorer', label: 'Quête des neuf Bijū', icon: 'target',
      description: 'Retrouver les neuf créatures cachées sur la carte.',
      run: () => togglePanel(questPanel, renderQuestPanel),
      isActive: () => questPanel.style.display === 'flex',
      stateLabel: () => `${_questFound.length}/9`,
    },

    {
      id: 'scene-war', group: 'scenes', label: 'Quatrième Guerre', icon: 'target',
      description: 'Déployer le champ de bataille de l’Alliance.',
      run: () => { global.narutoCinematics.toggle('war'); closeCenter(); }, isActive: () => global.narutoCinematics.isActive('war'),
    },
    {
      id: 'scene-pain', group: 'scenes', label: 'Assaut de Pain', icon: 'spark',
      description: 'Rejouer l’onde de choc sur Konoha.',
      run: () => { global.narutoCinematics.activate('pain'); closeCenter(); },
    },
    {
      id: 'scene-clash', group: 'scenes', label: 'Vallée de la Fin', icon: 'spark',
      description: 'Activer l’affrontement Naruto contre Sasuke.',
      run: () => { global.narutoCinematics.toggle('clash'); closeCenter(); }, isActive: () => global.narutoCinematics.isActive('clash'),
    },
    {
      id: 'scene-kurama', group: 'scenes', label: 'Assaut de Kurama', icon: 'spark',
      description: 'Afficher l’attaque du Kyūbi sur Konoha.',
      run: () => { global.narutoCinematics.toggle('kurama'); closeCenter(); }, isActive: () => global.narutoCinematics.isActive('kurama'),
    },
    {
      id: 'scene-madara', group: 'scenes', label: 'Madara contre l’Alliance', icon: 'spark',
      description: 'Déclencher le Susanoo et la chute du météore.',
      run: () => { global.narutoCinematics.toggle('madara'); closeCenter(); }, isActive: () => global.narutoCinematics.isActive('madara'),
    },

    {
      id: 'photo-mode', group: 'create', label: 'Mode photo', icon: 'camera',
      description: 'Masquer l’interface pour cadrer librement.',
      run: () => { togglePhoto(); closeCenter(); },
      isActive: () => document.body.classList.contains('photo-mode'),
    },
    {
      id: 'screenshot', group: 'create', label: 'Capture PNG', icon: 'camera',
      description: 'Télécharger la vue actuelle en image.',
      run: () => { closeCenter(); capturePhoto(); },
      isSupported: () => typeof renderer?.domElement?.toDataURL === 'function',
    },
    {
      id: 'video-recording', group: 'create', label: 'Enregistrement vidéo', icon: 'record',
      description: 'Démarrer ou arrêter une capture WebM de la carte.',
      run: () => { const recording = _mediaRecorder?.state === 'recording'; recording ? stopRecording() : startRecording(); closeCenter(); },
      isActive: () => _mediaRecorder?.state === 'recording',
      isSupported: () => Boolean(global.MediaRecorder && renderer?.domElement?.captureStream),
      stateLabel: () => _mediaRecorder?.state === 'recording' ? _recFormatTime(_recSeconds) : '',
    },
    {
      id: 'export-glb', group: 'create', label: 'Exporter le Bijū en GLB', icon: 'download',
      description: 'Télécharger le dernier Bijū sélectionné en 3D.',
      run: () => { exportSelectedBijuu(); closeCenter(); },
      isSupported: () => typeof GLTFExporter === 'function',
    },

    {
      id: 'labels', group: 'world', label: 'Noms des lieux', icon: 'eye',
      description: 'Afficher ou masquer les repères de la carte.',
      run: () => btnLabels.click(), isActive: () => labelsOn,
    },
    {
      id: 'sound', group: 'world', label: 'Ambiance régionale', icon: 'sound',
      description: 'Activer un paysage sonore synthétique léger.',
      run: () => setSound(!soundOn), isActive: () => soundOn,
      isSupported: () => Boolean(global.AudioContext || global.webkitAudioContext),
    },
    {
      id: 'day-night', group: 'world', label: 'Lumière du monde', icon: 'sun',
      description: 'Alterner cycle automatique, jour et nuit.',
      run: cycleDayNight, stateLabel: () => dayNight.mode.toUpperCase(),
    },
    {
      id: 'quality-auto', group: 'world', label: 'Qualité automatique', icon: 'spark',
      description: 'Adapter le rendu aux performances mesurées.',
      run: () => setQualityMode('auto'), isActive: () => renderState.quality === 'auto',
    },
    {
      id: 'quality-hd', group: 'world', label: 'Qualité HD', icon: 'spark',
      description: 'Privilégier les détails sur les appareils rapides.',
      run: () => setQualityMode('hd'), isActive: () => renderState.quality === 'hd',
    },
    {
      id: 'quality-eco', group: 'world', label: 'Qualité ECO', icon: 'spark',
      description: 'Réduire les effets pour améliorer la fluidité.',
      run: () => setQualityMode('eco'), isActive: () => renderState.quality === 'eco',
    },
    {
      id: 'form-base', group: 'world', label: 'Naruto classique', icon: 'target',
      description: 'Revenir à la tenue et au chakra de base.',
      run: () => applyTransformation('base'), isActive: () => journeyState.form === 'base',
    },
    {
      id: 'form-sage', group: 'world', label: 'Mode Ermite', icon: 'target',
      description: 'Activer les marques et l’aura du Mont Myōboku.',
      run: () => applyTransformation('sage'), isActive: () => journeyState.form === 'sage',
    },
    {
      id: 'form-kyubi', group: 'world', label: 'Chakra de Kurama', icon: 'target',
      description: 'Envelopper Naruto dans le chakra du Kyūbi.',
      run: () => applyTransformation('kyubi'), isActive: () => journeyState.form === 'kyubi',
    },
    {
      id: 'form-rikudo', group: 'world', label: 'Ermite des Six Chemins', icon: 'target',
      description: 'Activer la forme acquise durant la guerre.',
      run: () => applyTransformation('rikudo'), isActive: () => journeyState.form === 'rikudo',
    },
  ];

  global.shinobiActions = Object.freeze(actions.slice());
  global.shinobiActionRegistry = NarutoActionRegistry.create(actions, {
    emit: (name, detail) => global.dispatchEvent(new CustomEvent(name, { detail })),
  });
  announceChange();
})(window);
