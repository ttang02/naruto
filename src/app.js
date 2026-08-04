import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import gsap from 'gsap';

Object.assign(window, { THREE, OrbitControls, CSS2DRenderer, CSS2DObject, EffectComposer, RenderPass, UnrealBloomPass, GLTFExporter, gsap });

const chunks = [
  './data/world.js',
  './core/quality-policy.js',
  './core/scene-bootstrap.js',
  './world/terrain.js',
  './characters/actors-and-markers.js',
  './features/routes-and-ui.js',
  './features/world-effects.js',
  './features/cinematic-controller.js',
  './features/action-registry.js',
  './features/mission-policy.js',
  './features/media-policy.js',
  './features/shinobi-actions.js',
  './features/missions.js',
  './features/shinobi-center.js',
  './core/render-loop.js',
  './features/dock.js',   // doit charger après tous les créateurs de boutons
  './features/tour.js',
];

function loadClassicScript(path) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(path, import.meta.url).href;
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
