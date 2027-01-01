import { type BufferGeometry } from 'three';
import { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';
import { WALL } from '../../../maze/wallLayout';

export const FRONTS = [0x8a3f5c, 0x9a4a5e, 0x7d3a62];
export const TILES = [0x74324a, 0x6a2f4d];
export const PILLAR = 0x7d3a55;
const CHIMNEY = 0x9d5b6d;
const FRAME = 0xf3e6d4;

function pane(shape: ShapeBuilder, x: number, y: number, width: number, height: number, color: number, side: number, out: number, glow = 0): void {
  shape.panel(width, height, color, { at: [x, y, side * (WALL.thickness * 0.46 + out)], turn: [0, side > 0 ? 0 : Math.PI, 0], glow });
}

function window(shape: ShapeBuilder, x: number, y: number, width: number, height: number, side: number): void {
  pane(shape, x, y, width, height, FRAME, side, 0.01);
  for (const half of [-1, 1]) pane(shape, x + half * width * 0.21, y, width * 0.32, height * 0.74, MATERIALS.darkGlass, side, 0.02, 0.12);
}

function house(shape: ShapeBuilder, x: number, width: number, height: number, tone: number, kind: 'gallery' | 'door' | 'pots'): void {
  const depth = WALL.thickness;
  const eaves = height * 0.74;
  shape.box([width, eaves, depth * 0.92], FRONTS[tone % FRONTS.length], { at: [x, eaves / 2, 0] }, 0.03);
  shape.roof([depth + 0.12, height - eaves, width + 0.02], TILES[tone % TILES.length], { at: [x, eaves, 0], turn: [0, Math.PI / 2, 0] });
  shape.rod([x - width / 2, height, 0], [x + width / 2, height, 0], 0.05, 4, 0x8d4a5c);
  for (const side of [-1, 1]) {
    if (kind === 'gallery') {
      for (let index = 0; index < 3; index++) window(shape, x + (index - 1) * width * 0.3, eaves * 0.64, width * 0.26, 0.38, side);
      continue;
    }
    window(shape, x + width * 0.22, eaves * 0.6, width * 0.32, 0.36, side);
    if (kind === 'door') pane(shape, x - width * 0.22, 0.31, width * 0.26, 0.62, MATERIALS.doorOfPorto, side, 0.02);
    else {
      window(shape, x - width * 0.22, eaves * 0.6, width * 0.32, 0.36, side);
      for (const at of [-0.22, 0.22]) {
        shape.ball(0.09, 0xf08aa0, { at: [x + width * at, eaves * 0.44, side * depth * 0.56], scale: [1.5, 0.8, 0.8] }, 4, 2);
      }
    }
  }
}

export function prazaRun(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const { height, length } = WALL;
  if (variant === 0) {
    house(shape, -length * 0.26, length * 0.48, height * 1.02, 0, 'gallery');
    house(shape, length * 0.24, length * 0.52, height * 0.92, 1, 'door');
    shape.box([0.18, 0.3, 0.18], CHIMNEY, { at: [-length * 0.38, height * 1.02, 0] }, 0.03);
  } else if (variant === 1) {
    house(shape, 0, length, height * 0.96, 2, 'pots');
  } else {
    house(shape, -length * 0.24, length * 0.52, height * 0.9, 1, 'pots');
    house(shape, length * 0.26, length * 0.48, height * 1.02, 2, 'gallery');
    shape.box([0.18, 0.3, 0.18], CHIMNEY, { at: [length * 0.4, height * 1.02, 0] }, 0.03);
  }
  return shape.build({ floor: 0.6, reach: height });
}

export function prazaPost(): BufferGeometry {
  const shape = new ShapeBuilder();
  const { height, thickness } = WALL;
  shape.box([thickness * 1.06, height * 0.8, thickness * 1.06], PILLAR, { at: [0, height * 0.4, 0] }, 0.08);
  shape.box([thickness * 1.2, 0.1, thickness * 1.2], 0x9a5468, { at: [0, height * 0.82, 0] }, 0.04);
  shape.cone(thickness * 0.72, height * 0.24, 4, TILES[0], { at: [0, height * 0.98, 0], turn: [0, Math.PI / 4, 0] });
  return shape.build({ floor: 0.6, reach: height });
}
