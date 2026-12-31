import { Color } from 'three';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';

export const CHARCOS_MORPHS = ['bubbles', 'splash'] as const;

export const CHARCOS_BONES: readonly BoneSpec[] = [{ name: 'root', parent: null, at: [0, 0, 0] }];

const PUDDLES: readonly (readonly [x: number, z: number, wide: number, color: number])[] = [
  [-0.2, -0.08, 0.27, 0xf0524a],
  [0.22, -0.1, 0.25, 0x17a5b8],
  [0.03, 0.22, 0.26, 0xffb81f],
];

const drops = ([x, z]: (typeof PUDDLES)[number]): readonly (readonly [Point, number])[] => [
  [[x - 0.06, 0.3, z], 0.045],
  [[x + 0.07, 0.42, z + 0.03], 0.055],
  [[x + 0.02, 0.2, z - 0.05], 0.035],
];

export function sculptCharcos(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  PUDDLES.forEach((puddle, order) => {
    const [x, z, wide, tone] = puddle;
    const color = new Color(tone);
    const light = color.clone().lerp(new Color(0xffffff), 0.55);
    sculpt.loft({ sides: 9, bone: 'root', shade: 0.2, turn: order, color: ({ v }) => color.clone().multiplyScalar(v < 0.3 ? 0.72 : 1), stations: [{ at: [x, 0.006, z], x: wide, z: wide * 0.8 }, { at: [x, 0.03, z], x: wide * 0.88, z: wide * 0.7 }, { at: [x, 0.034, z], x: 0, z: 0 }] });
    sculpt.blob([x - wide * 0.35, 0.034, z - wide * 0.2], [wide * 0.24, 0.008, wide * 0.1], 5, 2, { bone: 'root', color: 0xffffff, glow: 0.3, shade: 0 });
    sculpt.hidden('bubbles', [x, 0.01, z], (piece) => {
      piece.blob([x + 0.03, 0.05, z + 0.02], [0.105, 0.105, 0.105], 7, 3, { bone: 'root', color: ({ v }) => (v > 0.7 ? light.clone() : color.clone()), shade: 0.3 });
      piece.blob([x - 0.1, 0.035, z + 0.06], [0.055, 0.055, 0.055], 5, 2, { bone: 'root', color: light.getHex(), shade: 0.3 });
    });
    for (const [at, size] of drops(puddle)) sculpt.hidden('splash', [x, 0.01, z], (piece) => piece.blob(at, [size, size * 1.35, size], 4, 2, { bone: 'root', color: tone, shade: 0.4 }));
  });
  return sculpt;
}
