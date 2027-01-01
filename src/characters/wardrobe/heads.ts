import { Color, Matrix4, Vector3 } from 'three';
import { HEAD, type Point } from '../rig';
import { type Finish, loftSurface, type Sculpt } from '../Sculpt';
import { printed } from '../prints';
import { onHead } from '../face';
import { mix, TAU } from '../math';
import type { HeadId, HeadPiece } from './pieces';
import { TONES } from '../tones';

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

const straw: HeadPiece = (sculpt) => {
  const place = worn(0.5, 0.06);
  const light = new Color(0xffdf8e);
  const dark = new Color(0xd8a548);
  brim(sculpt, place, 0.1, 0.8, (turn) => {
    const front = Math.max(0, Math.sin(turn));
    return { reach: 1.4 - front * 0.2 - Math.max(0, -Math.sin(turn)) * 0.16 + Math.sin(turn * 7) * 0.03, rise: 0.015 + Math.sin(turn * 2 + 0.7) * 0.03 + front * 0.03 + Math.max(0, -Math.sin(turn)) * 0.2 };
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
    sculpt.blob([at[0], at[1], at[2] + 0.01], [0.018, 0.018, 0.012], 5, 2, { bone: 'head', place, color: TONES.gold, shade: 0.3 });
  };
  flower([0.18, 0.2, 0.275]);
};

const witch: HeadPiece = (sculpt) => {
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
  sculpt.blob([0.51, 0.37, -0.13], [0.045, 0.045, 0.045], 5, 2, { bone: 'head', place, color: TONES.paleGold, glow: 0.35 });
};

const beanie: HeadPiece = (sculpt) => {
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

const kerchief: HeadPiece = (sculpt) => {
  const cloth = new Color(0xf6b93a);
  const deep = new Color(0xd98a24);
  const edge = (around: number): number => {
    const side = Math.abs(around);
    return side < 0.95 ? 0.62 - side * side * 0.24 : mix(0.4, -0.5, Math.min(1, (side - 0.95) / 0.6));
  };
  sculpt.grid({
    columns: 14,
    rows: 4,
    bone: 'head',
    color: ({ u, v }) => (v < 0.3 ? new Color(0xb52b3f) : cloth.clone().lerp(deep, (Math.round(u * 14) % 2) * 0.35)),
    at: (u, v) => {
      const around = Math.PI - u * TAU;
      const row = v * 4;
      const share = Math.max(0, row - 1) / 3;
      return onHead(around, mix(edge(around), Math.PI / 2, share), Math.min(1, row) * (0.066 + Math.max(0, Math.abs(around) - 1.4) * (1 - share) * 0.03));
    },
  });
  const tail = (outside: boolean) => (u: number, v: number): Vector3 => {
    const side = (outside ? u : 1 - u) * 2 - 1;
    return new Vector3(side * 0.17 * v, 1.03 + v * 0.125, -0.388 + side * side * 0.05 * v + (outside ? -0.012 : 0.004));
  };
  for (const outside of [true, false]) sculpt.grid({ columns: 2, rows: 2, bone: 'head', color: ({ v }) => (v < 0.2 ? new Color(0xb52b3f) : cloth.clone()), at: tail(!outside) });
  sculpt.blob([0, 1.075, -0.392], [0.04, 0.03, 0.028], 6, 3, { bone: 'head', color: 0xd98a24 });
};

const bun: HeadPiece = (sculpt, { color, streak }) => {
  const place = worn(0.5);
  const base = new Color(color);
  const other = new Color(streak);
  sculpt.loft({ sides: 12, bone: 'head', place, color: 0xf6c21c, stations: [{ at: [0, 0.225, 0], x: 0.232, z: 0.216 }, { at: [0, 0.262, 0], x: 0.228, z: 0.212 }, { at: [0, 0.295, 0], x: 0.16, z: 0.15 }] });
  sculpt.loft({
    sides: 9,
    bone: 'head',
    place,
    color: ({ u, v }) => base.clone().lerp(other, ((Math.round(u * 9) + Math.round(v * 5)) % 2) * 0.6),
    stations: [
      { at: [0, 0.27, 0], x: 0.11, z: 0.11 },
      { at: [0, 0.33, 0], x: 0.158, z: 0.15 },
      { at: [0, 0.41, 0], x: 0.17, z: 0.162 },
      { at: [0, 0.49, 0], x: 0.12, z: 0.115 },
      { at: [0, 0.52, 0], x: 0, z: 0 },
    ],
  });
  sculpt.loft({
    sides: 5,
    bone: 'head',
    place,
    front: [0, 0, 1],
    color: ({ v }) => new Color(v < 0.15 ? 0xff7a8a : v < 0.8 ? TONES.gold : v < 0.95 ? 0xf3d2a4 : TONES.outline),
    stations: [{ at: [-0.3, 0.28, 0.02], x: 0.022, z: 0.022 }, { at: [-0.25, 0.305, 0.02], x: 0.022, z: 0.022 }, { at: [0.22, 0.545, 0.02], x: 0.022, z: 0.022 }, { at: [0.29, 0.58, 0.02], x: 0, z: 0 }],
  });
};

const monteira: HeadPiece = (sculpt) => {
  const place = worn(0.34, 0.08);
  const velvet = new Color(0xc4262e);
  const dark = new Color(0x7a1526);
  sculpt.loft({
    sides: 10,
    bone: 'head',
    place,
    color: ({ u, v }) => velvet.clone().lerp(dark, (Math.round(u * 10) % 2) * 0.3 + (v > 0.8 ? 0.2 : 0)),
    stations: [
      { at: [0, 0.08, 0], x: 0.36, z: 0.333 },
      { at: [0, 0.23, 0], x: 0.315, z: 0.31 },
      { at: [0, 0.36, 0.01], x: 0.17, z: 0.275 },
      { at: [0, 0.45, 0.02], x: 0.045, z: 0.235 },
      { at: [0, 0.455, 0.02], x: 0, z: 0.05 },
    ],
  });
  for (const side of [-1, 1]) {
    const flap = (outside: boolean) => (u: number, v: number): Vector3 => {
      const along = (outside === side > 0 ? 1 - u : u) * 2 - 1;
      const turn = along * 1.25;
      const tall = (1 - Math.abs(along) ** 1.5) * 0.12;
      const out = 0.018 + v * 0.03 + (outside ? 0.014 : 0);
      return new Vector3(side * Math.cos(turn) * (CROWN.x + out), 0.055 + v * (0.05 + tall), Math.sin(turn) * (CROWN.z + out));
    };
    for (const outside of [true, false]) sculpt.grid({ columns: 6, rows: 1, bone: 'head', place, color: ({ v }) => new Color(outside && v > 0.5 ? 0xe0a92e : 0x2a1a30), at: flap(outside) });
  }
  sculpt.blob([0, 0.47, 0.2], [0.055, 0.055, 0.055], 6, 4, { bone: 'head', place, color: TONES.gold });
  sculpt.blob([0, 0.465, -0.17], [0.045, 0.045, 0.045], 6, 3, { bone: 'head', place, color: 0x5fb04a });
};

export const HEAD_PIECES: Record<HeadId, HeadPiece> = { straw, witch, beanie, kerchief, bun, monteira };
