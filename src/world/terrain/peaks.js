/* The mountain ranges and the polar crowns. */
import * as THREE from 'three';

export function buildTerrainPeaks({ stage }) {
const {
  scene,
} = stage;


/* ---------- ambient terrain fillers ---------- */

// Stylized mountain peak cluster — fills empty land
function makePeakCluster(cx, cy, count=6, scale=1.0, palette='stone', baseY=1.2){
  const g = new THREE.Group();
  const cz = -cy;
  let palA, palB, palC;
  if(palette === 'stone'){
    palA = new THREE.MeshStandardMaterial({color:0x9a8e7c, roughness:1, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x7a6e5c, roughness:1, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0xb0a48c, roughness:1, flatShading:true});
  } else if(palette === 'forest'){
    palA = new THREE.MeshStandardMaterial({color:0x6a8a5a, roughness:1, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x4a6a3a, roughness:1, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0x7a9a6a, roughness:1, flatShading:true});
  } else if(palette === 'desert'){
    palA = new THREE.MeshStandardMaterial({color:0xb89568, roughness:1, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x886a40, roughness:1, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0xc8a878, roughness:1, flatShading:true});
  } else if(palette === 'volcanic'){
    palA = new THREE.MeshStandardMaterial({color:0x5a4a4a, roughness:1, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x3a2a2a, roughness:1, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0x7a6060, roughness:1, flatShading:true});
  } else if(palette === 'snow'){
    palA = new THREE.MeshStandardMaterial({color:0xc5e1e2, roughness:0.9, flatShading:true});
    palB = new THREE.MeshStandardMaterial({color:0x80b7bd, roughness:0.82, flatShading:true});
    palC = new THREE.MeshStandardMaterial({color:0xf0f7f2, roughness:0.95, flatShading:true});
  }
  const pal = [palA, palB, palC];
  for(let i=0;i<count;i++){
    const a = (i/count)*Math.PI*2 + Math.random()*0.6;
    const r = Math.random()*3.5*scale;
    const h = (1.8 + Math.random()*2.4) * scale;
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry((0.65+Math.random()*0.45)*scale, h, 5),
      pal[i%3]
    );
    peak.position.set(cx + Math.cos(a)*r, baseY+h/2, cz + Math.sin(a)*r);
    peak.rotation.y = Math.random()*Math.PI;
    g.add(peak);
    // chunky base boulder
    if(Math.random()>0.4){
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55*scale, 0), pal[(i+1)%3]);
      b.position.set(peak.position.x + (Math.random()-0.5)*1.2, baseY+0.4*scale, peak.position.z + (Math.random()-0.5)*1.2);
      b.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
      g.add(b);
    }
  }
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
scene.add(makePeakCluster(-22, 41, 15, 1.35, 'snow', 4.1));   // western polar crown
scene.add(makePeakCluster(19, 42, 17, 1.45, 'snow', 4.2));    // eastern polar crown
scene.add(makePeakCluster(-31, 42, 9, 1.0, 'snow', 3.8));
scene.add(makePeakCluster(-10, 40, 9, 1.0, 'snow', 3.8));
scene.add(makePeakCluster(10, 41, 9, 1.05, 'snow', 3.9));
scene.add(makePeakCluster(29, 39, 9, 1.0, 'snow', 3.8));
scene.add(makePeakCluster(70, 15, 9, 1.0, 'forest', 2.6));    // eastern highlands
scene.add(makePeakCluster(94, 8, 8, 0.9, 'forest', 2.5));
scene.add(makePeakCluster(78, 16, 11, 1.35, 'forest', 2.9));
scene.add(makePeakCluster(89, 14, 10, 1.25, 'forest', 2.8));
scene.add(makePeakCluster(31, -40, 10, 1.05, 'snow', 3.2));   // Frost Fang island
scene.add(makePeakCluster(-8, -44, 7, 0.9, 'forest'));   // Tea peninsula
scene.add(makePeakCluster(9, -57, 6, 0.82, 'forest'));   // Sea country
// villages — episode-accurate stylizations
// showcase pedestal — frames each village as a featured landmark
// (stone dais + glowing accent rim + ground halo + lantern ring)
function makeShowcaseBase(cx, cy, r, accent, stone=0x9a8c70){
  const g = new THREE.Group();
  const cz = -cy;
  // dais (tapered cylinder, top flush with village floor ~1.2)
  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(r+0.8, r+1.6, 1.2, 56),
    new THREE.MeshStandardMaterial({color:stone, roughness:0.95, transparent:true, opacity:0.32, depthWrite:false})
  );
  dais.position.set(cx, 0.68, cz);
  dais.receiveShadow = true;
  g.add(dais);
  // accent rim ring at top edge
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(r+0.82, 0.14, 10, 80),
    new THREE.MeshStandardMaterial({color:accent, roughness:0.45, emissive:accent, emissiveIntensity:0.7})
  );
  rim.position.set(cx, 1.27, cz); rim.rotation.x = Math.PI/2;
  g.add(rim);
  // glowing ground halo (two rings — inner bright + outer soft)
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(r+1.4, r+3.2, 80),
    new THREE.MeshBasicMaterial({color:accent, transparent:true, opacity:0.28,
      side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false})
  );
  halo.rotation.x = -Math.PI/2; halo.position.set(cx, 0.5, cz);
  g.add(halo);
  const halo2 = new THREE.Mesh(
    new THREE.RingGeometry(r+0.9, r+1.5, 80),
    new THREE.MeshBasicMaterial({color:accent, transparent:true, opacity:0.4,
      side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false})
  );
  halo2.rotation.x = -Math.PI/2; halo2.position.set(cx, 0.52, cz);
  g.add(halo2);
  // lantern ring — posts + glowing lamps around the rim
  const postM = new THREE.MeshStandardMaterial({color:0x4a3a2a, roughness:0.9});
  const lampM = new THREE.MeshStandardMaterial({color:accent, emissive:accent, emissiveIntensity:1.5, roughness:0.4});
  const NL = Math.max(8, Math.round(r*1.4));
  const lampGeo = new THREE.SphereGeometry(0.17, 10, 8);
  const lampInst = new THREE.InstancedMesh(lampGeo, lampM, NL);
  const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05,0.07,1.0,6), postM, NL);
  const d = new THREE.Object3D();
  for(let i=0;i<NL;i++){
    const a = (i/NL)*Math.PI*2;
    const px = cx + Math.cos(a)*(r+0.45), pz = cz + Math.sin(a)*(r+0.45);
    d.position.set(px, 1.72, pz); d.rotation.set(0,0,0); d.scale.set(1,1,1); d.updateMatrix();
    postInst.setMatrixAt(i, d.matrix);
    d.position.set(px, 2.28, pz); d.updateMatrix();
    lampInst.setMatrixAt(i, d.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  lampInst.instanceMatrix.needsUpdate = true;
  postInst.castShadow = true;
  g.add(postInst); g.add(lampInst);
  return g;
}
}
