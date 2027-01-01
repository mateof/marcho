import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { sash } from '../../../kit/landmarks/buildings';
import { MATERIALS } from '../../../kit/materials';
import { TONES } from '../tones';
import { flag } from './breeze';

const STONE = 0xcdbd9f;
const ARCH_SPAN = 1.25;

export function clockSquare(shape: ShapeBuilder): void {
  const [width, depth, height] = [6.4, 2.3, 4];
  const front = depth / 2;
  shape.box([width, height, depth], STONE, { at: [0, height / 2, 0], glow: 0.1 }, 0.04);
  shape.box([width + 0.3, 0.16, depth + 0.3], TONES.paleStone, { at: [0, height, 0] }, 0.03);
  shape.roof([depth + 0.5, 0.9, width], TONES.tile, { at: [0, height + 0.06, 0], turn: [0, Math.PI / 2, 0] });
  for (let arch = 0; arch < 5; arch++) {
    const x = (arch - 2) * ARCH_SPAN;
    shape.panel(0.9, 1, MATERIALS.door, { at: [x, 0.52, front + 0.03] });
    shape.cylinder(0.45, 0.45, 0.02, 10, MATERIALS.door, { at: [x, 1.02, front + 0.025], turn: [Math.PI / 2, 0, 0] });
    for (const y of [2.05, 3.2]) {
      sash(shape, x, y, front, 0.6, 0.82, false);
      shape.box([0.94, 0.08, 0.34], TONES.paleStone, { at: [x, y - 0.48, front + 0.16] }, 0.02);
      shape.box([0.94, 0.05, 0.05], MATERIALS.ironwork, { at: [x, y - 0.18, front + 0.32] }, 0.01);
      for (let bar = 0; bar < 3; bar++) shape.panel(0.05, 0.3, MATERIALS.ironwork, { at: [x + (bar / 2 - 0.5) * 0.86, y - 0.32, front + 0.33] });
    }
  }
  const tower = height + 0.9;
  shape.box([1.5, 1.7, 1.5], STONE, { at: [0, tower, 0.3], glow: 0.1 }, 0.04);
  shape.box([1.76, 0.14, 1.76], TONES.paleStone, { at: [0, tower + 0.86, 0.3] }, 0.03);
  shape.cylinder(0.56, 0.56, 0.06, 16, TONES.paleStone, { at: [0, tower + 0.16, 1.07], turn: [Math.PI / 2, 0, 0] });
  shape.cylinder(0.46, 0.46, 0.06, 16, 0xfffdf4, { at: [0, tower + 0.16, 1.09], turn: [Math.PI / 2, 0, 0], glow: 0.3 });
  shape.box([0.07, 0.36, 0.03], MATERIALS.door, { at: [0, tower + 0.3, 1.14] }, 0.01);
  shape.box([0.26, 0.07, 0.03], MATERIALS.door, { at: [0.11, tower + 0.15, 1.14] }, 0.01);
  shape.cone(1.06, 0.8, 4, TONES.tile, { at: [0, tower + 1.3, 0.3], turn: [0, Math.PI / 4, 0] });
  flag(shape, -2.7, 0.2, 1.7, 0x3f7fd0, height + 0.5);
}

export function terraceTables(shape: ShapeBuilder): void {
  for (const [x, z, color] of [[-1.3, 0.1, 0xe0463f], [1.2, -0.2, 0x3f7fd0]] as const) {
    shape.rod([x, 0, z], [x + 0.14, 2, z], 0.05, 5, MATERIALS.lime);
    shape.cone(1.05, 0.55, 8, color, { at: [x + 0.16, 2.1, z], turn: [0, 0, -0.14] });
    shape.cylinder(0.46, 0.46, 0.07, 9, MATERIALS.lime, { at: [x, 0.72, z] });
    for (const side of [-1, 1]) {
      shape.box([0.4, 0.08, 0.4], MATERIALS.bench, { at: [x + side * 0.78, 0.44, z + 0.2] }, 0.02);
      shape.box([0.07, 0.5, 0.4], MATERIALS.bench, { at: [x + side * 0.96, 0.66, z + 0.2] }, 0.02);
      shape.box([0.3, 0.42, 0.3], MATERIALS.ironwork, { at: [x + side * 0.78, 0.2, z + 0.2] }, 0.02);
    }
  }
}
