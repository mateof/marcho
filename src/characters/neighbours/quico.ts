import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap, lock } from '../hair';
import { arm, belt, FRONT, hand, leg, patch, SIDES, torso, torsoAt } from '../limbs';
import { printed } from '../prints';
import type { Point } from '../rig';
import { Sculpt } from '../Sculpt';
import { ankle, foot } from '../wardrobe/shoes';

const SHIRT = 0xffffff;
const GOLD = 0xe0ac34;
const NAVY = 0x22386f;
const HAIR = 0x4a2c24;
const STREAK = 0x74442f;

export const BENCH_HEIGHT = 0.24;

const FACE: FaceSpec = {
  skin: 0xf0ac82,
  blush: 0xee6a55,
  jaw: 1.05,
  chin: 0.02,
  eye: { x: 0.33, y: 0.06, width: 0.225, height: 0.29, iris: 0x8a5a2c, lid: 0.78, lash: 0 },
  brow: { color: HAIR, y: 0.49, length: 0.42, thickness: 0.03, arch: 0.08, tilt: -0.04 },
  nose: { width: 0.046, height: 0.04, depth: 0.056, y: -0.16 },
  smile: { width: 0.33, curve: 0.12, skew: 0.03, y: -0.47, color: 0x8a2f3a },
};

const head = (sculpt: Sculpt): void => {
  new FaceSculptor(sculpt, FACE).head().nose(0xf2936e).mouths('gap');
  for (const side of SIDES) sculpt.blob([side * 0.345, 1.1, 0], [0.028, 0.06, 0.046], 5, 3, { bone: 'head', color: FACE.skin, shade: 0.4 });
  hairCap(sculpt, { color: HAIR, streak: STREAK, lift: 0.045, columns: 14, rows: 2, line: (around) => (Math.abs(around) > 1.25 ? (Math.abs(around) > 1.9 ? -0.45 : 0.02) : 0.72 + Math.cos(around * 9) * 0.045) });
  for (const [across, up, reach, lean] of [[0.12, 1.0, 0.15, 0.1], [-0.14, 0.95, 0.12, -0.03], [0.36, 0.95, 0.12, 0.13], [-0.4, 1, 0.09, -0.09]]) {
    const { x, y, z } = onHead(across, up, 0.02);
    lock(sculpt, { points: [[x, y, z], [x + lean * 0.4, y + reach * 0.75, z + 0.03], [x + lean * 1.3, y + reach, z + 0.075]], sizes: [0.06, 0.044, 0], color: HAIR, tip: STREAK, front: [0, 0, 1] });
  }
};

const fanScarf = (sculpt: Sculpt): void => {
  sculpt.loft({ sides: 10, bone: 'chest', color: ({ u }) => new Color(Math.round(u * 10) % 5 === 1 ? GOLD : 0xffffff), stations: [{ at: [0, 0.8, 0], x: 0.125, z: 0.108 }, { at: [0, 0.838, 0], x: 0.158, z: 0.142 }, { at: [0, 0.876, 0], x: 0.118, z: 0.104 }] });
  const tail = (from: number, to: number, side: number): void => {
    sculpt.grid({
      columns: 1,
      rows: 4,
      bone: 'chest',
      color: ({ v }) => new Color([NAVY, 0xffffff, GOLD, 0xffffff, 0xffffff][Math.round(v * 4)]),
      at: (u, v) => {
        const found = torsoAt(FRONT + side * 0.165 + (u - 0.5) * 0.065, from + (to - from) * v, 0.03);
        return new Vector3(found.x, found.y, found.z);
      },
    });
  };
  tail(0.69, 0.84, 1);
};

const trophyBucket = (sculpt: Sculpt): void => {
  sculpt.hidden('prop', [0.376, 0.44, 0.03], (piece) => {
    const [x, y, z] = [0.392, 0.36, 0.034];
    piece.loft({
      sides: 10,
      bone: 'held',
      color: ({ v }) => new Color(v > 0.75 ? 0xffd98a : 0xd9803c),
      stations: [{ at: [x, y, z], x: 0, z: 0 }, { at: [x, y, z], x: 0.085, z: 0.085 }, { at: [x, y + 0.13, z], x: 0.12, z: 0.12 }, { at: [x, y + 0.145, z], x: 0.132, z: 0.132 }, { at: [x, y + 0.13, z], x: 0.105, z: 0.105 }, { at: [x, y + 0.05, z], x: 0, z: 0 }],
    });
    const arch: Point[] = [[x, y + 0.14, z - 0.12], [x, y + 0.2, z - 0.08], [x, y + 0.235, z], [x, y + 0.2, z + 0.08], [x, y + 0.14, z + 0.12]];
    piece.loft({ sides: 3, bone: 'held', front: [1, 0, 0], color: 0x8a4a2a, stations: arch.map((at) => ({ at, x: 0.011, z: 0.011 })) });
  });
};

