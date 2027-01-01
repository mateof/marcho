import { Color } from 'three';
import { lathe } from '../lathe';
import type { BoneSpec } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';

const MOUTH = 0.5;

export const MUINO_MORPHS = ['jump'] as const;

export const MUINO_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'grain', parent: 'root', at: [0, MOUTH, 0] },
];

export function sculptMuino(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  lathe(sculpt, 'root', ({ u, v }) => new Color(v > 0.55 && v < 0.65 ? 0xc4452f : Math.round(u * 9) % 3 ? 0xe6cfa0 : 0xcba873), [[0, 0.24], [0.12, 0.33], [0.3, 0.3], [0.42, 0.21], [0.54, 0.28], [MOUTH, 0.2]], { sides: 9 });
  sculpt.blob([0, MOUTH, 0], [0.2, 0.09, 0.19], 7, 3, { bone: 'grain', color: TONES.gold });
  for (let index = 0; index < 9; index++) {
    const [across, ahead] = [Math.sin(index * 2.4), Math.cos(index * 2.4)];
    sculpt.moved('jump', ([x, y, z]) => [x + across * 0.24, y + 0.26 + (index % 4) * 0.16, z + ahead * 0.24], (piece) => piece.blob([across * 0.1, MOUTH + 0.07, ahead * 0.1], [0.036, 0.05, 0.036], 4, 2, { bone: 'grain', color: TONES.paleGold, glow: 0.25 }));
  }
  return sculpt;
}
