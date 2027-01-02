import type { ShapeBuilder, Triple } from '../../../core/ShapeBuilder';
import { sash } from '../../../kit/landmarks/buildings';
import { fairyLights } from '../../../kit/landmarks/street';
import { wheel } from '../../../kit/landmarks/vehicles';
import { MATERIALS } from '../../../kit/materials';
import { BULBS, TONES } from '../tones';

const DEPTH = 2.2;
const FLOORS = 3;
const FLOOR = 1.25;
const GROUND = 1.3;

function shopFront(shape: ShapeBuilder, x: number, z: number, width: number): void {
  shape.panel(width, 0.94, TONES.slate, { at: [x, 0.62, z + 0.02] });
  shape.panel(width - 0.14, 0.72, MATERIALS.lamp, { at: [x, 0.6, z + 0.04], glow: 0.5 });
  shape.box([width + 0.1, 0.06, 0.5], TONES.bauble, { at: [x, 1.2, z + 0.24], turn: [0.35, 0, 0] }, 0.01);
}

export function bauble(shape: ShapeBuilder, [x, y, z]: Triple, radius: number, color: number): void {
  shape.ball(radius, color, { at: [x, y, z], glow: 0.18 }, 11, 7);
  for (const lift of [-0.3, 0.3]) shape.ring(radius * 0.96, radius * 0.07, TONES.gold, { at: [x, y + radius * lift, z], turn: [Math.PI / 2, 0, 0] }, 12, 3);
  shape.cylinder(radius * 0.2, radius * 0.24, radius * 0.24, 8, TONES.gold, { at: [x, y + radius * 1.06, z] });
  shape.ring(radius * 0.14, radius * 0.045, TONES.gold, { at: [x, y + radius * 1.3, z] }, 6, 3);
}

export function domedCorner(shape: ShapeBuilder): void {
  const height = GROUND + FLOORS * FLOOR;
  const front = DEPTH / 2;
  for (const side of [-1, 1]) {
    const x = side * 1.9;
    shape.box([2.6, height, DEPTH], TONES.paleGranite, { at: [x, height / 2, 0], glow: 0.14 }, 0.04);
    shape.box([2.8, 0.16, DEPTH + 0.3], TONES.trim, { at: [x, height, 0] }, 0.03);
    shape.roof([DEPTH, 0.7, 2.5], TONES.slate, { at: [x, height + 0.06, 0], turn: [0, Math.PI / 2, 0] });
    shopFront(shape, x + side * 0.1, front, 2.1);
    for (let floor = 0; floor < FLOORS; floor++) {
      const y = GROUND + (floor + 0.5) * FLOOR;
      for (const at of [-0.55, 0.65]) sash(shape, x + at, y, front, 0.5, 0.84, false);
      shape.box([2.3, 0.08, 0.26], TONES.trim, { at: [x, y - 0.52, front + 0.12] }, 0.02);
    }
  }
  shape.cylinder(1.05, 1.05, height + 0.5, 8, TONES.trim, { at: [0, (height + 0.5) / 2, 0.55], turn: [0, Math.PI / 8, 0], glow: 0.14 });
  for (let floor = 0; floor < FLOORS; floor++) sash(shape, 0, GROUND + (floor + 0.5) * FLOOR, 1.52, 0.54, 0.84, false);
  shape.panel(0.62, 1.1, MATERIALS.door, { at: [0, 0.6, 1.56] });
  shape.cylinder(1.2, 1.2, 0.14, 8, MATERIALS.lime, { at: [0, height + 0.5, 0.55], turn: [0, Math.PI / 8, 0] });
  shape.dome(1.1, TONES.slate, { at: [0, height + 0.5, 0.55], scale: [1, 1.05, 1] }, 10, 4);
  shape.cylinder(0.24, 0.28, 0.36, 8, MATERIALS.lamp, { at: [0, height + 1.72, 0.55], glow: 0.6 });
  shape.cone(0.3, 0.4, 8, TONES.slate, { at: [0, height + 2.06, 0.55] });
  for (const side of [-1, 1]) fairyLights(shape, [side * 0.9, height - 0.2, 1.5], [side * 3.2, height - 0.2, 1.3], { count: 8, size: 0.22, sag: 0.35, colours: BULBS });
  bauble(shape, [2.9, 0.95, 2.3], 0.85, TONES.bauble);
}

