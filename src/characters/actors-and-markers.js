import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import * as THREE from 'three';
import { LOCATIONS } from '../data/world.js';
import { journeyState } from '../core/journey-state.js';

export function buildActorsAndMarkers({ stage }) {
const {
  camera, scene,
} = stage;

function makeNaruto(){
  const g = new THREE.Group();
  const orangeM = new THREE.MeshStandardMaterial({color:0xee7a1c, roughness:0.7});
  const blueM   = new THREE.MeshStandardMaterial({color:0x215a85, roughness:0.7});
  const blueDarkM = new THREE.MeshStandardMaterial({color:0x18406b, roughness:0.75});
  const whiteM  = new THREE.MeshStandardMaterial({color:0xfaf3e0, roughness:0.95});
  const skinM   = new THREE.MeshStandardMaterial({color:0xffd6a8, roughness:0.85});
  const hairM   = new THREE.MeshStandardMaterial({color:0xf3c733, roughness:0.6, emissive:0xc09418, emissiveIntensity:0.2});
  const bandM   = new THREE.MeshStandardMaterial({color:0x2a6094, roughness:0.7});
  const plateM  = new THREE.MeshStandardMaterial({color:0xb8b8c0, metalness:0.75, roughness:0.22});
  const leafM   = new THREE.MeshStandardMaterial({color:0x244a2a, roughness:0.7});
  const eyeM    = new THREE.MeshStandardMaterial({color:0x2a76b8, roughness:0.3, emissive:0x12386a, emissiveIntensity:0.25});
  const eyeWhiteM = new THREE.MeshStandardMaterial({color:0xfafaf0, roughness:0.4});
  const whiskerM = new THREE.MeshStandardMaterial({color:0x6a3a22, roughness:0.95});

  // legs (blue pants)
  for(const off of [-0.18, 0.18]){
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.4, 4, 6), blueDarkM);
    leg.position.set(off, 0.28, 0);
    g.add(leg);
  }

  // body — orange jacket
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.55, 4, 8), orangeM);
  body.position.y = 1.0;
  g.add(body);
  // blue trim across chest (shoulders → chest stripe)
  const chestStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.22, 16), blueM);
  chestStripe.position.y = 1.32;
  g.add(chestStripe);
  // zipper line — vertical thin box
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.7, 0.02), blueM);
  zip.position.set(0, 1.05, 0.46);
  g.add(zip);

  // white fluff collar (the iconic ruff)
  const fluff = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.18, 10, 22), whiteM);
  fluff.position.y = 1.5;
  fluff.rotation.x = Math.PI/2;
  g.add(fluff);
  // fluff secondary smaller ring above for extra volume
  const fluff2 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.12, 8, 18), whiteM);
  fluff2.position.y = 1.62;
  fluff2.rotation.x = Math.PI/2;
  g.add(fluff2);

  // arms
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 6), orangeM);
  armL.position.set(-0.56, 1.0, 0.05);
  armL.rotation.z = 0.2;
  g.add(armL);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 6), orangeM);
  armR.position.set(0.56, 1.0, 0.05);
  armR.rotation.z = -0.2;
  g.add(armR);
  // expose limbs + materials for animation & transformations
  g.userData.armL = armL;
  g.userData.armR = armR;
  g.userData.mats = { orangeM, blueM, blueDarkM, skinM, hairM, eyeM, bandM, whiteM };
  // blue cuffs on arms
  for(const side of [-1, 1]){
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12), blueM);
    cuff.position.set(side*0.62, 0.72, 0.05);
    cuff.rotation.z = side*0.2;
    g.add(cuff);
  }

  // head — bigger, chibi proportions
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 18), skinM);
  head.position.y = 2.05;
  g.add(head);

  // eyes — white background + blue iris
  for(const off of [-0.16, 0.16]){
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), eyeWhiteM);
    w.position.set(off, 2.04, 0.43);
    g.add(w);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eyeM);
    e.position.set(off, 2.04, 0.48);
    g.add(e);
  }

  // whiskers — 3 thin lines on each cheek
  for(const side of [-1, 1]){
    for(let i=0;i<3;i++){
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.02), whiskerM);
      w.position.set(side*0.32, 1.94-i*0.06, 0.38);
      w.rotation.y = side*0.35;
      w.rotation.z = side*0.05;
      g.add(w);
    }
  }

  // hair — many spikes pointing OUT (anime style)
  const spikeBig = new THREE.ConeGeometry(0.14, 0.55, 5);
  const spikeMid = new THREE.ConeGeometry(0.11, 0.45, 5);
  const spikeSm  = new THREE.ConeGeometry(0.08, 0.35, 5);

  function placeSpike(x, y, z, dirX, dirY, dirZ, geo){
    const sp = new THREE.Mesh(geo, hairM);
    sp.position.set(x, y, z);
    const target = new THREE.Vector3(x+dirX, y+dirY, z+dirZ);
    sp.lookAt(target);
    sp.rotateX(Math.PI/2);
    g.add(sp);
  }

  // crown ring of spikes — point upward + outward
  for(let i=0;i<14;i++){
    const a = (i/14)*Math.PI*2 + (Math.random()-0.5)*0.15;
    const r = 0.26 + Math.random()*0.05;
    const baseY = 2.28;
    const outward = 0.55 + Math.random()*0.2;
    const up = 0.85;
    const geo = i%3===0 ? spikeBig : (i%3===1 ? spikeMid : spikeSm);
    placeSpike(Math.cos(a)*r, baseY, Math.sin(a)*r, Math.cos(a)*outward, up, Math.sin(a)*outward, geo);
  }
  // central crown spike straight up
  const center = new THREE.Mesh(spikeBig, hairM);
  center.position.set(0, 2.42, 0);
  g.add(center);
  // front fringe spikes (smaller, over forehead)
  for(let i=0;i<5;i++){
    const x = -0.22 + i*0.11 + (Math.random()-0.5)*0.04;
    placeSpike(x, 2.15, 0.32, x*1.2, 0.4, 0.7, spikeSm);
  }
  // side spikes near ears
  for(const side of [-1, 1]){
    placeSpike(side*0.42, 2.1, 0.05, side*0.7, 0.1, -0.1, spikeMid);
    placeSpike(side*0.40, 1.95, -0.15, side*0.5, -0.1, -0.4, spikeSm);
  }
  // back spikes
  for(let i=0;i<4;i++){
    const a = Math.PI + (i-1.5)*0.35;
    placeSpike(Math.cos(a)*0.28, 2.15, Math.sin(a)*0.28, Math.cos(a)*0.4, 0.3, Math.sin(a)*0.6, spikeMid);
  }

  // headband — blue cylinder around forehead
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.18, 22), bandM);
  band.position.y = 2.18;
  g.add(band);
  // headband plate — silver disc at front
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 18), plateM);
  plate.position.set(0, 2.18, 0.5);
  plate.rotation.x = Math.PI/2;
  g.add(plate);
  // leaf swirl on plate — small green spiral cone
  const leaf = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 10, Math.PI*1.6), leafM);
  leaf.position.set(0, 2.18, 0.524);
  leaf.rotation.set(-Math.PI/2, 0, 0);
  g.add(leaf);
  const leafStem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.02), leafM);
  leafStem.position.set(0, 2.04, 0.524);
  g.add(leafStem);

  // headband strap ends behind
  for(const off of [-0.18, 0.18]){
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.02), bandM);
    strap.position.set(off, 1.9, -0.45);
    strap.rotation.x = -0.25;
    g.add(strap);
  }

  g.scale.setScalar(0.95);
  return g;
}
const naruto = makeNaruto();
naruto.visible = false;
scene.add(naruto);

