import { type BufferGeometry } from 'three';
import { ShapeBuilder } from '../../../core/ShapeBuilder';
import { WALL } from '../../../maze/wallLayout';

export const CRATES = [0x2f6f8f, 0x276180, 0x357a9b];
const SLAT = 0x1f526e;
export const ICE = 0x9cc4d6;
export const WATER = 0x1b4259;
export const PILE = 0x2a5f7c;

function crate(shape: ShapeBuilder, x: number, y: number, width: number, height: number, tone: number, filling: 'ice' | 'fish' | 'lid'): void {
  const depth = WALL.thickness;
  const flat = -Math.PI / 2;
  shape.box([width - 0.03, height, depth], CRATES[tone % CRATES.length], { at: [x, y + height / 2, 0] }, 0.05);
  for (const side of [-1, 1]) {
    for (const up of [0.3, 0.64]) {
      shape.panel(width * 0.76, height * 0.13, SLAT, { at: [x, y + height * up, side * (depth / 2 + 0.01)], turn: [0, side > 0 ? 0 : Math.PI, 0] });
    }
  }
  const top = y + height + 0.01;
  if (filling === 'lid') {
    for (const across of [-0.14, 0.14]) shape.panel(width * 0.8, 0.09, SLAT, { at: [x, top, across], turn: [flat, 0, 0] });
    return;
  }
  shape.panel(width * 0.8, depth * 0.66, filling === 'ice' ? ICE : WATER, { at: [x, top, 0], turn: [flat, 0, 0] });
  if (filling === 'fish') {
    for (const across of [-0.2, 0.16]) {
      shape.ball(0.1, 0xb8c6d8, { at: [x + across * width, top + 0.03, 0], turn: [0, 0.3, 0], scale: [0.7, 0.6, 1.9] }, 5, 3);
    }
    return;
  }
  for (let index = 0; index < 2; index++) {
    shape.box([0.15, 0.12, 0.15], 0xc4dde8, { at: [x + (index - 0.5) * width * 0.4, top + 0.03, (index % 2) * 0.16 - 0.08], turn: [0.4, index, 0.3] }, 0.02);
  }
}

export function peiraoRun(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const { height, length } = WALL;
  const low = height * 0.5;
  const third = length / 3;
  if (variant === 0) {
    crate(shape, 0, 0, length, low, 0, 'lid');
    crate(shape, -length / 4, low, length / 2, low, 2, 'fish');
    crate(shape, length / 4, low, length / 2, low, 0, 'ice');
  } else if (variant === 1) {
    crate(shape, 0, 0, length, low, 1, 'lid');
    crate(shape, -third, low, third, low, 0, 'ice');
    crate(shape, third / 2, low, third * 2, low, 2, 'lid');
    shape.ring(0.2, 0.06, 0xd9b36a, { at: [third / 2, height + 0.06, 0], turn: [Math.PI / 2, 0, 0] }, 7, 3);
  } else {
    crate(shape, -third / 2, 0, third * 2, low, 2, 'lid');
    crate(shape, third, 0, third, low, 0, 'lid');
    crate(shape, 0, low, length, low, 1, 'lid');
    for (const [x, color] of [[-0.55, 0xe8773f], [-0.1, 0xe9d9a8]]) shape.ball(0.19, color, { at: [x, height + 0.12, 0] }, 7, 4);
  }
  return shape.build({ floor: 0.55, reach: height });
}

export function peiraoPost(): BufferGeometry {
  const shape = new ShapeBuilder();
  const { height, thickness } = WALL;
  shape.cylinder(thickness * 0.52, thickness * 0.56, height, 6, PILE, { at: [0, height / 2, 0] });
  shape.cylinder(thickness * 0.57, thickness * 0.57, 0.12, 6, 0xb9985a, { at: [0, height * 0.74, 0] });
  return shape.build({ floor: 0.55, reach: height });
}
