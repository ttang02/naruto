/* The terrain, built in nine parts so the page can paint between them.

   Each part is a builder like the others: it receives what it reads from the
   parts before it and returns what the parts after it read. The order below is
   the order the land is laid down in; `breathe` hands the main thread back
   between two parts, which is what keeps the loader moving through the longest
   stretch of the build. */
import { buildTerrainLand } from './terrain/land.js';
import { buildTerrainForests } from './terrain/forests.js';
import { buildTerrainWaterways } from './terrain/waterways.js';
import { buildTerrainHamlets } from './terrain/hamlets.js';
import { buildTerrainLandmarks } from './terrain/landmarks.js';
import { buildTerrainPeaks } from './terrain/peaks.js';
import { buildTerrainKonoha } from './terrain/konoha.js';
import { buildTerrainVillages } from './terrain/villages.js';
import { buildTerrainOverlay } from './terrain/overlay.js';
import { repaint } from './environment/shapes.js';

export async function buildTerrain({ stage, breathe = async () => {} }) {
  const before = new Set(stage.scene.children);
  const land = await buildTerrainLand({ stage, breathe }); await breathe();
  buildTerrainForests({ stage, land }); await breathe();
  buildTerrainWaterways({ stage }); await breathe();
  buildTerrainHamlets({ stage }); await breathe();
  buildTerrainLandmarks({ stage }); await breathe();
  buildTerrainPeaks({ stage }); await breathe();
  const konoha = await buildTerrainKonoha({ stage, breathe }); await breathe();
  const villages = await buildTerrainVillages({ stage, breathe }); await breathe();
  buildTerrainOverlay({ stage });
  // The scenery laid by these parts takes the painted look of the villages.
  repaint(stage.scene.children.filter((child) => !before.has(child)));

  return {
    iwaVillage: villages.iwaVillage,
    kiriVillage: villages.kiriVillage,
    konohaDetailLabels: konoha.konohaDetailLabels,
    konohaDetailPos: konoha.konohaDetailPos,
    konohaDetails: konoha.konohaDetails,
    konohaVillage: konoha.konohaVillage,
    kumoVillage: villages.kumoVillage,
    landGroup: land.landGroup,
    mist2: land.mist2,
    mistMat: land.mistMat,
    onLand: land.onLand,
    sunaVillage: villages.sunaVillage,
  };
}
