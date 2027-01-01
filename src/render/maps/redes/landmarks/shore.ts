import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';

export function pots(shape: ShapeBuilder): void {
  for (const [x, y, z] of [[-0.6, 0.3, 0], [0.45, 0.3, 0.1], [-0.05, 0.86, 0.05]]) {
    shape.box([0.95, 0.5, 0.7], 0x2f7f86, { at: [x, y, z] }, 0.12);
    shape.box([0.8, 0.52, 0.72], 0x1f5a68, { at: [x, y, z] }, 0.02);
  }
  shape.ball(0.2, MATERIALS.buoy, { at: [1.15, 0.2, 0.3] }, 7, 5);
  shape.ball(0.2, 0xe0463f, { at: [-1.3, 0.2, 0.4] }, 7, 5);
}
