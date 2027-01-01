import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { blocks } from '../../../kit/landmark';
import { sash } from '../../../kit/landmarks/buildings';
import { MATERIALS } from '../../../kit/materials';
import { TONES } from '../tones';

const WALL = 0xf1e6cf;
const BRICK = 0xb5563f;
const FACING = [Math.PI / 2, 0, 0] as const;
const { blue, foam, quay, red } = TONES;
const { brass, buoy, door, lime, net, wood } = MATERIALS;

export function cannery(shape: ShapeBuilder): void {
  blocks(shape, [
    [5.6, 2.3, 2.4, WALL, 0.5, 1.15],
    [5.7, 0.36, 2.5, quay, 0.5, 0.18],
    [1.4, 1.66, 0.06, lime, 0.5, 0.86, 1.22],
    [1.2, 1.56, 0.06, quay, 0.5, 0.8, 1.25],
    [1.1, 1, 1.1, BRICK, -3, 0.5, -0.2],
  ]);
  for (const x of [-1.37, 0.5, 2.37]) {
    shape.roof([1.87, 0.95, 2.7], quay, { at: [x, 2.3, 0] });
    shape.roof([1.47, 0.66, 0.06], WALL, { at: [x, 2.36, 1.36], glow: 0.12 });
    shape.cylinder(0.18, 0.18, 0.05, 8, BRICK, { at: [x, 2.6, 1.4], turn: FACING });
    if (x !== 0.5) for (const side of [-0.42, 0.42]) sash(shape, x + side, 1.36, 1.2, 0.6, 0.8, false);
  }
  shape.cylinder(0.3, 0.46, 4.8, 8, BRICK, { at: [-3, 3.3, -0.2] });
  for (const [y, color] of [[2.4, lime], [4.2, lime], [5.7, 0x8f4436]]) shape.cylinder(0.4, 0.42, 0.18, 8, color, { at: [-3, y, -0.2] });
  for (const index of [0, 1, 2]) shape.ball(0.32, foam, { at: [-2.9 + index * 0.46, 6.15 + index * 0.33, -0.2], scale: [1.2, 0.8, 1], glow: 0.1 }, 6, 3);
}

function trap(shape: ShapeBuilder): void {
  blocks(shape, [[0.98, 0.1, 0.86, wood, 0, 0.05]]);
  shape.cylinder(0.46, 0.46, 0.84, 7, net, { at: [0, 0.14, 0], turn: FACING });
  for (const z of [-0.4, 0.4]) shape.ring(0.46, 0.05, buoy, { at: [0, 0.14, z] }, 7, 3);
  shape.cylinder(0.24, 0.24, 0.9, 6, door, { at: [0, 0.3, 0], turn: FACING });
}

export function trapPile(shape: ShapeBuilder): void {
  for (const [x, y, turn] of [[-1.1, 0, 0.1], [0, 0, -0.05], [1.1, 0, 0.12], [-0.55, 0.62, 0], [0.55, 0.62, -0.1]]) shape.placed([x, y, 0], turn, trap);
}

export function fishBoxes(shape: ShapeBuilder): void {
  [[-1, 0, blue], [0, 0, brass], [1, 0, lime], [-0.6, 0.5, red], [0.5, 0.5, blue], [-0.1, 1, brass]].forEach(([x, y, color]) => blocks(shape, [[0.94, 0.44, 0.7, color, x, y + 0.22], [0.74, 0.04, 0.5, foam, x, y + 0.45]]));
}
