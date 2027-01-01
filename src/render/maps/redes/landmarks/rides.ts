import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { wheel } from '../../../kit/landmarks/vehicles';
import { MATERIALS } from '../../../kit/materials';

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