function makeSasuke(){
  const g = new THREE.Group();
  const shirtM = new THREE.MeshStandardMaterial({color:0x2b3a5c, roughness:0.7});   // navy high-collar
  const shirtDarkM = new THREE.MeshStandardMaterial({color:0x1d2942, roughness:0.75});
  const shortM  = new THREE.MeshStandardMaterial({color:0xe8e4d6, roughness:0.9});   // white shorts/wraps
  const skinM   = new THREE.MeshStandardMaterial({color:0xf0ddc8, roughness:0.85});
  const hairM   = new THREE.MeshStandardMaterial({color:0x20222e, roughness:0.55, emissive:0x14203a, emissiveIntensity:0.25});
  const bandM   = new THREE.MeshStandardMaterial({color:0x2a6094, roughness:0.7});
  const plateM  = new THREE.MeshStandardMaterial({color:0xb8b8c0, metalness:0.75, roughness:0.22});
  const leafM   = new THREE.MeshStandardMaterial({color:0x244a2a, roughness:0.7});
  const eyeM    = new THREE.MeshStandardMaterial({color:0x1a1a22, roughness:0.3, emissive:0x301015, emissiveIntensity:0.18});
  const eyeWhiteM = new THREE.MeshStandardMaterial({color:0xfafaf0, roughness:0.4});

  // legs (white shorts)
  for(const off of [-0.18, 0.18]){
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.4, 4, 6), shortM);
    leg.position.set(off, 0.28, 0);
    g.add(leg);
  }
  // body — navy shirt
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.55, 4, 8), shirtM);
  body.position.y = 1.0;
  g.add(body);
  // high collar (Uchiha) — tall cylinder around neck
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.5, 16, 1, true), shirtDarkM);
  collar.position.y = 1.62;
  g.add(collar);
  // Uchiha crest — small fan on the back
  const crest = new THREE.Mesh(new THREE.CircleGeometry(0.13, 12, 0, Math.PI), new THREE.MeshStandardMaterial({color:0xb23b3b, roughness:0.8, side:THREE.DoubleSide}));
  crest.position.set(0, 1.25, -0.47);
  crest.rotation.set(Math.PI, 0, 0);
  g.add(crest);

  // arms — navy upper + white forearm wraps
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 6), shirtM);
  armL.position.set(-0.56, 1.0, 0.05); armL.rotation.z = 0.2; g.add(armL);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 6), shirtM);
  armR.position.set(0.56, 1.0, 0.05); armR.rotation.z = -0.2; g.add(armR);
  g.userData.armL = armL; g.userData.armR = armR;
  g.userData.mats = { shirtM, shirtDarkM, skinM, hairM, eyeM, bandM };
  for(const side of [-1, 1]){
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 12), shortM);
    cuff.position.set(side*0.62, 0.7, 0.05); cuff.rotation.z = side*0.2; g.add(cuff);
  }

  // head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 18), skinM);
  head.position.y = 2.05; g.add(head);
  // eyes — onyx
  for(const off of [-0.16, 0.16]){
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), eyeWhiteM);
    w.position.set(off, 2.04, 0.43); g.add(w);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eyeM);
    e.position.set(off, 2.04, 0.48); g.add(e);
  }

  // hair — black duck-tail: front fringe down, back spikes up-and-out
  const spikeBig = new THREE.ConeGeometry(0.14, 0.5, 5);
  const spikeMid = new THREE.ConeGeometry(0.11, 0.42, 5);
  const spikeSm  = new THREE.ConeGeometry(0.085, 0.32, 5);
  function placeSpike(x, y, z, dirX, dirY, dirZ, geo){
    const sp = new THREE.Mesh(geo, hairM);
    sp.position.set(x, y, z);
    sp.lookAt(new THREE.Vector3(x+dirX, y+dirY, z+dirZ));
    sp.rotateX(Math.PI/2);
    g.add(sp);
  }
  // crown — moderate spikes
  for(let i=0;i<12;i++){
    const a = (i/12)*Math.PI*2;
    const r = 0.27;
    placeSpike(Math.cos(a)*r, 2.26, Math.sin(a)*r, Math.cos(a)*0.4, 0.6, Math.sin(a)*0.4, i%2?spikeMid:spikeSm);
  }
  // signature back fan — strong spikes pointing UP and BACK
  for(let i=0;i<6;i++){
    const a = Math.PI + (i-2.5)*0.28;
    placeSpike(Math.cos(a)*0.26, 2.28, Math.sin(a)*0.26, Math.cos(a)*0.5, 1.0, Math.sin(a)*0.9, i%2?spikeBig:spikeMid);
  }
  // front parted fringe — hangs down over forehead/sides
  for(let i=0;i<5;i++){
    const x = -0.24 + i*0.12;
    placeSpike(x, 2.18, 0.34, x*0.6, -0.7, 0.5, spikeMid);
  }
  for(const side of [-1, 1]){
    placeSpike(side*0.42, 2.04, 0.18, side*0.5, -0.7, 0.3, spikeMid); // long side bangs
    placeSpike(side*0.40, 2.12, -0.1, side*0.6, 0.2, -0.3, spikeSm);
  }

  // headband
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.18, 22), bandM);
  band.position.y = 2.18; g.add(band);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 18), plateM);
  plate.position.set(0, 2.18, 0.5); plate.rotation.x = Math.PI/2; g.add(plate);
  const leaf = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 10, Math.PI*1.6), leafM);
  leaf.position.set(0, 2.18, 0.524); leaf.rotation.set(-Math.PI/2, 0, 0); g.add(leaf);
  for(const off of [-0.18, 0.18]){
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.02), bandM);
    strap.position.set(off, 1.9, -0.45); strap.rotation.x = -0.25; g.add(strap);
  }

  g.scale.setScalar(0.95);
  return g;
}
const sasuke = makeSasuke();
sasuke.visible = false;
scene.add(sasuke);
const SASUKE_LAG = 0.05;  // trails behind Naruto along the route (t units)

