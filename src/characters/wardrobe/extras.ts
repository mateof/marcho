import { Color, Vector3 } from 'three';
import { FRONT } from '../limbs';
import { printed } from '../prints';
import type { Point } from '../rig';
import type { Sculpt } from '../Sculpt';
import { strap } from './bodies';
import type { CarriedPiece, ExtraId, FittedPiece, ThreadId } from './pieces';
import { scraper } from './scraper';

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
  sculpt.loft({ sides: 8, bone: 'back', color: 0x8a5a33, stations: [{ at: [0, 0.673, z], x: 0.128, z: 0.095 }, { at: [0, 0.705, z], x: 0.128, z: 0.095 }] });
  crossStrap(sculpt, 0x8a5a33);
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

export const EXTRA_PIECES: Record<ExtraId, CarriedPiece> = { potatoes, lantern, barnacles };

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
};
