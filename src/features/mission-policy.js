(function attachMissionPolicy(root) {
  const MISSIONS = Object.freeze([
    Object.freeze({
      id: 'waves-escort', rank: 'C', title: 'Escorte au Pays des Vagues',
      description: 'Accompagner la mission depuis Konoha jusqu au littoral du Pays des Vagues.',
      reward: 'Dossier du Grand Pont Naruto',
      steps: Object.freeze([
        Object.freeze({ type: 'location', id: 'konoha', label: 'Partir de Konoha' }),
        Object.freeze({ type: 'location', id: 'wave', label: 'Atteindre le Pays des Vagues' }),
      ]),
    }),
    Object.freeze({
      id: 'kazekage-rescue', rank: 'B', title: 'Sauvetage du Kazekage',
      description: 'Relier les forces de Konoha et Suna après l attaque de l Akatsuki.',
      reward: 'Alliance du Sable',
      steps: Object.freeze([
        Object.freeze({ type: 'location', id: 'konoha', label: 'Recevoir la mission' }),
        Object.freeze({ type: 'location', id: 'suna', label: 'Rejoindre Sunagakure' }),
      ]),
    }),
    Object.freeze({
      id: 'sage-training', rank: 'A', title: 'Entrainement ermite',
      description: 'Suivre la voie de Myoboku et activer le Mode Ermite.',
      reward: 'Titre Disciple des Crapauds',
      steps: Object.freeze([
        Object.freeze({ type: 'location', id: 'konoha', label: 'Quitter Konoha' }),
        Object.freeze({ type: 'location', id: 'myoboku', label: 'Atteindre le Mont Myoboku' }),
        Object.freeze({ type: 'action', id: 'form-sage', label: 'Activer le Mode Ermite' }),
      ]),
    }),
    Object.freeze({
      id: 'kage-summit', rank: 'S', title: 'Sommet des Cinq Kage',
      description: 'Porter le message de Konoha au territoire neutre des samourais.',
      reward: 'Sceau diplomatique',
      steps: Object.freeze([
        Object.freeze({ type: 'location', id: 'konoha', label: 'Préparer la délégation' }),
        Object.freeze({ type: 'location', id: 'iron', label: 'Rejoindre le Pays du Fer' }),
      ]),
    }),
    Object.freeze({
      id: 'shinobi-war', rank: 'S', title: 'Quatrième Grande Guerre Ninja',
      description: 'Quitter le refuge de Kumo, atteindre le front et lancer la bataille.',
      reward: 'Bandeau des Forces Alliées',
      steps: Object.freeze([
        Object.freeze({ type: 'location', id: 'turtle', label: 'Quitter l Ile Tortue' }),
        Object.freeze({ type: 'location', id: 'battlefield', label: 'Rejoindre le champ de bataille' }),
        Object.freeze({ type: 'action', id: 'scene-war', label: 'Déclencher la scène de guerre' }),
      ]),
    }),
  ]);

  const missionById = new Map(MISSIONS.map(mission => [mission.id, mission]));
  const initialState = () => ({ activeId: null, completedSteps: [], completedMissions: [] });
  const stepKey = step => `${step.type}:${step.id}`;

  function uniqueStrings(values) {
    return [...new Set(Array.isArray(values) ? values.filter(value => typeof value === 'string') : [])];
  }

  function sanitize(value) {
    if (!value || typeof value !== 'object') return initialState();
    const activeId = missionById.has(value.activeId) ? value.activeId : null;
    const completedMissions = uniqueStrings(value.completedMissions).filter(id => missionById.has(id));
    if (!activeId) return { activeId: null, completedSteps: [], completedMissions };
    const validSteps = new Set(missionById.get(activeId).steps.map(stepKey));
    const completedSteps = uniqueStrings(value.completedSteps).filter(id => validSteps.has(id));
    return { activeId, completedSteps, completedMissions };
  }

  function start(state, id) {
    if (!missionById.has(id)) throw new Error(`Unknown mission: ${id}`);
    const current = sanitize(state);
    return { activeId: id, completedSteps: [], completedMissions: current.completedMissions.slice() };
  }

  function advance(state, type, id) {
    const current = sanitize(state);
    if (!current.activeId) return current;
    const mission = missionById.get(current.activeId);
    const nextStep = mission.steps[current.completedSteps.length];
    if (!nextStep || nextStep.type !== type || nextStep.id !== id) return current;
    const completedSteps = [...current.completedSteps, stepKey(nextStep)];
    if (completedSteps.length < mission.steps.length) return { ...current, completedSteps };
    const completedMissions = current.completedMissions.includes(mission.id)
      ? current.completedMissions.slice()
      : [...current.completedMissions, mission.id];
    return { activeId: null, completedSteps: [], completedMissions };
  }

  root.NarutoMissionPolicy = Object.freeze({
    MISSIONS,
    initialState,
    sanitize,
    start,
    visit: (state, id) => advance(state, 'location', id),
    trigger: (state, id) => advance(state, 'action', id),
  });
})(globalThis);
