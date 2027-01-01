import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { wheel } from '../../../kit/landmarks/vehicles';
import { MATERIALS } from '../../../kit/materials';
import { flag } from './breeze';

export function ferry(shape: ShapeBuilder): void {
  const blue = 0x2f6f9a;
  shape.box([6.2, 0.95, 2.1], blue, { at: [0, 0.4, 0] }, 0.25);
  shape.cylinder(1.05, 0.8, 0.95, 8, blue, { at: [3.1, 0.4, 0], scale: [0.9, 1, 1] });
  shape.box([6.5, 0.14, 2.2], MATERIALS.lime, { at: [0.1, 0.92, 0] }, 0.04);
  shape.box([4.4, 0.9, 1.7], MATERIALS.lime, { at: [-0.5, 1.4, 0], glow: 0.1 }, 0.08);
  shape.box([4.7, 0.1, 1.9], 0xe0463f, { at: [-0.5, 1.9, 0] }, 0.03);
  for (let pane = 0; pane < 6; pane++) shape.panel(0.5, 0.42, MATERIALS.glass, { at: [-2.25 + pane * 0.7, 1.46, 0.86], glow: 0.3 });
  shape.box([1.4, 0.8, 1.3], MATERIALS.lime, { at: [0.8, 2.3, 0], glow: 0.1 }, 0.08);
  shape.panel(1.1, 0.34, MATERIALS.glass, { at: [0.8, 2.4, 0.66], glow: 0.3 });
  shape.cylinder(0.3, 0.34, 0.9, 8, 0xe0463f, { at: [-1, 2.4, 0] });
  shape.cylinder(0.31, 0.31, 0.2, 8, MATERIALS.tyre, { at: [-1, 2.85, 0] });
  for (const x of [-2.4, 0.2, 2.2]) shape.ring(0.2, 0.07, MATERIALS.buoy, { at: [x, 0.5, 1.08] }, 8, 4);
  flag(shape, 2.6, 0, 1.6, 0x3f7fd0, 0.95);
}

export function balloon(shape: ShapeBuilder): void {
  const stripes = [0xe0463f, MATERIALS.lime, 0x3f7fd0, MATERIALS.lime] as const;
  const [middle, radius, drift] = [4.5, 1.7, -1.4];
  const basket = 1.4;
  const parts = 8;
  const lean = Math.atan2(basket - drift, middle - 1);
  for (let index = 0; index < parts; index++) {
    const turn = (index / parts) * Math.PI * 2;
    shape.ball(radius, stripes[index % 4], { at: [drift + Math.cos(turn) * 0.34, middle, Math.sin(turn) * 0.34], turn: [0, -turn, 0], scale: [0.86, 1.08, 0.5] }, 8, 7);
  }
  const [throatX, throatY] = [drift + Math.sin(lean) * 1.9, middle - Math.cos(lean) * 1.9];
  shape.cone(0.95, 1.15, 8, 0xf0b53a, { at: [throatX, throatY, 0], turn: [0, 0, Math.PI + lean] });
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) shape.rod([basket + x, 1.1, z], [throatX + x * 0.9, throatY + 0.2, z * 1.2], 0.04, 3, MATERIALS.cord);
  shape.box([1.4, 0.9, 1.3], MATERIALS.plank, { at: [basket, 0.65, 0] }, 0.08);
  shape.box([1.56, 0.16, 1.46], MATERIALS.darkWood, { at: [basket, 1.12, 0] }, 0.03);
  for (const x of [-0.55, 0, 0.55]) shape.ball(0.18, 0xd9b98a, { at: [basket + x, 0.7, 0.7] }, 5, 3);
}

export function tram(shape: ShapeBuilder): void {
  const cream = 0xf7e9c8;
  const red = 0xb5303f;
  for (const z of [-0.5, 0.5]) shape.box([6.6, 0.07, 0.1], MATERIALS.steel, { at: [0, 0.06, z] }, 0.01);
  shape.box([5, 0.85, 1.75], red, { at: [0, 0.86, 0] }, 0.14);
  shape.box([5.04, 0.1, 1.8], MATERIALS.brass, { at: [0, 1.28, 0] }, 0.02);
  shape.box([4.8, 0.95, 1.66], cream, { at: [0, 1.76, 0], glow: 0.1 }, 0.06);
  shape.box([5.3, 0.16, 1.9], cream, { at: [0, 2.3, 0] }, 0.06);
  shape.box([3.6, 0.26, 1.1], red, { at: [0, 2.5, 0] }, 0.08);
  for (let pane = 0; pane < 6; pane++) shape.panel(0.58, 0.6, MATERIALS.glass, { at: [-1.9 + pane * 0.76, 1.78, 0.84], glow: 0.3 });
  for (const side of [-1, 1]) {
    shape.panel(1.2, 0.56, MATERIALS.glass, { at: [side * 2.42, 1.8, 0], turn: [0, (side * Math.PI) / 2, 0], glow: 0.3 });
    shape.ball(0.16, MATERIALS.lamp, { at: [side * 2.52, 1, 0], glow: 0.5 }, 7, 5);
    for (const x of [-1.5, 1.5]) wheel(shape, x, side * 0.7, 0.32, 0.16, MATERIALS.steel);
  }
  shape.rod([-0.2, 2.6, 0], [-1.5, 3.7, 0], 0.045, 4, MATERIALS.ironwork);
  shape.rod([-3.2, 3.72, 0], [3.2, 3.72, 0], 0.025, 3, MATERIALS.ironwork);
  for (const x of [-3.1, 3.1]) shape.rod([x, 0, -1.1], [x, 3.95, -1.1], 0.07, 5, red);
  for (const x of [-3.1, 3.1]) shape.rod([x, 3.8, -1.1], [x, 3.72, 0], 0.045, 4, red);
}