function makeSakura(){
  const g = new THREE.Group();
  const dressM  = new THREE.MeshStandardMaterial({color:0xc0392b, roughness:0.7});   // red qipao
  const dressDarkM = new THREE.MeshStandardMaterial({color:0x8f2a1e, roughness:0.75});
  const shortM  = new THREE.MeshStandardMaterial({color:0x201e1c, roughness:0.85});   // black shorts
  const skinM   = new THREE.MeshStandardMaterial({color:0xf0ddc8, roughness:0.85});
  const hairM   = new THREE.MeshStandardMaterial({color:0xf0879f, roughness:0.55, emissive:0xb0506a, emissiveIntensity:0.15});
  const bandM   = new THREE.MeshStandardMaterial({color:0xb8302a, roughness:0.7});    // red headband cloth
  const plateM  = new THREE.MeshStandardMaterial({color:0xb8b8c0, metalness:0.75, roughness:0.22});
  const leafM   = new THREE.MeshStandardMaterial({color:0x244a2a, roughness:0.7});
  const eyeM    = new THREE.MeshStandardMaterial({color:0x3a8a5a, roughness:0.3, emissive:0x184a2a, emissiveIntensity:0.22});
  const eyeWhiteM = new THREE.MeshStandardMaterial({color:0xfafaf0, roughness:0.4});

  // legs (black shorts)
  for(const off of [-0.18, 0.18]){
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.4, 4, 6), shortM);
    leg.position.set(off, 0.28, 0);
    g.add(leg);
  }
  // body — red qipao dress
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.55, 4, 8), dressM);
  body.position.y = 1.0;
  g.add(body);
  // dark trim collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 8, 16), dressDarkM);
  collar.position.y = 1.42; collar.rotation.x = Math.PI/2;
  g.add(collar);
  // dark obi/sash accent
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 16), dressDarkM);
  sash.position.y = 0.86; g.add(sash);

  // arms
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 6), dressM);
  armL.position.set(-0.56, 1.0, 0.05); armL.rotation.z = 0.2; g.add(armL);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 6), dressM);
  armR.position.set(0.56, 1.0, 0.05); armR.rotation.z = -0.2; g.add(armR);
  g.userData.armL = armL; g.userData.armR = armR;
  g.userData.mats = { dressM, dressDarkM, skinM, hairM, eyeM, bandM };
  for(const side of [-1, 1]){
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12), dressDarkM);
    cuff.position.set(side*0.62, 0.72, 0.05); cuff.rotation.z = side*0.2; g.add(cuff);
  }

  // head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 18), skinM);
  head.position.y = 2.05; g.add(head);
  // eyes — green
  for(const off of [-0.16, 0.16]){
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), eyeWhiteM);
    w.position.set(off, 2.04, 0.43); g.add(w);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eyeM);
    e.position.set(off, 2.04, 0.48); g.add(e);
  }

  // hair — mid-length pink: soft crown, side locks hanging past shoulders, front fringe
  const spikeMid = new THREE.ConeGeometry(0.11, 0.42, 5);
  const spikeSm  = new THREE.ConeGeometry(0.085, 0.34, 5);
  function placeSpike(x, y, z, dirX, dirY, dirZ, geo){
    const sp = new THREE.Mesh(geo, hairM);
    sp.position.set(x, y, z);
    sp.lookAt(new THREE.Vector3(x+dirX, y+dirY, z+dirZ));
    sp.rotateX(Math.PI/2);
    g.add(sp);
  }
  for(let i=0;i<10;i++){
    const a = (i/10)*Math.PI*2;
    const r = 0.27;
    placeSpike(Math.cos(a)*r, 2.27, Math.sin(a)*r, Math.cos(a)*0.35, 0.5, Math.sin(a)*0.35, spikeSm);
  }
  for(const side of [-1, 1]){
    for(let i=0;i<3;i++){
      placeSpike(side*(0.40+i*0.02), 2.05-i*0.28, 0.05-i*0.05, side*0.25, -1.1, -0.15, spikeMid);
    }
  }
  for(let i=0;i<5;i++){
    const x = -0.22 + i*0.11;
    placeSpike(x, 2.18, 0.36, x*0.6, -0.6, 0.5, spikeSm);
  }
  for(let i=0;i<5;i++){
    const a = Math.PI + (i-2)*0.3;
    placeSpike(Math.cos(a)*0.28, 2.05, Math.sin(a)*0.28, Math.cos(a)*0.3, -0.9, Math.sin(a)*0.5, spikeMid);
  }

  // headband tied back in the hair (not on forehead)
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 20, Math.PI*1.3), bandM);
  band.position.set(0, 2.34, -0.05); band.rotation.set(Math.PI/2.1, 0, 0);
  g.add(band);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 16), plateM);
  plate.position.set(0, 2.5, -0.05); plate.rotation.x = Math.PI/2;
  g.add(plate);
  const leaf = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 10, Math.PI*1.6), leafM);
  leaf.position.set(0, 2.5, -0.032); leaf.rotation.set(-Math.PI/2, 0, 0);
  g.add(leaf);
  for(const off of [-0.1, 0.1]){
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.02), bandM);
    strap.position.set(off, 2.15, -0.42); strap.rotation.x = 0.3;
    g.add(strap);
  }

  g.scale.setScalar(0.95);
  return g;
}
const sakuraChar = makeSakura();
sakuraChar.visible = false;
scene.add(sakuraChar);

