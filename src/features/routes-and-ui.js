/* The route and interface layer, built in 6 parts.

   Each part is a builder like the others: it receives what it reads from the
   parts before it and returns what the parts after it read. The order below is
   the order the layer is wired in. */
import { buildUiDiscovery } from './ui/discovery.js';
import { buildUiCore } from './ui/core.js';
import { buildUiTour } from './ui/tour.js';
import { buildUiRecorder } from './ui/recorder.js';
import { buildUiDaylight } from './ui/daylight.js';
import { buildUiNightlife } from './ui/nightlife.js';

export function buildRoutesAndUi({ stage, terrain, actors, canonical }) {
  const discovery = buildUiDiscovery({ actors });
  const core = buildUiCore({ stage, terrain, actors, canonical, discovery });
  const tour = buildUiTour({ stage, core });
  const recorder = buildUiRecorder({ stage });
  const daylight = buildUiDaylight({ stage });
  const nightlife = buildUiNightlife({ stage });

  return {
    _daynightLabel: daylight._daynightLabel,
    get _mediaRecorder() { return recorder._mediaRecorder; },
    _recFormatTime: recorder._recFormatTime,
    get _recSeconds() { return recorder._recSeconds; },
    get _tourTimer() { return tour._tourTimer; },
    applyPhase: core.applyPhase,
    btnLabels: core.btnLabels,
    capturePhoto: core.capturePhoto,
    connectActions: core.connectActions,
    daynightBtn: daylight.daynightBtn,
    distCounterEl: core.distCounterEl,
    drawMinimap: core.drawMinimap,
    flyTo: core.flyTo,
    initialMapLocation: core.initialMapLocation,
    listDiscoveries: discovery.listDiscoveries,
    minimapEl: core.minimapEl,
    perfHud: core.perfHud,
    questPanel: core.questPanel,
    renderJourney: core.renderJourney,
    renderQuestPanel: core.renderQuestPanel,
    routeFillEl: core.routeFillEl,
    routePctEl: core.routePctEl,
    routeProgressEl: core.routeProgressEl,
    selectLocation: core.selectLocation,
    setQualityMode: core.setQualityMode,
    setSound: core.setSound,
    starMat: nightlife.starMat,
    startRecording: recorder.startRecording,
    startTour: tour.startTour,
    stopRecording: recorder.stopRecording,
    stopTour: tour.stopTour,
    syncQualityUI: core.syncQualityUI,
    tickAmbience: core.tickAmbience,
    tickDayNight: daylight.tickDayNight,
    tickDistCounter: core.tickDistCounter,
    tickKanji: nightlife.tickKanji,
    tickNight: nightlife.tickNight,
    tickProximityGlow: core.tickProximityGlow,
    tickSky: nightlife.tickSky,
    togglePhoto: core.togglePhoto,
    updateCompass: core.updateCompass,
    updateTrail: core.updateTrail,
  };
}
