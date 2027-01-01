import { canopy } from '../canopy';
import { SIDES } from '../limbs';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';

export const PARAUGAS_MORPHS = ['blink', 'open'] as const;
export const PARAUGAS_TALL = 0.62;

export const PARAUGAS_BONES: readonly BoneSpec[] = [{ name: 'root', parent: null, at: [0, 0, 0] }];

const GORES = [0xe8453c, TONES.white, 0x2f8fc0, TONES.gold] as const;
const SHUT = 0.34;
const STRETCHED = 1.9;

const shut = ([x, y, z]: Point): Point => [x * SHUT, y > 0.6 ? y : 0.18 + (y - 0.34) * STRETCHED, z * SHUT];

export function sculptParaugas(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  const cover = new Sculpt(detail);
  canopy(cover, 'root', [0, 0.34, 0], 0.34, GORES);
  for (const side of SIDES) beadEye(cover, { bone: 'root', at: [side * 0.085, 0.49, 0.25], size: 0.06, lid: 0xb0303a, turn: side * 0.3, tilt: 0.5 });
  const { positions, morphs } = cover.data;
  const opened = new Map<number, Point>();
  for (let index = 0; index < positions.length; index += 3) {
    const wide: Point = [positions[index], positions[index + 1], positions[index + 2]];
    const narrow = shut(wide);
    opened.set(index / 3, [wide[0] - narrow[0], wide[1] - narrow[1], wide[2] - narrow[2]]);
    narrow.forEach((value, axis) => {
      positions[index + axis] = value;
    });
  }
  const lids = morphs.get('blink') ?? new Map<number, Point>();
  for (const [index, [x, y, z]] of lids) lids.set(index, [x * SHUT, y * STRETCHED, z * SHUT]);
  morphs.set('open', opened);
  sculpt.merge(cover);
  sculpt.loft({ sides: 5, bone: 'root', color: 0x4a3a52, stations: [{ at: [0, 0.06, 0], x: 0.02, z: 0.02 }, { at: [0, PARAUGAS_TALL, 0], x: 0.016, z: 0.016 }] });
  sculpt.loft({ sides: 5, bone: 'root', front: [0, 0, 1], color: TONES.wood, stations: [{ at: [0, 0.12, 0], x: 0.03, z: 0.03 }, { at: [0, 0.03, 0.01], x: 0.03, z: 0.03 }, { at: [0.06, 0.02, 0.02], x: 0.028, z: 0.028 }, { at: [0.1, 0.07, 0.02], x: 0.02, z: 0.02 }] });
  return sculpt;
}
