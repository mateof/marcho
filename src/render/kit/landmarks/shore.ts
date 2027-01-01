import type { ShapeBuilder, Triple } from '../../core/ShapeBuilder';
import { MATERIALS } from '../materials';

export function rowingBoat(shape: ShapeBuilder, color: number, hasOars = true): void {
  shape.dome(1, color, { at: [0, 0.5, 0], turn: [Math.PI, 0, 0], scale: [1.6, 0.62, 0.68] }, 10, 3);
  shape.ring(0.94, 0.08, MATERIALS.lime, { at: [0, 0.52, 0], turn: [Math.PI / 2, 0, 0], scale: [1.62, 0.69, 1] }, 12, 3);
  shape.cylinder(0.9, 0.9, 0.04, 10, MATERIALS.plank, { at: [0, 0.4, 0], scale: [1.55, 1, 0.66] });
  for (const x of [-0.6, 0.45]) shape.box([0.24, 0.07, 1.1], MATERIALS.bench, { at: [x, 0.5, 0] }, 0.01);
  if (!hasOars) return;
  for (const side of [-1, 1]) {
    shape.rod([0.1, 0.62, side * 0.4], [-0.7, 0.5, side * 1.5], 0.035, 4, 0xe2b77c);
    shape.box([0.42, 0.03, 0.16], MATERIALS.lime, { at: [-0.84, 0.48, side * 1.66], turn: [0, side * 0.95, 0] }, 0.01);
  }
}

export function netRacks(shape: ShapeBuilder, nets: readonly number[]): void {
  const height = 2.7;
  const gap = 1.9;
  const from = (-gap * nets.length) / 2;
  for (let frame = 0; frame <= nets.length; frame++) {
    const x = from + frame * gap;
    for (const side of [-1, 1]) shape.rod([x, 0, side * 0.75], [x, height + 0.25, -side * 0.08], 0.08, 5, MATERIALS.pole);
  }
  shape.rod([from - 0.3, height, 0], [-from + 0.3, height, 0], 0.07, 5, MATERIALS.pole);
  nets.forEach((color, index) => {
    const x = from + (index + 0.5) * gap;
    for (const [up, lean, wide] of [[1.75, 0.16, 1.6], [0.95, 0.42, 1.35]] as const) {
      shape.box([wide, 0.95, 0.05], color, { at: [x, up, lean], turn: [-0.3, 0, 0] }, 0.01);
    }
    for (const [across, up] of [[-0.5, 2.3], [0.1, 2.36], [0.6, 2.28]]) shape.ball(0.12, MATERIALS.buoy, { at: [x + across, up, 0.12] }, 6, 4);
    shape.dome(0.55, color, { at: [x, 0, 0.75], scale: [1.4, 0.5, 0.8] }, 8, 3);
  });
}

export function dorna(shape: ShapeBuilder, x: number, y: number, z: number, turn: number, color: number, hasSail = false): void {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const put = (along: number, up: number, across: number): Triple => [x + along * cos + across * sin, y + up, z - along * sin + across * cos];
  shape.dome(1, color, { at: put(0, 0.62, 0), turn: [Math.PI, -turn, 0], scale: [2, 0.8, 0.82] }, 12, 4);
  shape.ring(0.94, 0.09, MATERIALS.lime, { at: put(0, 0.66, 0), turn: [Math.PI / 2, 0, turn], scale: [2.02, 0.83, 1] }, 14, 4);
  shape.cylinder(0.9, 0.9, 0.05, 12, MATERIALS.plank, { at: put(0, 0.5, 0), turn: [0, turn, 0], scale: [1.95, 1, 0.8] });
  for (const along of [-0.7, 0.5]) shape.box([0.28, 0.08, 1.35], MATERIALS.bench, { at: put(along, 0.6, 0), turn: [0, turn, 0] }, 0.02);
  if (!hasSail) return;
  shape.rod(put(0.2, 0.4, 0), put(0.2, 3.4, 0), 0.07, 5, 0x7a4f35);
  shape.panel(2.1, 2.3, 0xc8553d, { at: put(-0.35, 2.2, 0.06), turn: [0, turn, 0.12] });
  shape.panel(2.1, 2.3, 0xc8553d, { at: put(-0.35, 2.2, -0.06), turn: [0, turn + Math.PI, -0.12] });
}

export function crane(shape: ShapeBuilder, x: number, z: number, side: number): void {
  const yellow = 0xf0b53a;
  shape.box([1.7, 0.7, 1.7], 0x3a5470, { at: [x, 0.35, z] }, 0.1);
  shape.box([0.5, 4, 0.5], yellow, { at: [x, 2.6, z] }, 0.05);
  for (let rung = 0; rung < 5; rung++) shape.box([0.54, 0.12, 0.54], 0x5b4a3c, { at: [x, 1.2 + rung * 0.75, z] }, 0.02);
  shape.box([1, 0.95, 0.95], 0xe07b39, { at: [x + side * 0.1, 4.6, z] }, 0.1);
  shape.rod([x, 5, z], [x + side * 3.6, 5.7, z], 0.13, 5, yellow);
  shape.rod([x, 5.8, z], [x + side * 3.6, 5.7, z], 0.05, 4, 0x5b4a3c);
  shape.rod([x + side * 3.4, 5.6, z], [x + side * 3.4, 3.3, z], 0.035, 4, 0x2d2440);
  shape.box([1.1, 0.6, 0.8], 0x2f6f8f, { at: [x + side * 3.4, 3, z] });
}
