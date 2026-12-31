import { FaceSculptor, type FaceSpec } from '../face';
import { hairCap, lock } from '../hair';
import { EXTRA_PIECES } from '../wardrobe/extras';
import { BODY_PIECES } from '../wardrobe/bodies';
import type { Person } from './person';

const HAIR = 0xe6e3f5;
const STREAK = 0xb3a8d8;

const FACE: FaceSpec = {
  skin: 0xe9b08c,
  blush: 0xd96a7c,
  jaw: 0.94,
  ears: false,
  chin: 0.02,
  eye: { x: 0.36, y: 0.01, width: 0.26, height: 0.28, iris: 0x8a5be0, lid: 0.5, lash: 2, shadow: 0xa678c4 },
  brow: { color: 0x9a8fc4, y: 0.38, length: 0.36, thickness: 0.017, arch: 0.12, tilt: 0 },
  nose: { width: 0.026, height: 0.03, depth: 0.034, y: -0.17 },
  smile: { width: 0.24, curve: 0.06, skew: 0.055, y: -0.45, color: 0x8a2350 },
};

export const dorinda: Person = {
  name: 'Dorinda',
  trade: 'meiga',
  skin: FACE.skin,
  hair: { color: HAIR, streak: STREAK },
  outfit: { head: 'witch', body: 'witch', extra: 'lantern', shoes: 'boots', thread: 'net' },
  head(sculpt) {
    new FaceSculptor(sculpt, FACE).head().nose().mouths('even');
    hairCap(sculpt, {
      color: HAIR,
      streak: STREAK,
      lift: 0.05,
      columns: 16,
      rows: 2,
      line: (around) => {
        const parted = 0.86 - Math.abs(around + 0.3) * 0.3 - Math.max(0, Math.abs(around) - 0.6) * 1.45;
        return Math.max(parted, -0.6 + Math.cos(around * 8) * 0.05);
      },
      flare: (around) => (Math.abs(around) > 1.2 ? 0.045 + Math.cos(around * 8) * 0.014 : Math.max(0, Math.abs(around) - 0.7) * 0.08),
    });
    for (const side of [-1, 1]) {
      lock(sculpt, { points: [[side * 0.31, 1.13, 0.1], [side * 0.36, 1.03, 0.115], [side * 0.325, 0.94, 0.13], [side * 0.375, 0.875, 0.12], [side * 0.41, 0.9, 0.12]], sizes: [0.03, 0.05, 0.043, 0.032, 0], color: HAIR, tip: STREAK });
      lock(sculpt, { points: [[side * 0.31, 1.1, -0.02], [side * 0.4, 1.0, 0.0], [side * 0.37, 0.91, 0.01], [side * 0.43, 0.86, 0.0]], sizes: [0.04, 0.058, 0.042, 0], color: STREAK, tip: HAIR });
      sculpt.blob([side * 0.318, 1.022, 0.075], [0.018, 0.03, 0.018], 4, 2, { bone: 'head', color: 0x5fe3c0, glow: 0.4 });
    }
    sculpt.blob([0.118, 0.985, 0.262], [0.0085, 0.0085, 0.005], 4, 1, { bone: 'head', color: 0x7a3a4a });
  },
  prop(sculpt, { extra, body }) {
    if (extra === 'lantern') return;
    sculpt.hidden('prop', [0.376, 0.44, 0.03], (piece) => EXTRA_PIECES.lantern(piece, BODY_PIECES[body], false));
  },
};
