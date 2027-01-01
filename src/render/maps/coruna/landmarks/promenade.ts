import type { ShapeBuilder, Triple } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';
import { TONES } from '../tones';

export function bentLamp(shape: ShapeBuilder): void {
  const path: readonly Triple[] = [[-1.5, 0.5, 0], [-1.42, 2.1, 0], [-1.1, 3.6, 0], [-0.4, 4.7, 0], [0.7, 5.2, 0], [1.6, 4.95, 0]];
  shape.cylinder(0.5, 0.72, 0.5, 8, TONES.rail, { at: [-1.5, 0.25, 0] });
  shape.cylinder(0.3, 0.42, 0.5, 8, TONES.rail, { at: [-1.5, 0.7, 0] });
  path.slice(1).forEach((to, index) => {
    shape.rod(path[index], to, 0.2 - index * 0.018, 7, TONES.rail);
    shape.ball(0.21 - index * 0.018, TONES.rail, { at: to }, 7, 4);
  });
  for (const [x, y] of [[-1.37, 2.4], [-0.84, 4.1]]) shape.ring(0.24, 0.06, MATERIALS.brass, { at: [x, y, 0], turn: [Math.PI / 2, 0, 0] }, 8, 4);
  shape.cone(0.62, 0.5, 8, TONES.rail, { at: [1.9, 4.82, 0], turn: [0, 0, -0.35] });
  shape.cylinder(0.5, 0.32, 0.72, 8, MATERIALS.lamp, { at: [1.72, 4.3, 0], turn: [0, 0, -0.35], glow: 0.6 });
  for (const [x, y, turn] of [[2.5, 3.7, 0.4], [3.1, 4.5, -0.5], [2.7, 2.6, 0.9]]) shape.box([0.42, 0.5, 0.03], MATERIALS.lime, { at: [x, y, 0.1], turn: [0.3, 0.4, turn] }, 0.005);
}

export function seaRail(shape: ShapeBuilder): void {
  shape.box([4.4, 0.5, 0.5], MATERIALS.stone, { at: [0, 0.25, 0] }, 0.04);
  for (const y of [0.85, 1.2]) shape.rod([-2.2, y, 0], [2.2, y, 0], 0.06, 5, TONES.rail);
  for (let post = 0; post < 7; post++) shape.box([0.1, 0.8, 0.1], TONES.rail, { at: [(post / 6 - 0.5) * 4.2, 0.85, 0] }, 0.02);
  shape.box([1.7, 0.1, 0.5], MATERIALS.bench, { at: [-0.4, 0.5, 0.9] }, 0.02);
  shape.box([1.7, 0.4, 0.08], MATERIALS.bench, { at: [-0.4, 0.84, 0.66], turn: [-0.15, 0, 0] }, 0.02);
  for (const x of [-1, 0.2]) shape.box([0.1, 0.5, 0.5], MATERIALS.ironwork, { at: [x, 0.25, 0.9] }, 0.02);
}

export function surfboards(shape: ShapeBuilder): void {
  for (const x of [-1.6, 1.6]) shape.rod([x, 0, 0], [x, 1.3, 0], 0.07, 5, MATERIALS.pole);
  shape.rod([-1.7, 1.2, 0], [1.7, 1.2, 0], 0.06, 5, MATERIALS.pole);
  for (const [x, color, stripe] of [[-1, 0x4fc3b8, MATERIALS.lime], [0, 0xf0b53a, 0xe0463f], [1, 0xff8f7a, MATERIALS.lime]] as const) {
    shape.ball(1, color, { at: [x, 1.1, 0.24], turn: [-0.16, 0, 0], scale: [0.36, 1.25, 0.07] }, 10, 7);
    shape.box([0.1, 1.9, 0.05], stripe, { at: [x, 1.1, 0.3], turn: [-0.16, 0, 0] }, 0.01);
  }
}

export function flippedParasol(shape: ShapeBuilder): void {
  shape.rod([-0.2, 0, 0], [0.2, 2.1, 0], 0.06, 5, MATERIALS.lime);
  for (let part = 0; part < 8; part++) {
    const turn = (part / 8) * Math.PI * 2;
    shape.cone(0.5, 1.15, 3, part % 2 ? 0x3f7fd0 : MATERIALS.lime, { at: [0.24 + Math.cos(turn) * 0.56, 2.3, Math.sin(turn) * 0.56], turn: [0, -turn, Math.PI / 2 + 0.55], scale: [0.2, 1, 0.95] });
  }
  shape.box([1, 0.05, 1.9], 0xe0467a, { at: [1.5, 0.05, 0.5], turn: [0, 0.3, 0] }, 0.02);
  shape.ball(0.26, 0xf0b53a, { at: [-1.1, 0.26, 0.7] }, 8, 6);
}
