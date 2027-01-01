import { Color, Vector3 } from 'three';
import { FRONT } from '../limbs';
import { printed } from '../prints';
import type { Point } from '../rig';
import type { Sculpt } from '../Sculpt';
import { strap } from './bodies';
import type { CarriedPiece, ExtraId, FittedPiece, ThreadId } from './pieces';
import { scraper } from './scraper';
import { TONES } from '../tones';

const GAP = 0.03;

const crossStrap = (sculpt: Sculpt, color: number): void => strap(sculpt, [FRONT - 0.2, 0.57], [FRONT + 0.115, 0.825], 0.036, 0.034, color, 5);

const potatoes: CarriedPiece = (sculpt, { spine }) => {
  const z = -(spine + GAP + 0.115);
  sculpt.loft({
    sides: 8,
    bone: 'back',
    color: ({ u }) => new Color(0xe2bd84).lerp(new Color(0xb98a55), (Math.round(u * 8) % 2) * 0.35),
    print: printed('burlap'),
    stations: [
      { at: [0, 0.375, z], x: 0, z: 0 },
      { at: [0, 0.385, z], x: 0.165, z: 0.085 },
      { at: [0, 0.49, z - 0.012], x: 0.205, z: 0.124 },
      { at: [0, 0.62, z], x: 0.165, z: 0.106 },
      { at: [0, 0.69, z], x: 0.112, z: 0.08 },
      { at: [0, 0.73, z], x: 0.138, z: 0.1 },
      { at: [0, 0.71, z], x: 0.09, z: 0.06 },
    ],
  });
  for (const side of [-1, 1]) sculpt.loft({ sides: 3, bone: 'back', color: 0xc99d66, stations: [{ at: [side * 0.13, 0.425, z], x: 0.045, z: 0.045 }, { at: [side * 0.235, 0.37, z - 0.01], x: 0.03, z: 0.03 }, { at: [side * 0.245, 0.365, z - 0.01], x: 0, z: 0 }] });
  const tuber = (at: Point, size: number, tone: number): void => {
    sculpt.blob([at[0], at[1], z + at[2]], [size * 1.2, size, size * 0.95], 6, 3, { bone: 'back', color: tone });
  };
  tuber([-0.055, 0.735, 0.02], 0.052, 0xd9a35c);
  tuber([0.05, 0.74, 0.015], 0.055, 0xc98e4b);
  tuber([0.0, 0.745, -0.045], 0.05, 0xe5b671);
  sculpt.loft({ sides: 8, bone: 'back', color: TONES.wood, stations: [{ at: [0, 0.673, z], x: 0.128, z: 0.095 }, { at: [0, 0.705, z], x: 0.128, z: 0.095 }] });
  crossStrap(sculpt, TONES.wood);
};

