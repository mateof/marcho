import { Color } from 'three';
import { hairCap } from '../hair';
import { disc, lathe } from '../lathe';
import { belt, FRONT, patch, SIDES } from '../limbs';
import type { Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { castroFolk } from './castroFolk';

const HAIR = 0x2f2440;
const KHAKI = 0xc9a862;
const SHIRT = 0xe8604c;
const SKIN = 0xb87850;
const HELMET = new Color(0x1f9a9c);
const SEAM = new Color(0x12666f);
const LENS: Point = [0.39, 0.95, 0.1];
const ahead = (out: number): Point => [LENS[0], LENS[1], LENS[2] + out];

export function sculptArqueologa(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  castroFolk(sculpt, { skin: SKIN, blush: 0xd0604a, nose: 0xc8704f, iris: 0x3f8f6a, brow: HAIR, tilt: 0, jaw: 0.96, shirt: SHIRT, trousers: KHAKI, shoes: 0x6a4030, lash: 1.3 });
  hairCap(sculpt, { color: HAIR, streak: 0x6a4f86, lift: 0.024, columns: 12, rows: 2, line: (around) => (Math.abs(around) > 1.1 ? -0.5 : 0.72) });
  for (const side of SIDES) {
    lathe(sculpt, 'head', HAIR, [[0.7, 0], [0.8, 0.08], [0.95, 0.09], [1.08, 0.04]], { at: [side * 0.3, -0.12], sides: 6 });
    patch(sculpt, [FRONT + side * 0.13 - 0.085, FRONT + side * 0.13 + 0.085], [0.45, 0.79], 0.034, 3, 3, { color: TONES.cream });
  }
  belt(sculpt, [0.44, 0.48], 0.03, TONES.leather);
  lathe(sculpt, 'head', ({ u }) => HELMET.clone().lerp(SEAM, (Math.round(u * 12) % 2) * 0.55), [[1.31, 0.3], [1.21, 0.56, 0.62], [1.235, 0.565, 0.625], [1.34, 0.36, 0.38], [1.5, 0.33, 0.35], [1.62, 0.23, 0.24], [1.68, 0.08], [1.68, 0]], { sides: 12 });
  lathe(sculpt, 'head', TONES.cream, [[1.325, 0.385, 0.41], [1.41, 0.365, 0.385]], { sides: 12 });
  lathe(sculpt, 'head', TONES.gold, [[1.66, 0.085], [1.73, 0.06], [1.74, 0]], { sides: 6 });
  disc(sculpt, 'held', TONES.outline, LENS, 0.43, 0.022);
  disc(sculpt, 'held', TONES.gold, LENS, 0.395, 0.034);
  disc(sculpt, 'held', 0xbfe6ec, LENS, 0.33, 0.042, 0.35);
  lathe(sculpt, 'held', 0x9c3a2e, [[0.27, 0], [0.27, 0.045], [0.54, 0.035]], { at: [LENS[0], LENS[2]], sides: 6 });
  sculpt.hidden('prop', LENS, (piece) => {
    disc(piece, 'held', TONES.white, ahead(0.03), 0.3, 0.03, 0.6);
    disc(piece, 'held', 0x2f8f5a, ahead(0.05), 0.2, 0.03, 0.3);
    disc(piece, 'held', TONES.outline, ahead(0.07), 0.115, 0.03);
  });
  lathe(sculpt, 'foreArmR', ({ v }) => new Color(v < 0.6 ? 0x4a3040 : 0xc98a4a), [[0.2, 0], [0.2, 0.065, 0.03], [0.32, 0.045, 0.03], [0.54, 0.02]], { at: [-0.385, 0.08], sides: 5 });
  return sculpt;
}
