/* The painted ground: grass, the road out of the great gate, the village floor
   with its streets, plaza and canal, fading into the atlas at its edge. */
import * as THREE from 'three';
import { NarutoKonohaPlan as plan } from '../../data/konoha-plan.js';
import { POLY_MAIN } from '../../data/world.js';
import { rng, painted, canvasTexture } from './paint.js';

const CX = plan.CENTER.x, CZ = plan.CENTER.z, GY = plan.GROUND_Y;
// The sheet covers this rectangle of the world.
const GROUND = { x0: -22, x1: 16, z0: -20, z1: 13 };

function groundTexture(px) {
  const { x0, x1, z0, z1 } = GROUND;
  const W = Math.round((x1 - x0) * px), H = Math.round((z1 - z0) * px);
  const sx = (x) => (x - x0) * px, sz = (z) => (z - z0) * px;
  return canvasTexture(W, H, (g) => {
    const r = rng(77);
    g.save();
    g.beginPath();
    POLY_MAIN.forEach(([x, y], i) => (i ? g.lineTo(sx(x), sz(-y)) : g.moveTo(sx(x), sz(-y))));
    g.clip();
    // Grass, brushed.
    g.fillStyle = '#6f9d44'; g.fillRect(0, 0, W, H);
    const greens = ['#7fb04c', '#5f8e3d', '#8dbb52', '#548237', '#98c25a'];
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = greens[Math.floor(r() * greens.length)];
      g.globalAlpha = 0.25 + r() * 0.35;
      g.beginPath();
      g.ellipse(r() * W, r() * H, 4 + r() * 22, 2 + r() * 8, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // Forest floor in the shade around the village.
    const shade = g.createRadialGradient(sx(CX), sz(CZ), 9 * px, sx(CX), sz(CZ), 17 * px);
    shade.addColorStop(0, 'rgba(32,70,40,.55)'); shade.addColorStop(1, 'rgba(32,70,40,0)');
    g.fillStyle = shade; g.fillRect(0, 0, W, H);
    // The road out of the great gate.
    const road = (width, color) => {
      g.strokeStyle = color; g.lineWidth = width * px; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx(CX), sz(CZ + plan.RZ - 0.2));
      g.bezierCurveTo(sx(CX + 0.2), sz(CZ + 10.5), sx(CX - 2.6), sz(CZ + 11.5), sx(CX - 1.4), sz(CZ + 15.5));
      g.stroke();
    };
    road(1.3, '#a98a55'); road(1.05, '#dcc088');
    // The village floor.
    const oval = (grow) => { g.beginPath(); g.ellipse(sx(CX), sz(CZ), (plan.RX + grow) * px, (plan.RZ + grow) * px, 0, 0, Math.PI * 2); };
    g.fillStyle = '#b79a64'; oval(0.28); g.fill();
    g.fillStyle = '#d8be88'; oval(-0.12); g.fill();
    g.save(); oval(-0.12); g.clip();
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = ['#e6cf9c', '#c7a974', '#cdb682', '#9fae5c', '#e0c48c'][Math.floor(r() * 5)];
      g.globalAlpha = 0.45;
      g.beginPath();
      g.ellipse(sx(CX + (r() - 0.5) * 18), sz(CZ + (r() - 0.5) * 14), 3 + r() * 14, 2 + r() * 7, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    const line = (points, width, color) => {
      g.strokeStyle = color; g.lineWidth = width * px; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      points.forEach(([x, z], i) => (i ? g.lineTo(sx(CX + x), sz(CZ + z)) : g.moveTo(sx(CX + x), sz(CZ + z))));
      g.stroke();
    };
    plan.STREETS.forEach((s) => line(s.points, s.half * 2 + 0.07, '#9a7a4c'));
    plan.STREETS.forEach((s) => line(s.points, s.half * 2, s.kind === 'avenue' ? '#f3dfae' : '#e9cf98'));
    g.fillStyle = '#9a7a4c'; g.beginPath(); g.arc(sx(CX), sz(CZ), 2.13 * px, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f1dcaa'; g.beginPath(); g.arc(sx(CX), sz(CZ), 2.06 * px, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(154,122,76,.6)'; g.lineWidth = 2;
    for (const ring of [1.75, 1.9]) { g.beginPath(); g.arc(sx(CX), sz(CZ), ring * px, 0, Math.PI * 2); g.stroke(); }
    line(plan.CANAL.points, plan.CANAL.half * 2 + 0.18, '#8d8168');
    line(plan.CANAL.points, plan.CANAL.half * 2 + 0.04, '#3f7f98');
    line(plan.CANAL.points, plan.CANAL.half * 1.4, '#62b4c8');
    g.setLineDash([px * 0.26, px * 0.85]); line(plan.CANAL.points, 0.035, '#e9fbff'); g.setLineDash([]);
    const ground = plan.landmark('training-ground');
    g.fillStyle = '#c09a62'; g.beginPath(); g.arc(sx(CX + ground.x), sz(CZ + ground.z), ground.r * px, 0, Math.PI * 2); g.fill();
    g.restore();
    g.restore();
    // Fade the sheet into the atlas around it.
    g.globalCompositeOperation = 'destination-in';
    g.save();
    g.translate(sx(CX), sz(CZ)); g.scale(1, 0.82);
    const fade = g.createRadialGradient(0, 0, 11 * px, 0, 0, 17.5 * px);
    fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(-W, -H * 1.5, W * 2, H * 3);
    g.restore();
    g.globalCompositeOperation = 'source-over';
  }, { repeat: false, anisotropy: 16 });
}

export function paintGround(parent, { lite }) {
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND.x1 - GROUND.x0, GROUND.z1 - GROUND.z0),
    painted({ map: groundTexture(lite ? 27 : 46), vertexColors: false, brush: 0.08, scale: 5, boost: 1.28, transparent: true }),
  );
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set((GROUND.x0 + GROUND.x1) / 2, GY + 0.032, (GROUND.z0 + GROUND.z1) / 2);
  sheet.receiveShadow = true;
  sheet.name = 'Konoha painted ground';
  // Drawn before the other see-through things, or a faint one laid just above it
  // (Pain's crater) would hide it. Where the sheet is empty, nothing is drawn:
  // otherwise the rectangle's corners would hide the sea.
  sheet.renderOrder = -1;
  sheet.material.alphaTest = 0.004;
  parent.add(sheet);
}
