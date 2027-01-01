import type { ShapeBuilder, Triple } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';

export function parasol(shape: ShapeBuilder, x: number, z: number, color: number): void {
  shape.rod([x, 0, z], [x + 0.25, 2.3, z], 0.05, 5, 0xf3e6d4);
  const parts = 8;
  for (let index = 0; index < parts; index++) {
    const turn = (index / parts) * Math.PI * 2;
    shape.cone(0.56, 0.55, 4, index % 2 ? color : MATERIALS.lime, { at: [x + 0.25 + Math.cos(turn) * 0.72, 2.12, z + Math.sin(turn) * 0.72], turn: [0, -turn, 0.32], scale: [1.35, 0.7, 0.86] });
  }
  shape.ball(0.11, color, { at: [x + 0.25, 2.5, z] }, 6, 4);
  shape.box([0.95, 0.05, 1.9], color, { at: [x + 1.7, 0.03, z + 0.4], turn: [0, 0.2, 0] }, 0.02);
  shape.box([0.96, 0.06, 0.35], MATERIALS.lime, { at: [x + 1.7, 0.035, z + 0.4], turn: [0, 0.2, 0] }, 0.02);
}

export function boulder(shape: ShapeBuilder, x: number, z: number, size: number): void {
  shape.dome(size, 0x17697a, { at: [x, 0, z], turn: [0, size, 0], scale: [1.3, 1, 0.95] }, 8, 5);
  shape.dome(size * 0.6, 0x0f5868, { at: [x + size, 0, z + size * 0.4] }, 7, 4);
  for (let index = 0; index < 5; index++) {
    const turn = index * 1.3;
    const lean: Triple = [Math.sin(turn) * 0.5, 0, -Math.cos(turn) * 0.5];
    shape.cylinder(0.05, 0.09, 0.32, 5, 0x3d3152, { at: [x + Math.cos(turn) * size * 0.5, size * 0.92, z + Math.sin(turn) * size * 0.4], turn: lean });
    shape.cone(0.07, 0.13, 4, 0xfff1da, { at: [x + Math.cos(turn) * size * 0.58, size * 0.92 + 0.2, z + Math.sin(turn) * size * 0.46], turn: lean });
  }
}
