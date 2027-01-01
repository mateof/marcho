import { FaceSculptor, type FaceSpec } from '../face';
import { hairCap, lock } from '../hair';
import type { Person } from './person';
import { TONES } from '../tones';

const HAIR = 0x3a2230;
const STREAK = 0x5f3a44;

const FACE: FaceSpec = {
  skin: 0xdd9a70,
  blush: 0xd95a52,
  jaw: 0.98,
  chin: 0.03,
  ears: false,
  eye: { x: 0.35, y: 0.03, width: 0.24, height: 0.29, iris: 0x9a5a24, lid: 0.72, lash: 1.4 },
  brow: { color: HAIR, y: 0.43, length: 0.38, thickness: 0.02, arch: 0.1, tilt: 0.02 },
  nose: { width: 0.03, height: 0.03, depth: 0.036, y: -0.18 },
  smile: { width: 0.29, curve: 0.11, skew: 0, y: -0.45, color: 0xa82440 },
};

export const carmina: Person = {
  name: 'Carmiña',
  trade: 'muiñeira',
  skin: FACE.skin,
  hair: { color: HAIR, streak: STREAK },
  outfit: { head: 'kerchief', body: 'miller', extra: 'sieve', shoes: 'slippers', thread: 'corn' },
  head(sculpt) {
    new FaceSculptor(sculpt, FACE).head().nose().mouths('even');
    hairCap(sculpt, {
      color: HAIR,
      streak: STREAK,
      lift: 0.02,
      crown: 0.02,
      columns: 16,
      rows: 2,
      line: (around) => Math.max(-0.5, 0.8 - Math.abs(around) * 0.34 - Math.max(0, Math.abs(around) - 0.8) * 1.5),
    });
    for (const side of [-1, 1]) {
      sculpt.blob([side * 0.322, 1.0, 0.07], [0.022, 0.036, 0.022], 5, 3, { bone: 'head', color: TONES.gold, glow: 0.25 });
      lock(sculpt, { points: [[side * 0.3, 1.2, 0.16], [side * 0.335, 1.12, 0.14], [side * 0.325, 1.04, 0.13], [side * 0.35, 0.99, 0.13]], sizes: [0.02, 0.034, 0.026, 0], color: STREAK, tip: HAIR });
    }
    sculpt.blob([-0.13, 1.06, 0.292], [0.02, 0.013, 0.006], 5, 1, { bone: 'head', color: TONES.white });
    sculpt.blob([0.17, 1.23, 0.258], [0.018, 0.012, 0.006], 5, 1, { bone: 'head', color: TONES.white });
  },
  prop() {},
};
