import { Color } from 'three';
import { beadEye } from '../creatures/eyes';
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
const LENS: Point = [0.39, 0.7, 0.12];

export function sculptArqueologa(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  castroFolk(sculpt, { skin: SKIN, blush: 0xd0604a, nose: 0xc8704f, iris: 0x3f8f6a, brow: HAIR, tilt: 0, jaw: 0.96, shirt: SHIRT, trousers: KHAKI, shoes: 0x6a4030, lash: 1.3 });
  hairCap(sculpt, { color: HAIR, streak: 0x6a4f86, lift: 0.024, columns: 12, rows: 2, line: (around) => (Math.abs(around) > 1.1 ? -0.5 : 0.72) });
  for (const side of SIDES) {
    lathe(sculpt, 'head', HAIR, [[0.7, 0], [0.8, 0.08], [0.95, 0.09], [1.08, 0.04]], { at: [side * 0.34, -0.02], sides: 6 });
    patch(sculpt, [FRONT + side * 0.13 - 0.085, FRONT + side * 0.13 + 0.085], [0.45, 0.79], 0.034, 3, 3, { color: KHAKI });
  }
  belt(sculpt, [0.44, 0.48], 0.03, TONES.leather);
  lathe(sculpt, 'head', ({ v }) => new Color(v > 0.45 && v < 0.65 ? SHIRT : KHAKI), [[1.31, 0.28], [1.27, 0.56], [1.295, 0.565], [1.34, 0.31], [1.35, 0.315], [1.42, 0.3], [1.56, 0.25], [1.62, 0.14], [1.62, 0]], { sides: 14 });
  disc(sculpt, 'held', TONES.brass, LENS, 0.21, 0.022);
  disc(sculpt, 'held', 0xbfe6ec, LENS, 0.17, 0.03, 0.35);
  lathe(sculpt, 'held', TONES.wood, [[0.33, 0.032], [0.52, 0.026]], { at: [0.39, 0.1], sides: 5 });
  sculpt.hidden('prop', LENS, (piece) => beadEye(piece, { bone: 'held', at: [0.39, 0.7, 0.09], size: 0.15, lid: SKIN, iris: 0x3f8f6a, rest: 0.9 }));
  lathe(sculpt, 'foreArmR', ({ v }) => new Color(v < 0.6 ? 0x4a3040 : 0xc98a4a), [[0.2, 0], [0.2, 0.065, 0.03], [0.32, 0.045, 0.03], [0.54, 0.02]], { at: [-0.385, 0.08], sides: 5 });
  return sculpt;
}