function makeKakashi(){
  const g = new THREE.Group();
  const shirtM  = new THREE.MeshStandardMaterial({color:0x18406b, roughness:0.7});    // dark blue base
  const vestM   = new THREE.MeshStandardMaterial({color:0x3f6b3f, roughness:0.75});   // jonin vest green
  const vestDarkM = new THREE.MeshStandardMaterial({color:0x2c4d2c, roughness:0.8});
  const pantsM  = new THREE.MeshStandardMaterial({color:0x18406b, roughness:0.75});
  const skinM   = new THREE.MeshStandardMaterial({color:0xecd0b0, roughness:0.85});
  const hairM   = new THREE.MeshStandardMaterial({color:0xd8d8dc, roughness:0.5, emissive:0x8a8a92, emissiveIntensity:0.12});
  const maskM   = new THREE.MeshStandardMaterial({color:0x2a2f3a, roughness:0.8});
  const bandM   = new THREE.MeshStandardMaterial({color:0x2a6094, roughness:0.7});
  const plateM  = new THREE.MeshStandardMaterial({color:0xb8b8c0, metalness:0.75, roughness:0.22});
  const leafM   = new THREE.MeshStandardMaterial({color:0x244a2a, roughness:0.7});
  const eyeM    = new THREE.MeshStandardMaterial({color:0x2a2a30, roughness:0.3, emissive:0x101014, emissiveIntensity:0.2});
  const eyeWhiteM = new THREE.MeshStandardMaterial({color:0xfafaf0, roughness:0.4});
  const pouchM  = new THREE.MeshStandardMaterial({color:0x3a2c1e, roughness:0.9});

  // legs
  for(const off of [-0.18, 0.18]){
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 4, 6), pantsM);
    leg.position.set(off, 0.29, 0); g.add(leg);
  }
  // thigh pouch
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.16), pouchM);
  pouch.position.set(0.32, 0.42, 0.1); g.add(pouch);

  // body — dark blue base + green jōnin vest
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.56, 4, 8), shirtM);
  body.position.y = 1.02; g.add(body);
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.62, 12, 1, true), vestM);
  vest.position.y = 1.08; g.add(vest);
  const vestHem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.14, 12), vestDarkM);
  vestHem.position.y = 0.8; g.add(vestHem);
  const vcollar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 16), vestDarkM);
  vcollar.position.y = 1.42; vcollar.rotation.x = Math.PI/2; g.add(vcollar);

  // arms
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.57, 4, 6), shirtM);
  armL.position.set(-0.58, 1.0, 0.05); armL.rotation.z = 0.2; g.add(armL);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.57, 4, 6), shirtM);
  armR.position.set(0.58, 1.0, 0.05); armR.rotation.z = -0.2; g.add(armR);
  g.userData.armL = armL; g.userData.armR = armR;
  g.userData.mats = { shirtM, vestM, skinM, hairM, eyeM, bandM, maskM };
  for(const side of [-1, 1]){
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.13, 12), pantsM);
    cuff.position.set(side*0.65, 0.7, 0.05); cuff.rotation.z = side*0.2; g.add(cuff);
  }

  // head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.51, 22, 18), skinM);
  head.position.y = 2.08; g.add(head);
  // mask covering lower face
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 14, 0, Math.PI*2, Math.PI*0.42, Math.PI*0.58), maskM);
  mask.position.y = 2.02; g.add(mask);
  // single visible eye
  {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), eyeWhiteM);
    w.position.set(0.16, 2.07, 0.44); g.add(w);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eyeM);
    e.position.set(0.16, 2.07, 0.49); g.add(e);
  }

  // hair — silver, spiked up and leaning to one side
  const spikeBig = new THREE.ConeGeometry(0.14, 0.55, 5);
  const spikeMid = new THREE.ConeGeometry(0.11, 0.46, 5);
  const spikeSm  = new THREE.ConeGeometry(0.09, 0.36, 5);
  function placeSpike(x, y, z, dirX, dirY, dirZ, geo){
    const sp = new THREE.Mesh(geo, hairM);
    sp.position.set(x, y, z);
    sp.lookAt(new THREE.Vector3(x+dirX, y+dirY, z+dirZ));
    sp.rotateX(Math.PI/2);
    g.add(sp);
  }
  for(let i=0;i<12;i++){
    const a = (i/12)*Math.PI*2;
    const r = 0.24;
    const lean = 0.5;
    placeSpike(Math.cos(a)*r, 2.34, Math.sin(a)*r, Math.cos(a)*0.5 - lean, 1.0, Math.sin(a)*0.5, i%2? spikeBig:spikeMid);
  }
  for(let i=0;i<4;i++){
    const x = -0.3 - i*0.06;
    placeSpike(x, 2.4+i*0.04, 0.05, -0.8, 0.7, 0.1, spikeSm);
  }

  // headband — tilted, covering one eye
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.19, 22, 1, true, 0, Math.PI*1.5), bandM);
  band.position.set(0, 2.2, 0); band.rotation.z = 0.18; band.rotation.y = 0.3;
  g.add(band);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 18), plateM);
  plate.position.set(-0.18, 2.22, 0.42); plate.rotation.set(Math.PI/2, 0, 0.35);
  g.add(plate);
  const leaf = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 10, Math.PI*1.6), leafM);
  leaf.position.set(-0.18, 2.22, 0.444); leaf.rotation.set(-Math.PI/2, 0, 0.35);
  g.add(leaf);
  // cloth covering the hidden eye
  const patch = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10, 0, Math.PI*2, 0, Math.PI*0.6), bandM);
  patch.position.set(-0.16, 2.04, 0.4); patch.rotation.x = 0.2;
  g.add(patch);
  for(const off of [-0.18, 0.18]){
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.02), bandM);
    strap.position.set(off, 1.95, -0.46); strap.rotation.x = -0.25;
    g.add(strap);
  }

  g.scale.setScalar(1.1);
  return g;
}
const kakashiChar = makeKakashi();
kakashiChar.visible = false;
scene.add(kakashiChar);

