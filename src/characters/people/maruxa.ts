import { Color } from 'three';
import { FaceSculptor, type FaceSpec } from '../face';
import { hairCap } from '../hair';
import type { Sculpt } from '../Sculpt';
import type { Person } from './person';
import { TONES } from '../tones';

const HAIR = 0xa4552a;
const STREAK = 0x7a3a22;

const FACE: FaceSpec = {
  skin: 0xf7c3a0,
  blush: 0xf07a63,
  jaw: 1.02,
  eye: { x: 0.36, y: 0.02, width: 0.25, height: 0.29, iris: 0x5fa03c, lid: 0.76, lash: 1 },
  brow: { color: 0x7a3a22, y: 0.43, length: 0.4, thickness: 0.021, arch: 0.07, tilt: -0.1 },
  nose: { width: 0.032, height: 0.028, depth: 0.03, y: -0.19 },
  smile: { width: 0.27, curve: 0.085, skew: 0.02, y: -0.45, color: 0x8a2f3a },
  freckles: 0xd98a62,
};

const braid = (sculpt: Sculpt, side: number): void => {
  const beads = 8;
  sculpt.loft({
    sides: 5,
    bone: 'head',
    color: ({ v }) => new Color(v > 0.74 && v < 0.8 ? 0xff5a4a : Math.round(v * beads) % 2 ? HAIR : STREAK),
    stations: Array.from({ length: beads + 1 }, (_, index) => {
      const share = index / beads;
      const size = index === beads ? 0 : index === beads - 2 ? 0.026 : (index % 2 ? 0.05 : 0.033) * (1 - share * 0.15);
      return { at: [side * (0.31 + share * 0.12), 1.03 - share * 0.28 - share * share * 0.02, 0.06 + share * 0.06], x: size, z: size };
    }),
  });
  sculpt.blob([side * 0.4, 0.807, 0.105], [0.042, 0.02, 0.042], 5, 2, { bone: 'head', color: 0xff5a4a });
};

export const maruxa: Person = {
  name: 'Maruxa',
  trade: 'pataqueira',
  skin: FACE.skin,
  hair: { color: HAIR, streak: STREAK },
  outfit: { head: 'straw', body: 'farmer', extra: 'potatoes', shoes: 'clogs', thread: 'wool' },
  head(sculpt) {
    new FaceSculptor(sculpt, FACE).head().nose().freckles().mouths('gap');
    hairCap(sculpt, {
      color: HAIR,
      streak: STREAK,
      lift: 0.03,
      crown: 0.014,
      columns: 17,
      rows: 2,
      line: (around) => {
        const side = Math.abs(around);
        return Math.max(-0.5, 0.64 - side * 0.2 - Math.max(0, side - 0.72) * 1.9) + Math.exp(-(((around + 0.18) / 0.2) ** 2)) * 0.2;
      },
    });
    for (const side of [-1, 1]) braid(sculpt, side);
  },
  prop(sculpt) {
    sculpt.hidden('prop', [-0.376, 0.44, 0.03], (piece) => {
      piece.blob([-0.385, 0.375, 0.062], [0.072, 0.056, 0.058], 6, 4, { bone: 'foreArmR', color: 0xd9a35c });
      piece.blob([-0.37, 0.39, 0.115], [0.01, 0.01, 0.006], 4, 2, { bone: 'foreArmR', color: TONES.wood });
      piece.blob([-0.41, 0.36, 0.11], [0.009, 0.009, 0.006], 4, 2, { bone: 'foreArmR', color: TONES.wood });
    });
  },
};
