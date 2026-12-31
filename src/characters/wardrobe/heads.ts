import { Color, Matrix4, Vector3 } from 'three';
import { HEAD, type Point } from '../rig';
import { type Finish, loftSurface, type Sculpt } from '../Sculpt';
import { printed } from '../prints';
import type { HeadId, Piece } from './pieces';

const CROWN = { x: 0.345, z: 0.318 };

function worn(back: number, tilt = 0): Matrix4 {
  return new Matrix4()
    .makeTranslation(HEAD.x, HEAD.y, HEAD.z)
    .multiply(new Matrix4().makeRotationX(-back))
    .multiply(new Matrix4().makeRotationZ(tilt));
}

type Rim = (turn: number) => { reach: number; rise: number };

function brim(sculpt: Sculpt, place: Matrix4, height: number, inner: number, rim: Rim, lining: number, finish: Omit<Finish, 'bone' | 'place'>, columns = 16): void {
  const side = (under: boolean) => (u: number, v: number): Vector3 => {
    const turn = u * Math.PI * 2;
    const share = under ? 1 - v : v;
    const { reach, rise } = rim(turn);
    const out = inner + (reach - inner) * share;
    const lip = share === 1 ? 0 : under ? -0.012 : 0.012;
    return new Vector3(Math.cos(turn) * out * CROWN.x, height + rise * share ** 1.6 + lip, Math.sin(turn) * out * CROWN.z);
  };
  sculpt.grid({ ...finish, bone: 'head', place, columns, rows: 2, at: (u, v) => side(false)(u, 1 - v) });
  sculpt.grid({ ...finish, color: ({ u }) => new Color(lining).multiplyScalar(Math.round(u * columns) % 2 ? 0.86 : 1.06), shade: 0.2, glow: 0.34, bone: 'head', place, columns, rows: 1, at: (u, v) => side(true)(u, 1 - v) });
}

const straw: Piece = (sculpt) => {
  const place = worn(0.5, 0.06);
  const light = new Color(0xffdf8e);
  const dark = new Color(0xd8a548);
  brim(sculpt, place, 0.1, 0.8, (turn) => {
    const front = Math.max(0, Math.sin(turn));
    return { reach: 1.66 - front * 0.2 - Math.max(0, -Math.sin(turn)) * 0.16 + Math.sin(turn * 7) * 0.03, rise: 0.015 + Math.sin(turn * 2 + 0.7) * 0.03 + front * 0.03 + Math.max(0, -Math.sin(turn)) * 0.2 };
  }, 0xffd07a, { color: ({ u, v }) => light.clone().lerp(dark, (Math.round(u * 16) % 2) * 0.22 + (1 - v) * 0.12), print: printed('straw') });
  sculpt.loft({
    sides: 10,
    bone: 'head',
    place,
    color: ({ y, u }) => light.clone().lerp(dark, (Math.round(u * 10) % 2) * 0.2 + (y > 1.4 ? 0 : 0.15)),
    print: printed('straw', 1, 0.5),
    stations: [
      { at: [0, 0.1, 0], x: CROWN.x, z: CROWN.z },
      { at: [0, 0.24, -0.005], x: 0.3, z: 0.275 },
      { at: [0, 0.325, -0.01], x: 0.2, z: 0.185 },
      { at: [0, 0.335, -0.01], x: 0, z: 0 },
    ],
  });
  sculpt.loft({ sides: 10, bone: 'head', place, color: 0x2f7a4f, stations: [{ at: [0, 0.112, 0], x: 0.353, z: 0.326 }, { at: [0, 0.172, 0], x: 0.335, z: 0.309 }] });
  const flower = (at: Point): void => {
    for (let petal = 0; petal < 5; petal++) {
      const turn = (petal / 5) * Math.PI * 2;
      sculpt.blob([at[0] + Math.cos(turn) * 0.032, at[1] + Math.sin(turn) * 0.032, at[2]], [0.026, 0.026, 0.012], 3, 2, { bone: 'head', place, color: 0xf7efff, shade: 0.5 });
    }
    sculpt.blob([at[0], at[1], at[2] + 0.01], [0.018, 0.018, 0.012], 5, 2, { bone: 'head', place, color: 0xffc22e, shade: 0.3 });
  };
  flower([0.18, 0.2, 0.275]);
};

