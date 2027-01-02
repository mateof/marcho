import type { ShapeBuilder } from '../core/ShapeBuilder';

interface Rock {
  x: number;
  z?: number;
  width: number;
  height: number;
  depth: number;
  spin: number;
  tilt?: number;
}

export function rock(shape: ShapeBuilder, color: number, { x, z = 0, width, height, depth, spin, tilt = 0 }: Rock, across = 6, up = 3): void {
  shape.dome(1, color, { at: [x, height * 0.34, z], turn: [0, spin, tilt], scale: [width / 2, height * 0.68, depth] }, across, up);
}
