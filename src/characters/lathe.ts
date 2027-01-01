import type { Point } from './rig';
import type { Finish, Paint, Sculpt, Skin } from './Sculpt';

export type Ring = readonly [height: number, across: number, ahead?: number];

interface Turning extends Partial<Finish> {
  at?: readonly [x: number, z: number];
  sides?: number;
}

export function lathe(sculpt: Sculpt, bone: Skin, color: Paint, rings: readonly Ring[], { at: [x, z] = [0, 0], sides = 10, ...finish }: Turning = {}): void {
  sculpt.loft({ sides, bone, color, ...finish, stations: rings.map(([y, across, ahead = across]) => ({ at: [x, y, z], x: across, z: ahead })) });
}

export function disc(sculpt: Sculpt, bone: Skin, color: Paint, [x, y, z]: Point, radius: number, thick: number, glow = 0): void {
  sculpt.loft({ sides: 12, bone, color, glow, front: [0, 1, 0], stations: [[-1, 0], [-1, 1], [1, 1], [1.3, 0.5], [1.3, 0]].map(([out, share]) => ({ at: [x, y, z + out * thick], x: radius * share, z: radius * share })) });
}
