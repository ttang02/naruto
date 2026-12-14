import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';

Object.assign(window, { THREE, OrbitControls, CSS2DRenderer, CSS2DObject, EffectComposer, RenderPass, UnrealBloomPass, GLTFExporter, BufferGeometryUtils, gsap });

const BUILD_VERSION = 'atlas-2026.09.01.18';
document.documentElement.dataset.build = BUILD_VERSION;

const chunks = [
  './data/world.js',
  './core/quality-policy.js',
  './core/scene-bootstrap.js',
  './world/terrain.js',
  './world/secondary-world.js',
  './characters/actors-and-markers.js',
  './world/atlas-design.js',
  './world/canonical-village-art.js',
  './world/reference-world-design.js',
  './features/shortcuts.js',
  './features/palette-search.js',
  './features/routes-and-ui.js',
  './world/story-cartography.js',
  './features/world-effects.js',
  './features/cinematic-controller.js',
  './features/action-registry.js',
  './features/mission-policy.js',
  './features/media-policy.js',
  './features/shinobi-actions.js',
  './features/missions.js',
  './features/journal-policy.js',
  './features/shinobi-center.js',
  './features/journey-progress.js',
  './features/view-url.js',
  './core/static-batcher.js',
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
  for (const chunk of chunks) await loadClassicScript(chunk);
} catch (error) {
  console.error(error);
  document.getElementById('boot-error')?.style.setProperty('display', 'flex');
}
