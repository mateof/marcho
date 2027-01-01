import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { arcadeHouse } from '../../../kit/landmarks/buildings';
import { MATERIALS } from '../../../kit/materials';
import { HARVEST, TONES } from '../tones';

export function porchRow(shape: ShapeBuilder): void {
  for (const [x, floors, coat] of [[-1.75, 2, TONES.paleGranite], [1.75, 1, MATERIALS.lime]] as const) arcadeHouse(shape, x, { width: 3.4, bays: 4, floors, coat, trim: TONES.trim, tiles: TONES.tile, head: 'lintel' });
  shape.box([1, 2, 1], TONES.granite, { at: [2.2, 4, -0.2], glow: 0.12 });
  shape.box([1.24, 0.2, 1.24], TONES.trim, { at: [2.2, 5, -0.2] });
}

export function goldenHouse(shape: ShapeBuilder): void {
  arcadeHouse(shape, 0, { width: 4.6, bays: 3, floors: 2, coat: TONES.sandstone, trim: TONES.gold, tiles: TONES.gilded });
}

export function fountain(shape: ShapeBuilder): void {
  for (const [top, bottom, tall, y, color] of [[1.7, 1.8, 0.6, 0.3, TONES.paleGranite], [1.45, 1.45, 0.06, 0.6, 0x8fc3dc], [0.3, 0.46, 1.5, 1.2, TONES.trim], [0.95, 0.4, 0.3, 1.95, TONES.paleGranite]] as const) shape.cylinder(top, bottom, tall, 10, color, { at: [0, y, 0], glow: 0.1 });
  shape.ball(0.34, TONES.trim, { at: [0, 2.4, 0] });
  for (let turn = 0; turn < 6; turn++) {
    const [x, z] = [Math.sin(turn * 1.05), Math.cos(turn * 1.05)];
    shape.rod([x * 0.85, 2, z * 0.85], [x * 1.2, 0.6, z * 1.2], 0.05, 4, 0xe2f4ff, 0.4);
  }
}

export function twinTowers(shape: ShapeBuilder): void {
  const block = (x: number, y: number, z: number, wide: number, tall: number, deep: number, color: number = TONES.sandstone): void => void shape.box([wide, tall, deep], color, { at: [x, y, z], glow: 0.14 }, 0.04);
  block(0, 2.2, 0, 2.4, 4.4, 1.8);
  block(0, 4.4, 0, 2.6, 0.2, 2, TONES.gold);
  block(0, 4.9, 0, 1.2, 0.9, 1);
  block(0, 0.45, 1.3, 1.5, 0.9, 1.3, TONES.gold);
  shape.panel(1, 1.6, TONES.lamp, { at: [0, 3.1, 0.92], glow: 0.4 });
  shape.panel(0.9, 1.3, MATERIALS.door, { at: [0, 1.5, 0.92] });
  for (const side of [-1, 1]) {
    const x = side * 2;
    for (const [y, wide, tall] of [[2.6, 1.6, 5.2], [5.9, 1.2, 1.3], [7, 0.86, 1]] as const) {
      block(x, y, 0, wide, tall, wide);
      block(x, y + tall / 2, 0, wide + 0.2, 0.16, wide + 0.2, TONES.gold);
      shape.panel(wide * 0.45, 0.8, TONES.shade, { at: [x, y, wide / 2 + 0.02] });
    }
    shape.dome(0.5, TONES.gilded, { at: [x, 7.5, 0], scale: [1, 1.2, 1] });
    shape.ball(0.16, TONES.gold, { at: [x, 8.2, 0] }, 6, 4);
    shape.box([1.8, 0.5, 0.9], TONES.sandstone, { at: [side * 1.6, 0.3, 1.5], turn: [0, 0, side * -0.3] });
  }
}

export function heap(shape: ShapeBuilder, x: number, y: number, z: number, color: number): void {
  shape.box([0.9, 0.4, 0.6], MATERIALS.bench, { at: [x, y + 0.2, z] }, 0.03);
  for (const at of [-0.27, 0, 0.27]) shape.ball(0.18, HARVEST[color % HARVEST.length], { at: [x + at, y + 0.46, z] }, 5, 3);
}

export function marketNave(shape: ShapeBuilder): void {
  arcadeHouse(shape, 0, { width: 6, bays: 4, floors: 1, coat: TONES.paleGranite, trim: TONES.trim, tiles: TONES.awning });
  shape.box([1.1, 5.2, 1.1], TONES.granite, { at: [-2.3, 2.6, -0.4], glow: 0.14 });
  shape.cone(0.95, 0.9, 4, TONES.awning, { at: [-2.3, 5.6, -0.4], turn: [0, Math.PI / 4, 0] });
  for (const pile of [0, 1, 2]) heap(shape, pile * 1.5 - 1.5, 0, 2, pile);
}

export function stalls(shape: ShapeBuilder): void {
  [-1.4, 1.4].forEach((x, index) => {
    for (const side of [-1, 1]) shape.rod([x + side * 1.1, 0, 0.6], [x + side * 1.1, 2, 0.6], 0.06, 4, MATERIALS.pole);
    for (let stripe = 0; stripe < 5; stripe++) shape.box([0.5, 0.1, 1.9], stripe % 2 ? TONES.trim : index ? 0xc8503f : TONES.awning, { at: [x + (stripe - 2) * 0.5, 2.1, 0], turn: [0.24, 0, 0] }, 0.02);
    shape.box([2.3, 0.7, 1], TONES.paleGranite, { at: [x, 0.35, 0] });
    for (const side of [0, 1]) heap(shape, x + side * 1.1 - 0.55, 0.7, 0.1, index * 2 + side);
  });
}
