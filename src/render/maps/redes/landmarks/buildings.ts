import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';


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

function sash(shape: ShapeBuilder, x: number, y: number, z: number, width: number, height: number, hasShutters: boolean): void {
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

export function threeTallHouses(shape: ShapeBuilder): void {
  gabledHouse(shape, -2.1, { width: 2, depth: 2.2, floors: 3, coat: 0xe8604c, tiles: 0xb5502c });
  gabledHouse(shape, 0, { width: 2.1, depth: 2.2, floors: 4, coat: 0xf2b84b, tiles: 0xa8472c, hasGallery: true });
  gabledHouse(shape, 2.15, { width: 2.1, depth: 2.2, floors: 3, coat: 0x4fa3c7, tiles: 0xbb5a34 });
}

export function palm(shape: ShapeBuilder, x: number, z: number, height: number): void {
  const lean = 0.35;
  const trunk = 4;
  const at = (share: number): readonly [number, number, number] => [x + lean * share ** 2, height * share, z];
  for (let part = 0; part < trunk; part++) shape.rod(at(part / trunk), at((part + 1) / trunk), 0.2 - part * 0.022, 6, part % 2 ? 0x8d6a4c : 0x7a5a40);
  const [topX, topY] = at(1);
  shape.ball(0.24, 0xa87a3d, { at: [topX, topY, z] }, 6, 4);
  const fronds = 9;
  for (let frond = 0; frond < fronds; frond++) {
    const turn = (frond / fronds) * Math.PI * 2 + 0.3;
    const color = frond % 2 ? 0x4f8a4a : 0x3f7340;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    shape.cone(0.24, 1.1, 4, color, { at: [topX + cos * 0.52, topY + 0.22, z + sin * 0.52], turn: [0, -turn, -Math.PI / 2 + 0.35], scale: [0.35, 1, 1] });
    shape.cone(0.24, 1.1, 4, color, { at: [topX + cos * 1.28, topY - 0.12, z + sin * 1.28], turn: [0, -turn, -Math.PI / 2 - 0.65], scale: [0.3, 1, 1] });
  }
}

export function emigrantHouse(shape: ShapeBuilder): void {
  const [width, depth, height] = [3.9, 3.9, 4.3];
  const front = depth / 2;
  shape.box([width, height, depth], 0xf2a6b8, { at: [0, height / 2, 0], glow: 0.12 }, 0.04);
  shape.box([width + 0.1, 0.45, depth + 0.1], MATERIALS.stoneOfLandmarks, { at: [0, 0.22, 0] }, 0.03);
  shape.box([width + 0.4, 0.16, depth + 0.4], MATERIALS.lime, { at: [0, height, 0] }, 0.03);
  shape.cone((width + 0.3) * Math.SQRT1_2, 1.1, 4, MATERIALS.tile, { at: [0, height + 0.62, 0], turn: [0, Math.PI / 4, 0] });
  shape.box([1.3, 1.25, 1.3], MATERIALS.lime, { at: [0, height + 0.95, 0.2] }, 0.04);
  for (const x of [-0.3, 0.3]) shape.panel(0.42, 0.66, MATERIALS.glass, { at: [x, height + 1.05, 0.87], glow: 0.2 });
  shape.cone(1.1, 0.75, 4, MATERIALS.tile, { at: [0, height + 1.95, 0.2], turn: [0, Math.PI / 4, 0] });
  shape.box([width * 0.9, 1.35, 0.42], MATERIALS.lime, { at: [0, 3.05, front + 0.2] }, 0.04);
  for (let pane = 0; pane < 8; pane++) shape.panel(0.36, 0.86, MATERIALS.glass, { at: [((pane + 0.5) / 8 - 0.5) * width * 0.86, 3.15, front + 0.43], glow: 0.18 });
  shape.box([width * 0.96, 0.1, 0.56], MATERIALS.tile, { at: [0, 3.78, front + 0.2] }, 0.02);
  for (const x of [-1.6, -0.55, 0.55, 1.6]) shape.cylinder(0.09, 0.11, 2.2, 6, MATERIALS.lime, { at: [x, 1.3, front + 0.34] });
  shape.panel(0.8, 1.5, MATERIALS.door, { at: [0, 1.1, front + 0.03] });
  for (const x of [-1.25, 1.25]) sash(shape, x, 1.35, front, 0.66, 0.9, true);
  palm(shape, -3.1, 1.2, 4.6);
  palm(shape, 2.9, 1.5, 3.8);
}

export function boathouse(shape: ShapeBuilder): void {
  shape.box([3, 0.7, 3], MATERIALS.stoneOfLandmarks, { at: [-1, 0.35, -0.4] }, 0.05);
  shape.placed([-1, 0.62, -0.5], 0, (part) => gabledHouse(part, 0, { width: 2.5, depth: 2.3, floors: 2, coat: 0x5fc2b0, tiles: MATERIALS.tile }));
  shape.box([1.5, 0.12, 3.6], 0xcbbfc4, { at: [1.55, 0.32, 0.5], turn: [0.19, 0, 0] }, 0.02);
  for (let slat = 0; slat < 5; slat++) shape.box([1.4, 0.05, 0.12], MATERIALS.pole, { at: [1.55, 0.72 - slat * 0.135, -0.95 + slat * 0.7], turn: [0.19, 0, 0] }, 0.01);
}
