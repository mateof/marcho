import type { ShapeBuilder } from '../../core/ShapeBuilder';
import { placing, slabPath } from '../../kit/farewell';
import { haystack } from '../../kit/landmarks/farm';
import { rowingBoat } from '../../kit/landmarks/shore';
import { oldCoach } from '../../kit/landmarks/vehicles';
import { MATERIALS } from '../../kit/materials';
import { crate } from '../../kit/solids';
import { SEA_LEVEL } from '../../maze/coast';
import type { Spot } from '../index';
import { bastion, boulder, engravedSlab, hut, inOne } from './stonework';
import { TONES } from './tones';

const RED = 0xe0463f;
const OX = 0xc98a4a;
const PATHS = [[0x9a929f, 0xcdc6cc], [0xa89a86, 0xdccfb4], [0xb89a6c, 0xe8d3a4], [0x8fa3a8, 0xcfd9d8]] as const;

function smokingHut(shape: ShapeBuilder, x: number, y: number, radius: number, top: number, roof: number): void {
  hut(inOne(shape), [x, y, 0], radius, radius * 0.9, top, 12, 0xa39a90, roof);
  for (const puff of [0, 1, 2, 3]) shape.ball(0.17 + puff * 0.05, MATERIALS.lime, { at: [x + puff * puff * 0.09, y + top + 0.1 + puff * 0.45, 0], glow: 0.3 }, 6, 3);
}

export function greatHut(shape: ShapeBuilder): void {
  shape.dome(3.2, 0xa9c060, { at: [0, -0.35, 0], scale: [1.1, 0.4, 0.86] }, 14, 3);
  smokingHut(shape, 0, 0.8, 1.9, 4.3, TONES.slab);
}

export function village(shape: ShapeBuilder): void {
  for (const [x, radius, top] of [[-2.4, 1.15, 3], [0.1, 1.4, 3.7], [2.5, 1.05, 2.8]]) smokingHut(shape, x, 0, radius, top, TONES.thatch);
}

export function watchtower(shape: ShapeBuilder, x = 0, height = 2.6): void {
  bastion(inOne(shape), [x, 0, 0], 1.35, height, 0x8f8794, TONES.darkSlab);
  for (let stone = 0; stone < 12; stone++) {
    const turn = ((stone % 4) - 1.5) * 0.6;
    shape.panel(0.6, height / 4, stone % 3 ? 0xa9a0a8 : TONES.paleStone, { at: [x + Math.sin(turn) * 1.35, (Math.floor(stone / 4) + 0.6) * height * 0.3, Math.cos(turn) * 1.35], turn: [0, turn, 0] });
  }
}

export function fortGate(shape: ShapeBuilder): void {
  for (const x of [-2.3, 2.3]) watchtower(shape, x, 3.1);
  crate(shape, [2.7, 0.8, 1.3], TONES.dryStone, [0, 2.8, 0]);
  for (let slab = 0; slab < 5; slab++) crate(shape, [0.44, 0.5 + (slab % 2) * 0.16, 0.16], TONES.darkSlab, [(slab - 2) * 0.5, 3.4, 0.4]);
  shape.panel(2, 2.4, TONES.hollow, { at: [0, 1.2, -0.3] });
  for (let plank = 0; plank < 7; plank++) crate(shape, [1.5, 0.1, 0.34], plank % 2 ? MATERIALS.plank : MATERIALS.bench, [0, 0.5 - plank * 0.06, 0.7 + plank * 0.37]);
  crate(shape, [6.6, 0.06, 0.9], 0x5f8f9c, [0, 0.03, 1.9]);
}

export function standingSlabs(shape: ShapeBuilder): void {
  for (let slab = 0; slab < 9; slab++) shape.box([0.36, 0.8 + ((slab * 5) % 4) * 0.22, 0.2], slab % 2 ? TONES.darkSlab : TONES.dryStone, { at: [(slab / 8 - 0.5) * 3.6, 0.5, (slab % 3) * 0.55 - 0.5], turn: [0.1, slab * 0.7, 0.06 - (slab % 2) * 0.14] });
}

export function greatRock(shape: ShapeBuilder): void {
  boulder(shape, [-0.3, 1.4, -1.9], [3, 2.5, 1.6], TONES.rock, 0.4);
  engravedSlab(inOne(shape), [0, 1.75, 0.3], 4.2, TONES.rock, [[-0.12, 0.18, 0.24], [-0.3, -0.23, 0.15], [0.27, -0.12, 0.19], [0.29, 0.28, 0.12], [0, -0.26, 0.1]]);
  for (const [x, z, size] of [[-2.9, 0.9, 0.9], [2.9, 0.7, 1], [2.2, 1.9, 0.5]]) boulder(shape, [x, size * 0.4, z], [size, size * 0.8, size], TONES.wetRock, x);
}