const lantern: CarriedPiece = (sculpt) => {
  const [x, , z] = [0.392, 0, 0.034];
  const metal = 0xc79a3a;
  sculpt.loft({ sides: 4, bone: 'held', color: metal, stations: [{ at: [x, 0.325, z], x: 0.052, z: 0.012 }, { at: [x, 0.36, z], x: 0.046, z: 0.012 }, { at: [x, 0.395, z], x: 0.012, z: 0.012 }] });
  sculpt.loft({ sides: 6, bone: 'held', color: metal, stations: [{ at: [x, 0.296, z], x: 0.074, z: 0.074 }, { at: [x, 0.312, z], x: 0.07, z: 0.07 }, { at: [x, 0.348, z], x: 0.02, z: 0.02 }, { at: [x, 0.352, z], x: 0, z: 0 }] });
  sculpt.loft({
    sides: 6,
    bone: 'held',
    glow: 0.95,
    shade: 0,
    color: ({ v }) => new Color(0x4fe3a4).lerp(new Color(0xe6ffd0), v > 0.3 && v < 0.7 ? 0.8 : 0.1),
    stations: [{ at: [x, 0.17, z], x: 0.05, z: 0.05 }, { at: [x, 0.232, z], x: 0.064, z: 0.064 }, { at: [x, 0.296, z], x: 0.05, z: 0.05 }],
  });
  sculpt.loft({ sides: 6, bone: 'held', color: metal, stations: [{ at: [x, 0.145, z], x: 0, z: 0 }, { at: [x, 0.145, z], x: 0.066, z: 0.066 }, { at: [x, 0.176, z], x: 0.06, z: 0.06 }] });
  for (const side of [-1, 1]) {
    sculpt.blob([x + side * 0.02, 0.243, z + 0.06], [0.0075, 0.014, 0.006], 4, 2, { bone: 'held', color: 0x14382c, shade: 0 });
    for (const front of [-1, 1]) {
      const post: Point = [x + side * 0.047, 0, z + front * 0.047];
      sculpt.loft({ sides: 3, bone: 'held', color: metal, stations: [{ at: [post[0], 0.17, post[2]], x: 0.008, z: 0.008 }, { at: [post[0], 0.3, post[2]], x: 0.008, z: 0.008 }] });
    }
  }
  sculpt.grid({ columns: 4, rows: 1, bone: 'held', color: 0x14382c, shade: 0, at: (u, v) => new Vector3(x + (u - 0.5) * 0.03, 0.222 + (u * 2 - 1) ** 2 * 0.007 - (0.5 - v) * -0.006, z + 0.0655) });
};

const barnacles: CarriedPiece = (sculpt, { spine }, drawn) => {
  const z = -(spine + GAP + 0.1);
  sculpt.loft({
    sides: 8,
    bone: 'back',
    color: 0xffffff,
    print: printed('net'),
    stations: [
      { at: [0, 0.38, z], x: 0, z: 0 },
      { at: [0, 0.392, z], x: 0.085, z: 0.06 },
      { at: [0, 0.48, z], x: 0.155, z: 0.1 },
      { at: [0, 0.59, z], x: 0.148, z: 0.098 },
      { at: [0, 0.665, z], x: 0.115, z: 0.08 },
    ],
  });
  sculpt.loft({ sides: 8, bone: 'back', color: 0xff8a1f, stations: [{ at: [0, 0.65, z], x: 0.112, z: 0.078 }, { at: [0, 0.668, z], x: 0.13, z: 0.095 }, { at: [0, 0.685, z], x: 0.112, z: 0.078 }, { at: [0, 0.672, z], x: 0, z: 0 }] });
  const stalk = (x: number, depth: number, lean: number, tall: number): void => {
    const top: Point = [x + lean * 0.05, 0.675 + tall, z + depth * 1.35];
    sculpt.loft({ sides: 4, bone: 'back', color: ({ v }) => new Color(0x3a2c3a).lerp(new Color(0x8a4a3a), v), stations: [{ at: [x, 0.66, z + depth], x: 0.026, z: 0.026 }, { at: top, x: 0.03, z: 0.03 }] });
    sculpt.loft({ sides: 4, bone: 'back', color: ({ v }) => new Color(v > 0.3 ? 0xfff6e3 : 0xe0523a), shade: 0.6, stations: [{ at: top, x: 0.034, z: 0.03 }, { at: [top[0], top[1] + 0.022, top[2]], x: 0.032, z: 0.02 }, { at: [top[0] + lean * 0.01, top[1] + 0.052, top[2]], x: 0, z: 0 }] });
  };
  stalk(-0.07, -0.005, -1, 0.035);
  stalk(-0.02, -0.035, -0.3, 0.055);
  stalk(0.045, -0.01, 0.6, 0.04);
  const tool = (piece: Sculpt): void => scraper(piece, 'back', [0.36, 0.42, z - 0.12], [-0.5, 0.735, z - 0.12]);
  if (drawn) sculpt.vanishing('prop', [0, 0.55, z], tool);
  else tool(sculpt);
  crossStrap(sculpt, 0xe9d3a0);
};

