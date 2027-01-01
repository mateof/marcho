import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';
import { TONES } from '../tones';
import { flag } from './breeze';

interface GlassFront {
  width: number;
  floors: number;
  panes: number;
  coat: number;
}

const DEPTH = 2.3;
const ARCADE = 1.35;
const FLOOR = 1.16;
const SHINE = 0.45;

export function glassFront(shape: ShapeBuilder, x: number, { width, floors, panes, coat }: GlassFront): void {
  const height = ARCADE + floors * FLOOR;
  const front = DEPTH / 2;
  shape.box([width, height, DEPTH], coat, { at: [x, height / 2, 0], glow: 0.14 }, 0.04);
  shape.box([width + 0.06, 0.26, DEPTH + 0.1], MATERIALS.stoneOfLandmarks, { at: [x, 0.13, 0] }, 0.03);
  const doors = Math.max(2, Math.round(width / 1.1));
  for (let door = 0; door < doors; door++) {
    const at = x + ((door + 0.5) / doors - 0.5) * width * 0.92;
    shape.panel(0.66, 1.1, MATERIALS.granite, { at: [at, 0.62, front + 0.03] });
    shape.panel(0.5, 0.98, MATERIALS.door, { at: [at, 0.58, front + 0.05] });
  }
  for (let floor = 0; floor < floors; floor++) {
    const y = ARCADE + (floor + 0.5) * FLOOR;
    shape.box([width * 0.95, FLOOR - 0.1, 0.34], MATERIALS.lime, { at: [x, y, front + 0.14], glow: 0.14 }, 0.03);
    const wide = (width * 0.91) / panes;
    for (let pane = 0; pane < panes; pane++) {
      const at = x + ((pane + 0.5) / panes - 0.5) * width * 0.91;
      shape.panel(wide - 0.09, 0.52, MATERIALS.glass, { at: [at, y + 0.16, front + 0.325], glow: SHINE });
      shape.panel(wide - 0.09, 0.2, MATERIALS.glass, { at: [at, y - 0.28, front + 0.325], glow: SHINE });
    }
  }
  shape.box([width + 0.2, 0.12, DEPTH + 0.5], MATERIALS.lime, { at: [x, height + 0.04, 0.1] }, 0.03);
  shape.roof([DEPTH + 0.3, 0.6, width], TONES.zinc, { at: [x, height + 0.08, 0], turn: [0, Math.PI / 2, 0] });
  for (const at of [-0.28, 0.28]) {
    shape.box([0.46, 0.5, 0.5], MATERIALS.lime, { at: [x + at * width, height + 0.3, 0.72] }, 0.03);
    shape.panel(0.28, 0.32, MATERIALS.glass, { at: [x + at * width, height + 0.32, 0.98], glow: SHINE });
  }
}

export function galleryBlock(shape: ShapeBuilder): void {
  glassFront(shape, -1.95, { width: 3.8, floors: 4, panes: 8, coat: MATERIALS.lime });
  glassFront(shape, 1.9, { width: 3.6, floors: 4, panes: 7, coat: 0xf3eee2 });
}

export function yachtMasts(shape: ShapeBuilder): void {
  for (const [x, z, tall, color] of [[-1.5, 0.2, 4.4, 0x3f7fd0], [0.1, -0.4, 5, 0xe0463f], [1.6, 0.3, 4.1, 0xf0b53a]] as const) flag(shape, x, z, tall, color);
  shape.box([4.2, 0.24, 0.5], MATERIALS.granite, { at: [0, 0.12, 0] }, 0.04);
}
