import { type BufferGeometry } from 'three';
import { ShapeBuilder } from '../../core/ShapeBuilder';
import type { Quarter } from '../quarters';
import { WALL } from '../wallLayout';
import type { WallShapes } from './index';

const { height, length, thickness } = WALL;
const THIRDS = [-1, 0, 1] as const;

function post(color: number, floor: number): BufferGeometry {
  return new ShapeBuilder().box([thickness * 1.05, height, thickness * 1.05], color, { at: [0, height / 2, 0] }, 0.12).build({ floor, reach: height });
}

function stones(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const colours = [0x64705a, 0x5c6b5e, 0x6d7460];
  THIRDS.forEach((at, index) =>
    shape.box([length / 3, height, thickness * 0.96], colours[(index + variant) % 3], { at: [(at * length) / 3, height / 2, 0] }, 0.14),
  );
  shape.panel(length * 0.24, thickness * 0.5, 0x6f8b45, { at: [(variant - 1) * 0.8, height + 0.01, 0], turn: [-Math.PI / 2, 0, 0] });
  return shape.build({ floor: 0.55, reach: height });
}

function rocks(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const colours = [0x0e5c6b, 0x12687a, 0x176f78];
  shape.box([length + 0.1, height * 0.6, thickness * 0.94], 0x0b4d5c, { at: [0, height * 0.3, 0] }, 0.14);
  THIRDS.forEach((at, index) =>
    shape.dome(1, colours[(index + variant) % 3], { at: [at * 0.86, height * 0.34, 0], turn: [0, index + variant, 0], scale: [0.54, height * 0.68, thickness * 0.62] }, 5, 2),
  );
  return shape.build({ floor: 0.6, reach: height });
}

function crates(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const colours = [0x2f6f8f, 0x276180, 0x357a9b];
  for (const side of [-1, 1]) {
    const at = (side * length) / 4;
    shape.box([length / 2 - 0.03, height, thickness], colours[(variant + side + 1) % 3], { at: [at, height / 2, 0] }, 0.05);
    if (variant === 0) shape.panel(length * 0.4, thickness * 0.66, side > 0 ? 0x9cc4d6 : 0x1b4259, { at: [at, height + 0.01, 0], turn: [-Math.PI / 2, 0, 0] });
  }
  return shape.build({ floor: 0.55, reach: height });
}

function houses(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const eaves = height * 0.74;
  const fronts = [0x8a3f5c, 0x9a4a5e, 0x7d3a62];
  const count = variant === 1 ? 1 : 2;
  for (let index = 0; index < count; index++) {
    const width = length / count;
    const x = (index - (count - 1) / 2) * width;
    shape.box([width, eaves, thickness * 0.92], fronts[(index + variant) % 3], { at: [x, eaves / 2, 0] }, 0.03);
    shape.roof([thickness + 0.12, height - eaves, width], index % 2 ? 0x6a2f4d : 0x74324a, { at: [x, eaves, 0], turn: [0, Math.PI / 2, 0] });
    shape.panel(width * 0.7, 0.3, 0xb39db0, { at: [x, eaves * 0.62, thickness * 0.47] });
  }
  return shape.build({ floor: 0.6, reach: height });
}

export const DISTANT_SHAPES: Record<Quarter, WallShapes> = {
  corredoira: { run: stones, post: () => post(0x56684a, 0.55) },
  praia: { run: rocks, post: () => post(0x12687a, 0.6) },
  peirao: { run: crates, post: () => post(0x2a5f7c, 0.55) },
  praza: { run: houses, post: () => post(0x7d3a55, 0.6) },
};