/* ---------- Team 7 toggle (Sakura + Kakashi companions) ---------- */
let team7Enabled = true;
try{ const _t7 = localStorage.getItem('naruto.team7'); if(_t7 !== null) team7Enabled = _t7 === '1'; }catch(_){}
const team7Btn = document.createElement('button');
team7Btn.id = 'team7-btn';
team7Btn.style.cssText = 'position:fixed;left:18px;top:58px;z-index:67;padding:7px 13px;border-radius:18px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
function syncTeam7Btn(){
  team7Btn.textContent = team7Enabled ? '👥 Équipe 7 ✓' : '👥 Équipe 7';
  team7Btn.setAttribute('aria-pressed', team7Enabled ? 'true' : 'false');
}
team7Btn.addEventListener('click', ()=>{
  team7Enabled = !team7Enabled;
  try{ localStorage.setItem('naruto.team7', team7Enabled ? '1' : '0'); }catch(_){}
  syncTeam7Btn();
});
syncTeam7Btn();
document.body.appendChild(team7Btn);


/* ---------- Naruto transformation system ---------- */
const FORMS = {
  base:  { eye:0x2a76b8, hair:0xf3c733, hairEmit:0xc09418, hairEI:0.2, body:0xee7a1c, aura:null, label:null },
  sage:  { eye:0xe8a030, hair:0xf3c733, hairEmit:0xc09418, hairEI:0.2, body:0xee7a1c,
           aura:0xf0a020, label:'仙人モード' },
  kyubi: { eye:0xdd2211, hair:0xf3a018, hairEmit:0xf0b020, hairEI:0.55, body:0xf09838,
           aura:0xee7a1c, label:'九尾チャクラモード' },
  rikudo:{ eye:0xf0c030, hair:0xffd060, hairEmit:0xf0c838, hairEI:0.7, body:0xf0c040,
           aura:0xffd060, label:'六道仙人モード' },
};

