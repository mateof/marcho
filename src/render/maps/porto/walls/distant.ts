import { type BufferGeometry } from 'three';
import { ShapeBuilder } from '../../../core/ShapeBuilder';
import { WALL } from '../../../maze/wallLayout';
import type { WallShapes } from '../../index';
import { MOSS, STONES } from './corredoira';
import { CRATES, ICE, PILE, WATER } from './peirao';
import { ROCKS } from './praia';
import { FRONTS, PILLAR, TILES } from './praza';

const { height, length, thickness } = WALL;
const THIRDS = [-1, 0, 1] as const;

function post(color: number, floor: number): BufferGeometry {
  return new ShapeBuilder().box([thickness * 1.05, height, thickness * 1.05], color, { at: [0, height / 2, 0] }, 0.12).build({ floor, reach: height });
}

function stones(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const colours = [STONES[0], STONES[3], STONES[4]];
  THIRDS.forEach((at, index) =>
    shape.box([length / 3, height, thickness * 0.96], colours[(index + variant) % 3], { at: [(at * length) / 3, height / 2, 0] }, 0.14),
  );
  shape.panel(length * 0.24, thickness * 0.5, MOSS[1], { at: [(variant - 1) * 0.8, height + 0.01, 0], turn: [-Math.PI / 2, 0, 0] });
  return shape.build({ floor: 0.55, reach: height });
}

function rocks(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const colours = [ROCKS[0], ROCKS[1], ROCKS[3]];
  shape.box([length + 0.1, height * 0.6, thickness * 0.94], ROCKS[2], { at: [0, height * 0.3, 0] }, 0.14);
  THIRDS.forEach((at, index) =>
    shape.dome(1, colours[(index + variant) % 3], { at: [at * 0.86, height * 0.34, 0], turn: [0, index + variant, 0], scale: [0.54, height * 0.68, thickness * 0.62] }, 5, 2),
  );
  return shape.build({ floor: 0.6, reach: height });
}

function crates(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  for (const side of [-1, 1]) {
    const at = (side * length) / 4;
    shape.box([length / 2 - 0.03, height, thickness], CRATES[(variant + side + 1) % 3], { at: [at, height / 2, 0] }, 0.05);
    if (variant === 0) shape.panel(length * 0.4, thickness * 0.66, side > 0 ? ICE : WATER, { at: [at, height + 0.01, 0], turn: [-Math.PI / 2, 0, 0] });
  }
  return shape.build({ floor: 0.55, reach: height });
}

function houses(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const eaves = height * 0.74;
  const count = variant === 1 ? 1 : 2;
  for (let index = 0; index < count; index++) {
    const width = length / count;
    const x = (index - (count - 1) / 2) * width;
    shape.box([width, eaves, thickness * 0.92], FRONTS[(index + variant) % 3], { at: [x, eaves / 2, 0] }, 0.03);
    shape.roof([thickness + 0.12, height - eaves, width], TILES[index % 2], { at: [x, eaves, 0], turn: [0, Math.PI / 2, 0] });
    shape.panel(width * 0.7, 0.3, 0xb39db0, { at: [x, eaves * 0.62, thickness * 0.47] });
  }
  return shape.build({ floor: 0.6, reach: height });
}

export const distant = {
  corredoira: { run: stones, post: () => post(STONES[1], 0.55) },
  praia: { run: rocks, post: () => post(ROCKS[1], 0.6) },
  peirao: { run: crates, post: () => post(PILE, 0.55) },
  praza: { run: houses, post: () => post(PILLAR, 0.6) },
} satisfies Record<string, WallShapes>;
