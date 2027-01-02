import { nextRandom, type RandomSource } from '../random';
import type { Difficulty, RouteKind } from '../types';
import { type Distances, distancesFrom, pathTo } from './distances';
import {
  centreCell,
  corridorAxis,
  EAST,
  type Grid,
  isOpen,
  isPlaza,
  link,
  neighbour,
  NORTH,
  type Side,
  sideBetween,
  SIDES,
  SOUTH,
  unlink,
} from './grid';
import { canOpen } from './loops';

export interface Route {
  side: Side;
  kind: RouteKind;
  path: number[];
}

export type Range = readonly [fewest: number, most: number];

export const LONG_ROUTE_CELLS: Record<Difficulty, Range> = { easy: [54, 70], normal: [68, 88], hard: [84, 108] };
export const CELLS_SAVED: Record<Exclude<RouteKind, 'long'>, Range> = { middle: [1, 4], short: [9, 15] };
export const FEWEST_OWN = 0.5;

const ORDER: readonly RouteKind[] = ['long', 'middle', 'middle', 'short'];
const MOST_SWAPS = 16;
const PERMUTATIONS: readonly (readonly number[])[] = SIDES.flatMap((a) =>
  SIDES.flatMap((b) => SIDES.flatMap((c) => SIDES.map((d) => [a, b, c, d]))),
).filter((order) => new Set(order).size === order.length);
const FEWEST_SLOTS: Record<RouteKind, number> = { short: 6, middle: 4, long: 3 };
const CORNER_MARGIN = 2;
const FIRST_HAZARD_STEP = 5;

export function shuffled<T>(values: readonly T[], random: RandomSource): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(random) * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function edgeCell(size: number, side: Side, along: number): number {
  if (side === EAST) return along * size + size - 1;
  if (side === SOUTH) return (size - 1) * size + along;
  return side === NORTH ? along : along * size;
}

function edgeCells(size: number, side: Side): number[] {
  return Array.from({ length: size - CORNER_MARGIN * 2 }, (_, index) => edgeCell(size, side, index + CORNER_MARGIN));
}

export function hazardSteps(grid: Grid, path: readonly number[]): number[] {
  const steps: number[] = [];
  for (let step = FIRST_HAZARD_STEP; step < path.length - 1; step++) {
    const axis = corridorAxis(grid, path[step]);
    if (axis === null) continue;
    if (corridorAxis(grid, path[step - 1]) === axis && corridorAxis(grid, path[step + 1]) === axis) steps.push(step);
  }
  return steps;
}

function roomOn(grid: Grid, path: readonly number[]): number {
  let count = 0;
  let last = -Infinity;
  for (const step of hazardSteps(grid, path)) {
    if (step < last + 2) continue;
    count += 1;
    last = step;
  }
  return count;
}

function branchesOf(grid: Grid, { previous }: Distances): Int8Array {
  const branches = new Int8Array(grid.open.length).fill(-1);
  const branchOf = (cell: number): number => {
    if (isPlaza(grid.size, cell)) return -1;
    if (branches[cell] >= 0) return branches[cell];
    const from = previous[cell];
    branches[cell] = isPlaza(grid.size, from) ? sideBetween(grid.size, from, cell) : branchOf(from);
    return branches[cell];
  };
  for (let cell = 0; cell < branches.length; cell++) branchOf(cell);
  return branches;
}

interface Lane {
  side: Side;
  cells: number[];
}

function assignBranches(grid: Grid, branches: Int8Array, random: RandomSource): Lane[] | null {
  for (const order of shuffled(PERMUTATIONS, random)) {
    const lanes = SIDES.map((side) => ({
      side,
      cells: edgeCells(grid.size, side).filter((cell) => branches[cell] === order[side]),
    }));
    if (lanes.every(({ cells }) => cells.length > 0)) return lanes;
  }
  return null;
}

function meetingSteps({ previous }: Distances, path: readonly number[]): Int32Array {
  const meetings = new Int32Array(previous.length).fill(-1);
  path.forEach((cell, step) => (meetings[cell] = step));
  const meetingOf = (cell: number): number => {
    if (meetings[cell] < 0) meetings[cell] = meetingOf(previous[cell]);
    return meetings[cell];
  };
  for (let cell = 0; cell < meetings.length; cell++) meetingOf(cell);
  return meetings;
}

interface Swap {
  cell: number;
  side: Side;
  leaves: number;
  joins: number;
  steps: number;
}

function swapsFor(grid: Grid, distances: Distances, branches: Int8Array, path: readonly number[]): Swap[] {
  const { steps } = distances;
  const branch = branches[path[path.length - 1]];
  const meetings = meetingSteps(distances, path);
  const swaps: Swap[] = [];
  for (let cell = 0; cell < branches.length; cell++) {
    if (branches[cell] !== branch) continue;
    for (const side of SIDES) {
      const next = neighbour(grid.size, cell, side);
      if (next < 0 || branches[next] !== branch || meetings[cell] >= meetings[next]) continue;
      if (isOpen(grid, cell, side) || !canOpen(grid, cell, side)) continue;
      const joins = meetings[next];
      const total = steps[cell] + 1 + steps[next] - joins + (path.length - 1 - joins);
      swaps.push({ cell, side, leaves: meetings[cell], joins, steps: total });
    }
  }
  return swaps;
}

function missBy(steps: number, [fewest, most]: Range): number {
  return Math.max(fewest - steps, steps - most, 0);
}

function stretchTo(
  grid: Grid,
  branches: Int8Array,
  exit: number,
  range: Range,
  slots: number,
  random: RandomSource,
): number[] | null {
  for (let turn = 0; turn < MOST_SWAPS; turn++) {
    const distances = distancesFrom(grid, [centreCell(grid.size)]);
    const path = pathTo(distances, exit);
    if (missBy(path.length - 1, range) === 0 && roomOn(grid, path) >= slots) return path;
    const swaps = shuffled(swapsFor(grid, distances, branches, path), random);
    if (swaps.length === 0) return null;
    const swap = swaps.reduce((best, other) => (missBy(other.steps, range) < missBy(best.steps, range) ? other : best));
    link(grid, swap.cell, swap.side);
    const cut = swap.leaves + Math.floor(nextRandom(random) * (swap.joins - swap.leaves));
    unlink(grid, path[cut], sideBetween(grid.size, path[cut], path[cut + 1]));
  }
  return null;
}

export function openRoutes(grid: Grid, longRoute: Range, shortSaves: Range, random: RandomSource): Route[] | null {
  const branches = branchesOf(grid, distancesFrom(grid, [centreCell(grid.size)]));
  const lanes = assignBranches(grid, branches, random);
  if (!lanes) return null;
  let range = longRoute;
  const routes: Route[] = [];
  for (const [index, { side, cells }] of shuffled(lanes, random).entries()) {
    const kind = ORDER[index];
    if (kind !== 'long') {
      const longest = routes[0].path.length - 1;
      const [fewest, most] = kind === 'short' ? shortSaves : CELLS_SAVED[kind];
      range = [longest - most, longest - fewest];
    }
    const exit = cells[Math.floor(nextRandom(random) * cells.length)];
    const path = stretchTo(grid, branches, exit, range, FEWEST_SLOTS[kind], random);
    if (!path) return null;
    routes.push({ side, kind, path });
  }
  return routes;
}
