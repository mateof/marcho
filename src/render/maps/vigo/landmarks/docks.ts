import type { ShapeBuilder, Triple } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';
import { SEA_LEVEL } from '../../../maze/coast';
import { container } from '../containers';
import { CONTAINERS } from '../tones';

const YELLOW = 0xf0b53a;
const NAVY = 0x3a5470;
const BOX = { size: [2.3, 1, 1] as Triple, ribs: 7, beams: 4 };

const boxAt = (shape: ShapeBuilder, color: number, at: Triple): void => container(shape, BOX.size, CONTAINERS[color % CONTAINERS.length], at, BOX);

export function gantry(shape: ShapeBuilder): void {
  const beam = 4.9;
  for (const x of [-1.7, 1.5]) {
    for (const z of [-0.9, 0.9]) {
      shape.box([0.34, beam, 0.34], YELLOW, { at: [x, beam / 2, z], glow: 0.1 }, 0.03);
      shape.box([0.7, 0.34, 0.5], NAVY, { at: [x, 0.17, z] }, 0.05);
    }
    shape.box([0.26, 0.26, 2.1], YELLOW, { at: [x, 3, 0] }, 0.02);
    shape.rod([x, 0.5, -0.9], [x, 3, 0.9], 0.09, 4, YELLOW);
  }
  for (const z of [-0.5, 0.5]) shape.box([7.6, 0.3, 0.22], YELLOW, { at: [0.2, beam + 0.1, z], glow: 0.1 }, 0.03);
  for (let tie = 0; tie < 7; tie++) shape.box([0.14, 0.14, 1], NAVY, { at: [-3.3 + tie * 1.16, beam + 0.1, 0] }, 0.02);
  shape.box([0.3, 1.5, 0.3], YELLOW, { at: [-1.7, beam + 0.9, 0] }, 0.03);
  for (const x of [-3.4, 3.8]) shape.rod([-1.7, beam + 1.6, 0], [x, beam + 0.2, 0], 0.05, 4, NAVY);
  shape.box([1.1, 0.8, 0.9], 0xe07b39, { at: [-2.6, beam + 0.6, 0] }, 0.08);
  shape.box([0.7, 0.6, 0.7], MATERIALS.lime, { at: [0.5, beam - 0.4, 0] }, 0.05);
  shape.panel(0.5, 0.34, MATERIALS.glass, { at: [0.5, beam - 0.36, 0.37], glow: 0.3 });
  for (const x of [1.9, 3.3]) shape.rod([x, beam, 0], [x, 3.5, 0], 0.03, 3, MATERIALS.tyre);
  boxAt(shape, 0, [2.6, 2.5, 0]);
  boxAt(shape, 1, [-0.1, 0, 0]);
}

export function containerYard(shape: ShapeBuilder): void {
  boxAt(shape, 2, [-1.2, 0, 0.4]);
  boxAt(shape, 4, [1.25, 0, 0.4]);
  boxAt(shape, 3, [-0.3, 1.02, 0.4]);
  boxAt(shape, 0, [-1.1, 0, -0.8]);
  boxAt(shape, 1, [1.3, 0, -0.8]);
  boxAt(shape, 1, [-1.1, 1.02, -0.8]);
  boxAt(shape, 2, [1, 1.02, -0.8]);
  boxAt(shape, 4, [0, 2.04, -0.8]);
}

export function batea(shape: ShapeBuilder): void {
  const y = SEA_LEVEL + 0.35;
  for (const x of [-1.5, 1.5]) for (const z of [-1, 1]) shape.cylinder(0.34, 0.34, 1, 8, MATERIALS.steel, { at: [x, y - 0.1, z], turn: [0, 0, Math.PI / 2] });
  for (const z of [-1.3, -0.45, 0.45, 1.3]) shape.box([4.8, 0.16, 0.18], MATERIALS.darkWood, { at: [0, y + 0.28, z] }, 0.02);
  for (let plank = 0; plank < 9; plank++) shape.box([0.14, 0.12, 3.3], MATERIALS.pole, { at: [-2.2 + plank * 0.55, y + 0.42, 0] }, 0.02);
  for (let rope = 0; rope < 8; rope++) shape.rod([-1.9 + rope * 0.55, y + 0.36, 1.62], [-1.9 + rope * 0.55, SEA_LEVEL - 0.1, 1.62], 0.05, 3, 0x2f3a5a);
  shape.box([1, 0.8, 0.9], MATERIALS.lime, { at: [-0.9, y + 0.86, -0.3] }, 0.05);
  shape.roof([1.2, 0.4, 1.1], 0x2f6f9a, { at: [-0.9, y + 1.26, -0.3] });
}

export function cargoShip(shape: ShapeBuilder): void {
  const hull = 0x9a3442;
  shape.box([7.6, 1.3, 2.4], hull, { at: [0, 0.5, 0] }, 0.16);
  shape.cone(1.2, 1.9, 8, hull, { at: [4.5, 0.6, 0], turn: [0, 0, -Math.PI / 2], scale: [0.5, 1, 1] });
  shape.box([7.8, 0.14, 2.5], MATERIALS.lime, { at: [0.1, 1.2, 0] }, 0.03);
  shape.box([1.4, 2, 2], MATERIALS.lime, { at: [-3, 2.2, 0], glow: 0.1 }, 0.08);
  shape.box([1.7, 0.5, 2.3], MATERIALS.lime, { at: [-2.95, 3.3, 0], glow: 0.1 }, 0.06);
  shape.panel(1.4, 0.26, MATERIALS.glass, { at: [-2.95, 3.34, 1.16], glow: 0.35 });
  for (const y of [1.7, 2.4]) for (const x of [-3.35, -2.65]) shape.panel(0.3, 0.3, MATERIALS.lamp, { at: [x, y, 1.02], glow: 0.5 });
  shape.cylinder(0.3, 0.34, 0.8, 8, 0xf0b53a, { at: [-3.2, 3.9, -0.4] });
  for (const [color, x, tier] of [[1, -0.9, 0], [4, 1.5, 0], [3, -0.9, 1], [2, 1.5, 1], [0, 0.3, 2]] as const) for (const z of [-0.55, 0.55]) boxAt(shape, color + (z > 0 ? 0 : 2), [x, 1.28 + tier * 1.02, z]);
}
