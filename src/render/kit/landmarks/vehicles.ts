import type { ShapeBuilder } from '../../core/ShapeBuilder';
import { MATERIALS } from '../materials';

export function wheel(shape: ShapeBuilder, x: number, z: number, radius: number, width: number, hub: number): void {
  shape.cylinder(radius, radius, width, 12, MATERIALS.tyre, { at: [x, radius, z], turn: [Math.PI / 2, 0, 0] });
  shape.cylinder(radius * 0.5, radius * 0.5, width + 0.06, 8, hub, { at: [x, radius, z], turn: [Math.PI / 2, 0, 0] });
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
  for (const [x, z, color, tall] of [[-1.3, 0.1, MATERIALS.clay, 0.42], [-0.3, -0.2, MATERIALS.brass, 0.34], [0.5, 0.2, MATERIALS.wood, 0.5]] as const) shape.box([0.8, tall, 0.8], color, { at: [x, 2.26 + tall / 2, z] }, 0.06);
}
