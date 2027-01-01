import { Vector3 } from 'three';
import type { Point } from './rig';
import { type Finish, loftSurface, type Paint, type Sculpt, type Skin, type Station, type Surface, type Weights } from './Sculpt';
import { smooth } from './math';

export type Side = 1 | -1;
export const SIDES: readonly Side[] = [1, -1];

export const TORSO: readonly Station[] = [
  { at: [0, 0.4, 0], x: 0.17, z: 0.135, square: 2.3 },
  { at: [0, 0.48, 0], x: 0.182, z: 0.148, square: 2.3 },
  { at: [0, 0.56, 0.004], x: 0.172, z: 0.14, square: 2.2 },
  { at: [0, 0.66, 0.006], x: 0.18, z: 0.142, square: 2.2 },
  { at: [0, 0.75, 0], x: 0.178, z: 0.125, square: 2.2 },
  { at: [0, 0.81, -0.004], x: 0.135, z: 0.1 },
  { at: [0, 0.855, 0], x: 0.085, z: 0.078 },
];

export const torsoSkin = ({ y }: Vector3): Weights => {
  const chest = smooth(0.48, 0.62, y);
  return [['hips', 1 - chest], ['chest', chest]];
};

export const skirtSkin = ({ y }: Vector3): Weights => {
  const swing = smooth(0.52, 0.36, y);
  return [['hips', 1 - swing], ['skirt', swing]];
};

export const cloakSkin = ({ y }: Vector3): Weights => {
  const swing = smooth(0.8, 0.5, y);
  return [['chest', 1 - swing], ['back', swing]];
};

const torsoSurface = loftSurface(TORSO);

export function torsoAt(turn: number, height: number, lift: number): Vector3 {
  let low = 0;
  let high = 1;
  for (let step = 0; step < 18; step++) {
    const middle = (low + high) / 2;
    if (torsoSurface(turn, middle).y < height) low = middle;
    else high = middle;
  }
  const found = torsoSurface(turn, low);
  const out = new Vector3(found.x, 0, found.z).normalize();
  return new Vector3(found.x + out.x * lift, height, found.z + out.z * lift);
}

export const FRONT = 0.25;

export function torsoPatch(turns: readonly [number, number], heights: readonly [number, number], lift: number): Surface {
  return (u, v) => torsoAt(turns[0] + (turns[1] - turns[0]) * (1 - u), heights[0] + (heights[1] - heights[0]) * v, lift);
}

export function patch(sculpt: Sculpt, turns: readonly [number, number], heights: readonly [number, number], lift: number, columns: number, rows: number, finish: Omit<Finish, 'bone'>): void {
  const surface = torsoPatch(turns, heights, lift);
  sculpt.grid({ bone: torsoSkin, ...finish, columns, rows, at: (u, v) => surface(1 - u, v), print: finish.print && ((u, v) => finish.print?.(1 - u, v) ?? [0, 0]) });
}

export function torso(sculpt: Sculpt, color: Paint, options: Partial<Finish> & { from?: number; lift?: number } = {}): void {
  const { from = 0, lift = 0, ...finish } = options;
  const stations = TORSO.slice(from).map((station) => ({ ...station, x: station.x + lift, z: station.z + lift }));
  sculpt.loft({ sides: 10, bone: torsoSkin, color, ...finish, stations });
}

export function belt(sculpt: Sculpt, heights: readonly [number, number], lift: number, color: Paint, bone: Skin = torsoSkin): void {
  const middle = (heights[0] + heights[1]) / 2;
  sculpt.grid({
    columns: 10,
    rows: 2,
    color,
    bone,
    at: (u, v) => torsoAt(u, heights[0] + (heights[1] - heights[0]) * v, v === 0.5 ? lift : lift * 0.35).setY(v === 0.5 ? middle : heights[0] + (heights[1] - heights[0]) * v),
  });
}

export const armSkin = (side: Side): Skin => {
  const [upper, fore] = side > 0 ? ['upperArmL', 'foreArmL'] : ['upperArmR', 'foreArmR'];
  return ({ x }) => {
    const reach = x * side;
    const bend = smooth(0.265, 0.335, reach);
    const shoulder = smooth(0.2, 0.135, reach) * 0.6;
    return [['chest', shoulder], [upper, (1 - bend) * (1 - shoulder)], [fore, bend]];
  };
};

