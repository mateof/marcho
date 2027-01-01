import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';

export function lighthouse(shape: ShapeBuilder, x: number, z: number): void {
  shape.cylinder(1.45, 1.6, 0.5, 12, 0xb6c4cc, { at: [x, 0.25, z] });
  for (let band = 0; band < 5; band++) {
    const radius = 1.05 - band * 0.1;
    shape.cylinder(radius - 0.1, radius, 0.95, 12, band % 2 ? 0xe0463f : MATERIALS.lime, { at: [x, 0.97 + band * 0.95, z] });
  }
  shape.cylinder(0.95, 0.75, 0.2, 12, 0x3a5470, { at: [x, 5.35, z] });
  shape.cylinder(0.46, 0.46, 0.75, 8, MATERIALS.lamp, { at: [x, 5.8, z], glow: 0.7 });
  shape.cone(0.75, 0.65, 10, 0xe0463f, { at: [x, 6.5, z] });
}

export function crane(shape: ShapeBuilder, x: number, z: number, side: number): void {
  const yellow = 0xf0b53a;
  shape.box([1.7, 0.7, 1.7], 0x3a5470, { at: [x, 0.35, z] }, 0.1);
  shape.box([0.5, 4, 0.5], yellow, { at: [x, 2.6, z] }, 0.05);
  for (let rung = 0; rung < 5; rung++) shape.box([0.54, 0.12, 0.54], 0x5b4a3c, { at: [x, 1.2 + rung * 0.75, z] }, 0.02);
  shape.box([1, 0.95, 0.95], 0xe07b39, { at: [x + side * 0.1, 4.6, z] }, 0.1);
  shape.rod([x, 5, z], [x + side * 3.6, 5.7, z], 0.13, 5, yellow);
  shape.rod([x, 5.8, z], [x + side * 3.6, 5.7, z], 0.05, 4, 0x5b4a3c);
  shape.rod([x + side * 3.4, 5.6, z], [x + side * 3.4, 3.3, z], 0.035, 4, 0x2d2440);
  shape.box([1.1, 0.6, 0.8], 0x2f6f8f, { at: [x + side * 3.4, 3, z] });
}

export function bollards(shape: ShapeBuilder, x: number, z: number): void {
  for (const at of [-2.2, 0, 2.2]) {
    shape.cylinder(0.2, 0.26, 0.5, 8, 0x3c3554, { at: [x + at, 0.25, z] });
    shape.cylinder(0.32, 0.26, 0.16, 8, 0x4b4468, { at: [x + at, 0.56, z] });
  }
}

export function nets(shape: ShapeBuilder, x: number, z: number): void {
  shape.dome(0.95, MATERIALS.net, { at: [x, 0, z], scale: [1.25, 0.6, 1] }, 9, 4);
  shape.dome(0.6, 0x258270, { at: [x + 0.8, 0, z + 0.4], scale: [1.1, 0.7, 1] }, 8, 4);
  for (const [dx, dy, dz] of [[-0.6, 0.5, 0.35], [0.1, 0.62, 0.3], [0.7, 0.42, 0.75], [-0.1, 0.35, 0.85]]) {
    shape.ball(0.16, MATERIALS.buoy, { at: [x + dx, dy, z + dz] }, 7, 4);
  }
}
