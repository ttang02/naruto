/* The mountain ranges and the polar crowns. */
import * as THREE from 'three';
import { inClearing } from '../../data/atlas-layout.js';
import { ROCK, mountain, boulder, rocks } from '../environment/shapes.js';
import { rng } from '../konoha/paint.js';
import { ground } from '../environment/ground.js';

export function buildTerrainPeaks({ stage }) {
const {
  scene,
} = stage;

/* ---------- ambient terrain fillers ---------- */

// A cluster of ridged peaks with boulders at their feet — fills empty land
function makePeakCluster(cx, cy, count=6, scale=1.0, palette='stone'){
  const g = new THREE.Group();
  const cz = -cy;
  const r = rng(Math.round((cx+200)*131+(cy+200)*17));
  const pieces = [];
  for(let i=0;i<count;i++){
    const a = (i/count)*Math.PI*2 + r()*0.6;
    const reach = r()*3.5*scale;
    const h = (1.9 + r()*2.5) * scale;
    const px = cx + Math.cos(a)*reach, pz = cz + Math.sin(a)*reach;
    // not on a village or its port, nor in front of Iwa's bridge
    if(inClearing(px, pz) || Math.hypot(px + 36, pz + 6) < 4.5) continue;
    const foot = ground.heightAt(px, pz) - 0.35;
    pieces.push(mountain(px, foot, pz, { radius:(0.95+r()*0.5)*scale, height:h, seed:r()*40, palette:ROCK[palette], sides:11, levels:5 }));
    if(r()>0.4){
      const bx = px + (r()-0.5)*1.6, bz = pz + (r()-0.5)*1.6;
      pieces.push(boulder(bx, ground.heightAt(bx, bz)+0.2*scale, bz, 0.5*scale, r()*40, ROCK[palette]));
    }
  }
  rocks(g, pieces, 'Atlas peak cluster');
  return g;
}

// Scattered manga peak clusters to fill empty land
scene.add(makePeakCluster(-52, -2, 8, 1.1, 'stone'));    // far west cliff range
scene.add(makePeakCluster(-50, 8, 6, 1.0, 'stone'));     // NW Earth border
scene.add(makePeakCluster(-24, 17, 5, 0.9, 'stone'));    // north-Earth/Fire border
scene.add(makePeakCluster(8, 1, 5, 0.8, 'forest'));      // east Fire coast (above bay)
scene.add(makePeakCluster(-25, -22, 6, 0.9, 'desert'));  // south-Wind arid
scene.add(makePeakCluster(-44, -10, 7, 1.0, 'stone'));   // W cliff line
scene.add(makePeakCluster(50, 24, 5, 1.0, 'stone'));     // NE Lightning peaks
scene.add(makePeakCluster(25, 26, 6, 1.1, 'stone'));     // N Lightning ridge
scene.add(makePeakCluster(40, -16, 5, 0.9, 'stone'));    // Water peninsula peaks
scene.add(makePeakCluster(33, -10, 4, 0.8, 'forest'));   // Water inner groves
scene.add(makePeakCluster(-32, 5, 5, 0.9, 'desert'));    // Wind-Earth border
scene.add(makePeakCluster(15, -10, 4, 0.8, 'forest'));   // SE Fire small ridge
scene.add(makePeakCluster(-22, 41, 15, 1.35, 'snow'));   // western polar crown
scene.add(makePeakCluster(19, 42, 17, 1.45, 'snow'));    // eastern polar crown
scene.add(makePeakCluster(-31, 42, 9, 1.0, 'snow'));
scene.add(makePeakCluster(-10, 40, 9, 1.0, 'snow'));
scene.add(makePeakCluster(10, 41, 9, 1.05, 'snow'));
scene.add(makePeakCluster(29, 39, 9, 1.0, 'snow'));
scene.add(makePeakCluster(70, 15, 9, 1.0, 'forest'));    // eastern highlands
scene.add(makePeakCluster(94, 8, 8, 0.9, 'forest'));
scene.add(makePeakCluster(78, 16, 11, 1.35, 'forest'));
scene.add(makePeakCluster(89, 14, 10, 1.25, 'forest'));
scene.add(makePeakCluster(31, -40, 10, 1.05, 'snow'));   // Frost Fang island
scene.add(makePeakCluster(-8, -44, 7, 0.9, 'forest'));   // Tea peninsula
scene.add(makePeakCluster(9, -57, 6, 0.82, 'forest'));   // Sea country
}
