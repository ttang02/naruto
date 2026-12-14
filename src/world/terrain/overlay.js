/* What is drawn over the land: the territory boundaries and the cumulus clouds. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from '../konoha/paint.js';
import { cumulusGeometry } from '../environment/shapes.js';

export function buildTerrainOverlay({ stage }) {
const {
  scene,
} = stage;


// ---------- territory boundaries ----------
function makeBoundary(pts, color=0xc8a572, opacity=0.55){
  const v = pts.map(p => new THREE.Vector3(p[0], 1.6, -p[1]));
  const curve = new THREE.CatmullRomCurve3(v, false, 'catmullrom', 0.3);
  const samp = curve.getPoints(Math.max(60, pts.length*16));
  const geo = new THREE.BufferGeometry().setFromPoints(samp);
  const mat = new THREE.LineDashedMaterial({
    color, dashSize:1.4, gapSize:0.9,
    transparent:true, opacity,
    depthWrite:false,
  });
  const line = new THREE.Line(geo, mat);
  line.computeLineDistances();
  line.renderOrder = 2;
  return line;
}

const boundaryGroup = new THREE.Group();
// Feu / Terre (NW)
boundaryGroup.add(makeBoundary([[-23,22],[-25,16],[-25,10],[-23,4],[-22,-2],[-22,-8]]));
// Feu / Vent (S)
boundaryGroup.add(makeBoundary([[-22,-8],[-15,-10],[-6,-11],[2,-10],[8,-9]]));
// Feu / Foudre & Givre (N)
boundaryGroup.add(makeBoundary([[-23,22],[-12,24],[-2,25],[8,24],[16,21],[22,16]]));
// Feu / mer (E)
boundaryGroup.add(makeBoundary([[22,16],[23,10],[22,4],[20,-2],[16,-6],[12,-9],[8,-9]]));
// Terre / Vent (W)
boundaryGroup.add(makeBoundary([[-25,4],[-32,2],[-40,-2],[-48,-4]]));
// Terre limites nord (avec neutre)
boundaryGroup.add(makeBoundary([[-23,22],[-30,21],[-38,22],[-46,20]],0xa8896c,0.4));
scene.add(boundaryGroup);

// boundary marker dots at corners for engineered feel
const boundaryPts = [[-22,-8],[-23,22],[22,16],[8,-9],[-25,10]];
boundaryPts.forEach(([x,y])=>{
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.7, 24),
    new THREE.MeshBasicMaterial({color:0xc8a572, transparent:true, opacity:0.55, side:THREE.DoubleSide})
  );
  m.rotation.x = -Math.PI/2;
  m.position.set(x, 1.55, -y);
  scene.add(m);
});

/* ---------- clouds ---------- */
// Cumulus out over the sea, where they frame the atlas without hiding it:
// x, height, z, size.
const cumulus = [
  [-78, 22, -28, 2.6], [-74, 25, 20, 2.1], [-46, 24, 52, 2.4], [-6, 21, -68, 1.6], [16, 27, 66, 1.9],
  [48, 23, 36, 2.2], [64, 26, -34, 2.8], [112, 22, 14, 2.3], [46, 29, -40, 1.5], [-62, 28, -52, 1.8],
  [80, 24, 44, 1.7], [-30, 20, 22, 0.8], [56, 21, 12, 0.7],
];
const clouds = new THREE.Mesh(mergeGeometries(cumulus.map(([x,y,z,size], i) => cumulusGeometry(i*3.7).scale(size, size*0.9, size).translate(x, y, z)), false),
  painted({ brush:0.03, scale:0.6, boost:1.62 }));
clouds.name = 'Atlas cumulus';
scene.add(clouds);

/* ---------- Naruto figure (chibi episode-style) ---------- */
}
