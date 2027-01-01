import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

/* The modules that build nothing: data, state and policies. The builders import
   what they read from them, so these imports only fix the order they evaluate
   in: before this file's body, and therefore before any builder. */
import './data/world.js';
import './data/atlas-layout.js';
import './data/lore.js';
import './data/konoha-plan.js';
import './core/day-night.js';
import './core/journey-state.js';
import './core/render-state.js';
import './core/quality-policy.js';
import './features/action-registry.js';
import './features/mission-policy.js';
import './features/media-policy.js';
import './features/missions.js';
import './features/journal-policy.js';
import './features/journey-progress.js';
import './features/palette-search.js';
import './features/place-navigation.js';
import './features/shortcuts.js';
import './features/view-url.js';
import './features/cinematic-controller.js';
import { loadHeroAssets } from './world/hero-assets.js';
import { loadBeastAssets } from './characters/beast-assets.js';


const BUILD_VERSION = 'atlas-2026.12.08.29';
document.documentElement.dataset.build = BUILD_VERSION;

/* The builders run to completion once started, so between two of them the page
   would never get to paint or react. A frame is the natural gap; the timeout is
   for a hidden tab, where frames are throttled and the wait must still end. */
const breathe = () => Promise.race([
  new Promise((resolve) => requestAnimationFrame(() => resolve())),
  new Promise((resolve) => setTimeout(resolve, 60)),
]);

try {
  // Imported here rather than above so that a builder that fails to load, or
  // throws while it builds, lands in the catch and shows the boot error.
  const { buildWorld } = await import('./core/build-world.js');
  const stage = await buildWorld({ breathe });
  // Generated assets arrive after the world is up and never hold it back.
  loadHeroAssets(stage.scene, { renderer: stage.renderer, version: BUILD_VERSION });
  loadBeastAssets(stage._bijuu, { renderer: stage.renderer, version: BUILD_VERSION });
} catch (error) {
  console.error(error);
  document.getElementById('boot-error')?.style.setProperty('display', 'flex');
}
