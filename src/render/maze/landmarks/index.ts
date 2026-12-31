import type { BufferGeometry } from 'three';
import { SIDES, STEP_X, STEP_Z } from '../../../sim/maze/grid';
import { centreX, centreZ } from '../../../sim/space';
import { MAZE } from '../../../sim/tuning';
import type { Level } from '../../../sim/types';
import { ShapeBuilder } from '../../core/ShapeBuilder';
import { SEA_LEVEL } from '../coast';
import { type Quarter, quarterOnSide } from '../quarters';
import { cow, haystack, horreo, oak } from './corredoira';
import { farewell } from './farewell';
import { bollards, crane, lighthouse, nets } from './peirao';
import { boulder, dorna, parasol } from './praia';
import { bunting, bus, chapel, townHouse } from './praza';

interface Item {
  width: number;
  out: number;
  build(shape: ShapeBuilder, x: number, z: number): void;
}

const tree = (size: number): Item => ({ width: 3.4, out: 5.4, build: (shape, x, z) => oak(shape, x, z, size) });
const house = (color: number, height: number): Item => ({ width: 2.9, out: 5.8, build: (shape, x, z) => townHouse(shape, x, z, color, height) });
const shade = (color: number): Item => ({ width: 4.4, out: 5.2, build: (shape, x, z) => parasol(shape, x - 0.8, z, color) });
const rocks = (size: number): Item => ({ width: 4, out: 6.4, build: (shape, x, z) => boulder(shape, x, z, size) });
const beached = (turn: number, color: number): Item => ({ width: 4.8, out: 5.8, build: (shape, x, z) => dorna(shape, x, 0, z, turn, color) });
const hoist = (side: number): Item => ({ width: 6.4, out: 5, build: (shape, x, z) => crane(shape, x - side * 1.4, z, side) });

const LAND: Record<Quarter, readonly Item[]> = {
  corredoira: [
    tree(1.15),
    { width: 5.6, out: 5.4, build: horreo },
    { width: 3.6, out: 5, build: (shape, x, z) => cow(shape, x, z, 1) },
    tree(1.25),
    { width: 3, out: 5.6, build: haystack },
    { width: 3.6, out: 5.6, build: (shape, x, z) => cow(shape, x, z, -1) },
    tree(0.95),
  ],
  praia: [shade(0xff6b3d), rocks(1.35), beached(0.35, 0x2f8f9a), shade(0x3f7fd0), rocks(1), shade(0xe0467a), beached(-0.5, 0xe07b39)],
  peirao: [
    { width: 4, out: 6, build: lighthouse },
    hoist(1),
    { width: 3.8, out: 5, build: nets },
    { width: 6.2, out: 7.6, build: bollards },
    hoist(-1),
    { width: 3.8, out: 6, build: nets },
  ],
  praza: [
    { width: 5.4, out: 5.2, build: bus },
    house(0xf0a58f, 3.4),
    house(0x8fc0c9, 4.4),
    { width: 3.6, out: 6, build: chapel },
    house(0xf3d27a, 3.4),
    { width: 6, out: 4.6, build: (shape, x, z) => bunting(shape, x, z, 5.4, 3) },
    house(0xb9a5dd, 4.4),
  ],
};

const BOATS = [0xe0463f, 0x3f7fd0, 0xf0b53a, 0x2f9c86];
const EXIT_ROOM = 4.6;
const GAP = 1.2;
const STRETCH = 18;

export function landmarkRow(widths: readonly number[], half: number, gate: number): { index: number; along: number }[] {
  const row: { index: number; along: number }[] = [];
  let from = -half + 1;
  for (let index = 0; from + widths[index % widths.length] < half + 1; index++) {
    const room = widths[index % widths.length];
    if (from + room > gate - EXIT_ROOM && from < gate + EXIT_ROOM) from = gate + EXIT_ROOM;
    if (from + room > half + 1) break;
    row.push({ index: index % widths.length, along: from + room / 2 });
    from += room + GAP;
  }
  return row;
}

export function buildLandmarks({ size, seed, exits }: Level): BufferGeometry[] {
  const half = (size * MAZE.cell) / 2;
  return SIDES.flatMap((side) => {
    const stretches = new Map<number, ShapeBuilder>();
    const shapeAt = (along: number): ShapeBuilder => {
      const stretch = Math.floor((along + half) / STRETCH);
      const shape = stretches.get(stretch) ?? new ShapeBuilder();
      stretches.set(stretch, shape);
      return shape;
    };
    const isEastWest = STEP_X[side] !== 0;
    const at = (along: number, out: number): readonly [x: number, z: number] =>
      isEastWest ? [STEP_X[side] * (half + out), along] : [along, STEP_Z[side] * (half + out)];
    const exit = exits.find((candidate) => candidate.side === side);
    const gate = exit ? (isEastWest ? centreZ(size, exit.cell) : centreX(size, exit.cell)) : Infinity;
    if (exit) farewell(shapeAt(gate), (across, out) => at(gate + across, out), isEastWest);
    const items = LAND[quarterOnSide(seed, side)];
    const widths = items.map(({ width }) => (isEastWest ? 4.6 : width));
    for (const { index, along } of landmarkRow(widths, half, gate)) items[index].build(shapeAt(along), ...at(along, items[index].out));
    [-0.62, -0.2, 0.28, 0.7].forEach((share, index) => {
      const [x, z] = at(share * half, 17 + ((index * 7) % 4) * 3.4);
      dorna(shapeAt(share * half), x, SEA_LEVEL - 0.15, z, index * 1.3 + side, BOATS[(index + side) % BOATS.length], index % 2 === 0);
    });
    return [...stretches.values()].map((shape) => shape.build());
  });
}
