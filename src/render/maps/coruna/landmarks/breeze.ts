import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';

export function flag(shape: ShapeBuilder, x: number, z: number, height: number, color: number, from = 0): void {
  shape.rod([x, from, z], [x, from + height, z], 0.06, 5, MATERIALS.lime);
  const top = from + height - 0.42;
  for (const [step, lift, turn] of [[0, 0, 0.18], [1, 0.05, -0.22], [2, 0.02, 0.16]]) {
    shape.box([0.52, 0.6 - step * 0.08, 0.04], step === 1 ? MATERIALS.lime : color, { at: [x + 0.3 + step * 0.48, top + lift, z], turn: [0, turn, 0.05] }, 0.01);
  }
}