const bench = (sculpt: Sculpt): void => {
  for (const z of [-0.1, 0.035, 0.17]) sculpt.box([0, -0.02, z], [0.78, 0.04, 0.115], { bone: 'stand', color: z === 0.035 ? 0xc98a4e : 0xb8763f });
  for (const side of SIDES) sculpt.box([side * 0.28, -0.14, 0.035], [0.07, 0.2, 0.33], { bone: 'stand', color: 0x8d86a8 });
};

export function sculptQuico(): Sculpt {
  const sculpt = new Sculpt();
  head(sculpt);
  torso(sculpt, SHIRT, { from: 1, lift: 0.006, shade: 0.7 });
  patch(sculpt, [FRONT - 0.17, FRONT + 0.17], [0.52, 0.8], 0.017, 6, 4, { color: SHIRT, print: printed('chest'), shade: 0.4 });
  sculpt.loft({ sides: 10, color: SHIRT, bone: 'hips', shade: 0.5, stations: [{ at: [0, 0.335, 0], x: 0.02, z: 0.09 }, { at: [0, 0.38, 0], x: 0.15, z: 0.135 }, { at: [0, 0.43, 0], x: 0.196, z: 0.155, square: 2.3 }, { at: [0, 0.49, 0], x: 0.19, z: 0.154, square: 2.3 }] });
  belt(sculpt, [0.475, 0.525], 0.026, 0xd8352f);
  sculpt.blob([0.02, 0.478, 0.182], [0.09, 0.05, 0.04], 8, 4, { bone: 'hips', color: 0xe8483c });
  sculpt.box([0.02, 0.49, 0.22], [0.1, 0.012, 0.014], { bone: 'hips', color: 0xffd257 });
  for (const side of SIDES) {
    arm(sculpt, side, [0.064, 0.082, 0.082], SHIRT, { shade: 0.7 });
    const upper = side > 0 ? 'upperArmL' : 'upperArmR';
    const ring = (from: Point, to: Point, size: number, color: number): void => {
      sculpt.loft({ sides: 7, bone: upper, color, stations: [{ at: from, x: size, z: size }, { at: to, x: size * 1.02, z: size * 1.02 }] });
    };
    ring([side * 0.243, 0.702, 0.002], [side * 0.251, 0.691, 0.002], 0.087, GOLD);
    ring([side * 0.251, 0.691, 0.002], [side * 0.262, 0.676, 0.003], 0.089, NAVY);
    arm(sculpt, side, [0.05, 0.047, 0.041, 0.035, 0.02], FACE.skin, { shade: 0.6 }, 2);
    hand(sculpt, side, FACE.skin, side < 0 ? 'pointing' : 'relaxed');
    leg(sculpt, side, [[0.44, 0.09], [0.36, 0.102], [0.262, 0.11]], SHIRT);
    leg(sculpt, side, [[0.256, 0.112], [0.272, 0.112]], NAVY);
    leg(sculpt, side, [[0.3, 0.06], [0.22, 0.058], [0.15, 0.053]], FACE.skin);
    ankle(sculpt, side, [[0.07, 0.056], [0.165, 0.06]], () => new Color(0xffffff));
    ankle(sculpt, side, [[0.165, 0.063], [0.19, 0.063]], ({ v }) => new Color(v > 0.5 ? GOLD : NAVY));
    foot(sculpt, side, [[-0.082, 0.045, 0, 0], [-0.068, 0.045, 0.054, 0.046], [0.07, 0.046, 0.07, 0.046], [0.14, 0.038, 0.052, 0.034], [0.158, 0.035, 0, 0]], ({ y }) => new Color(y < 0.026 ? 0xfff2c4 : 0x2f6fd0));
  }
  fanScarf(sculpt);
  sculpt.loft({ sides: 6, bone: 'chest', front: [0, 1, 0], color: 0xffc22e, stations: [{ at: [0, 0.785, 0.135], x: 0.024, z: 0.024 }, { at: [0, 0.785, 0.17], x: 0.024, z: 0.024 }, { at: [0, 0.785, 0.172], x: 0, z: 0 }] });
  sculpt.box([-0.028, 0.797, 0.152], [0.045, 0.018, 0.024], { bone: 'chest', color: 0xffc22e });
  trophyBucket(sculpt);
  bench(sculpt);
  return sculpt;
}
