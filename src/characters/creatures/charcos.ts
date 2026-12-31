import { Color } from 'three';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';

export const CHARCOS_MORPHS = ['bubbles', 'splash'] as const;

export const CHARCOS_BONES: readonly BoneSpec[] = [{ name: 'root', parent: null, at: [0, 0, 0] }];

type Lobe = readonly [x: number, z: number, wide: number, deep: number];

interface Puddle {
  color: number;
  at: Lobe;
  lobes: readonly Lobe[];
}

const PUDDLES: readonly Puddle[] = [
  { color: 0xf0524a, at: [-0.3, -0.12, 0.42, 0.3], lobes: [[0.04, -0.28, 0.24, 0.2], [-0.56, 0.1, 0.2, 0.24], [0.26, -0.44, 0.08, 0.07]] },
  { color: 0x17a5b8, at: [0.42, 0.02, 0.34, 0.28], lobes: [[0.64, 0.2, 0.2, 0.17], [0.3, 0.28, 0.22, 0.15], [0.86, -0.12, 0.07, 0.08]] },
  { color: 0xffb81f, at: [-0.14, 0.38, 0.32, 0.2], lobes: [[-0.42, 0.46, 0.18, 0.13], [0.1, 0.52, 0.16, 0.13], [-0.68, 0.56, 0.06, 0.06]] },
];

const BRISTLES = [[-0.08, 0.05, 0.5], [0, -0.05, 0.64], [0.08, 0.02, 0.48]] as const;
const STROKES = [
  { color: 0x17a5b8, x: -0.42, z: -0.56 },
  { color: 0xf0524a, x: 0.5, z: 0.58 },
] as const;

const drops = ([x, z]: Lobe): readonly (readonly [Point, number])[] => [
  [[x - 0.06, 0.3, z], 0.05],
  [[x + 0.07, 0.42, z + 0.03], 0.06],
  [[x + 0.02, 0.2, z - 0.05], 0.04],
];

function spill(sculpt: Sculpt, tone: number, [x, z, wide, deep]: Lobe, top: number, sides: number): void {
  const color = new Color(tone);
  sculpt.loft({
    sides,
    bone: 'root',
    shade: 0,
    color: ({ v }) => color.clone().multiplyScalar(v < 0.3 ? 0.78 : 1),
    stations: [{ at: [x, top - 0.004, z], x: wide, z: deep }, { at: [x, top, z], x: 0, z: 0 }],
  });
}

export function sculptCharcos(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  for (const { color, x, z } of STROKES) for (const [aside, along, long] of BRISTLES) spill(sculpt, color, [x + along, z + aside, long / 2, 0.044], 0.014, 4);
  PUDDLES.forEach(({ color: tone, at, lobes }, order) => {
    const [x, z, wide, deep] = at;
    const color = new Color(tone);
    const light = color.clone().lerp(new Color(0xffffff), 0.55);
    const top = 0.026 + order * 0.006;
    spill(sculpt, tone, at, top, 8);
    for (const lobe of lobes) spill(sculpt, tone, lobe, top, 5);
    sculpt.blob([x - wide * 0.3, top + 0.004, z - deep * 0.35], [wide * 0.36, 0.008, deep * 0.12], 4, 2, { bone: 'root', color: 0xffffff, glow: 0.3, shade: 0 });
    sculpt.hidden('bubbles', [x, 0.01, z], (piece) => {
      piece.blob([x + 0.03, 0.05, z + 0.02], [0.125, 0.105, 0.125], 7, 3, { bone: 'root', color: ({ v }) => (v > 0.7 ? light.clone() : color.clone()), shade: 0.3 });
      piece.blob([x - 0.15, 0.035, z + 0.06], [0.065, 0.055, 0.065], 5, 2, { bone: 'root', color: light.getHex(), shade: 0.3 });
    });
    for (const [spot, size] of drops(at)) sculpt.hidden('splash', [x, 0.01, z], (piece) => piece.blob(spot, [size, size * 1.35, size], 4, 2, { bone: 'root', color: tone, shade: 0.4 }));
  });
  return sculpt;
}
