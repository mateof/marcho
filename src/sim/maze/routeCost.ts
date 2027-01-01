import { HAZARD_VARIANTS, type HazardVariantId, penaltyOf } from '../hazards';
import { CHASER_COSTS, MAZE, PENALTY, PLAYER } from '../tuning';
import type { ChaserKind, Difficulty, Hazard } from '../types';
import { type CheapestPaths, cheapestInGrid } from './cheapest';
import { centreCell, type Grid, isJunction, neighbour, type Side } from './grid';

const CORNERS_CUT = 0.88;
export const STRAIGHT_TICKS_PER_CELL = MAZE.cell / PLAYER.speed;
export const TICKS_PER_CELL = STRAIGHT_TICKS_PER_CELL * CORNERS_CUT;

export interface Surroundings {
  toKnot: number;
  toCentre: number;
}

export function crossingCost(
  variant: HazardVariantId,
  difficulty: Difficulty,
  skill: Difficulty,
  { toKnot, toCentre }: Surroundings,
): number {
  const { delay, fails } = HAZARD_VARIANTS[variant].costs[skill];
  const penalty = penaltyOf(variant, difficulty);
  if (penalty.type === 'stun') return delay + fails * penalty.ticks;
  if (penalty.type !== 'reel') return delay;
  if (penalty.to === 'knot') return delay + fails * (PENALTY.knotTicks + toKnot * TICKS_PER_CELL);
  return delay + fails * (PENALTY.centreTicks + toCentre * TICKS_PER_CELL);
}

function stepsToJunction(grid: Grid, from: number, side: Side): number {
  let cell = neighbour(grid.size, from, side);
  let cameFrom = from;
  let steps = 1;
  while (!isJunction(grid, cell)) {
    const next = [0, 1, 2, 3]
      .filter((candidate) => (grid.open[cell] >> candidate) & 1)
      .map((candidate) => neighbour(grid.size, cell, candidate as Side))
      .find((candidate) => candidate !== cameFrom);
    if (next === undefined) return steps;
    cameFrom = cell;
    cell = next;
    steps += 1;
  }
  return steps;
}

export function surroundingsOf(grid: Grid, cell: number, axis: 'x' | 'z', toCentre: number): Surroundings {
  const [ahead, behind]: Side[] = axis === 'x' ? [0, 2] : [1, 3];
  return { toKnot: (stepsToJunction(grid, cell, ahead) + stepsToJunction(grid, cell, behind)) / 2, toCentre };
}

export interface CostlyMaze {
  grid: Grid;
  difficulty: Difficulty;
  hazards: readonly Hazard[];
  surroundings: readonly Surroundings[];
  chaser: ChaserKind;
  zone: readonly number[];
  zoneSteps: number;
  ridden?: ReadonlyMap<number, number>;
}

export function cheapestRoutes(maze: CostlyMaze, skill: Difficulty): CheapestPaths {
  const { grid, difficulty, hazards, surroundings, chaser, zone, zoneSteps, ridden } = maze;
  const extra = new Float64Array(grid.size * grid.size);
  for (const cell of zone) extra[cell] = CHASER_COSTS[chaser][skill] / zoneSteps;
  hazards.forEach(({ cell, variant }, index) => {
    extra[cell] += crossingCost(variant, difficulty, skill, surroundings[index]);
  });
  return cheapestInGrid(grid, centreCell(grid.size), (cell) => (ridden?.get(cell) ?? TICKS_PER_CELL) + extra[cell]);
}
