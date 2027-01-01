import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { gabledHouse, sash } from '../../../kit/landmarks/buildings';
import { palm } from '../../../kit/landmarks/trees';
import { MATERIALS } from '../../../kit/materials';

export function threeTallHouses(shape: ShapeBuilder): void {
  gabledHouse(shape, -2.1, { width: 2, depth: 2.2, floors: 3, coat: 0xe8604c, tiles: 0xb5502c });
  gabledHouse(shape, 0, { width: 2.1, depth: 2.2, floors: 4, coat: 0xf2b84b, tiles: 0xa8472c, hasGallery: true });
  gabledHouse(shape, 2.15, { width: 2.1, depth: 2.2, floors: 3, coat: 0x4fa3c7, tiles: 0xbb5a34 });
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
