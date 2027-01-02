import type { ShapeBuilder } from '../../core/ShapeBuilder';
import { arcade } from '../arcade';
import { MATERIALS } from '../materials';

interface Facade {
  width: number;
  depth: number;
  floors: number;
  coat: number;
  tiles: number;
  hasGallery?: boolean;
}

const GROUND_FLOOR = 1.5;
const FLOOR = 1.3;

export function sash(shape: ShapeBuilder, x: number, y: number, z: number, width: number, height: number, hasShutters: boolean): void {
  shape.panel(width, height, MATERIALS.lime, { at: [x, y, z + 0.02] });
  shape.panel(width - 0.16, height - 0.16, MATERIALS.glass, { at: [x, y, z + 0.04], glow: 0.18 });
  if (hasShutters) for (const side of [-1, 1]) shape.box([0.2, height, 0.05], MATERIALS.shutter, { at: [x + side * (width / 2 + 0.1), y, z + 0.03] }, 0.01);
}

export function gabledHouse(shape: ShapeBuilder, x: number, { width, depth, floors, coat, tiles, hasGallery = false }: Facade): void {
  const height = GROUND_FLOOR + (floors - 1) * FLOOR + 0.15;
  const front = depth / 2;
  shape.box([width, height, depth], coat, { at: [x, height / 2, 0], glow: 0.12 }, 0.04);
  shape.box([width + 0.06, 0.4, depth + 0.1], MATERIALS.stoneOfLandmarks, { at: [x, 0.2, 0] }, 0.03);
  shape.roof([depth + 0.5, 1.05, width - 0.1], tiles, { at: [x, height, 0], turn: [0, Math.PI / 2, 0] });
  for (const side of [-1, 1]) shape.roof([depth + 0.3, 1.15, 0.16], coat, { at: [x + side * (width / 2 - 0.05), height, 0], turn: [0, Math.PI / 2, 0], glow: 0.12 });
  shape.panel(0.6, 1.1, MATERIALS.lime, { at: [x - width * 0.2, 0.75, front + 0.06] });
  shape.panel(0.46, 1, MATERIALS.door, { at: [x - width * 0.2, 0.7, front + 0.08] });
  sash(shape, x + width * 0.22, 0.95, front + 0.04, 0.5, 0.6, false);
  for (let floor = 1; floor < floors; floor++) {
    const y = GROUND_FLOOR + (floor - 0.5) * FLOOR;
    if (hasGallery) {
      shape.box([width * 0.86, FLOOR - 0.12, 0.3], MATERIALS.lime, { at: [x, y, front + 0.12] }, 0.03);
      const panes = Math.round(width / 0.5);
      for (let pane = 0; pane < panes; pane++) shape.panel((width * 0.72) / panes, 0.72, MATERIALS.glass, { at: [x + ((pane + 0.5) / panes - 0.5) * width * 0.82, y + 0.12, front + 0.29], glow: 0.18 });
      continue;
    }
    for (const side of [-1, 1]) sash(shape, x + side * width * 0.23, y + 0.08, front, 0.46, 0.72, true);
    if (floor > 1) continue;
    shape.box([width * 0.86, 0.09, 0.4], MATERIALS.lime, { at: [x, y - 0.4, front + 0.2] }, 0.02);
    shape.box([width * 0.86, 0.07, 0.06], MATERIALS.lime, { at: [x, y - 0.08, front + 0.38] }, 0.01);
    for (let bar = 0; bar < 6; bar++) shape.panel(0.07, 0.3, MATERIALS.lime, { at: [x + (bar / 5 - 0.5) * width * 0.82, y - 0.22, front + 0.4] });
    shape.box([0.6, 0.16, 0.16], MATERIALS.petal, { at: [x + width * 0.18, y - 0.02, front + 0.42] }, 0.04);
  }
}

export interface ArcadeHouse {
  width: number;
  bays: number;
  floors: number;
  coat: number;
  trim: number;
  tiles: number;
  chimney?: number;
  head?: 'arch' | 'lintel';
}

export const ARCADE_HOUSE = { depth: 2.2, ground: 1.6, floor: 1.25 };

export function arcadeHouse(shape: ShapeBuilder, x: number, { width, bays, floors, coat, trim, tiles, chimney, head }: ArcadeHouse): number {
  const { depth, ground, floor: storey } = ARCADE_HOUSE;
  const height = ground + floors * storey;
  const front = depth / 2;
  shape.box([width, height, depth], coat, { at: [x, height / 2, 0], glow: 0.12 }, 0.04);
  arcade(shape, { x, z: front, width: width * 0.98, height: ground - 0.1, out: 0.5, bays, pillar: 0.26, head }, { stone: trim, step: trim, glow: 0.1 });
  for (let floor = 0; floor < floors; floor++) {
    const y = ground + (floor + 0.5) * storey;
    for (let bay = 0; bay < bays; bay++) sash(shape, x + ((bay + 0.5) / bays - 0.5) * width * 0.94, y + 0.06, front, 0.44, 0.74, bay % 2 === 0);
  }
  shape.roof([depth + 0.6, 1, width + 0.1], tiles, { at: [x, height, 0], turn: [0, Math.PI / 2, 0] });
  if (chimney) shape.box([0.4, 0.9, 0.4], chimney, { at: [x + width * 0.3, height + 0.8, -0.3] }, 0.03);
  return height;
}
