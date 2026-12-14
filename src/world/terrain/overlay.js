/* What is drawn over the land: the mountain icon, the territory boundaries and the static clouds. */
import * as THREE from 'three';

export function buildTerrainOverlay({ stage }) {
const {
  scene,
} = stage;


// stylized mountain icons — flat extruded pictograms (Iwa, Iron) on land only
function makeMountainIcon(cx, cz, scale=1, color=0x7a8a6a){
  const shape = new THREE.Shape();
  shape.moveTo(-1.6,0); shape.lineTo(-0.6,1.4); shape.lineTo(0.0,0.6);
  shape.lineTo(0.6,1.7); shape.lineTo(1.6,0); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {depth:0.25, bevelEnabled:false, curveSegments:1});
  geo.rotateX(Math.PI/2); geo.scale(1,1,-1);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color, roughness:0.95}));
  m.position.set(cx, 1.25, -cz);
  m.scale.setScalar(scale);
  return m;
}
// Iwa region pictogram
scene.add(makeMountainIcon(-40, 14, 1.6, 0x6f8359));
// (Iron country mountain icon removed — replaced by makeIronCountry full landmark)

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
/* ---------- static clouds (decorative, no movement) ---------- */
function makeStaticCloud(x, y, z, s=1){
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color:0xffffff, roughness:1,
    emissive:0xf8f8f8, emissiveIntensity:0.1,
    transparent:true, opacity:0.55,
    flatShading:false, depthWrite:false,
  });
  const n = 3 + Math.floor(Math.random()*3);
  for(let i = 0; i < n; i++){
    const r = (0.6 + Math.random()*0.5) * s;
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), mat);
    puff.position.set(
      (Math.random()-0.5) * s * 3.5,
      (Math.random()-0.3) * s * 0.4,
      (Math.random()-0.5) * s * 1.8
    );
    g.add(puff);
  }
  g.position.set(x, y, z);
  return g;
}
// scattered fixed clouds across sky
const staticClouds = [
  [-40, 22, -15, 1.2], [-10, 25, -30, 1.0], [20, 20, -20, 1.4],
  [50, 23, -10, 0.9],  [-55, 24, 5, 1.1],   [35, 26, -35, 1.0],
  [-25, 21, 20, 1.3],  [10, 28, 15, 0.8],    [60, 22, 10, 1.0],
  [-45, 27, -25, 0.7], [0, 24, -40, 1.1],    [40, 25, 20, 0.9],
];
staticClouds.forEach(([x,y,z,s]) => scene.add(makeStaticCloud(x, y, z, s)));

/* ---------- Naruto figure (chibi episode-style) ---------- */
}
