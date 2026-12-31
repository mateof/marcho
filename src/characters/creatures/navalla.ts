import { Color } from 'three';
import type { BoneSpec } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { beadEye } from './eyes';

const SHELL = new Color(0xd9b06a);
const BANDS = new Color(0x7a5a3a);

export const NAVALLA_MORPHS = ['blink', 'bubbles'] as const;
export const NAVALLA_HEIGHT = 0.82;

export const NAVALLA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'ground', parent: null, at: [0, 0, 0] },
  { name: 'left', parent: 'root', at: [0.12, 0, 0] },
  { name: 'right', parent: 'root', at: [-0.12, 0, 0] },
];

export function sculptNavalla(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  for (const side of [1, -1]) {
    const [bone, x, tall] = side > 0 ? (['left', 0.12, NAVALLA_HEIGHT] as const) : (['right', -0.12, NAVALLA_HEIGHT * 0.84] as const);
    sculpt.loft({ sides: 6, bone, color: ({ v }) => SHELL.clone().lerp(BANDS, Math.round(v * 4) % 2 ? 0.65 : 0), stations: Array.from({ length: 5 }, (_, index) => ({ at: [x, -0.1 + (index / 4) * (tall - 0.05), 0] as const, x: 0.072, z: 0.052, square: 3 })) });
    sculpt.blob([x, tall - 0.15, 0], [0.066, 0.14, 0.05], 5, 3, { bone, color: 0xffd2b8 });
    for (const eye of [-1, 1]) beadEye(sculpt, { bone, at: [x + eye * 0.035, tall - 0.045, 0.036], size: 0.036, lid: 0xf0a890, turn: eye * 0.15 });
    sculpt.loft({ sides: 6, bone: 'ground', color: ({ v }) => new Color(v < 0.5 ? 0xf3cf9a : 0x5a3a3a), shade: 0, stations: [{ at: [x, 0.004, 0], x: 0.108, z: 0.1 }, { at: [x, 0.025, 0], x: 0.09, z: 0.07 }, { at: [x, 0.012, 0], x: 0, z: 0 }] });
    for (const [across, rise, size] of [[0.02, 0.09, 0.045], [-0.035, 0.18, 0.032]]) sculpt.hidden('bubbles', [x, -0.05, 0], (piece) => piece.blob([x + across, rise, 0.01], [size, size, size], 4, 3, { bone: 'ground', color: 0xd8fbff, glow: 0.35, shade: 0.2 }));
  }
  return sculpt;
}
