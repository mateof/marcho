import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap, lock } from '../hair';
import { belt, dressedArm, FRONT, patch, SIDES, torso } from '../limbs';
import { mix } from '../math';
import { printed } from '../prints';
import type { Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { foot } from '../wardrobe/shoes';

const SILVER = 0xe9e4ee;
const JACKET = new Color(0x3f78c4);
const NAVY = new Color(0x27447f);
const SKIRT = new Color(0x4b3a78);
const HEM = new Color(0x332752);
const WOOD = 0xb0703c;

const FACE: FaceSpec = {
  skin: 0xf2b793,
  blush: 0xea6a62,
  jaw: 1,
  chin: 0.03,
  eye: { x: 0.35, y: 0.02, width: 0.23, height: 0.25, iris: 0x7a5230, lid: 0.6, lash: 1.2 },
  brow: { color: 0xb9adbf, y: 0.38, length: 0.38, thickness: 0.021, arch: 0.09, tilt: 0.02 },
  nose: { width: 0.036, height: 0.034, depth: 0.042, y: -0.17 },
  smile: { width: 0.24, curve: 0.075, skew: -0.05, y: -0.44, color: 0xb02c44 },
};

const scarf = (sculpt: Sculpt): void => {
  const columns = 16;
  const edge = (around: number): number => {
    const side = Math.abs(around);
    if (side < 0.95) return 0.56 - side * side * 0.22;
    return mix(0.36, -1.05, Math.min(1, (side - 0.95) / 0.5));
  };
  sculpt.grid({
    columns,
    rows: 5,
    bone: 'head',
    color: ({ v }) => new Color(v < 0.05 ? 0xffc9a8 : 0xffffff),
    print: (u, v) => printed('flowers')(Math.abs(((u * 4) % 2) - 1), v),
    at: (u, v) => {
      const around = Math.PI - u * Math.PI * 2;
      const row = v * 5;
      const share = Math.max(0, row - 1) / 4;
      const lift = Math.min(1, row) * (0.05 + Math.max(0, Math.abs(around) - 1.6) * (1 - share) * 0.03);
      return onHead(around, mix(edge(around), Math.PI / 2, share), lift);
    },
  });
  const surface = (outside: boolean) => (u: number, v: number): Vector3 => {
    const side = (outside ? u : 1 - u) * 2 - 1;
    const width = 0.22 * v;
    return new Vector3(side * width, 0.8 + v * 0.17, -0.285 - (1 - v) * 0.03 + side * side * 0.05 * v + (outside ? -0.012 : 0.004));
  };
  for (const outside of [true, false]) sculpt.grid({ columns: 2, rows: 2, bone: 'head', color: 0xc8324a, at: surface(!outside), shade: outside ? 1 : 1.3 });
  sculpt.blob([0, 0.828, 0.2], [0.036, 0.032, 0.032], 6, 3, { bone: 'head', color: 0xd9485a });
  for (const side of SIDES) lock(sculpt, { points: [[side * 0.01, 0.825, 0.2], [side * 0.075, 0.8, 0.205], [side * 0.12, 0.745, 0.2]], sizes: [0.016, 0.034, 0.012], flat: 0.45, color: 0xc8324a, tip: 0xe8606a, bone: 'head', front: [0, 0, 1] });
};

export const cane = (sculpt: Sculpt): void => {
  const x = 0.392;
  const z = 0.034;
  const path: Point[] = [[x, 0, z], [x, 0.4, z], [x, 0.56, z], [x, 0.615, z + 0.022], [x, 0.63, z + 0.068], [x, 0.6, z + 0.108], [x, 0.545, z + 0.112]];
  sculpt.loft({ sides: 5, bone: 'held', front: [1, 0, 0], color: ({ v }) => new Color(WOOD).lerp(new Color(0x7a4526), v < 0.4 ? 0.35 : 0), stations: path.map((at, index) => ({ at, x: index === 0 ? 0.015 : 0.019, z: index === 0 ? 0.015 : 0.019 })) });
  sculpt.loft({ sides: 5, bone: 'held', color: 0x2f2a3a, stations: [{ at: [x, 0, z], x: 0.022, z: 0.022 }, { at: [x, 0.045, z], x: 0.021, z: 0.021 }] });
  sculpt.loft({ sides: 5, bone: 'held', color: TONES.gold, stations: [{ at: [x, 0.47, z], x: 0.024, z: 0.024 }, { at: [x, 0.5, z], x: 0.024, z: 0.024 }] });
};

export const chair = (sculpt: Sculpt): void => {
  const paint = 0x3fa58c;
  const post = (from: Point, to: Point, size: number): void => {
    sculpt.loft({ sides: 4, turn: Math.PI / 4, bone: 'stand', color: paint, stations: [{ at: from, x: size, z: size }, { at: to, x: size, z: size }] });
  };
  sculpt.box([0, 0.29, -0.01], [0.46, 0.05, 0.36], { bone: 'stand', color: TONES.brass });
  for (const side of SIDES) {
    post([side * 0.19, 0, 0.13], [side * 0.19, 0.27, 0.13], 0.03);
    post([side * 0.21, 0, -0.17], [side * 0.24, 0.72, -0.265], 0.032);
    sculpt.blob([side * 0.242, 0.74, -0.268], [0.032, 0.032, 0.032], 5, 3, { bone: 'stand', color: TONES.gold });
  }
  for (const y of [0.44, 0.62]) sculpt.box([0, y, -0.225 - (y - 0.44) * 0.12], [0.44, 0.06, 0.022], { bone: 'stand', color: paint });
};

export function sculptHerminia(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, { ...FACE, ears: false }).head().nose().mouths('even');
  hairCap(sculpt, { color: SILVER, streak: 0xb9b0c8, lift: 0.03, columns: 16, rows: 1, flare: (around) => (Math.abs(around) > 0.8 ? -0.05 : 0), line: (around) => (Math.abs(around) > 0.95 ? 0 : 0.46 - Math.abs(around + 0.12) * 0.12 - Math.exp(-(((around - 0.42) / 0.2) ** 2)) * 0.07) });
  scarf(sculpt);
  for (const side of SIDES) sculpt.blob([side * 0.278, 0.965, 0.115], [0.02, 0.034, 0.02], 5, 3, { bone: 'head', color: TONES.gold, glow: 0.25 });
  torso(sculpt, ({ y }) => JACKET.clone().lerp(NAVY, y < 0.52 ? 0.4 : 0), { from: 1, lift: 0.006 });
  patch(sculpt, [FRONT - 0.05, FRONT + 0.05], [0.7, 0.82], 0.012, 2, 2, { color: TONES.cream });
  belt(sculpt, [0.475, 0.535], 0.022, 0x27447f);
  for (const height of [0.6, 0.665]) sculpt.blob([0, height, 0.158], [0.017, 0.017, 0.016], 5, 2, { bone: 'chest', color: TONES.gold });
  for (const side of SIDES) {
    dressedArm(sculpt, side, { sleeve: [0.062, 0.078, 0.074, 0.064, 0.058], cloth: ({ v }) => JACKET.clone().lerp(NAVY, v > 0.9 ? 1 : 0), wrist: [0.045, 0.036, 0.02], cuff: TONES.cream, skin: FACE.skin });
  }
  sculpt.loft({
    sides: 12,
    bone: ({ z, y }) => (z > 0.2 && y < 0.36 ? [['skirt', 1]] : [['hips', 1]]),
    front: [0, 1, 0],
    color: ({ v, u }) => SKIRT.clone().lerp(HEM, (Math.round(u * 12) % 2) * 0.35 + (v > 0.95 ? 0.5 : 0)),
    stations: [
      { at: [0, 0.4, -0.14], x: 0.15, z: 0.1, square: 2.4 },
      { at: [0, 0.4, -0.04], x: 0.205, z: 0.115, square: 2.4 },
      { at: [0, 0.385, 0.12], x: 0.225, z: 0.105, square: 2.6 },
      { at: [0, 0.325, 0.245], x: 0.225, z: 0.115, square: 2.6 },
      { at: [0, 0.2, 0.29], x: 0.225, z: 0.105, square: 2.6 },
      { at: [0, 0.115, 0.3], x: 0.235, z: 0.11, square: 2.6 },
    ],
  });
  sculpt.grid({ columns: 5, rows: 4, relief: 'knots', bone: 'hips', color: ({ u, v }) => new Color(v > 0.9 || u < 0.1 || u > 0.9 ? 0xffc9a8 : 0xf6ecff), at: (u, v) => {
    const side = (1 - u * 2) * -0.15;
    const drop = Math.round(v * 4);
    const [y, z] = [[0.515, 0.155], [0.508, 0.2], [0.452, 0.315], [0.3, 0.402], [0.2, 0.41]][drop];
    return new Vector3(side, y - side * side * 0.7, z - side * side * 0.6);
  } });
  for (const side of SIDES) {
    const shoe = new Sculpt(detail);
    foot(shoe, side, [[-0.078, 0.045, 0, 0], [-0.065, 0.046, 0.05, 0.044], [0.07, 0.044, 0.064, 0.044], [0.135, 0.042, 0.045, 0.034], [0.155, 0.045, 0, 0]], ({ y }) => new Color(y < 0.026 ? 0xffd9a0 : 0xc8324a));
    shoe.loft({ sides: 6, bone: side > 0 ? 'shinL' : 'shinR', color: 0xf2dcc4, stations: [{ at: [side * 0.105, 0.06, -0.01], x: 0.052, z: 0.052 }, { at: [side * 0.105, 0.2, -0.01], x: 0.056, z: 0.056 }] });
    shoe.scaled(1, [0, 0, 0], [0, 0, 0.3]);
    sculpt.merge(shoe);
  }
  chair(sculpt);
  cane(sculpt);
  return sculpt;
}
