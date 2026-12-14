/* The five scene cinematics, behind the one-at-a-time controller: the war,
   Pain's assault, the clash, Kurama and Madara. */
import { createCinematicController } from './cinematic-controller.js';

export function buildCinematics({ effects }) {
const {
  startPain, stopPain, tickBijudama, tickClash, tickKurama, tickMadara,
  tickPain, tickWar, toggleClash, toggleKurama, toggleMadara, toggleWar,
} = effects;

const ensure = (read, toggle, desired) => { if (Boolean(read()) !== desired) toggle(); };
const cinematicController = createCinematicController({
  war: {
    start: () => ensure(() => effects.warOn, toggleWar, true),
    stop: () => ensure(() => effects.warOn, toggleWar, false),
    tick: (t, dt) => { tickWar(t); tickBijudama(dt); },
  },
  pain: {
    start: startPain,
    stop: stopPain,
    tick: () => tickPain(),
    isRunning: () => effects.painActive,
  },
  clash: {
    start: () => ensure(() => effects.clashOn, toggleClash, true),
    stop: () => ensure(() => effects.clashOn, toggleClash, false),
    tick: tickClash,
  },
  kurama: {
    start: () => ensure(() => effects.kuramaOn, toggleKurama, true),
    stop: () => ensure(() => effects.kuramaOn, toggleKurama, false),
    tick: tickKurama,
  },
  madara: {
    start: () => ensure(() => effects.madaraOn, toggleMadara, true),
    stop: () => ensure(() => effects.madaraOn, toggleMadara, false),
    tick: tickMadara,
  },
}, {
  emit: (name, detail) => globalThis.dispatchEvent(new CustomEvent(name, { detail })),
});

// The effects' buttons and keys ask for a scene by announcing it: they are
// built before this file and could not call the controller themselves.
globalThis.addEventListener('naruto:cinematic-requested', (event) => {
  const { mode, name } = event.detail || {};
  if (mode === 'toggle') cinematicController.toggle(name);
  else if (mode === 'activate') cinematicController.activate(name);
});

return { cinematicController };
}
