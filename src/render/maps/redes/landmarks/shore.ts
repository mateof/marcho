import type { ShapeBuilder, Triple } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';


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

export function laundry(shape: ShapeBuilder, [fromX, fromZ]: readonly [number, number], [toX, toZ]: readonly [number, number], height: number, colours: readonly number[]): void {
  const at = (share: number): Triple => [fromX + (toX - fromX) * share, height - Math.sin(share * Math.PI) * 0.22, fromZ + (toZ - fromZ) * share];
  for (const [x, z] of [[fromX, fromZ], [toX, toZ]]) shape.rod([x, 0, z], [x, height + 0.1, z], 0.07, 5, MATERIALS.lime);
  colours.forEach((color, index) => {
    const share = (index + 0.5) / colours.length;
    shape.rod(at(index / colours.length), at((index + 1) / colours.length), 0.02, 3, MATERIALS.cord);
    const [x, y, z] = at(share);
    const wide = ((toX - fromX) / colours.length) * 0.74;
    shape.box([wide, 0.62 + (index % 2) * 0.2, 0.04], color, { at: [x, y - 0.36 - (index % 2) * 0.1, z] }, 0.01);
  });
}

export function pots(shape: ShapeBuilder): void {
  for (const [x, y, z] of [[-0.6, 0.3, 0], [0.45, 0.3, 0.1], [-0.05, 0.86, 0.05]]) {
    shape.box([0.95, 0.5, 0.7], 0x2f7f86, { at: [x, y, z] }, 0.12);
    shape.box([0.8, 0.52, 0.72], 0x1f5a68, { at: [x, y, z] }, 0.02);
  }
  shape.ball(0.2, MATERIALS.buoy, { at: [1.15, 0.2, 0.3] }, 7, 5);
  shape.ball(0.2, 0xe0463f, { at: [-1.3, 0.2, 0.4] }, 7, 5);
}
