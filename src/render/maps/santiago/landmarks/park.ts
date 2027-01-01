import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { bicycle, wheel } from '../../../kit/landmarks/vehicles';
import { MATERIALS } from '../../../kit/materials';
import { RAINCOATS, TONES } from '../tones';
import { heap } from './town';

export function greatOak(shape: ShapeBuilder): void {
  shape.cylinder(0.4, 0.75, 2.8, 8, MATERIALS.darkWood, { at: [0, 1.4, 0] });
  for (const [x, y, z, size] of [[-1.4, 3.5, 0, 1.2], [1.4, 3.6, 0, 1.2], [0, 4.4, -0.2, 1.5], [0, 3.4, 0.6, 1.1]] as const) shape.ball(size, y > 4 ? 0x6a9a55 : 0x507f4b, { at: [x, y, z], scale: [1, 0.8, 1] });
  shape.box([2, 0.5, 0.6], MATERIALS.bench, { at: [0, 0.35, 1.5] });
  shape.box([2, 0.6, 0.12], MATERIALS.bench, { at: [0, 0.9, 1.2] });
}

export function camelliaTrees(shape: ShapeBuilder): void {
  [TONES.camellia, MATERIALS.lime].forEach((petal, index) => {
    const x = index * 2.6 - 1.3;
    shape.ball(1.05, 0x3f7a4c, { at: [x, 1.3, 0], scale: [1, 1.2, 1] });
    for (let bloom = 0; bloom < 14; bloom++) {
      const up = bloom * 0.12 - 0.7;
      const reach = Math.sqrt(1.1 - up ** 2 * 0.75);
      shape.cone(0.2, 0.18, 5, petal, { at: [x + Math.sin(bloom * 2.4) * reach, 1.3 + up, Math.cos(bloom * 2.4) * reach], turn: [0.7, 0, 0], glow: 0.2 });
    }
  });
}

export function lampPost(shape: ShapeBuilder): void {
  shape.cylinder(0.08, 0.16, 3, 6, MATERIALS.ironwork, { at: [0, 1.5, 0] });
  shape.cylinder(0.32, 0.2, 0.55, 6, TONES.lamp, { at: [0, 3.25, 0], glow: 0.9 });
  shape.cone(0.42, 0.36, 6, MATERIALS.ironwork, { at: [0, 3.7, 0] });
}

function car(shape: ShapeBuilder, color: number, cabin: number): void {
  shape.box([3.7, 0.7, 1.6], color, { at: [0, 0.76, 0] }, 0.14);
  shape.box([cabin, 0.8, 1.46], color, { at: [cabin / 2 - 1.6, 1.4, 0] }, 0.12);
  shape.panel(cabin - 0.4, 0.4, TONES.glass, { at: [cabin / 2 - 1.6, 1.46, 0.75], glow: 0.2 });
  for (const side of [-1, 1]) for (const x of [-1.2, 1.2]) wheel(shape, x, side * 0.72, 0.36, 0.22, MATERIALS.steel);
}

export function taxi(shape: ShapeBuilder): void {
  car(shape, MATERIALS.lime, 2.3);
  shape.box([0.5, 0.22, 0.3], 0x6fd08a, { at: [-0.4, 1.9, 0], glow: 0.7 });
}

export function greengrocer(shape: ShapeBuilder): void {
  car(shape, 0x5f9a7c, 1.3);
  for (let box = 0; box < 4; box++) heap(shape, 0.3 + (box % 2), 1.1, box < 2 ? 0.36 : -0.36, box);
}

export function train(shape: ShapeBuilder): void {
  for (const z of [-0.55, 0.55]) shape.box([10, 0.1, 0.1], MATERIALS.steel, { at: [0, 0.1, z] }, 0.01);
  for (let sleeper = 0; sleeper < 9; sleeper++) shape.box([0.3, 0.08, 1.8], MATERIALS.darkWood, { at: [sleeper * 1.15 - 4.6, 0.04, 0] }, 0.01);
  for (const x of [-2.1, 1.5]) {
    shape.box([3.4, 1.7, 1.6], MATERIALS.lime, { at: [x, 1.3, 0] }, 0.16);
    shape.box([3.44, 0.34, 1.64], 0x8a3f8f, { at: [x, 0.8, 0] }, 0.03);
    shape.panel(2.9, 0.5, TONES.lamp, { at: [x, 1.56, 0.82], glow: 0.5 });
  }
  shape.cone(0.82, 1.3, 8, MATERIALS.lime, { at: [3.7, 1.16, 0], turn: [0, 0, -Math.PI / 2] });
}

export function rainyBicycle(shape: ShapeBuilder): void {
  bicycle(shape);
  shape.cone(0.62, 1.1, 7, RAINCOATS[0], { at: [-0.2, 1.75, 0] });
  shape.ball(0.3, RAINCOATS[0], { at: [-0.14, 2.35, 0] });
  shape.ball(0.22, 0xf3c19a, { at: [0, 2.34, 0] });
}
