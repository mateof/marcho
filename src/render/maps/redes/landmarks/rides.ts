import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';


function wheel(shape: ShapeBuilder, x: number, z: number, radius: number, width: number, hub: number): void {
  shape.cylinder(radius, radius, width, 12, MATERIALS.tyre, { at: [x, radius, z], turn: [Math.PI / 2, 0, 0] });
  shape.cylinder(radius * 0.5, radius * 0.5, width + 0.06, 8, hub, { at: [x, radius, z], turn: [Math.PI / 2, 0, 0] });
}

export function bicycle(shape: ShapeBuilder): void {
  const red = 0xe0463f;
  for (const x of [-0.75, 0.75]) {
    shape.ring(0.5, 0.055, MATERIALS.tyre, { at: [x, 0.55, 0] }, 14, 4);
    for (const turn of [0, 1.05, 2.1]) shape.box([0.9, 0.025, 0.025], MATERIALS.steel, { at: [x, 0.55, 0], turn: [0, 0, turn] }, 0.005);
  }
  for (const [from, to] of [[[-0.75, 0.55, 0], [-0.3, 1.1, 0]], [[-0.3, 1.1, 0], [0.5, 1.15, 0]], [[-0.1, 0.5, 0], [0.5, 1.15, 0]], [[-0.1, 0.5, 0], [-0.3, 1.2, 0]], [[-0.75, 0.55, 0], [-0.1, 0.5, 0]], [[0.75, 0.55, 0], [0.45, 1.4, 0]]] as const) shape.rod(from, to, 0.05, 5, red);
  shape.box([0.42, 0.1, 0.24], MATERIALS.wood, { at: [-0.34, 1.26, 0] }, 0.03);
  shape.rod([0.42, 1.42, -0.34], [0.42, 1.42, 0.34], 0.04, 5, MATERIALS.steel);
  shape.box([0.46, 0.36, 0.52], 0xd6a468, { at: [0.86, 1.25, 0] }, 0.05);
  shape.rod([0.75, 1.4, -0.1], [1.15, 1.85, -0.16], 0.06, 5, 0xe9b04a);
  shape.ball(0.13, MATERIALS.cabbage, { at: [0.85, 1.5, 0.14] }, 6, 4);
}

export function oldCoach(shape: ShapeBuilder): void {
  shape.box([4.5, 1, 1.75], 0x2f8f8a, { at: [-0.2, 0.95, 0] }, 0.2);
  shape.box([4.1, 0.8, 1.66], MATERIALS.lime, { at: [-0.36, 1.75, 0] }, 0.16);
  shape.box([4, 0.12, 1.6], 0x2f8f8a, { at: [-0.4, 2.2, 0] }, 0.05);
  shape.box([1, 0.72, 1.5], 0x2f8f8a, { at: [2.3, 0.86, 0] }, 0.2);
  shape.panel(1.2, 0.42, MATERIALS.lime, { at: [2.82, 0.86, 0], turn: [0, Math.PI / 2, 0] });
  for (const side of [-1, 1]) {
    for (let pane = 0; pane < 5; pane++) shape.panel(0.6, 0.48, MATERIALS.glass, { at: [-1.96 + pane * 0.78, 1.78, side * 0.84], turn: [0, side > 0 ? 0 : Math.PI, 0], glow: 0.18 });
    for (const x of [-1.5, 1.75]) wheel(shape, x, side * 0.78, 0.42, 0.24, MATERIALS.lime);
    shape.ball(0.17, MATERIALS.lamp, { at: [2.78, 1.05, side * 0.55], glow: 0.4 }, 7, 5);
  }
  for (const [x, z, color, tall] of [[-1.3, 0.1, 0xb5623c, 0.42], [-0.3, -0.2, 0xe9b04a, 0.34], [0.5, 0.2, MATERIALS.wood, 0.5]] as const) shape.box([0.8, tall, 0.8], color, { at: [x, 2.26 + tall / 2, z] }, 0.06);
}

export function tractor(shape: ShapeBuilder): void {
  const green = 0x3f8f5a;
  shape.box([1.7, 0.6, 0.72], green, { at: [0.75, 1, 0] }, 0.1);
  shape.box([0.9, 0.34, 1], green, { at: [-0.55, 0.98, 0] }, 0.08);
  shape.panel(0.5, 0.36, MATERIALS.lime, { at: [1.61, 1, 0], turn: [0, Math.PI / 2, 0] });
  shape.box([0.5, 0.12, 0.6], 0x4a3a52, { at: [-0.7, 1.3, 0] }, 0.03);
  shape.box([0.12, 0.5, 0.6], 0x4a3a52, { at: [-0.95, 1.5, 0] }, 0.03);
  shape.rod([0, 1.2, 0], [-0.22, 1.6, 0], 0.045, 5, MATERIALS.tyre);
  shape.ring(0.22, 0.035, MATERIALS.tyre, { at: [-0.24, 1.64, 0], turn: [Math.PI / 2 - 0.5, 0, 0] }, 10, 3);
  shape.rod([1.05, 1.25, 0.18], [1.05, 1.95, 0.18], 0.06, 6, MATERIALS.tyre);
  for (const side of [-1, 1]) {
    wheel(shape, -0.6, side * 0.72, 0.72, 0.34, 0xf3d36b);
    wheel(shape, 1.2, side * 0.6, 0.4, 0.24, 0xf3d36b);
  }
  shape.box([1.7, 0.4, 1.3], MATERIALS.plank, { at: [-2.3, 0.72, 0] }, 0.05);
  shape.dome(0.72, MATERIALS.straw, { at: [-2.3, 0.85, 0], scale: [1.1, 0.75, 0.85] }, 8, 3);
  for (const side of [-1, 1]) wheel(shape, -2.4, side * 0.72, 0.38, 0.18, 0xf3d36b);
}
