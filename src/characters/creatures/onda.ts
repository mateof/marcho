import { Color, Vector3 } from 'three';
import { SIDES } from '../limbs';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { beadEye } from './eyes';

export const ONDA_WIDTH = 2.5;
export const ONDA_MORPHS = ['blink', 'calm'] as const;

export const ONDA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'foam', parent: 'root', at: [0, 0.8, 0.2] },
];

const PROFILE: readonly (readonly [y: number, z: number])[] = [[0, -0.75], [0.2, -0.5], [0.6, -0.24], [0.92, 0.02], [0.98, 0.26], [0.8, 0.42], [0.66, 0.3], [0.42, 0.18], [0.16, 0.26], [0, 0.46]];
const DEEP = new Color(0x1f7fb0);
const BRIGHT = new Color(0x5fd0e0);
const FOAM = new Color(0xf4fdff);

const swell = (x: number): number => 1 + Math.sin(x * 5 + 0.6) * 0.045 - Math.abs(x / ONDA_WIDTH) ** 2 * 0.3;

const body = (sculpt: Sculpt): void => {
  const last = PROFILE.length - 1;
  sculpt.grid({
    columns: 12,
    rows: last,
    bone: 'root',
    shade: 0.5,
    relief: 'knots',
    color: ({ u, v }) => (v > 0.36 && v < 0.6 ? FOAM.clone() : DEEP.clone().lerp(BRIGHT, v > 0.6 ? 0.85 - v * 0.4 : (Math.round(u * 12) % 3) * 0.2 + v * 0.8)),
    at: (u, v) => {
      const x = (u - 0.5) * ONDA_WIDTH;
      const place = Math.min(v * last, last - 1e-6);
      const index = Math.floor(place);
      const share = place - index;
      const [y, z] = [0, 1].map((axis) => PROFILE[index][axis] * (1 - share) + PROFILE[index + 1][axis] * share);
      return new Vector3(x, y * swell(x), z + Math.sin(x * 3) * 0.04);
    },
  });
  for (const side of SIDES) {
    const x = (side * ONDA_WIDTH) / 2;
    const rim = PROFILE.map(([y, z]): Point => [x, y * swell(x), z + Math.sin(x * 3) * 0.04]);
    sculpt.grid({
      columns: rim.length - 1,
      rows: 1,
      bone: 'root',
      relief: 'flat',
      color: DEEP.getHex(),
      at: (u, v) => {
        const edge = rim[Math.round((side > 0 ? 1 - u : u) * (rim.length - 1))];
        return new Vector3(...edge).lerp(new Vector3(x, 0.3, -0.06), v);
      },
    });
  }
};

export function sculptOnda(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.moved('calm', ([x, y, z]) => [x, y * 0.32, z], (piece) => {
    body(piece);
    for (let index = 0; index < 9; index++) {
      const x = (index / 8 - 0.5) * (ONDA_WIDTH - 0.24);
      const size = 0.12 + (index % 3) * 0.025;
      piece.blob([x, 0.92 * swell(x) - (index % 2) * 0.1, 0.32 + (index % 2) * 0.08], [size, size * 0.85, size], 6, 4, { bone: 'foam', color: FOAM.getHex(), glow: 0.15 });
      if (index % 2) piece.blob([x, 0.05, 0.5 + (index % 4) * 0.03], [size * 1.3, size * 0.6, size * 0.8], 6, 3, { bone: 'root', color: FOAM.getHex(), glow: 0.15 });
    }
    for (const side of SIDES) beadEye(piece, { bone: 'root', at: [side * 0.2, 1.06, 0.24], size: 0.15, lid: 0x5fd0e0, iris: 0x1f7fb0, tilt: 0.25, rest: 0.6 });
  });
  return sculpt;
}
