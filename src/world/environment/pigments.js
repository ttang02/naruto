/* What the ground is painted with, country by country. */
import * as THREE from 'three';
import { fbm, smooth } from '../konoha/paint.js';

// What the ground of each kind of country is painted with.
const PIGMENTS = {
  grass: { rock: 0xb09878, beach: 0xf0da98 },
  sand: { rock: 0xcf9a5e, beach: 0xf6e0a4 },
  snow: { rock: 0xa3bcd2, beach: 0xeef8fd },
};
export function biomeOf(color){
  const hsl = color.getHSL({}, THREE.SRGBColorSpace);
  if(hsl.l > 0.74) return 'snow';
  return hsl.h > 0.07 && hsl.h < 0.135 && hsl.l > 0.45 ? 'sand' : 'grass';
}
function tone(color, hue, saturation, light){
  const hsl = color.getHSL({}, THREE.SRGBColorSpace);
  return new THREE.Color().setHSL(hsl.h + hue, Math.min(1, Math.max(0, hsl.s + saturation)), Math.min(1, Math.max(0, hsl.l + light)), THREE.SRGBColorSpace);
}

/* Flat patches of lighter and darker pigment, bare rock where the slope is
   steep, snow on the summits and a beach along the water. */
export function paintGround(geometry, shoreDistance){
  const at = geometry.attributes.position, normal = geometry.attributes.normal, color = geometry.attributes.color;
  const base = new THREE.Color(), mix = new THREE.Color(), pigment = new THREE.Color(), snow = new THREE.Color(0xf4faff);
  for(let i=0; i<at.count; i++){
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    if(y < -1) continue;
    base.fromBufferAttribute(color, i);
    const biome = biomeOf(base);
    const patch = fbm(x*0.2, z*0.2), grain = fbm(x*0.85+31, z*0.85);
    mix.copy(base)
      .lerp(tone(base, -0.025, 0.06, 0.09), smooth(0.53, 0.575, patch))
      .lerp(tone(base, 0.035, 0.02, -0.085), smooth(0.47, 0.425, patch))
      .lerp(tone(base, 0.02, 0, -0.05), smooth(0.66, 0.7, grain)*0.7);
    mix.lerp(pigment.set(PIGMENTS[biome].rock), smooth(0.84, 0.7, normal.getY(i) + (grain-0.5)*0.1));
    mix.lerp(snow, smooth(5.3, 5.8, y + (fbm(x*0.6, z*0.6)-0.5)*2.4));
    mix.lerp(pigment.set(PIGMENTS[biome].beach), 1 - smooth(0.55, 0.75, shoreDistance[i] + (grain-0.5)*0.9));
    mix.multiplyScalar(0.95 + Math.min(0.14, Math.max(0, y)*0.024));
    color.setXYZ(i, mix.r, mix.g, mix.b);
  }
  color.needsUpdate = true;
}
