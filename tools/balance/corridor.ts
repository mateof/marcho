import { centreCell, EAST, type Grid, isPlaza, link, SIDES, neighbour } from '../../src/sim/maze/grid';
import { kindOf } from '../../src/sim/cast';
import type { HazardVariantId } from '../../src/sim/hazards';
import type { Difficulty, Hazard, Level } from '../../src/sim/types';

const SIZE = 21;
const HAZARD_STEPS = 5;
export const KNOT_STEPS = HAZARD_STEPS - 1;

export function corridorWith(variant: HazardVariantId | null, offset: number, difficulty: Difficulty): Level {
  const grid: Grid = { size: SIZE, open: new Uint8Array(SIZE * SIZE) };
  for (let cell = 0; cell < grid.open.length; cell++) {
    if (!isPlaza(SIZE, cell)) continue;
    for (const side of SIDES) if (isPlaza(SIZE, neighbour(SIZE, cell, side))) link(grid, cell, side);
  }
  const path = [centreCell(SIZE)];
  while (neighbour(SIZE, path[path.length - 1], EAST) >= 0) {
    const cell = path[path.length - 1];
    path.push(isPlaza(SIZE, neighbour(SIZE, cell, EAST)) ? neighbour(SIZE, cell, EAST) : link(grid, cell, EAST));
  }
  const cell = path[HAZARD_STEPS];
  const hazards: Hazard[] = variant ? [{ cell, axis: 'x', variant, offset, kind: kindOf(variant), look: 0, track: [] }] : [];
  const passages = grid.open.slice();
  const last = path[path.length - 1];
  passages[last] |= 1 << EAST;
  return {
    map: 'porto',
    version: 0,
    seed: 0,
    attempt: 0,
    difficulty,
    size: SIZE,
    open: grid.open,
    passages,
    heights: new Int8Array(SIZE * SIZE),
    drops: [],
    streams: [],
    slides: [],
    turbos: [],
    exits: [
      {
        side: EAST,
        cell: last,
        kind: 'short',
        knots: 3,
        path,
        hazards: hazards.map((_, index) => index),
        costs: { easy: 0, normal: 0, hard: 0 },
      },
    ],
    hazards,
    hazardsNear: Array.from(grid.open, (_, near) => (variant && Math.abs(near - cell) <= 1 ? [0] : [])),
    territory: { den: 0, cells: [0] },
    weapons: [],
    lookouts: [],
    round: 0,
    cast: [],
    chaser: 'xabaril',
    helpers: [],
    advice: [],
  };
}
