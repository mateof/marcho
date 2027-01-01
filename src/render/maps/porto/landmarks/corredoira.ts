import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';

export function oak(shape: ShapeBuilder, x: number, z: number, size: number): void {
  shape.cylinder(0.22 * size, 0.34 * size, 1.5 * size, 7, MATERIALS.darkWood, { at: [x, 0.75 * size, z] });
  shape.ball(1.25 * size, 0x5d8442, { at: [x, 2.2 * size, z], scale: [1, 0.82, 1] }, 9, 6);
  shape.ball(0.85 * size, 0x6f9a4c, { at: [x - 0.75 * size, 2.55 * size, z + 0.35 * size] }, 8, 5);
  shape.ball(0.8 * size, 0x4f7539, { at: [x + 0.8 * size, 1.95 * size, z + 0.25 * size] }, 8, 5);
}

export function horreo(shape: ShapeBuilder, x: number, z: number): void {
  for (const across of [-1.7, 0, 1.7]) {
    for (const along of [-0.55, 0.55]) {
      shape.cylinder(0.14, 0.24, 1.1, 6, 0xa9a39a, { at: [x + across, 0.55, z + along] });
      shape.cylinder(0.36, 0.36, 0.1, 8, 0xc3bcb0, { at: [x + across, 1.14, z + along] });
    }
  }
  shape.box([4.4, 0.18, 1.7], 0xb8b0a4, { at: [x, 1.28, z] });
  shape.box([4.1, 1.15, 1.4], MATERIALS.clay, { at: [x, 1.94, z] });
  for (let slat = 0; slat < 12; slat++) shape.box([0.1, 1, 0.06], 0x8a4630, { at: [x - 1.9 + slat * 0.345, 1.94, z + 0.72] }, 0.01);
  shape.roof([2, 0.85, 4.7], 0x94503f, { at: [x, 2.5, z], turn: [0, Math.PI / 2, 0] });
  for (const end of [-1, 1]) shape.cone(0.16, 0.7, 5, 0xc3bcb0, { at: [x + end * 2.2, 3.6, z] });
  shape.rod([x + 0.8, 3.2, z], [x + 0.8, 3.7, z], 0.05, 5, 0x6d6585);
  shape.dome(0.62, 0xf0ece2, { at: [x + 0.8, 3.95, z + 0.1], turn: [2.2, 0, 0.4], scale: [1, 0.5, 1] }, 10, 3);
  shape.ball(0.24, 0xfff2dc, { at: [x - 0.5, 3.5, z + 0.05], scale: [1.3, 1, 0.9] }, 7, 5);
  shape.ball(0.14, 0xfff2dc, { at: [x - 0.2, 3.78, z + 0.05] }, 6, 4);
  shape.cone(0.06, 0.14, 4, 0xf0a13c, { at: [x - 0.03, 3.77, z + 0.05], turn: [0, 0, -1.57] });
  shape.box([0.05, 0.12, 0.14], 0xd8344a, { at: [x - 0.2, 3.94, z + 0.05] }, 0.02);
}

export function haystack(shape: ShapeBuilder, x: number, z: number): void {
  shape.dome(1.05, MATERIALS.straw, { at: [x, 0.35, z], scale: [1, 1.55, 1] }, 9, 5);
  shape.cylinder(1.06, 1.12, 0.3, 9, 0xc99d48, { at: [x, 0.5, z] });
  shape.rod([x, 1.5, z], [x, 2.35, z], 0.06, 5, MATERIALS.darkWood);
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
