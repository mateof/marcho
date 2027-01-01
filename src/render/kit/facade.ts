import type { PaintedShape } from '../core/PaintedShape';
import type { ShapeBuilder } from '../core/ShapeBuilder';
import { MATERIALS } from './materials';
import { type Corner, crate, type Point, side, strip } from './solids';

export const SHADE = 0xffffff;
export const COAT = { glow: 0.3 };
export const PLINTH_HEIGHT = 0.15;

export interface Hole {
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
}

interface Ledge {
  x: number;
  y: number;
  width: number;
  z: number;
  out: number;
}

interface Gallery extends Ledge {
  height: number;
  panes: number;
  pane: { width: number; height: number };
  rows?: number;
  glow?: number;
}

export function opening(shape: ShapeBuilder, { x, y, width, height, z }: Hole, color: number = MATERIALS.glass, frame: number = MATERIALS.lime): void {
  shape.panel(width, height, frame, { at: [x, y, z + 0.012] });
  shape.panel(width - 0.12, height - 0.12, color, { at: [x, y, z + 0.024], glow: color === MATERIALS.glass ? 0.16 : 0 });
}

export function sideOpening(shape: ShapeBuilder, { x, y, width, height, z }: Hole, color: number = MATERIALS.glass): void {
  const facing = Math.sign(x);
  for (const [inset, tint, out] of [[0, MATERIALS.lime, 0.012], [0.12, color, 0.024]]) {
    shape.panel(width - inset, height - inset, tint, { at: [x + facing * out, y, z], turn: [0, (facing * Math.PI) / 2, 0] });
  }
}

export function shutters(shape: ShapeBuilder, { x, y, width, height, z }: Hole, color: number = MATERIALS.shutter): void {
  for (const at of [-1, 1]) shape.panel(0.13, height, color, { at: [x + at * (width / 2 + 0.06), y, z + 0.03] });
}

export function balcony(shape: ShapeBuilder, { x, y, width, z, out }: Ledge, color: number = MATERIALS.lime): void {
  crate(shape, [width, 0.08, out], color, [x, y, z + out / 2]);
  shape.panel(width, 0.06, color, { at: [x, y + 0.29, z + out] });
  const bars = Math.round(width / 0.26);
  for (let bar = 0; bar <= bars; bar++) shape.panel(0.07, 0.24, color, { at: [x + (bar / bars - 0.5) * (width - 0.07), y + 0.15, z + out] });
}

export function gallery({ fixed, roof }: PaintedShape, { x, y, width, height, z, out, panes, pane, rows = 1, glow = 0.16 }: Gallery, frame: number = MATERIALS.lime, glass: number = MATERIALS.glass): void {
  crate(fixed, [width, height, out], frame, [x, y, z + out / 2]);
  for (let row = 0; row < rows; row++) {
    const rise = y + ((row + 0.5) / rows - 0.5) * height + 0.1 / rows;
    for (let index = 0; index < panes; index++) fixed.panel(pane.width, pane.height, glass, { at: [x + ((index + 0.5) / panes - 0.5) * (width - 0.072), rise, z + out + 0.012], glow });
  }
  crate(roof, [width + 0.144, 0.07, out + 0.14], SHADE, [x, y + height / 2 + 0.03, z + out / 2]);
}

export function flowers(shape: ShapeBuilder, [x, y, z]: Corner, color: number): void {
  crate(shape, [0.34, 0.12, 0.14], MATERIALS.leaf, [x, y, z]);
  crate(shape, [0.28, 0.08, 0.1], color, [x, y + 0.08, z + 0.02]);
}

export function plinth({ roof }: PaintedShape, width: number, depth: number, color: number = MATERIALS.plinth): void {
  crate(roof, [width + 0.03, PLINTH_HEIGHT, depth + 0.08], color, [0, PLINTH_HEIGHT / 2, 0]);
}

export function parapets({ coat, parapet }: PaintedShape, outline: readonly Point[], width: number, depth: number, thickness = 0.13): void {
  const reach = depth / 2;
  const walls = outline.map(([z, y]): Point => [Math.max(-reach, Math.min(reach, z)), y]);
  for (const at of [-1, 1]) {
    const outer = (at * width) / 2;
    const inner = outer - at * thickness;
    parapet.add(strip(outline, Math.min(outer, inner), Math.max(outer, inner)), SHADE, COAT);
    parapet.add(side(outline, outer), SHADE, COAT);
    coat.add(side([[-reach, 0], [reach, 0], ...walls.slice(1)], outer), SHADE, COAT);
  }
}
