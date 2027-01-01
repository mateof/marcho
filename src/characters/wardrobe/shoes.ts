import { Color } from 'three';
import { type Side, SIDES, shoeBone } from '../limbs';
import type { Paint, Sculpt } from '../Sculpt';
import type { Piece, ShoesId } from './pieces';
import { TONES } from '../tones';

type Ring = readonly [z: number, height: number, half: number, tall: number];

export function foot(sculpt: Sculpt, side: Side, rings: readonly Ring[], color: Paint, sides = 6): void {
  sculpt.loft({
    sides,
    front: [0, 1, 0],
    bone: shoeBone(side),
    color,
    stations: rings.map(([z, y, x, tall]) => ({ at: [side * (0.108 + Math.max(0, z) * 0.12), y, z] as const, x, z: tall, square: 2.4 })),
  });
}

export function ankle(sculpt: Sculpt, side: Side, rings: readonly (readonly [y: number, size: number])[], color: Paint): void {
  sculpt.loft({ sides: 6, bone: shoeBone(side), color, stations: rings.map(([y, size]) => ({ at: [side * 0.105, y, -0.005] as const, x: size, z: size })) });
}

const soled = (upper: number, sole: number, line = 0.03): Paint => ({ y }) => new Color(y < line ? sole : upper);

const clogs: Piece = (sculpt) => {
  for (const side of SIDES) {
    foot(sculpt, side, [[-0.085, 0.045, 0, 0], [-0.07, 0.046, 0.056, 0.044], [0.06, 0.05, 0.075, 0.05], [0.125, 0.052, 0.055, 0.04], [0.165, 0.078, 0.02, 0.018], [0.175, 0.094, 0, 0]], ({ y, z }) => new Color(0xc98545).lerp(new Color(0x7a4a2c), y < 0.028 ? 0.9 : z > 0.13 ? 0.35 : 0));
    ankle(sculpt, side, [[0.07, 0.066], [0.105, 0.07], [0.16, 0.056]], () => new Color(0xf7e6c8));
  }
};

const boots: Piece = (sculpt) => {
  for (const side of SIDES) {
    foot(sculpt, side, [[-0.078, 0.045, 0, 0], [-0.065, 0.046, 0.05, 0.044], [0.07, 0.042, 0.06, 0.042], [0.14, 0.045, 0.034, 0.03], [0.18, 0.08, 0.018, 0.018], [0.165, 0.11, 0, 0]], soled(0x3d2a5c, 0xe0a92e, 0.018));
    ankle(sculpt, side, [[0.06, 0.056], [0.12, 0.056], [0.168, 0.062]], ({ v }) => new Color(v > 0.6 ? 0xe0a92e : 0x3d2a5c));
  }
};

const booties: Piece = (sculpt) => {
  for (const side of SIDES) {
    foot(sculpt, side, [[-0.082, 0.045, 0, 0], [-0.068, 0.045, 0.054, 0.046], [0.07, 0.046, 0.074, 0.045], [0.135, 0.038, 0.06, 0.034], [0.155, 0.035, 0, 0]], soled(0x24303f, 0xff8a1f, 0.036));
    ankle(sculpt, side, [[0.07, 0.062], [0.115, 0.06], [0.18, 0.06]], ({ v }) => new Color(v > 0.3 && v < 0.7 ? 0xffb347 : 0x24303f));
  }
};

const slippers: Piece = (sculpt) => {
  for (const side of SIDES) {
    foot(sculpt, side, [[-0.078, 0.042, 0, 0], [-0.065, 0.042, 0.05, 0.042], [0.07, 0.04, 0.066, 0.04], [0.145, 0.036, 0.048, 0.032], [0.162, 0.034, 0, 0]], soled(0x2a1a30, 0xc98545, 0.02));
    ankle(sculpt, side, [[0.05, 0.05], [0.1, 0.05], [0.17, 0.056]], () => new Color(0xfff6e6));
    sculpt.blob([side * 0.122, 0.078, 0.1], [0.03, 0.016, 0.02], 5, 2, { bone: shoeBone(side), color: 0xc4262e });
  }
};

const wellies: Piece = (sculpt) => {
  for (const side of SIDES) {
    foot(sculpt, side, [[-0.084, 0.045, 0, 0], [-0.07, 0.046, 0.058, 0.046], [0.07, 0.047, 0.074, 0.047], [0.145, 0.04, 0.058, 0.036], [0.165, 0.036, 0, 0]], soled(0xf7f4ff, 0x8d86a8, 0.03));
    ankle(sculpt, side, [[0.06, 0.066], [0.12, 0.066], [0.19, 0.078]], ({ v }) => new Color(v > 0.8 ? 0x2f9fb0 : 0xf7f4ff));
  }
};

const gaiters: Piece = (sculpt) => {
  for (const side of SIDES) {
    foot(sculpt, side, [[-0.082, 0.045, 0, 0], [-0.068, 0.045, 0.054, 0.045], [0.07, 0.044, 0.068, 0.043], [0.14, 0.038, 0.052, 0.034], [0.158, 0.035, 0, 0]], soled(0x6a3d2c, TONES.brass, 0.024));
    ankle(sculpt, side, [[0.056, 0.07], [0.12, 0.062], [0.19, 0.08]], ({ v }) => new Color(v > 0.85 ? 0xc4262e : 0x2f2438));
    sculpt.blob([side * 0.168, 0.125, 0.012], [0.01, 0.01, 0.01], 4, 2, { bone: shoeBone(side), color: TONES.paleGold });
  }
};

export const SHOE_PIECES: Record<ShoesId, Piece> = { clogs, boots, booties, slippers, wellies, gaiters };
