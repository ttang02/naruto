import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';

/* The eleven modules that depend on nothing in the shared scope. They are real
   ES modules: imported here, so they evaluate before this file's body and
   therefore before any classic chunk runs. Each still registers itself on
   `globalThis`, which is how the chunks below reach it — that scaffolding comes
   down with the loader (docs/modules-es.md). */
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
import './features/shortcuts.js';
import './features/view-url.js';
import { runStaticBatch } from './core/static-batcher.js';
import { loadHeroAssets } from './world/hero-assets.js';

Object.assign(window, { THREE, OrbitControls, CSS2DRenderer, CSS2DObject, EffectComposer, RenderPass, UnrealBloomPass, GLTFExporter, BufferGeometryUtils, gsap });

const BUILD_VERSION = 'atlas-2026.12.01.3';
document.documentElement.dataset.build = BUILD_VERSION;

/* Still classic scripts, still order-dependent: they share one lexical scope,
   which is what lets each reach the names the previous ones declared. The
   order is asserted by tests/boot-contract.test.mjs. */
const chunks = [
  './core/scene-bootstrap.js',
  './world/terrain.js',
  './world/secondary-world.js',
  './characters/actors-and-markers.js',
  './world/atlas-design.js',
  './world/canonical-village-art.js',
  './world/reference-world-design.js',
  './features/routes-and-ui.js',
  './world/story-cartography.js',
  './features/world-effects.js',
  './features/cinematic-controller.js',
  './features/shinobi-actions.js',
  './features/shinobi-center.js',
  './core/render-loop.js',
];

function loadClassicScript(path) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const source = new URL(path, import.meta.url);
    source.searchParams.set('v', BUILD_VERSION);
    script.src = source.href;
    script.async = false;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Unable to load ${path}`));
    document.head.appendChild(script);
  });
}

try {
  for (const chunk of chunks) {
    // Welding needs the finished world and has to precede the first frame, so
    // it runs between the last builder and the loop rather than inside either.
    if (chunk === './core/render-loop.js') runStaticBatch(globalThis.narutoScene);
    await loadClassicScript(chunk);
  }
  // Generated assets arrive after the world is up and never hold it back.
  loadHeroAssets(globalThis.narutoScene, { version: BUILD_VERSION });
} catch (error) {
  console.error(error);
  document.getElementById('boot-error')?.style.setProperty('display', 'flex');
}
