import { Color } from 'three';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { beadEye } from './eyes';
import { TONES } from '../tones';

const ROCK = new Color(0x3f6f80);
const SKIN = new Color(0x4a2f42);
const WARM = new Color(0xb0604a);

export const PERCEBES_MORPHS = ['blink', 'hide'] as const;

export const PERCEBES_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'tall', parent: 'root', at: [0, 0.1, 0] },
  { name: 'short', parent: 'root', at: [0, 0.1, 0] },
];

const FINGERS: readonly (readonly [bone: string, x: number, z: number, tall: number, lean: number, looks: boolean])[] = [
  ['tall', 0.02, 0, 0.5, 0.1, true],
  ['short', 0.17, 0.1, 0.36, 0.5, true],
  ['short', -0.16, 0.09, 0.32, -0.5, false],
  ['tall', -0.12, -0.12, 0.42, -0.4, false],
  ['short', 0.13, -0.14, 0.3, 0.4, false],
];

const finger = (sculpt: Sculpt, [bone, x, z, tall, lean, looks]: (typeof FINGERS)[number]): void => {
  const top: Point = [x + lean * 0.14, 0.1 + tall, z * 1.35];
  sculpt.loft({ sides: 6, bone, color: ({ v }) => SKIN.clone().lerp(WARM, v > 0.6 ? 0.9 : v * 0.5), stations: [{ at: [x, 0.05, z], x: 0.06, z: 0.06 }, { at: [x + lean * 0.05, 0.1 + tall * 0.55, z * 1.15], x: 0.075, z: 0.075 }, { at: top, x: 0.082, z: 0.082 }] });
  sculpt.loft({ sides: 4, bone, color: ({ v }) => new Color(v < 0.3 ? 0xe0523a : TONES.white), shade: 0.5, stations: [{ at: top, x: 0.092, z: 0.092 }, { at: [top[0] + lean * 0.02, top[1] + 0.06, top[2]], x: 0.082, z: 0.06 }, { at: [top[0] + lean * 0.04, top[1] + 0.15, top[2]], x: 0, z: 0 }] });
  if (looks) for (const side of [-1, 1]) beadEye(sculpt, { bone, at: [top[0] + side * 0.05, top[1] - 0.06, top[2] + 0.074], size: 0.045, lid: 0x8a4a48, turn: side * 0.2, tilt: 0.15 });
};

export function sculptPercebes(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.blob([0, 0.05, 0], [0.34, 0.12, 0.3], 8, 3, { bone: 'root', color: ({ u }) => ROCK.clone().lerp(new Color(0x7fb0b0), (Math.round(u * 8) % 2) * 0.35) });
  for (const spec of FINGERS) {
    const [, x, z] = spec;
    sculpt.moved('hide', ([px, y, pz]) => [x * 0.85 + (px - x) * 0.5, 0.03 + Math.max(0, y - 0.05) * 0.2, z * 0.85 + (pz - z) * 0.5], (piece) => finger(piece, spec));
  }
  return sculpt;
}