const sieve: CarriedPiece = (sculpt, { spine }) => {
  const z = -(spine + GAP + 0.035);
  const [y, size] = [0.565, 0.215];
  const rim: readonly (readonly [depth: number, reach: number])[] = [[0, size - 0.02], [0, size], [0.075, size], [0.075, size - 0.03], [0.045, size - 0.03]];
  sculpt.grid({
    columns: 12,
    rows: rim.length - 1,
    relief: 'knots',
    bone: 'back',
    color: ({ v }) => new Color(v > 0.3 && v < 0.7 ? 0xc98a4a : TONES.wood),
    at: (u, v) => {
      const [depth, reach] = rim[Math.round(v * (rim.length - 1))];
      const turn = u * Math.PI * 2;
      return new Vector3(Math.cos(turn) * reach, y + Math.sin(turn) * reach, z - depth);
    },
  });
  const disc = (depth: number, facing: number) => (u: number, v: number): Vector3 => {
    const turn = facing * u * Math.PI * 2;
    return new Vector3(Math.cos(turn) * v * (size - 0.02), y + Math.sin(turn) * v * (size - 0.02), z - depth);
  };
  sculpt.grid({ columns: 12, rows: 2, relief: 'flat', bone: 'back', shade: 0.4, color: ({ u, v }) => new Color(TONES.cream).lerp(new Color(0xc9b48a), (Math.round(u * 12) + Math.round(v * 2)) % 2 ? 0.7 : 0), at: disc(0.05, -1) });
  sculpt.grid({ columns: 12, rows: 1, relief: 'flat', bone: 'back', color: 0xa8703c, at: disc(0.004, 1) });
  crossStrap(sculpt, 0xc4262e);
};

export function fishAt(sculpt: Sculpt, bone: string, [x, y, z]: Point, lean: number, size: number, tone: number): void {
  const up = (along: number): Point => [x + Math.sin(lean) * along * size, y + Math.cos(lean) * along * size, z];
  sculpt.loft({
    sides: 6,
    bone,
    front: [0, 0, 1],
    color: ({ u, v }) => (v < 0.2 ? new Color(0x3f5f8f) : new Color(tone).lerp(new Color(0xf4fbff), u > 0.1 && u < 0.4 ? 0.8 : 0)),
    stations: [{ at: up(-0.18), x: 0, z: 0 }, { at: up(-0.12), x: size * 0.045, z: size * 0.03 }, { at: up(0), x: size * 0.07, z: size * 0.045 }, { at: up(0.13), x: size * 0.022, z: size * 0.018 }, { at: up(0.22), x: size * 0.085, z: size * 0.008 }, { at: up(0.215), x: 0, z: 0 }],
  });
}

const fish: CarriedPiece = (sculpt, { spine }) => {
  const z = -(spine + GAP + 0.095);
  sculpt.loft({
    sides: 8,
    bone: 'back',
    color: ({ u, v }) => new Color(0xd9a35c).lerp(new Color(0x9a6a35), ((Math.round(u * 8) + Math.round(v * 4)) % 2) * 0.55),
    print: printed('straw'),
    stations: [{ at: [0, 0.42, z], x: 0, z: 0 }, { at: [0, 0.42, z], x: 0.16, z: 0.07, square: 2.6 }, { at: [0, 0.56, z], x: 0.225, z: 0.09, square: 2.6 }, { at: [0, 0.575, z], x: 0.205, z: 0.074, square: 2.6 }, { at: [0, 0.53, z], x: 0, z: 0 }],
  });
  fishAt(sculpt, 'back', [-0.11, 0.6, z], -0.35, 0.72, 0x6fa3d8);
  fishAt(sculpt, 'back', [0.01, 0.615, z + 0.01], 0.06, 0.78, 0x8fc0e8);
  fishAt(sculpt, 'back', [0.12, 0.6, z], 0.42, 0.7, 0x5f8fd0);
  crossStrap(sculpt, TONES.wood);
};

const TARTAN = 0x2f8a55;

