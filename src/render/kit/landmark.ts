import type { ShapeBuilder } from '../core/ShapeBuilder';
import type { Landmark } from '../maps';

export const landmark = (width: number, out: number, draw: (shape: ShapeBuilder) => void, turn = 0): Landmark => ({ width, out, build: (shape, x, z) => shape.placed([x, 0, z], turn, draw) });