function applyTransformation(formKey){
  if(formKey === journeyState.form) return;
  journeyState.form = formKey;
  const f = FORMS[formKey];
  const m = naruto.userData.mats;
  m.eyeM.color.setHex(f.eye);
  m.eyeM.emissive.setHex(f.eye);
  m.eyeM.emissiveIntensity = formKey === 'base' ? 0.25 : 0.65;
  m.hairM.color.setHex(f.hair);
  m.hairM.emissive.setHex(f.hairEmit);
  m.hairM.emissiveIntensity = f.hairEI;
  m.orangeM.color.setHex(f.body);
  m.orangeM.emissive.setHex(formKey === 'base' ? 0x000000 : f.body);
  m.orangeM.emissiveIntensity = formKey === 'base' ? 0 : 0.15;
  // update aura color
  if(f.aura){
    auraMat.color.setHex(f.aura);
    auraMat.emissive.setHex(f.aura);
    auraActive = true;
  } else {
    auraActive = false;
  }
  // show achievement toast
  if(f.label) showAchievement(f.label, formKey);
}

// map checkpoint locations → transformations
const TRANSFORM_MAP = {
  myoboku:  'sage',
  turtle:   'kyubi',
  battlefield: 'rikudo',
};

/* ---------- chakra aura ring ---------- */
const AURA_COUNT = 24;
const auraGeo = new THREE.BufferGeometry();
const auraPositions = new Float32Array(AURA_COUNT * 3);
const auraAlphas = new Float32Array(AURA_COUNT);
auraGeo.setAttribute('position', new THREE.BufferAttribute(auraPositions, 3));
auraGeo.setAttribute('alpha', new THREE.BufferAttribute(auraAlphas, 1));
const auraMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  vertexShader:`
    attribute float alpha;
    varying float vAlpha;
    void main(){
      vAlpha = alpha;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      gl_PointSize = 6.0 * (0.5 + vAlpha * 0.5);
    }
  `,
  fragmentShader:`
    varying float vAlpha;
    uniform vec3 color;
    void main(){
      float d = length(gl_PointCoord - 0.5)*2.0;
      if(d > 1.0) discard;
      float soft = 1.0 - d*d;
      gl_FragColor = vec4(color, vAlpha * soft * 0.8);
    }
  `,
  uniforms:{ color:{value:new THREE.Color(0xee7a1c)} },
});
// forward color to uniform
Object.defineProperty(auraMat,'color',{
  get(){ return this.uniforms.color.value; },
  set(v){ this.uniforms.color.value.copy(v); },
});
auraMat.emissive = new THREE.Color(0xee7a1c); // cosmetic ref for applyTransformation
const aura = new THREE.Points(auraGeo, auraMat);
aura.frustumCulled = false;
scene.add(aura);
let auraActive = false;

