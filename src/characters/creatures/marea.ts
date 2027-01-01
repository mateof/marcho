import { Color, Vector3 } from 'three';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';

const WATER = new Color(0x3fa4bf);
const FOAM = new Color(0xf4fdff);
const RED = 0xe0463f;
const WALL_BEHIND = -0.23;

export const MAREA_MORPHS = ['rise', 'pour'] as const;

export const MAREA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'bucket', parent: 'root', at: [0, 0.02, 0] },
];

const pool = (sculpt: Sculpt): void => {
  sculpt.moved('rise', ([x, y, z]) => [x * 1.7, y * 2.4, (z - WALL_BEHIND) * 1.9 + WALL_BEHIND], (piece) => {
    piece.loft({ sides: 14, bone: 'root', shade: 0.3, color: ({ v }) => FOAM.clone().lerp(WATER, v > 0.3 ? 1 : 0), stations: [{ at: [0, 0.008, 0], x: 0.44, z: 0.23 }, { at: [0, 0.03, 0], x: 0.4, z: 0.2 }, { at: [0, 0.034, 0], x: 0.34, z: 0.16 }, { at: [0, 0.03, 0], x: 0, z: 0 }] });
  });
};

const spout = (sculpt: Sculpt): void => {
  for (const [x, tall] of [[-0.3, 0.72], [0.04, 0.95], [0.34, 0.6]]) {
    sculpt.hidden('pour', [x, 0.02, WALL_BEHIND], (piece) =>
      piece.grid({ columns: 2, rows: 4, bone: 'root', shade: 0, glow: 0.2, color: ({ v }) => FOAM.clone().lerp(WATER, 0.35 + (Math.round(v * 4) % 2) * 0.5), at: (u, v) => new Vector3(x + (0.5 - u) * (0.2 - v * 0.08), 0.02 + v * tall, WALL_BEHIND + 0.03 + Math.sin(u * Math.PI) * 0.03) }),
    );
  }
};

const bucket = (sculpt: Sculpt): void => {
  sculpt.loft({ sides: 10, bone: 'bucket', color: ({ v }) => new Color(v > 0.35 && v < 0.65 ? TONES.white : RED), stations: [{ at: [0, 0.02, 0], x: 0, z: 0 }, { at: [0, 0.02, 0], x: 0.12, z: 0.12 }, { at: [0, 0.14, 0], x: 0.145, z: 0.145 }, { at: [0, 0.22, 0], x: 0.16, z: 0.16 }, { at: [0, 0.32, 0], x: 0.185, z: 0.185 }, { at: [0, 0.32, 0], x: 0.16, z: 0.16 }, { at: [0, 0.24, 0], x: 0, z: 0 }] });
  const handle: Point[] = [[-0.18, 0.32, 0], [-0.13, 0.44, 0.05], [0, 0.5, 0.08], [0.13, 0.44, 0.05], [0.18, 0.32, 0]];
  sculpt.loft({ sides: 4, bone: 'bucket', front: [0, 0, 1], color: 0x4a3a5c, stations: handle.map((at) => ({ at, x: 0.014, z: 0.014 })) });
};

export function sculptMarea(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  pool(sculpt);
  spout(sculpt);
  bucket(sculpt);
  return sculpt;
}