export function lightTree(shape: ShapeBuilder): void {
  const [height, reach] = [4.6, 1.5];
  shape.cylinder(0.5, 0.62, 0.5, 8, TONES.trim, { at: [0, 0.25, 0] });
  shape.cone(reach, height, 10, 0x2f6f55, { at: [0, 0.5 + height / 2, 0], glow: 0.16 });
  const bulbs = 36;
  for (let bulb = 0; bulb < bulbs; bulb++) {
    const share = bulb / bulbs;
    const turn = share * Math.PI * 2 * 7;
    const radius = reach * (1 - share) + 0.06;
    shape.cone(0.13, 0.22, 3, BULBS[bulb % BULBS.length], { at: [Math.cos(turn) * radius, 0.62 + share * height, Math.sin(turn) * radius], glow: 0.9 });
  }
  for (let point = 0; point < 5; point++) {
    const turn = (point / 5) * Math.PI * 2;
    shape.cone(0.16, 0.56, 4, MATERIALS.lamp, { at: [Math.sin(turn) * 0.26, height + 0.85 + Math.cos(turn) * 0.26, 0], turn: [0, 0, -turn], scale: [1, 1, 0.5], glow: 0.9 });
  }
}

export function lightArch(shape: ShapeBuilder): void {
  const [half, rise] = [1.9, 3.6];
  for (const side of [-1, 1]) {
    shape.cylinder(0.14, 0.22, rise, 6, MATERIALS.ironwork, { at: [side * half, rise / 2, 0] });
    shape.box([0.6, 0.3, 0.6], TONES.trim, { at: [side * half, 0.15, 0] }, 0.04);
  }
  const at = (share: number, radius: number): Triple => [-Math.cos(share * Math.PI) * radius, rise + Math.sin(share * Math.PI) * radius * 0.62, 0];
  for (let cut = 0; cut < 8; cut++) shape.rod(at(cut / 8, half), at((cut + 1) / 8, half), 0.07, 3, MATERIALS.ironwork);
  for (const [radius, bulbs] of [[half, 11], [half * 0.66, 7]]) for (let bulb = 0; bulb < bulbs; bulb++) shape.ball(0.13, BULBS[bulb % BULBS.length], { at: at((bulb + 0.5) / bulbs, radius), glow: 0.9 }, 4, 2);
  bauble(shape, [0, rise - 0.1, 0], 0.46, 0x2f7fb0);
}

export function cityBus(shape: ShapeBuilder): void {
  const [green, cream] = [0x2f8f6a, 0xf7ecd2];
  for (const [x, long] of [[-1.75, 3.1], [1.75, 3.1]]) {
    shape.box([long, 0.72, 1.7], green, { at: [x, 0.78, 0] }, 0.1);
    shape.box([long, 0.84, 1.66], cream, { at: [x, 1.52, 0], glow: 0.12 }, 0.08);
    shape.box([long - 0.1, 0.14, 1.6], green, { at: [x, 2, 0] }, 0.05);
    shape.box([1.2, 0.18, 1], cream, { at: [x, 2.14, 0] }, 0.05);
    for (const side of [-1, 1]) for (let pane = 0; pane < 3; pane++) shape.panel(0.74, 0.56, MATERIALS.lamp, { at: [x - 0.94 + pane * 0.92, 1.52, side * 0.845], turn: [0, side > 0 ? 0 : Math.PI, 0], glow: 0.35 });
    for (const side of [-1, 1]) wheel(shape, x + (x < 0 ? -0.6 : 0.6), side * 0.7, 0.38, 0.22, MATERIALS.steel);
  }
  for (let fold = 0; fold < 4; fold++) shape.box([0.07, 1.36, 1.5], fold % 2 ? 0x4b4468 : 0x3c3554, { at: [-0.16 + fold * 0.11, 1.24, 0] }, 0.02);
  shape.panel(1.3, 0.66, MATERIALS.glass, { at: [3.32, 1.56, 0], turn: [0, Math.PI / 2, 0], glow: 0.3 });
  for (const side of [-1, 1]) shape.ball(0.15, MATERIALS.lamp, { at: [3.3, 0.78, side * 0.55], glow: 0.6 }, 7, 5);
}