const ARM: readonly Point[] = [
  [0.13, 0.785, -0.002],
  [0.185, 0.765, 0],
  [0.245, 0.7, 0.002],
  [0.3, 0.625, 0.005],
  [0.335, 0.55, 0.014],
  [0.36, 0.492, 0.022],
  [0.358, 0.5, 0.021],
];

export function arm(sculpt: Sculpt, side: Side, sizes: readonly number[], color: Paint, finish: Partial<Finish> = {}, first = 0): void {
  const stations = sizes.map((size, index) => {
    const [x, y, z] = ARM[first + index];
    return { at: [x * side, y, z] as const, x: size, z: size };
  });
  sculpt.loft({ sides: 6, bone: armSkin(side), color, ...finish, stations });
}

export function legSkin(side: Side): Skin {
  const [thigh, shin] = side > 0 ? ['thighL', 'shinL'] : ['thighR', 'shinR'];
  return ({ y }) => {
    const bend = smooth(0.27, 0.17, y);
    const hips = smooth(0.38, 0.44, y);
    return [['hips', hips], [thigh, (1 - bend) * (1 - hips)], [shin, bend]];
  };
}

export function leg(sculpt: Sculpt, side: Side, sizes: readonly (readonly [height: number, size: number])[], color: Paint, sides = 6): void {
  const stations = sizes.map(([y, size]) => ({ at: [side * (0.105 - Math.max(0, y - 0.3) * 0.12), y, 0] as const, x: size, z: size * 1.04 }));
  sculpt.loft({ sides, bone: legSkin(side), color, stations });
}

export function shoeBone(side: Side): string {
  return side > 0 ? 'shinL' : 'shinR';
}

const finger = (sculpt: Sculpt, side: Side, bone: string, color: number, points: readonly Point[], size: number): void => {
  const sizes = [size * 0.95, size, size * 0.72, 0];
  const tip = points[points.length - 1];
  const path = [...points, [tip[0] * 1.0, tip[1] - size * 0.45, tip[2] + size * 0.25] as Point];
  sculpt.loft({
    sides: 3,
    bone,
    color,
    shade: 0.7,
    stations: path.map(([x, y, z], index) => ({ at: [x * side, y, z] as const, x: sizes[index], z: sizes[index] })),
  });
};

export type HandPose = 'relaxed' | 'pointing' | 'fist';

export function hand(sculpt: Sculpt, side: Side, color: number, pose: HandPose = 'relaxed'): void {
  const bone = side > 0 ? 'foreArmL' : 'foreArmR';
  sculpt.blob([0.376 * side, 0.452, 0.027], [0.043, 0.054, 0.05], 6, 3, { color, bone, shade: 0.7 });
  const curled = pose !== 'relaxed';
  [0.062, 0.03, -0.002].forEach((z, index) => {
    if (pose === 'pointing' && index === 0) {
      finger(sculpt, side, bone, color, [[0.388, 0.43, z - 0.006], [0.413, 0.375, z], [0.43, 0.33, z]], 0.021);
    } else if (curled) {
      finger(sculpt, side, bone, color, [[0.4, 0.425, z], [0.39, 0.392, z], [0.355, 0.4, z]], 0.022);
    } else {
      finger(sculpt, side, bone, color, [[0.389, 0.425, z - 0.004], [0.402, 0.388, z], [0.391, 0.36, z + 0.006]], 0.0215);
    }
  });
  finger(sculpt, side, bone, color, [[0.352, 0.455, 0.062], [0.336, 0.428, 0.09], [0.342, 0.4, 0.099]], 0.021);
}

interface DressedArm {
  sleeve: readonly number[];
  cloth: Paint;
  wrist: readonly number[];
  cuff?: number;
  skin: number;
  pose?: HandPose;
}

export function dressedArm(sculpt: Sculpt, side: Side, { sleeve, cloth, wrist, skin, cuff = skin, pose }: DressedArm): void {
  arm(sculpt, side, sleeve, cloth);
  arm(sculpt, side, wrist, cuff, {}, sleeve.length - 1);
  hand(sculpt, side, skin, pose);
}