export function pipes(sculpt: Sculpt, bone: string, from: Point, tips: readonly Point[]): void {
  tips.forEach((tip, index) => {
    const along = (share: number): Point => [from[0] + (tip[0] - from[0]) * share, from[1] + (tip[1] - from[1]) * share, from[2] + (tip[2] - from[2]) * share];
    const thick = 0.024 - index * 0.003;
    sculpt.loft({
      sides: 5,
      bone,
      front: [0, 0, 1],
      color: ({ v }) => new Color(v > 0.45 && v < 0.55 ? 0xffd98a : v > 0.95 ? TONES.cream : TONES.leather),
      stations: [{ at: along(0), x: thick * 0.7, z: thick * 0.7 }, { at: along(0.45), x: thick * 0.8, z: thick * 0.8 }, { at: along(0.5), x: thick * 1.35, z: thick * 1.35 }, { at: along(0.85), x: thick, z: thick }, { at: along(1), x: thick * 1.8, z: thick * 1.8 }],
    });
    const end = along(0.93);
    sculpt.blob([end[0], end[1] - 0.02, end[2]], [0.028, 0.034, 0.028], 5, 2, { bone, color: index % 2 ? TONES.gold : 0xc4262e });
  });
}

const bagpipe: CarriedPiece = (sculpt, { spine }, drawn) => {
  const z = -(spine + GAP + 0.105);
  const whole = (piece: Sculpt): void => {
    piece.blob([0.03, 0.53, z], [0.185, 0.125, 0.1], 8, 5, { bone: 'back', color: ({ u, v }) => new Color(TARTAN).lerp(new Color(0x1d5a3a), (Math.round(u * 8 + v * 5) % 2) * 0.6) });
    pipes(piece, 'back', [-0.1, 0.57, z - 0.03], [[-0.56, 0.76, z - 0.06], [-0.48, 0.64, z - 0.05]]);
  };
  if (drawn) sculpt.vanishing('prop', [0, 0.55, z], whole);
  else whole(sculpt);
  crossStrap(sculpt, 0xc4262e);
};

export const EXTRA_PIECES: Record<ExtraId, CarriedPiece> = { potatoes, lantern, barnacles, sieve, fish, bagpipe };

const ball = (sculpt: Sculpt, belly: number, light: number, dark: number, turns: number, bumpy: number): void => {
  const center = new Vector3(0.105, 0.465, belly + 0.018);
  const size = 0.052;
  sculpt.grid({
    columns: 7,
    rows: 4,
    relief: 'knots',
    bone: 'skirt',
    color: ({ u, v }) => new Color(light).lerp(new Color(dark), (Math.round(u * 7 + v * 4 * turns) % 2) * 0.75),
    at: (u, v) => {
      const turn = u * Math.PI * 2;
      const rise = (v - 0.5) * Math.PI;
      const ring = v === 0 || v === 1 ? 0 : Math.cos(rise);
      const wide = size * (1 + (Math.round((u % 1) * 7 + v * 4) % 2) * bumpy);
      return new Vector3(Math.cos(turn) * ring * wide, Math.sin(rise) * wide, Math.sin(turn) * ring * wide).add(center);
    },
  });
  sculpt.loft({ sides: 3, bone: 'skirt', color: light, stations: [{ at: [center.x + 0.02, center.y - 0.04, center.z + 0.02], x: 0.009, z: 0.009 }, { at: [center.x + 0.028, center.y - 0.13, center.z + 0.045], x: 0.005, z: 0.005 }] });
};

export const THREAD_PIECES: Record<ThreadId, FittedPiece> = {
  wool: (sculpt, { belly }) => ball(sculpt, belly, 0xff8a63, 0xd9472a, 1, 0.05),
  net: (sculpt, { belly }) => ball(sculpt, belly, 0x5fe3c0, 0x1f8f7c, 2, 0.12),
  rope: (sculpt, { belly }) => ball(sculpt, belly, 0xf3dca6, 0xa9793f, 1, 0.1),
  corn: (sculpt, { belly }) => ball(sculpt, belly, 0xffd84a, 0xe58a1f, 3, 0.2),
};
