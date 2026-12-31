import { FaceSculptor, type FaceSpec } from '../face';
import { hairCap } from '../hair';
import { fishAt } from '../wardrobe/extras';
import type { Person } from './person';

const HAIR = 0x7a2f3c;
const STREAK = 0xa8485a;

const FACE: FaceSpec = {
  skin: 0xf4b796,
  blush: 0xe85a5a,
  jaw: 1.1,
  chin: 0.03,
  eye: { x: 0.35, y: 0.03, width: 0.235, height: 0.25, iris: 0x2f8f9c, lid: 0.55, lash: 1.6, shadow: 0x6fb8c4 },
  brow: { color: 0x5f2430, y: 0.41, length: 0.42, thickness: 0.026, arch: 0.11, tilt: -0.05 },
  nose: { width: 0.042, height: 0.036, depth: 0.048, y: -0.17 },
  smile: { width: 0.3, curve: 0.08, skew: -0.04, y: -0.46, color: 0xc4263c },
};

export const pura: Person = {
  name: 'Pura',
  trade: 'peixeira da lonxa',
  skin: FACE.skin,
  hair: { color: HAIR, streak: STREAK },
  outfit: { head: 'bun', body: 'fishwife', extra: 'fish', shoes: 'wellies', thread: 'net' },
  head(sculpt) {
    new FaceSculptor(sculpt, FACE).head().nose(0xee8f7a).mouths('even');
    hairCap(sculpt, {
      color: HAIR,
      streak: STREAK,
      lift: 0.018,
      crown: 0.026,
      columns: 16,
      rows: 3,
      flare: () => 0,
      line: (around) => {
        const side = Math.abs(around);
        return side > 1.2 ? -0.42 : 0.76 - side * 0.14 + Math.exp(-(((around - 0.25) / 0.2) ** 2)) * 0.12;
      },
    });
    for (const side of [-1, 1]) sculpt.blob([side * 0.345, 1.025, 0.012], [0.026, 0.026, 0.026], 5, 3, { bone: 'head', color: 0x5fe3c0, glow: 0.2 });
  },
  prop(sculpt) {
    sculpt.hidden('prop', [-0.376, 0.44, 0.03], (piece) => fishAt(piece, 'foreArmR', [-0.385, 0.36, 0.06], 0.25, 1, 0x6fa3d8));
  },
};
