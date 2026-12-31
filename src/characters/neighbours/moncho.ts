import { Color } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap, lock } from '../hair';
import { arm, belt, FRONT, hand, leg, patch, SIDES, torso } from '../limbs';
import type { Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { strap } from '../wardrobe/bodies';
import { ankle, foot } from '../wardrobe/shoes';

const HAIR = 0x2f2430;
const STREAK = 0x57424f;
const DENIM = 0x3f6fb0;

const FACE: FaceSpec = {
  skin: 0xd08a5e,
  blush: 0xc8503f,
  jaw: 0.96,
  chin: 0.09,
  eye: { x: 0.33, y: 0.04, width: 0.22, height: 0.26, iris: 0x6a4a2a, lid: 0.95, lash: 0 },
  brow: { color: HAIR, y: 0.44, length: 0.4, thickness: 0.03, arch: 0.12, tilt: -0.12 },
  nose: { width: 0.042, height: 0.06, depth: 0.075, y: -0.14 },
  smile: { width: 0.26, curve: 0.1, skew: 0, y: -0.52, color: 0x8a2f3a },
};

export const LADDER_LENGTH = 2.5;
export const LADDER_DROP = 0.44;
const LADDER_SIDE = 0.43;

const ladder = (sculpt: Sculpt): void => {
  sculpt.moved('prop', ([x, y, z]) => [x, y - LADDER_DROP, z], (piece) => {
    const half = LADDER_LENGTH / 2;
    for (const y of [0.82, 1.0]) piece.box([LADDER_SIDE, y, 0], [0.04, 0.036, LADDER_LENGTH], { bone: 'chest', color: 0xf0b83a });
    for (let rung = 0; rung < 8; rung++) piece.box([LADDER_SIDE, 0.91, -half + 0.16 + rung * ((LADDER_LENGTH - 0.32) / 7)], [0.026, 0.16, 0.034], { bone: 'chest', color: 0xc9862a });
    for (const z of [-half, half]) piece.box([LADDER_SIDE, 0.91, z], [0.06, 0.24, 0.05], { bone: 'chest', color: 0xe0523a });
  });
};

const paintedCap = (sculpt: Sculpt): void => {
  sculpt.loft({
    sides: 12,
    bone: 'head',
    front: [0, 0.3, 1],
    color: ({ u, v }) => new Color(v < 0.3 ? 0xe8e2f0 : Math.round(u * 12) % 3 ? 0xfffaf0 : 0xe8e2f0),
    stations: [{ at: [0, 1.25, -0.01], x: 0.325, z: 0.3 }, { at: [0, 1.31, -0.02], x: 0.325, z: 0.3 }, { at: [0, 1.42, -0.04], x: 0.25, z: 0.235 }, { at: [0, 1.46, -0.05], x: 0, z: 0 }],
  });
  sculpt.loft({ sides: 8, bone: 'head', front: [0, 1, 0], color: 0x5fb0e0, stations: [{ at: [0, 1.25, 0.2], x: 0.24, z: 0.014 }, { at: [0, 1.25, 0.36], x: 0.2, z: 0.014 }, { at: [0, 1.225, 0.43], x: 0.1, z: 0.01 }, { at: [0, 1.22, 0.44], x: 0, z: 0 }] });
  const splashes: readonly (readonly [Point, number, number])[] = [[[0.17, 1.38, 0.16], 0.04, 0xe0523a], [[-0.12, 1.42, 0.1], 0.036, 0x5fe3c0], [[-0.23, 1.34, 0.1], 0.03, 0xffc22e]];
  for (const [at, size, color] of splashes) sculpt.blob(at, [size, size * 0.6, size], 5, 2, { bone: 'head', color });
};

interface Overalls {
  cloth: number;
  pocket: number;
  shirt: number;
  stains: readonly (readonly [turn: number, height: number, color: number])[];
}

const MONCHO: Overalls = { cloth: DENIM, pocket: 0x2f5590, shirt: 0xe0523a, stains: [] };
const PINTOR: Overalls = {
  cloth: 0xf7f3ff,
  pocket: 0xb9d6e6,
  shirt: 0x2f8fb8,
  stains: [[FRONT - 0.07, 0.56, 0xf0524a], [FRONT + 0.08, 0.66, 0xffb81f], [FRONT + 0.03, 0.52, 0x17a5b8]],
};

const brush = (sculpt: Sculpt): void => {
  const bone = 'foreArmR';
  sculpt.loft({ sides: 5, bone, front: [1, 0, 0], color: 0xc98545, stations: [{ at: [-0.375, 0.455, -0.1], x: 0.022, z: 0.022 }, { at: [-0.375, 0.44, 0.04], x: 0.026, z: 0.026 }, { at: [-0.375, 0.42, 0.18], x: 0.024, z: 0.024 }] });
  sculpt.box([-0.375, 0.41, 0.21], [0.26, 0.05, 0.08], { bone, color: 0x4a3a5c });
  sculpt.box([-0.375, 0.4, 0.31], [0.25, 0.075, 0.14], { bone, color: 0xf0524a });
};

const pot = (sculpt: Sculpt): void => {
  sculpt.moved('prop', ([x, y, z]) => [x, y - LADDER_DROP, z], (piece) => {
    const at = (y: number) => [LADDER_SIDE, y, LADDER_LENGTH / 2 - 0.3] as const;
    piece.loft({ sides: 8, bone: 'chest', color: ({ v }) => new Color(v > 0.7 ? 0x17a5b8 : 0xe9e4f4), stations: [{ at: at(0.56), x: 0, z: 0 }, { at: at(0.56), x: 0.1, z: 0.1 }, { at: at(0.74), x: 0.115, z: 0.115 }, { at: at(0.77), x: 0.125, z: 0.125 }, { at: at(0.765), x: 0, z: 0 }] });
  });
};

function sculptWorker(detail: Detail | undefined, { cloth, pocket, shirt, stains }: Overalls): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, FACE).head().nose(0xdf7f5c).mouths('gap');
  hairCap(sculpt, { color: HAIR, streak: STREAK, lift: 0.026, crown: 0.01, columns: 14, rows: 2, flare: () => 0, line: (around) => (Math.abs(around) > 1.15 ? -0.3 : 0.74) });
  for (const side of SIDES) {
    const path = [[0.02, -0.3, 0.02], [0.2, -0.34, 0.03], [0.36, -0.42, 0.02]].map(([across, up, lift]) => onHead(side * across, up, lift, FACE)).map(({ x, y, z }) => [x, y, z] as const);
    lock(sculpt, { points: path, sizes: [0.018, 0.026, 0], color: HAIR, tip: STREAK, front: [0, 0, 1] });
  }
  paintedCap(sculpt);
  torso(sculpt, shirt, { from: 1 });
  sculpt.blob([0, 0.42, 0], [0.186, 0.096, 0.152], 10, 2, { color: cloth, bone: 'hips' });
  patch(sculpt, [FRONT - 0.13, FRONT + 0.13], [0.5, 0.73], 0.012, 4, 2, { color: cloth });
  patch(sculpt, [FRONT - 0.055, FRONT + 0.055], [0.62, 0.7], 0.02, 2, 1, { color: pocket });
  for (const [turn, height, color] of stains) patch(sculpt, [turn - 0.025, turn + 0.025], [height - 0.025, height + 0.03], 0.026, 1, 1, { color });
  belt(sculpt, [0.48, 0.53], 0.022, 0x8a5a33);
  for (const side of SIDES) {
    strap(sculpt, [FRONT + side * 0.1, 0.72], [FRONT + side * 0.105, 0.83], 0.04, 0.016, cloth, 2);
    arm(sculpt, side, [0.062, 0.078, 0.072, 0.062], shirt);
    arm(sculpt, side, [0.046, 0.04, 0.035, 0.02], FACE.skin, {}, 3);
    hand(sculpt, side, FACE.skin, side > 0 ? 'fist' : 'relaxed');
    leg(sculpt, side, [[0.43, 0.09], [0.28, 0.09], [0.13, 0.084]], cloth);
    ankle(sculpt, side, [[0.05, 0.05], [0.15, 0.054]], () => new Color(0xfff2dc));
    foot(sculpt, side, [[-0.082, 0.045, 0, 0], [-0.068, 0.045, 0.054, 0.046], [0.07, 0.046, 0.072, 0.046], [0.14, 0.038, 0.056, 0.036], [0.16, 0.035, 0, 0]], ({ y }) => new Color(y < 0.026 ? 0x3a2430 : 0xe9a23a));
  }
  ladder(sculpt);
  return sculpt;
}

export const sculptMoncho = (detail?: Detail): Sculpt => sculptWorker(detail, MONCHO);

export function sculptPintor(detail?: Detail): Sculpt {
  const sculpt = sculptWorker(detail, PINTOR);
  brush(sculpt);
  pot(sculpt);
  return sculpt;
}
