import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { horreo } from '../../../kit/landmarks/farm';
import { laundry } from '../../../kit/landmarks/street';
import { pine } from '../../../kit/landmarks/trees';
import { CLOTHES, MATERIALS } from '../../../kit/materials';

export function granaryWithLaundry(shape: ShapeBuilder): void {
  horreo(shape, 0, 0);
  laundry(shape, [-2.3, 1.7], [2.3, 1.7], 1.7, [...CLOTHES, CLOTHES[0]]);
}

export function cabbages(shape: ShapeBuilder): void {
  shape.box([3.6, 0.12, 2.7], 0x9a7350, { at: [0, 0.04, 0] }, 0.03);
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 5; column++) {
      const [x, z] = [(column - 2) * 0.7, (row - 1) * 0.85];
      shape.rod([x, 0, z], [x, 0.42, z], 0.05, 4, 0xa9b878);
      shape.dome(0.32, (row + column) % 2 ? MATERIALS.cabbage : 0x4c8558, { at: [x, 0.42, z], scale: [1.1, 0.75, 1.1] }, 6, 3);
    }
  }
}

export function pines(shape: ShapeBuilder): void {
  shape.placed([-1, 0, 0], 0, (part) => pine(part, 4.6));
  shape.placed([1.1, 0, -0.7], 1, (part) => pine(part, 3.7));
}