function tickAura(t){
  if(!auraActive || !naruto.visible){
    aura.visible = false;
    return;
  }
  aura.visible = true;
  const cx = naruto.position.x, cy = naruto.position.y + 0.6, cz = naruto.position.z;
  for(let i = 0; i < AURA_COUNT; i++){
    const angle = (i/AURA_COUNT)*Math.PI*2 + t*1.8;
    const r = 0.9 + Math.sin(t*3 + i*0.7)*0.15;
    const h = Math.sin(t*2.5 + i*0.5)*0.4;
    auraPositions[i*3]   = cx + Math.cos(angle)*r;
    auraPositions[i*3+1] = cy + h + Math.sin(t*4 + i)*0.12;
    auraPositions[i*3+2] = cz + Math.sin(angle)*r;
    auraAlphas[i] = 0.5 + Math.sin(t*5 + i*0.9)*0.35;
  }
  auraGeo.attributes.position.needsUpdate = true;
  auraGeo.attributes.alpha.needsUpdate = true;
}

/* ---------- achievement toast ---------- */
const toastEl = document.createElement('div');
toastEl.className = 'achievement-toast';
toastEl.innerHTML = '<span class="achievement-toast__icon">✦</span><span class="achievement-toast__label"></span><span class="achievement-toast__sub"></span>';
document.body.appendChild(toastEl);

const FORM_SUBS = {
  sage:'Senjutsu maîtrisé — énergie naturelle fusionnée',
  kyubi:'Kurama apprivoisé — puissance du démon-renard',
  rikudo:'Pouvoir du Sage des Six Chemins éveillé',
};

function showAchievement(label, formKey){
  toastEl.querySelector('.achievement-toast__label').textContent = label;
  toastEl.querySelector('.achievement-toast__sub').textContent = FORM_SUBS[formKey] || '';
  toastEl.classList.add('is-visible');
  setTimeout(()=> toastEl.classList.remove('is-visible'), 3500);
}

/* ---------- camera shake ---------- */
let shakeIntensity = 0;
let shakeDecay = 0.92;

function triggerShake(intensity=0.35){
  shakeIntensity = intensity;
}

function tickShake(){
  if(shakeIntensity < 0.001){ shakeIntensity = 0; return; }
  const ox = (Math.random()-0.5) * shakeIntensity;
  const oy = (Math.random()-0.5) * shakeIntensity * 0.6;
  camera.position.x += ox;
  camera.position.y += oy;
  shakeIntensity *= shakeDecay;
}

/* ---------- checkpoint ground pulse ring ---------- */
const pulseRings = [];
const pulseGeo = new THREE.RingGeometry(0.1, 0.4, 32);
pulseGeo.rotateX(-Math.PI/2);

