/* The shores: a cliff under every coastline, down into the sea, with a sandy
   lip and an ink line along its edge. */
import * as THREE from 'three';
import { fbm, smooth, painted } from '../konoha/paint.js';

// y, how far out from the coastline, and which pigment the row takes.
const PROFILE = [[0.1, 0, 'lip'], [-0.22, 0.16, 'lip'], [-0.3, 0.12, 'rock'], [-1.15, 0.3, 'rock'], [-1.9, 0.42, 'shade'], [-2.9, 0.78, 'shade']];
const SHORES = {
  grass: { lip: 0xf2dc9c, rock: 0xd6ae7e, shade: 0xae866c },
  sand: { lip: 0xf6e0a4, rock: 0xe4b270, shade: 0xc28c5c },
  snow: { lip: 0xf4fbff, rock: 0xb8d2e6, shade: 0x8aa8c8 },
};

function outwardNormals(poly) {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    area += ax * by - bx * ay;
  }
  const turn = area > 0 ? 1 : -1;
  return poly.map((_, i) => {
    const [ax, ay] = poly[(i - 1 + poly.length) % poly.length], [bx, by] = poly[(i + 1) % poly.length];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    return [((by - ay) / length) * turn, (-(bx - ax) / length) * turn];
  });
}

export function raiseShores(parent, shores) {
  const position = [], color = [], ink = [];
  const mix = new THREE.Color();
  for (const { poly, biome } of shores) {
    const pigments = SHORES[biome];
    const normals = outwardNormals(poly);
    // Map coordinates: y is north, the world's -z.
    const point = (i, row) => {
      const k = i % poly.length;
      const [x, y] = poly[k], [nx, ny] = normals[k];
      const [height, out] = PROFILE[row];
      const rough = row > 1 ? (fbm(x * 1.4 + row * 7, y * 1.4) - 0.5) * 0.5 : 0;
      return [x + nx * (out + rough), height + rough * 0.3, -(y + ny * (out + rough))];
    };
    for (let i = 0; i < poly.length; i++) {
      for (let row = 0; row < PROFILE.length - 1; row++) {
        const a = point(i, row), b = point(i, row + 1), c = point(i + 1, row + 1), d = point(i + 1, row);
        mix.set(pigments[PROFILE[row + 1][2]]);
        mix.multiplyScalar(0.88 + smooth(0.35, 0.65, fbm(a[0] * 0.9 + row, a[2] * 0.9)) * 0.24);
        for (const p of [a, b, c, a, c, d]) { position.push(...p); color.push(mix.r, mix.g, mix.b); }
      }
      const a = point(i, 0), b = point(i + 1, 0);
      ink.push(a[0], a[1] + 0.02, a[2], b[0], b[1] + 0.02, b[2]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  const cliffs = new THREE.Mesh(geometry, painted({ brush: 0.18, scale: 2.2, boost: 1.52, side: THREE.DoubleSide }));
  cliffs.name = 'Atlas coast cliffs';
  cliffs.receiveShadow = true;
  parent.add(cliffs);

  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(ink, 3));
  const lip = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: 0x4a3426, transparent: true, opacity: 0.6 }));
  lip.name = 'Atlas coast ink';
  parent.add(lip);
}
