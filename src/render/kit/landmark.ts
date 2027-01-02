import type { ShapeBuilder } from '../core/ShapeBuilder';
import type { Landmark } from '../maps';

export const landmark = (width: number, out: number, draw: (shape: ShapeBuilder) => void, turn = 0): Landmark => ({ width, out, build: (shape, x, z) => shape.placed([x, 0, z], turn, draw) });

type Block = readonly [width: number, height: number, depth: number, color: number, x: number, y: number, z?: number, lean?: number];

export function blocks(shape: ShapeBuilder, list: readonly Block[]): void {
  for (const [width, height, depth, color, x, y, z = 0, lean = 0] of list) shape.box([width, height, depth], color, { at: [x, y, z], turn: [0, 0, lean], glow: 0.05 }, Math.min(width, height, depth) * 0.12);
}
