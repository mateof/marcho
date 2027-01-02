import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { blocks } from '../../../kit/landmark';
import { dorna } from '../../../kit/landmarks/shore';
import { MATERIALS } from '../../../kit/materials';
import { TONES } from '../tones';

const GRASSES = [0x6f7d45, 0x8a9a58, 0x5e6b3a] as const;
const SAND = 0xe3c68c;

function tuft(shape: ShapeBuilder, x: number, y: number, z: number): void {
  for (let blade = 0; blade < 5; blade++) shape.cone(0.09, 0.95, 3, GRASSES[blade % 3], { at: [x + (blade - 2) * 0.13, y + 0.36, z], turn: [0.1, 0, (2 - blade) * 0.2] });
}

export function grownDune(shape: ShapeBuilder): void {
  shape.dome(1.2, SAND, { at: [-0.4, 0, 0], scale: [1.7, 0.8, 0.9] }, 10, 3);
  shape.dome(0.8, 0xedd5a0, { at: [1.3, 0, 0.3], scale: [1.3, 0.7, 0.9] }, 8, 3);
  for (const [x, y, z] of [[-1.3, 0.6, 0.2], [-0.5, 0.94, 0], [0.3, 0.8, 0.1], [1.3, 0.5, 0.3]]) tuft(shape, x, y, z);
}

export function strandedDorna(shape: ShapeBuilder): void {
  shape.dome(1.5, SAND, { at: [0, -0.1, 0.1], scale: [1.9, 0.3, 0.9] }, 10, 2);
  dorna(shape, 0, 0.16, 0, 0.3, TONES.blue, true);
  shape.rod([1.9, 0.6, -0.4], [3.1, 0.1, 0.6], 0.035, 4, MATERIALS.cord);
  shape.ball(0.26, MATERIALS.buoy, { at: [3.1, 0.24, 0.6] }, 6, 4);
}

export const upturned = (color: number, turn: number) => (shape: ShapeBuilder): void => {
  shape.placed([0, 0.3, 0], turn, (boat) => {
    boat.dome(1, color, { scale: [1.7, 0.95, 0.72], glow: 0.1 }, 10, 3);
    boat.ring(0.95, 0.06, MATERIALS.lime, { turn: [Math.PI / 2, 0, 0], scale: [1.7, 0.74, 1] }, 10, 3);
    blocks(boat, [[2.24, 0.12, 0.12, TONES.boat, 0, 0.94], [0.24, 0.34, 1.5, MATERIALS.pole, -0.9, -0.16], [0.24, 0.34, 1.5, MATERIALS.pole, 0.9, -0.16]]);
  });
  tuft(shape, 1.9, 0, 0.4);
};