const witch: Piece = (sculpt) => {
  const place = worn(0.42, -0.1);
  const violet = new Color(0x6a3fa8);
  const deep = new Color(0x442474);
  brim(sculpt, place, 0.1, 0.8, (turn) => {
    const front = Math.max(0, Math.sin(turn));
    return { reach: 1.5 - front * 0.2, rise: Math.cos(turn * 2) * 0.085 - 0.02 + front * 0.075 + Math.max(0, -Math.sin(turn)) * 0.2 };
  }, 0x5b46b8, { color: ({ v }) => violet.clone().lerp(deep, v > 0.9 ? 0.6 : 0.1) }, 14);
  sculpt.loft({
    sides: 8,
    bone: 'head',
    place,
    color: ({ v }) => violet.clone().lerp(deep, 0.15 + (Math.round(v * 6) % 2) * 0.22),
    stations: [
      { at: [0, 0.1, 0], x: CROWN.x, z: CROWN.z },
      { at: [0.005, 0.25, -0.015], x: 0.295, z: 0.272 },
      { at: [0.0, 0.39, -0.05], x: 0.165, z: 0.15 },
      { at: [0.07, 0.51, -0.09], x: 0.125, z: 0.115 },
      { at: [0.23, 0.565, -0.12], x: 0.09, z: 0.085 },
      { at: [0.4, 0.51, -0.13], x: 0.055, z: 0.055 },
      { at: [0.5, 0.4, -0.13], x: 0.02, z: 0.02 },
    ],
  });
  sculpt.loft({ sides: 8, bone: 'head', place, color: 0xe0a92e, stations: [{ at: [0, 0.112, 0], x: 0.36, z: 0.333 }, { at: [0, 0.178, 0], x: 0.332, z: 0.306 }] });
  const wing = (side: number, up: number): void => {
    const surface = loftSurface([
      { at: [side * 0.004, 0.155, 0.32], x: 0.012, z: 0.008 },
      { at: [side * 0.055, 0.155 + up * 0.05, 0.325], x: 0.036, z: 0.008 },
      { at: [side * 0.092, 0.155 + up * 0.062, 0.312], x: 0.006, z: 0.004 },
    ]);
    sculpt.grid({ columns: 2, rows: 2, bone: 'head', place, color: up > 0 ? 0x9ff5cf : 0x64d9ab, glow: 0.45, shade: 0.4, at: surface });
  };
  for (const side of [-1, 1]) for (const up of [1, -0.7]) wing(side, up);
  sculpt.blob([0, 0.155, 0.33], [0.011, 0.034, 0.014], 4, 2, { bone: 'head', place, color: 0xf6ecc4 });
  sculpt.blob([0.51, 0.37, -0.13], [0.045, 0.045, 0.045], 5, 2, { bone: 'head', place, color: 0xffd257, glow: 0.35 });
};

const beanie: Piece = (sculpt) => {
  const place = worn(0.42, 0.05);
  const wool = new Color(0xd6452f);
  const dark = new Color(0x9c2a26);
  const ribs = 16;
  sculpt.loft({
    sides: ribs,
    bone: 'head',
    place,
    color: ({ u }) => wool.clone().lerp(dark, (Math.round(u * ribs) % 2) * 0.45),
    stations: [
      { at: [0, 0.085, 0], x: 0.25, z: 0.23 },
      { at: [0, 0.08, 0], x: 0.355, z: 0.328 },
      { at: [0, 0.165, 0], x: 0.352, z: 0.325 },
      { at: [0, 0.2, 0], x: 0.322, z: 0.297 },
    ],
  });
  sculpt.loft({
    sides: 10,
    bone: 'head',
    place,
    color: ({ u }) => wool.clone().lerp(dark, 0.12 + (Math.round(u * 10) % 2) * 0.24),
    print: printed('knit', 1, 1),
    stations: [
      { at: [0, 0.12, 0], x: 0.334, z: 0.308 },
      { at: [0, 0.27, -0.01], x: 0.275, z: 0.255 },
      { at: [0.004, 0.345, -0.03], x: 0.165, z: 0.155 },
      { at: [0.01, 0.375, -0.045], x: 0.05, z: 0.05 },
      { at: [0.01, 0.38, -0.045], x: 0, z: 0 },
    ],
  });
  sculpt.grid({
    columns: 8,
    rows: 4,
    relief: 'knots',
    bone: 'head',
    place,
    color: ({ u, v }) => new Color(0xfff1d2).lerp(new Color(0xd9bd8a), ((Math.round(u * 8) + Math.round(v * 4)) % 2) * 0.6),
    at: (u, v) => {
      const turn = u * Math.PI * 2;
      const rise = (v - 0.5) * Math.PI;
      const ring = v === 0 || v === 1 ? 0 : Math.cos(rise);
      const size = 0.082 * (1 + ((Math.round(u * 8) + Math.round(v * 4)) % 2) * 0.13);
      return new Vector3(0.012 + Math.cos(turn) * ring * size, 0.425 + Math.sin(rise) * size, -0.055 + Math.sin(turn) * ring * size);
    },
  });
};

export const HEAD_PIECES: Record<HeadId, Piece> = { straw, witch, beanie };
