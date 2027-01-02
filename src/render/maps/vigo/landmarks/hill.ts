import type { ShapeBuilder, Triple } from '../../../core/ShapeBuilder';
import { arcade } from '../../../kit/arcade';
import { fairyLights } from '../../../kit/landmarks/street';
import { MATERIALS } from '../../../kit/materials';
import { BULBS, TONES } from '../tones';

const WALL = 0x9a968a;
const COPING = 0xc4bfb0;
const LEAF = 0x4a7a46;
const BRIGHT = 0x6a9a55;

export function fortressGate(shape: ShapeBuilder): void {
  shape.dome(3.4, 0x93a868, { at: [0, -0.4, 0], scale: [1.1, 0.42, 0.8] }, 14, 3);
  shape.placed([0, 0.9, 0], 0, (gate) => {
    for (const side of [-1, 1]) {
      gate.cylinder(1.3, 1.6, 2.2, 4, WALL, { at: [side * 2.1, 1.1, 0], turn: [0, Math.PI / 4, 0], glow: 0.12 });
      gate.box([1.9, 0.14, 1.9], COPING, { at: [side * 2.1, 2.24, 0] }, 0.03);
      for (const x of [-0.7, 0, 0.7]) gate.box([0.4, 0.36, 0.3], WALL, { at: [side * 2.1 + x, 2.46, 0.78], glow: 0.12 }, 0.03);
      gate.cylinder(0.4, 0.46, 1, 6, WALL, { at: [side * 2.7, 2.8, 0.5], glow: 0.12 });
      gate.cone(0.56, 0.5, 6, TONES.tile, { at: [side * 2.7, 3.52, 0.5] });
      gate.panel(0.18, 0.4, MATERIALS.door, { at: [side * 2.7, 2.9, 0.95] });
    }
    gate.box([2.4, 2.9, 1.3], 0xaca799, { at: [0, 1.45, 0.1], glow: 0.12 }, 0.04);
    arcade(gate, { z: 0.76, width: 1.9, height: 2, out: 0.2, bays: 1, pillar: 0.4 }, { stone: COPING, step: COPING });
    gate.box([2.7, 0.2, 1.6], COPING, { at: [0, 2.9, 0.1] }, 0.03);
    for (const x of [-0.95, 0, 0.95]) gate.box([0.44, 0.4, 0.34], WALL, { at: [x, 3.2, 0.7], glow: 0.12 }, 0.03);
    gate.box([0.5, 0.5, 0.06], TONES.bauble, { at: [0, 2.44, 0.8], turn: [0, 0, Math.PI / 4] }, 0.02);
  });
  fairyLights(shape, [-3.2, 3.1, 1.2], [3.2, 3.1, 1.2], { count: 16, size: 0.2, sag: 0.3, colours: BULBS });
}

const clump = (shape: ShapeBuilder, [x, y, z]: Triple, size: number, color: number): void => void shape.ball(size, color, { at: [x, y, z] }, 6, 4);

export function topiarySheep(shape: ShapeBuilder): void {
  for (const [x, z] of [[-0.6, 0.3], [0.5, 0.3], [-0.6, -0.3], [0.5, -0.3]]) shape.cylinder(0.12, 0.14, 0.7, 5, MATERIALS.wood, { at: [x, 0.35, z] });
  for (const [x, y, z, size] of [[-0.7, 1.1, 0, 0.62], [0, 1.25, 0.1, 0.72], [0.6, 1.1, 0, 0.6], [0, 0.95, 0.4, 0.5], [-0.2, 1.5, -0.2, 0.5]]) clump(shape, [x, y, z], size, x === 0 ? BRIGHT : LEAF);
  clump(shape, [1.3, 1.5, 0.15], 0.38, 0x3f6a3f);
  for (const side of [-1, 1]) shape.cone(0.12, 0.36, 4, 0x3f6a3f, { at: [1.24, 1.66, 0.15 + side * 0.36], turn: [side * 1.5, 0, 0] });
  fairyLights(shape, [-1.1, 1.5, 0.66], [1, 1.5, 0.66], { count: 7, size: 0.17, sag: 0.4, colours: BULBS });
}

export function topiaryRow(shape: ShapeBuilder): void {
  shape.box([4, 0.7, 0.9], LEAF, { at: [0, 0.35, 0] }, 0.1);
  for (const x of [-1.4, 1.4]) for (const [y, size] of [[1.1, 0.56], [1.8, 0.4], [2.3, 0.26]]) clump(shape, [x, y, 0], size, y > 1.5 ? BRIGHT : LEAF);
  for (const [y, size] of [[1.2, 0.6], [1.8, 0.46], [2.4, 0.32]]) shape.cone(size, 0.9, 7, BRIGHT, { at: [0, y, 0] });
}

export function glassLift(shape: ShapeBuilder): void {
  const top = 5;
  shape.box([2.3, 0.3, 2.1], COPING, { at: [0, 0.15, 0] }, 0.04);
  for (const x of [-0.8, 0.8]) for (const z of [-0.7, 0.7]) shape.box([0.16, top, 0.16], MATERIALS.steel, { at: [x, top / 2, z], glow: 0.1 }, 0.02);
  for (let level = 1; level < 5; level++) for (const z of [-0.7, 0.7]) shape.box([1.6, 0.09, 0.09], MATERIALS.steel, { at: [0, level * 1.02, z] }, 0.02);
  shape.panel(1.44, top - 0.3, 0x8fc3dc, { at: [0, top / 2 + 0.1, -0.62], glow: 0.3 });
  shape.box([1.2, 1.5, 1], 0xa9dcec, { at: [0, 2.5, 0], glow: 0.35 }, 0.06);
  shape.box([1.3, 0.12, 1.1], TONES.bauble, { at: [0, 1.72, 0] }, 0.02);
  shape.box([1.3, 0.12, 1.1], TONES.bauble, { at: [0, 3.3, 0] }, 0.02);
  shape.ball(0.24, 0xf0b53a, { at: [-0.2, 2.1, 0.5] }, 7, 5);
  shape.ball(0.17, 0xe7b48c, { at: [-0.2, 2.5, 0.52] }, 7, 5);
  shape.rod([0, 3.3, 0], [0, top, 0], 0.04, 4, MATERIALS.ironwork);
  shape.box([2, 0.26, 1.8], TONES.slate, { at: [0, top + 0.1, 0] }, 0.05);
  shape.box([3, 0.16, 1.1], COPING, { at: [-2, top - 1.1, 0] }, 0.03);
  for (const z of [-0.5, 0.5]) shape.box([3, 0.07, 0.07], MATERIALS.steel, { at: [-2, top - 0.6, z] }, 0.01);
  for (let post = 0; post < 4; post++) for (const z of [-0.5, 0.5]) shape.box([0.07, 0.5, 0.07], MATERIALS.steel, { at: [-3.3 + post * 0.85, top - 0.85, z] }, 0.01);
  shape.dome(1.5, 0x93a868, { at: [-3.8, 0, 0], scale: [1, 2.5, 0.9] }, 9, 4);
  fairyLights(shape, [-0.9, top - 0.05, 0.94], [0.9, top - 0.05, 0.94], { count: 6, size: 0.2, colours: BULBS });
}
