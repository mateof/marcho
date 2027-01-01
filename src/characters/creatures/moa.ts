import { Color } from 'three';
import { SIDES } from '../limbs';
import type { BoneSpec } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';

export const MOA_MORPHS = ['blink', 'calm'] as const;

const MIDDLE = 0.66;

export const MOA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'wheel', parent: 'root', at: [0, MIDDLE, 0] },
];

const roller = (sculpt: Sculpt, x: number, half: number, radius: number, stripe: number, tone: number): void => {
  sculpt.loft({
    sides: 12,
    bone: 'wheel',
    color: ({ u }) => new Color(Math.round(u * 12) % 3 ? tone : stripe),
    stations: [[-1, 0], [-0.99, 0.86], [-0.97, 0.9], [-0.8, 1], [-0.78, 1], [0.78, 1], [0.8, 1], [0.97, 0.9], [0.99, 0.86], [1, 0]].map(([out, size]) => ({ at: [x + out * half, MIDDLE, 0], x: size * radius, z: size * radius })),
  });
};

export function sculptMoa(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.moved('calm', ([x, y, z]) => [x, y * 0.42, z * 0.55], (piece) => {
    roller(piece, 0, 1.22, 0.11, TONES.wood, TONES.wood);
    roller(piece, 0, 0.5, MIDDLE, 0x8f8078, 0xc9bba8);
    for (const side of SIDES) {
      roller(piece, side * 0.86, 0.22, MIDDLE * 0.84, 0x8f8078, 0xc9bba8);
      beadEye(piece, { bone: 'root', at: [side * 0.19, MIDDLE + 0.2, MIDDLE - 0.06], size: 0.16, lid: 0x8f8078, iris: 0xc4652f, turn: side * 0.1, tilt: 0.3, rest: 0.45 });
    }
    piece.blob([0, MIDDLE - 0.14, MIDDLE], [0.14, 0.1, 0.09], 8, 4, { bone: 'root', color: 0x4a2440 });
  });
  return sculpt;
}
