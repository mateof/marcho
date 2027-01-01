import { nextRandom, type RandomSource } from '../random';
import { RELIEF } from '../tuning';
import { DIFFICULTIES, type Difficulty, type Drop } from '../types';
import { isSolid } from './blocks';
import { distancesFrom, stepsTo } from './distances';
import { type Route, shuffled } from './exits';
import { centreCell, columnOf, type Grid, isOpen, isPlaza, neighbour, rowOf, sideBetween, SIDES } from './grid';
import { canOpen } from './loops';
import { cheapestRoutes, type CostlyMaze } from './routeCost';
import type { ReliefRules } from './rules';
import { zoneOfCell } from './zones';

export const CELLS_SAVED_BY_A_DROP = 6;
export const CELLS_BETWEEN_DROPS = 5;
const CHEAPEST_EXIT = 0.99;

export interface Ground {
  flats: readonly (readonly number[])[];
  busy: ReadonlySet<number>;
  dangers: ReadonlySet<number>;
}

export interface Relief {
  heights: Int8Array;
  drops: Drop[];
}

export function withDrops({ size, open }: Grid, drops: readonly Drop[]): Grid {
  const passages = open.slice();
  for (const { from, to } of drops) passages[from] |= 1 << sideBetween(size, from, to);
  return { size, open: passages };
}

function cellsApart(size: number, a: number, b: number): number {
  return Math.abs(columnOf(size, a) - columnOf(size, b)) + Math.abs(rowOf(size, a) - rowOf(size, b));
}

function hillsOver({ size, open }: Grid, { hills, top, zone }: ReliefRules, seed: number, random: RandomSource): Int8Array {
  const heights = new Int8Array(open.length);
  const summits = Array.from(open, (_, cell) => cell).filter((cell) => zone === undefined || zoneOfCell({ size, seed }, cell) === zone);
  for (let hill = 0; hill < hills; hill++) {
    const summit = summits[Math.floor(nextRandom(random) * summits.length)];
    const height = top - Math.floor((nextRandom(random) * top) / 2);
    for (let cell = 0; cell < heights.length; cell++) {
      heights[cell] = Math.max(heights[cell], height - cellsApart(size, summit, cell));
    }
  }
  return heights;
}

export function settle(
  size: number,
  wanted: Int8Array,
  flats: readonly (readonly number[])[],
  drops: readonly Drop[],
): Int8Array | null {
  const heights = wanted.slice();
  const limits: { to: number; atMost: number }[][] = Array.from(heights, (_, cell) =>
    SIDES.flatMap((side) => {
      const to = neighbour(size, cell, side);
      const isDrop = drops.some((drop) => (drop.from === cell && drop.to === to) || (drop.to === cell && drop.from === to));
      return to < 0 || isDrop ? [] : [{ to, atMost: 1 }];
    }),
  );
  for (const flat of flats) {
    for (let index = 1; index < flat.length; index++) {
      limits[flat[index - 1]].push({ to: flat[index], atMost: 0 });
      limits[flat[index]].push({ to: flat[index - 1], atMost: 0 });
    }
  }
  for (const { from, to } of drops) {
    limits[from].push({ to, atMost: -RELIEF.dropLevels });
    limits[to].push({ to: from, atMost: RELIEF.dropLevels });
  }
  const deepest = -RELIEF.dropLevels * (drops.length + 1);
  const queue = Array.from(heights, (_, cell) => cell);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const { to, atMost } of limits[cell]) {
      if (heights[to] <= heights[cell] + atMost) continue;
      heights[to] = heights[cell] + atMost;
      if (heights[to] < deepest) return null;
      queue.push(to);
    }
  }
  const plaza = heights[centreCell(size)];
  return heights.map((height) => height - plaza);
}

export function isWorthTaking(toExit: Int32Array, { from, to }: Drop): boolean {
  return toExit[from] - toExit[to] - 1 >= CELLS_SAVED_BY_A_DROP;
}

function dropsWorthTaking(grid: Grid, routes: readonly Route[], { busy, dangers }: Ground, random: RandomSource): Drop[] {
  const walked = new Set(routes.flatMap(({ path }) => path));
  const toExit = stepsTo(grid, routes.map(({ path }) => path[path.length - 1]));
  const isClean = (cell: number): boolean =>
    [cell, ...SIDES.filter((side) => isOpen(grid, cell, side)).map((side) => neighbour(grid.size, cell, side))].every(
      (near) => !dangers.has(near),
    );
  const drops: Drop[] = [];
  for (let from = 0; from < grid.open.length; from++) {
    if (isSolid(grid, from) || isPlaza(grid.size, from) || busy.has(from)) continue;
    for (const side of SIDES) {
      const to = neighbour(grid.size, from, side);
      if (to < 0 || isSolid(grid, to) || busy.has(to) || isOpen(grid, from, side) || !canOpen(grid, from, side)) continue;
      if (isWorthTaking(toExit, { from, to }) && isClean(to)) drops.push({ from, to });
    }
  }
  return shuffled(drops, random).sort((a, b) => Number(walked.has(b.from)) - Number(walked.has(a.from)));
}

export function* raise(
  grid: Grid,
  routes: readonly Route[],
  rules: ReliefRules,
  difficulty: Difficulty,
  ground: Ground,
  maze: CostlyMaze,
  seed: number,
  random: RandomSource,
): Generator<void, Relief | null> {
  const wanted = hillsOver(grid, rules, seed, random);
  const ends = routes.map(({ path }) => path[path.length - 1]);
  const costsOver = (drops: readonly Drop[]): number[] => {
    const open = withDrops(grid, drops);
    return DIFFICULTIES.flatMap((skill) => {
      const { cost } = cheapestRoutes({ ...maze, grid: open }, skill);
      return ends.map((end) => cost[end]);
    });
  };
  yield;
  const usual = costsOver([]);
  yield;
  let drops: Drop[] = [];
  let heights = settle(grid.size, wanted, ground.flats, drops);
  if (!heights) return null;
  for (const drop of dropsWorthTaking(grid, routes, ground, random)) {
    if (drops.length === rules.drops[difficulty]) break;
    if (drops.some(({ from }) => cellsApart(grid.size, from, drop.from) < CELLS_BETWEEN_DROPS)) continue;
    yield;
    const together = [...drops, drop];
    const fromCentre = distancesFrom(withDrops(grid, together), [centreCell(grid.size)]).steps;
    if (routes.some(({ path }, index) => fromCentre[ends[index]] < path.length - 1)) continue;
    const settled = settle(grid.size, wanted, ground.flats, together);
    if (!settled || costsOver(together).some((cost, index) => cost < usual[index] * CHEAPEST_EXIT)) continue;
    drops = together;
    heights = settled;
  }
  return drops.length === rules.drops[difficulty] ? { heights, drops } : null;
}
