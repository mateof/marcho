import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';

const STONE = 0xd6c9ac;
const TRIM = 0xefe6d2;
const SHADOW = 0x8f8268;
const BODY = { width: 2.3, height: 4.2, base: 0.9 };
const POINTS = 8;

function windRose(shape: ShapeBuilder, x: number, z: number): void {
  shape.cylinder(1.5, 1.5, 0.05, 24, 0xe9dfc6, { at: [x, 0.05, z] });
  shape.ring(1.38, 0.05, 0x3f6f9a, { at: [x, 0.08, z], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 0.3] }, 24, 3);
  for (let point = 0; point < POINTS; point++) {
    const turn = (point / POINTS) * Math.PI * 2;
    const isMain = point % 2 === 0;
    const reach = isMain ? 1.22 : 0.78;
    const color = isMain ? (point === 2 ? 0xe0463f : 0x2f6f9a) : 0xf0b53a;
    shape.cone(0.2, reach, 4, color, { at: [x + (Math.cos(turn) * reach) / 2, 0.1, z - (Math.sin(turn) * reach) / 2], turn: [0, turn, -Math.PI / 2], scale: [0.22, 1, 1] });
  }
  shape.cylinder(0.2, 0.2, 0.07, 10, TRIM, { at: [x, 0.14, z] });
}

export function roundedHill(shape: ShapeBuilder): void {
  shape.dome(3, 0x9fb069, { at: [0, -0.3, 0], scale: [1.15, 0.42, 0.85] }, 14, 3);
}

export function tower(shape: ShapeBuilder): void {
  const { width, height, base } = BODY;
  const half = width / 2;
  roundedHill(shape);
  shape.box([3.3, 0.4, 3], MATERIALS.stone, { at: [0, base - 0.1, -0.2] }, 0.05);
  shape.box([width, height, width], STONE, { at: [0, base + height / 2, -0.2], glow: 0.14 }, 0.04);
  const front = half - 0.2;
  for (let band = 0; band < 6; band++) shape.box([0.24, height / 5.4, 0.1], TRIM, { at: [(band / 5 - 0.5) * 2 * (half - 0.16), base + 0.42 + band * (height / 6.4), front + 0.04], turn: [0, 0, 0.9] }, 0.02);
  for (let window = 0; window < 3; window++) {
    const y = base + 1 + window * 1.2;
    shape.panel(0.42, 0.6, TRIM, { at: [window % 2 ? 0.55 : -0.5, y + 0.2, front + 0.03] });
    shape.panel(0.28, 0.46, SHADOW, { at: [window % 2 ? 0.55 : -0.5, y + 0.2, front + 0.05] });
  }
  shape.panel(0.66, 0.9, MATERIALS.door, { at: [0, base + 0.5, front + 0.06] });
  const top = base + height;
  shape.box([width + 0.3, 0.18, width + 0.3], TRIM, { at: [0, top + 0.08, -0.2] }, 0.04);
  shape.cylinder(0.84, 0.92, 0.74, 8, STONE, { at: [0, top + 0.52, -0.2], turn: [0, Math.PI / 8, 0], glow: 0.14 });
  shape.cylinder(0.96, 0.96, 0.1, 8, TRIM, { at: [0, top + 0.92, -0.2], turn: [0, Math.PI / 8, 0] });
  shape.cylinder(0.56, 0.62, 0.52, 8, STONE, { at: [0, top + 1.2, -0.2], turn: [0, Math.PI / 8, 0], glow: 0.14 });
  shape.cylinder(0.7, 0.7, 0.09, 8, TRIM, { at: [0, top + 1.48, -0.2], turn: [0, Math.PI / 8, 0] });
  shape.cylinder(0.34, 0.34, 0.44, 8, MATERIALS.lamp, { at: [0, top + 1.74, -0.2], glow: 0.7 });
  shape.cone(0.48, 0.36, 8, MATERIALS.ironwork, { at: [0, top + 2.12, -0.2] });
  windRose(shape, 3.7, 0.5);
}

export function gorse(shape: ShapeBuilder): void {
  for (const [x, z, size] of [[-1.1, 0, 0.9], [0.2, 0.3, 0.7], [1.3, -0.2, 1]]) {
    shape.dome(size, 0x5d7a3f, { at: [x, 0, z], scale: [1.1, 0.8, 1] }, 8, 3);
    for (let bloom = 0; bloom < 7; bloom++) {
      const turn = bloom * 2.4;
      const reach = size * (0.25 + (bloom % 3) * 0.24);
      shape.ball(0.16, MATERIALS.gorse, { at: [x + Math.cos(turn) * reach, size * 0.8 * Math.sqrt(Math.max(0.1, 1 - (reach / size) ** 2)), z + Math.sin(turn) * reach] }, 5, 3);
    }
  }
}

export function kiteRock(shape: ShapeBuilder): void {
  shape.dome(0.9, MATERIALS.stone, { at: [-0.5, 0, 0], scale: [1.3, 0.8, 1] }, 7, 3);
  shape.dome(0.55, MATERIALS.stoneOfLandmarks, { at: [0.7, 0, 0.3] }, 7, 3);
  shape.rod([-0.4, 0.6, 0], [1.1, 3.1, 0], 0.025, 3, MATERIALS.cord);
  for (const [turn, color] of [[0.5, 0xe0463f], [0.5 + Math.PI, 0xf0b53a]] as const) shape.cone(0.62, 0.9, 4, color, { at: [1.3 - Math.sin(turn) * 0.42, 3.4 + Math.cos(turn) * 0.42, 0], turn: [0, 0, turn], scale: [1, 1, 0.08] });
  for (let bow = 0; bow < 3; bow++) shape.box([0.28, 0.14, 0.04], bow % 2 ? 0xf0b53a : 0x3f7fd0, { at: [1.75 + bow * 0.34, 2.72 - bow * 0.16, 0], turn: [0, 0, bow * 0.7] }, 0.01);
}
