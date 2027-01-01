import type { ShapeBuilder } from '../core/ShapeBuilder';
import type { Spot } from '../maps';

type Put = (across: number, out: number, draw: (part: ShapeBuilder) => void, y?: number, spin?: number) => void;

const PATH_FROM = 4.1;
const PATH_STEP = 1.05;

export const placing = (shape: ShapeBuilder, spot: Spot): Put => (across, out, draw, y = 0, spin = 0) => {
  const [x, z] = spot(across, out);
  shape.placed([x, y, z], spin, draw);
};

export function slabPath(put: Put, isEastWest: boolean, steps: number, colours: readonly [number, number]): void {
  for (let step = 0; step < steps; step++) {
    put(step % 2 ? 0.1 : -0.1, PATH_FROM + step * PATH_STEP, (part) => part.box([2.1, 0.08, PATH_STEP - 0.12], colours[step % 2], { at: [0, 0.03, 0] }, 0.03), 0, isEastWest ? Math.PI / 2 : 0);
  }
}
