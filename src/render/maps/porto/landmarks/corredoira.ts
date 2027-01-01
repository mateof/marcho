import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';

export function oak(shape: ShapeBuilder, x: number, z: number, size: number): void {
  shape.cylinder(0.22 * size, 0.34 * size, 1.5 * size, 7, MATERIALS.darkWood, { at: [x, 0.75 * size, z] });
  shape.ball(1.25 * size, 0x5d8442, { at: [x, 2.2 * size, z], scale: [1, 0.82, 1] }, 9, 6);
  shape.ball(0.85 * size, 0x6f9a4c, { at: [x - 0.75 * size, 2.55 * size, z + 0.35 * size] }, 8, 5);
  shape.ball(0.8 * size, 0x4f7539, { at: [x + 0.8 * size, 1.95 * size, z + 0.25 * size] }, 8, 5);
}

export function cow(shape: ShapeBuilder, x: number, z: number, side: number): void {
  const coat = 0xb06a3b;
  shape.box([1.5, 0.75, 0.72], coat, { at: [x, 0.98, z] }, 0.2);
  for (const across of [-0.52, 0.52]) for (const along of [-0.22, 0.22]) shape.box([0.18, 0.7, 0.18], 0x8d5230, { at: [x + across, 0.35, z + along] }, 0.03);
  shape.box([0.52, 0.5, 0.48], coat, { at: [x + side * 0.98, 1.35, z + 0.12] }, 0.12);
  shape.box([0.24, 0.26, 0.4], 0xf0d8bc, { at: [x + side * 1.3, 1.25, z + 0.12] }, 0.07);
  for (const along of [-0.24, 0.48]) shape.cone(0.07, 0.32, 5, 0xfff1d8, { at: [x + side * 0.96, 1.72, z + along], turn: [along > 0 ? 0.7 : -0.7, 0, 0] });
  shape.ball(0.12, MATERIALS.brass, { at: [x + side * 0.72, 0.92, z + 0.3] }, 6, 4);
}