export function shoreRocks(shape: ShapeBuilder): void {
  for (const [x, z, size] of [[-1.1, 0, 1], [0.5, -0.3, 1.3], [1.7, 0.4, 0.7]]) {
    boulder(shape, [x, size * 0.45, z], [size, size, size * 0.9], x > 0 && x < 1 ? TONES.wetRock : TONES.rock, x * 2);
    boulder(shape, [x - size * 0.7, size * 0.16, z + size * 0.6], [size * 0.4, size * 0.3, size * 0.36], TONES.paleStone, x);
  }
}

export function digSite(shape: ShapeBuilder): void {
  crate(shape, [3.4, 0.06, 2], 0xa8815a, [0, 0.03, 0]);
  for (const x of [-1.7, 0, 1.7]) {
    crate(shape, [0.1, 0.5, 0.1], RED, [x, 0.25, 1]);
    crate(shape, [0.1, 2.3, 0.1], MATERIALS.lime, [x, 1.15, -1.4]);
  }
  shape.cylinder(0.2, 0.34, 0.5, 9, MATERIALS.clay, { at: [-0.85, 0.22, 0.1], turn: [0.5, 0, 0.7] });
  crate(shape, [4.2, 0.07, 1.3], MATERIALS.lime, [0, 2.3, -1]);
}

function paraglider(shape: ShapeBuilder): void {
  for (let cell = 0; cell < 9; cell++) {
    const turn = cell / 4 - 1;
    const [x, y] = [Math.sin(turn) * 2.9, 1.9 + Math.cos(turn) * 2.9];
    shape.box([0.76, 0.2, 1.5 - Math.abs(turn) * 0.5], [RED, MATERIALS.brass, MATERIALS.lime][cell % 3], { at: [x, y, 0], turn: [0.12, 0, -turn], glow: 0.15 });
    shape.rod([x, y, 0], [Math.sign(turn) * 0.24, 1.3, 0], 0.025, 3, MATERIALS.cord);
  }
  shape.box([0.9, 1, 0.8], 0x3f7fd0, { at: [0, 0.85, 0] }, 0.2);
}

function oxCart(shape: ShapeBuilder): void {
  crate(shape, [5.4, 0.16, 0.2], MATERIALS.wood, [0.7, 0.9, 0]);
  crate(shape, [2.9, 0.16, 1.5], MATERIALS.plank, [-0.7, 0.9, 0]);
  shape.dome(1, MATERIALS.straw, { at: [-0.8, 0.95, 0], scale: [1.3, 0.95, 0.68] }, 9, 3);
  for (const side of [-1, 1]) {
    shape.cylinder(0.66, 0.66, 0.14, 14, MATERIALS.wood, { at: [-0.8, 0.66, side * 0.86], turn: [Math.PI / 2, 0, 0] });
    const z = side * 0.55;
    shape.box([1.7, 0.84, 0.72], OX, { at: [2.5, 1, z] }, 0.2);
    shape.box([0.8, 0.58, 0.54], OX, { at: [3.7, 1.34, z] }, 0.14);
    for (const way of [-1, 1]) {
      crate(shape, [0.24, 0.7, 0.5], OX, [2.5 + way * 0.6, 0.35, z]);
      shape.cone(0.08, 0.5, 5, MATERIALS.lime, { at: [3.6, 1.8, z + way * 0.3], turn: [way * 0.5, 0, 0] });
    }
  }
}

export function farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean, zone: number): void {
  const put = placing(shape, spot);
  const spin = isEastWest ? 0.2 : 0.12;
  slabPath(put, isEastWest, zone === 3 ? 8 : 6, PATHS[zone]);
  if (zone === 0) put(-4.2, 7.2, paraglider, 0, isEastWest ? -Math.PI / 2 : 0);
  else if (zone === 1) put(-5.4, 6.8, oxCart, 0, spin);
  else if (zone === 2) put(-4.1, 6.8, oldCoach, 0, spin);
  else put(-2.6, 13.2, (boat) => rowingBoat(boat, TONES.hide), SEA_LEVEL + 0.1, spin);
  put(4, 6.8, [(part: ShapeBuilder) => haystack(part, 0, 0), standingSlabs, digSite, shoreRocks][zone]);
}
