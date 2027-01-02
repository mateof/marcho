import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { blocks } from '../../../kit/landmark';
import { wheel } from '../../../kit/landmarks/vehicles';
import { MATERIALS } from '../../../kit/materials';
import { TONES } from '../tones';

const { brass, door, glass, ironwork, lamp, lime, net, steel, tyre } = MATERIALS;
const { blue, foam, red } = TONES;
const GREEN = 0x2f8a6a;
const CREAM = 0xfff3dc;
const TEAL = 0x3f9fa0;

export function fishMoped(shape: ShapeBuilder): void {
  for (const x of [-0.95, 0.95]) wheel(shape, x, 0, 0.48, 0.2, steel);
  blocks(shape, [
    [1.9, 0.3, 0.42, red, -0.2, 0.6],
    [1, 0.42, 0.44, red, -0.62, 0.84],
    [0.95, 0.16, 0.42, door, -0.45, 1.13],
    [0.14, 0.8, 0.6, red, 0.62, 0.92, 0, 0.3],
    [0.12, 1.2, 0.12, steel, 0.78, 1, 0, 0.3],
    [0.09, 0.09, 0.9, tyre, 0.6, 1.56],
    [0.9, 0.56, 1, blue, -1.22, 1.5],
    [0.76, 0.06, 0.86, foam, -1.22, 1.78],
  ]);
  shape.ball(0.17, lamp, { at: [0.82, 1.36, 0], glow: 0.5 }, 7, 4);
  for (const z of [-0.25, 0, 0.25]) shape.ball(0.17, 0xa9c0d6, { at: [-1.2, 1.9, z], turn: [0, z, 0.3], scale: [2, 0.7, 0.6] }, 7, 4);
}

export function trawler(shape: ShapeBuilder): void {
  blocks(shape, [
    [4.2, 0.95, 1.8, GREEN, -0.3, 0.45],
    [4.5, 0.14, 1.94, lime, -0.3, 0.94],
    [1.3, 1.25, 1.2, lime, 0.6, 1.6],
    [1.56, 0.12, 1.44, red, 0.6, 2.26],
    [0.13, 2.2, 0.13, brass, 0, 3.2],
    [0.1, 2.3, 0.1, brass, -0.95, 3.1, 0, 1],
  ]);
  shape.cylinder(0.92, 0.5, 1.15, 8, GREEN, { at: [1.9, 0.55, 0], scale: [1.25, 1, 1] });
  shape.panel(1, 0.42, glass, { at: [0.6, 1.8, 0.62], glow: 0.3 });
  shape.dome(0.62, net, { at: [-1.7, 1, 0], scale: [1.2, 0.9, 1] }, 8, 3);
  for (const x of [-1.6, -0.6, 0.5]) wheel(shape, x, 0.9, 0.3, 0.1, GREEN);
}

export function toyHelicopter(shape: ShapeBuilder): void {
  shape.ball(1, red, { at: [0.5, 1.3, 0], scale: [1.25, 0.92, 0.9] }, 10, 6);
  shape.ball(0.86, 0x9fd0e0, { at: [0.98, 1.42, 0], scale: [1.02, 0.84, 0.94], glow: 0.25 }, 9, 5);
  blocks(shape, [
    [1.3, 0.16, 1.86, lime, 0.2, 0.98],
    [2.4, 0.3, 0.3, red, -1.5, 1.6, 0, -0.16],
    [0.5, 0.9, 0.1, brass, -2.6, 2.1, 0, 0.25],
    [0.2, 0.5, 0.2, ironwork, 0.4, 2.4],
  ]);
  for (const side of [-0.7, 0.7]) blocks(shape, [[2.3, 0.14, 0.14, ironwork, 0.45, 0.14, side], [0.1, 0.7, 0.1, ironwork, -0.1, 0.5, side], [0.1, 0.7, 0.1, ironwork, 0.9, 0.5, side]]);
  shape.cylinder(0.2, 0.24, 0.16, 8, red, { at: [0.4, 2.7, 0] });
  for (const blade of [0, 1, 2]) shape.placed([0.4, 2.66, 0], 0.5 + (blade * Math.PI * 2) / 3, (rotor) => blocks(rotor, [[1.3, 0.06, 0.34, ironwork, 0.75, 0], [0.26, 0.07, 0.35, lime, 1.3, 0]]));
}

export function camper(shape: ShapeBuilder): void {
  blocks(shape, [
    [4, 1.9, 1.9, CREAM, -0.5, 1.5],
    [1.7, 0.72, 1.86, CREAM, 1.5, 2.1],
    [1.5, 1.1, 1.8, CREAM, 2, 0.95],
    [4.06, 0.14, 1.94, MATERIALS.buoy, -0.5, 0.95],
    [4.06, 0.14, 1.94, brass, -0.5, 1.14],
    [2.6, 0.1, 0.5, 0x5fc2b0, -0.7, 2.5, 0.2],
  ]);
  for (const side of [-0.84, 0.84]) for (const x of [-1.5, 1.9]) wheel(shape, x, side, 0.42, 0.24, steel);
  for (const [x, y, wide] of [[-1.7, 1.84, 0.76], [0.6, 1.84, 0.76], [2.1, 1.3, 0.7]]) shape.panel(wide, 0.5, glass, { at: [x, y, 0.97], glow: 0.3 });
  for (const stripe of [0, 1, 2, 3, 4]) blocks(shape, [[0.5, 0.06, 1.3, stripe % 2 ? lime : TEAL, -1.7 + stripe * 0.5, 2.3, 1.5]]);
  for (const x of [-1.9, 0.5]) blocks(shape, [[0.07, 2.3, 0.07, steel, x, 1.15, 2.1]]);
}
