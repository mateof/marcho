import { Color } from 'three';
import { SIDES } from '../limbs';
import { Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { foot } from '../wardrobe/shoes';

export function seatedLegs(sculpt: Sculpt, trousers: number, shoes: number, socks = 0xfff6e6): void {
  const cloth = new Color(trousers);
  const fold = cloth.clone().multiplyScalar(0.72);
  for (const side of SIDES) {
    sculpt.loft({
      sides: 7,
      front: [0, 1, 0.35],
      bone: 'hips',
      color: ({ v }) => cloth.clone().lerp(fold, v > 0.92 ? 1 : 0),
      stations: [
        { at: [side * 0.09, 0.42, -0.06], x: 0.1, z: 0.1 },
        { at: [side * 0.105, 0.42, 0.12], x: 0.098, z: 0.094 },
        { at: [side * 0.112, 0.385, 0.25], x: 0.092, z: 0.09 },
        { at: [side * 0.114, 0.29, 0.29], x: 0.082, z: 0.082 },
        { at: [side * 0.114, 0.15, 0.285], x: 0.08, z: 0.08 },
      ],
    });
    const shoe = new Sculpt(sculpt.detail);
    foot(shoe, side, [[-0.078, 0.045, 0, 0], [-0.065, 0.046, 0.052, 0.045], [0.07, 0.044, 0.066, 0.044], [0.14, 0.04, 0.05, 0.034], [0.158, 0.036, 0, 0]], ({ y }) => new Color(y < 0.026 ? TONES.brass : shoes));
    shoe.loft({ sides: 6, bone: side > 0 ? 'shinL' : 'shinR', color: socks, stations: [{ at: [side * 0.11, 0.06, -0.005], x: 0.052, z: 0.052 }, { at: [side * 0.112, 0.2, -0.005], x: 0.054, z: 0.054 }] });
    sculpt.merge(shoe.scaled(1, [0, 0, 0], [0, 0, 0.29]));
  }
}