function emitPulse(pos, colorHex=0xd97548){
  const mat = new THREE.MeshBasicMaterial({
    color:colorHex, transparent:true, opacity:0.7, depthWrite:false, side:THREE.DoubleSide
  });
  const ring = new THREE.Mesh(pulseGeo.clone(), mat);
  ring.position.set(pos.x, 1.55, pos.z);
  scene.add(ring);
  pulseRings.push({ mesh:ring, t0:performance.now(), dur:1200 });
}

function tickPulseRings(){
  const now = performance.now();
  for(let i = pulseRings.length-1; i >= 0; i--){
    const pr = pulseRings[i];
    const k = (now - pr.t0) / pr.dur;
    if(k >= 1){
      scene.remove(pr.mesh);
      pr.mesh.geometry.dispose();
      pr.mesh.material.dispose();
      pulseRings.splice(i, 1);
      continue;
    }
    const scale = 1 + k * 12; // expand outward
    pr.mesh.scale.setScalar(scale);
    pr.mesh.material.opacity = 0.7 * (1 - k);
  }
}


/* burst particles at checkpoints */
const burstGroup = new THREE.Group();
scene.add(burstGroup);
const bursts = [];
function emitBurst(pos, colorHex=0xd97548){
  const N = 14;
  for(let i=0;i<N;i++){
    const a = (i/N)*Math.PI*2 + Math.random()*0.3;
    const up = 0.025 + Math.random()*0.03;
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 6),
      new THREE.MeshStandardMaterial({color:colorHex, emissive:colorHex, emissiveIntensity:0.6, transparent:true, opacity:1, depthWrite:false})
    );
    sphere.position.copy(pos);
    burstGroup.add(sphere);
    bursts.push({
      mesh: sphere,
      t0: performance.now(),
      dur: 900,
      vel: new THREE.Vector3(Math.cos(a)*0.055, up, Math.sin(a)*0.055),
    });
  }
}

/* ---------- labels ---------- */

function makeLabelEl(cls, text){
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  return el;
}

const labelObjs = [];
LOCATIONS.forEach(loc=>{
  if(loc.type === 'glyph'){
    const el = makeLabelEl(`wlabel wlabel--${loc.size}`, loc.ja);
    el.dataset.id = loc.id;
    const obj = new CSS2DObject(el);
    obj.position.set(loc.x, 1.0, -loc.z);
    scene.add(obj);
    labelObjs.push(obj);
  }
});

/* ---------- markers ---------- */

const markerHits = []; // for raycasting (sprites)
const markerObjs = new Map(); // id → { dom, world, data }

LOCATIONS.filter(l => l.kind).forEach(loc=>{
  // invisible hit target as a small mesh
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 12, 8),
    new THREE.MeshBasicMaterial({visible:false})
  );
  hit.position.set(loc.x, 1.0, -loc.z);
  hit.userData = { id: loc.id };
  scene.add(hit);
  markerHits.push(hit);

  // dom label
  const wrap = document.createElement('button');
  wrap.className = `wmark wmark--${loc.kind}`;
  wrap.type = 'button';
  wrap.dataset.id = loc.id;
  wrap.setAttribute('aria-label', loc.name);
  wrap.innerHTML = `<span class="wmark__pin"></span><span class="wmark__name">${loc.name}</span>`;
  const obj = new CSS2DObject(wrap);
  obj.position.set(loc.x, 2.4, -loc.z);
  scene.add(obj);

  markerObjs.set(loc.id, { dom: wrap, world: hit, data: loc, obj });

  /* The marker says what happened to it; the dossier and the tooltip decide
     what that means. Calling them directly made this file depend on one that
     loads after it — half of the cycle (docs/modules-es.md). */
  const announce = (name) => window.dispatchEvent(
    new CustomEvent(name, { detail: { id: loc.id } }),
  );
  wrap.addEventListener('click', e=>{
    e.stopPropagation();
    announce('naruto:place-activated');
  });
  wrap.addEventListener('mouseenter', ()=>{
    wrap.classList.add('is-hover');
    announce('naruto:place-entered');
  });
  wrap.addEventListener('mouseleave', ()=>{
    wrap.classList.remove('is-hover');
    announce('naruto:place-left');
  });
});

/* ---------- journey routes ---------- */

const routeGroup = new THREE.Group();
scene.add(routeGroup);

// What the builders after this one read from it.
return {
  applyTransformation, burstGroup, bursts, emitBurst, emitPulse,
  kakashiChar, markerHits, markerObjs, naruto, routeGroup, sakuraChar,
  sasuke, SASUKE_LAG, get team7Enabled() { return team7Enabled; },
  tickAura, tickPulseRings, tickShake, TRANSFORM_MAP, triggerShake,
};
}
