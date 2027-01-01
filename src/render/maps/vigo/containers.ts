import { PaintedShape } from '../../core/PaintedShape';
import type { ShapeBuilder } from '../../core/ShapeBuilder';
import { plinth } from '../../kit/facade';
import { type Corner, crate } from '../../kit/solids';
import type { HouseModel } from '../../maze/TownView';
import { CONTAINERS } from './tones';

type Size = HouseModel['size'];

interface Corrugated {
  ribs: number;
  beams: number;
  glow?: number;
}

const scaled = (color: number, share: number): number => [16, 8, 0].reduce((mixed, shift) => mixed | (Math.round(((color >> shift) & 255) * share) << shift), 0);

export function container(shape: ShapeBuilder, [width, height, depth]: Corner, color: number, [x, y, z]: Corner, { ribs, beams, glow = 0.14 }: Corrugated): void {
  crate(shape, [width, height, depth], color, [x, y + height / 2, z], glow);
  const dark = scaled(color, 0.66);
  for (let rib = 0; rib < ribs; rib++) shape.panel((width / ribs) * 0.36, height * 0.78, dark, { at: [x + ((rib + 0.5) / ribs - 0.5) * width, y + height * 0.5, z + depth / 2 + 0.012], glow });
  for (let beam = 0; beam < beams; beam++) shape.panel((width / beams) * 0.5, depth * 0.84, scaled(color, 0.82), { at: [x + ((beam + 0.5) / beams - 0.5) * width, y + height + 0.01, z], turn: [-Math.PI / 2, 0, 0], glow });
}

const LANE = 1.24;
const LOW = 1.28;
const TIER = 1.1;

const stackOf = (lanes: readonly [number, number, number], split: number, first: number) => (size: Size): PaintedShape => {
  const shape = new PaintedShape();
  plinth(shape, size.width, size.depth);
  let next = first;
  lanes.forEach((tiers, lane) => {
    const z = size.depth / 2 - LANE * (lane + 0.5) - 0.02;
    const tall = lane === 2 ? LOW : TIER;
    for (let tier = 0; tier < tiers; tier++) {
      const isTop = tier === tiers - 1;
      const parts = isTop && lane === split ? 2 : 1;
      for (let part = 0; part < parts; part++) {
        const isCoat = lane === 0 && tier === 0;
        const width = size.width / parts - 0.06;
        const at: Corner = [((part + 0.5) / parts - 0.5) * size.width, tier * tall, z];
        const isSeen = tier >= (lanes[lane - 1] ?? 0);
        container(isCoat ? shape.coat : shape.fixed, [width, tall - 0.04, LANE - 0.06], isCoat ? 0xffffff : CONTAINERS[next++ % CONTAINERS.length], at, { ribs: isSeen ? 6 / parts : 0, beams: isTop ? 4 / parts : 0, glow: isCoat ? 0.3 : 0.14 });
      }
    }
  });
  return shape;
};

export const stacks = [stackOf([2, 3, 1], 1, 0), stackOf([1, 3, 1], 2, 2), stackOf([2, 1, 1], 0, 3)];

export function distantStack(size: Size): PaintedShape {
  const shape = new PaintedShape();
  const tiers = [[TIER * 2, 0xffffff], [TIER * 2.6, 0xc8c8d0], [LOW, 0xe0e0e6]] as const;
  tiers.forEach(([height, color], lane) => crate(shape.coat, [size.width - 0.06, height, LANE - 0.06], color, [0, height / 2, size.depth / 2 - LANE * (lane + 0.5) - 0.02], 0.3));
  return shape;
}
