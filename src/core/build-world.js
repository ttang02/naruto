/* The world, built in one place and in plain sight.

   Each builder is a function that takes what it reads from the ones before it
   and returns what the ones after it read from it. The order below is the build
   order; a builder that asks for something not built yet gets `undefined` in
   its destructuring, which tests/boot-contract.test.mjs checks cannot happen.

   Welding the static meshes needs the finished world and has to precede the
   first frame, so it sits between the last builder and the loop. */
import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { buildSceneBootstrap } from './scene-bootstrap.js';
import { buildTerrain } from '../world/terrain.js';
import { buildSecondaryWorld } from '../world/secondary-world.js';
import { buildActorsAndMarkers } from '../characters/actors-and-markers.js';
import { buildAtlasDesign } from '../world/atlas-design.js';
import { buildCanonicalVillageArt } from '../world/canonical-village-art.js';
import { buildReferenceWorldDesign } from '../world/reference-world-design.js';
import { buildRoutesAndUi } from '../features/routes-and-ui.js';
import { buildStoryCartography } from '../world/story-cartography.js';
import { buildWorldEffects } from '../features/world-effects.js';
import { buildCinematics } from '../features/cinematics.js';
import { buildShinobiActions } from '../features/shinobi-actions.js';
import { buildShinobiCenter } from '../features/shinobi-center.js';
import { runStaticBatch } from './static-batcher.js';
import { buildRenderLoop } from './render-loop.js';

/* `breathe` is awaited between builders: each one runs to completion once
   started, so without it the page would never get to paint or react. */
export async function buildWorld({ breathe = async () => {} } = {}) {
  const stage = buildSceneBootstrap();                                   await breathe();
  const terrain = await buildTerrain({ stage, breathe });                 await breathe();
  const secondary = buildSecondaryWorld({ stage, terrain });             await breathe();
  const actors = buildActorsAndMarkers({ stage });                       await breathe();
  const atlas = buildAtlasDesign({ stage, terrain, actors });            await breathe();
  const canonical = buildCanonicalVillageArt({ stage, terrain });        await breathe();
  const reference = buildReferenceWorldDesign({ stage, terrain, secondary }); await breathe();
  const ui = buildRoutesAndUi({ stage, terrain, actors, canonical });    await breathe();
  const story = buildStoryCartography({ stage });                        await breathe();
  const effects = buildWorldEffects({ stage, terrain, actors, ui });     await breathe();
  const cinematics = buildCinematics({ effects });                       await breathe();
  const shinobiActions = buildShinobiActions({ stage, actors, ui, effects, cinematics }); await breathe();
  ui.connectActions(shinobiActions.actionRegistry);
  buildShinobiCenter({ stage, ui, shinobiActions });                     await breathe();
  // The welding and the start of shader compilation were one 0.5 s task.
  runStaticBatch(stage.scene, { THREE, BufferGeometryUtils });           await breathe();
  await buildRenderLoop({ stage, terrain, actors, ui, effects, cinematics, atlas, canonical, secondary, reference, story, breathe });
  return stage;
}
