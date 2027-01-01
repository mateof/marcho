import { nextRandom, type RandomSource } from '../random';
import { LANES, SLIDE, SLIDES, type Bump, type Slide, type SlideKind } from '../slides';
import { DIFFICULTIES, type Difficulty, type Drop } from '../types';
import { isSolid } from './blocks';
import { distancesFrom, stepsTo } from './distances';
import { type Route, shuffled } from './exits';
import { centreCell, columnOf, type Grid, isLevel, isOpen, isPlaza, neighbour, opposite, rowOf, SIDES } from './grid';
import { isWorthTaking, type Relief, withDrops } from './relief';
import { cheapestRoutes, type CostlyMaze, STRAIGHT_TICKS_PER_CELL, surroundingsOf } from './routeCost';

export const FEWEST_SOLID_CELLS = 2;
export const MOST_SOLID_CELLS = 5;
export const CELLS_TO_A_MOUTH = 3;
export const CELLS_BETWEEN_SLIDES = 6;
export const CHEAPEST_BY_SLIDE = 0.97;
export const DEAREST_BY_SLIDE = 1.03;
const WORTH_OF_A_ROUTE = 4;
const FIRST_ROW = 1.9;
const ROW_EVERY: Record<SlideKind, number> = { park: 0.95, water: 1.3 };
const TWO_BUMPS: Record<Difficulty, number> = { easy: 0, normal: 0.35, hard: 0.6 };

export function stepsOf({ path }: Pick<Slide, 'path'>): Drop[] {
  return path.slice(1).map((to, step) => ({ from: path[step], to }));
}

export function ticksDown({ kind, path }: Pick<Slide, 'kind' | 'path'>): Map<number, number> {
  const inside = path.slice(1, -1);
  const moving = STRAIGHT_TICKS_PER_CELL / (SLIDES[kind].pace * SLIDE.tuckPace);
  return new Map(inside.map((cell) => [cell, moving + SLIDE.seatTicks / inside.length]));
}

export function costsWithSlides(maze: CostlyMaze, slides: readonly Pick<Slide, 'kind' | 'path'>[], ends: readonly number[]): number[] {
  const ridden = new Map(slides.flatMap((slide) => [...ticksDown(slide)]));
  return DIFFICULTIES.flatMap((skill) => {
    const { cost } = cheapestRoutes({ ...maze, ridden }, skill);
    return ends.map((end) => cost[end]);
  });
}

export function openSlides({ size, open }: Grid, slides: readonly Pick<Slide, 'path'>[]): Grid {
  const passages = open.slice();
  for (const { from, to } of slides.flatMap(stepsOf)) passages[from] |= 1 << SIDES.find((side) => neighbour(size, from, side) === to)!;
  return { size, open: passages };
}

function cellsApart(size: number, a: number, b: number): number {
  return Math.abs(columnOf(size, a) - columnOf(size, b)) + Math.abs(rowOf(size, a) - rowOf(size, b));
}

interface Site {
  path: number[];
  route: number;
  aside: number;
}

export function walledIn({ size, open }: Grid, cells: readonly number[]): Grid {
  const filled = open.slice();
  for (const cell of cells) {
    filled[cell] = 0;
    for (const side of SIDES) {
      const beside = neighbour(size, cell, side);
      if (beside >= 0) filled[beside] &= ~(1 << opposite(side));
    }
  }
  return { size, open: filled };
}

function stepsAround(grid: Grid, from: number): Map<number, number> {
  const steps = new Map([[from, 0]]);
  for (const [cell, away] of steps) {
    if (away === CELLS_TO_A_MOUTH) continue;
    for (const side of SIDES) {
      const beside = neighbour(grid.size, cell, side);
      if (isOpen(grid, cell, side) && !steps.has(beside)) steps.set(beside, away + 1);
    }
  }
  return steps;
}

function stepsLeftFrom(fromMouth: ReadonlyMap<number, number>, toExit: Int32Array, way: ReadonlySet<number>): number {
  return Math.max(...[...fromMouth].map(([cell, away]) => (way.has(cell) ? toExit[cell] - away : -Infinity)));
}

export function routeServed(grid: Grid, ways: readonly (readonly number[])[], [mouth, ...rest]: readonly number[]): number {
  const fromMouth = stepsAround(grid, mouth);
  const foot = rest[rest.length - 1];
  return ways.findIndex((way) => {
    const toExit = distancesFrom(grid, [way[way.length - 1]]).steps;
    return toExit[foot] >= 0 && toExit[foot] < stepsLeftFrom(fromMouth, toExit, new Set(way));
  });
}

function levelledUnder(heights: Int8Array, path: readonly number[]): Int8Array {
  const levelled = heights.slice();
  for (const cell of path.slice(1, -1)) levelled[cell] = heights[path[path.length - 1]];
  return levelled;
}

function fallsGently(size: number, heights: Int8Array, path: readonly number[]): boolean {
  if (heights[path[0]] < heights[path[path.length - 1]]) return false;
  const levelled = levelledUnder(heights, path);
  return path.slice(1, -1).every((cell) =>
    SIDES.every((side) => {
      const beside = neighbour(size, cell, side);
      return beside < 0 || Math.abs(levelled[beside] - levelled[cell]) <= 1;
    }),
  );
}

function sitesOf(grid: Grid, heights: Int8Array, routes: readonly Route[], busy: ReadonlySet<number>, dangers: ReadonlySet<number>): Site[] {
  const { size } = grid;
  const walked = new Set(routes.flatMap(({ path }) => path));
  const distances = routes.map(({ path }) => ({ toExit: distancesFrom(grid, [path[path.length - 1]]).steps, way: new Set(path) }));
  const isBeside = (cell: number, others: ReadonlySet<number>): boolean =>
    SIDES.some((side) => isOpen(grid, cell, side) && others.has(neighbour(size, cell, side)));
  const isStreet = (cell: number): boolean => cell >= 0 && !isSolid(grid, cell) && !isPlaza(size, cell) && !busy.has(cell);
  const canBeBuilt = (cell: number): boolean =>
    cell >= 0 && (isSolid(grid, cell) || (isStreet(cell) && !walked.has(cell) && !isBeside(cell, busy)));
  return Array.from(grid.open, (_, from) => from).filter((cell) => isStreet(cell) && isLevel(grid, heights, cell)).flatMap((from) => {
    const fromMouth = stepsAround(grid, from);
    const passing = distances.map(({ toExit, way }) => stepsLeftFrom(fromMouth, toExit, way));
    if (passing.every((left) => left < 0)) return [];
    const steps = Math.min(...[...fromMouth].map(([cell, away]) => (walked.has(cell) ? away : Infinity)));
    return SIDES.filter((side) => !isOpen(grid, from, opposite(side))).flatMap((side) => {
      const sites: Site[] = [];
      const path = [from];
      let cell = neighbour(size, from, side);
      while (canBeBuilt(cell) && path.length <= MOST_SOLID_CELLS) {
        path.push(cell);
        cell = neighbour(size, cell, side);
        if (path.length <= FEWEST_SOLID_CELLS || !isStreet(cell) || isBeside(cell, dangers) || !isLevel(grid, heights, cell) || !fallsGently(size, heights, [...path, cell])) continue;
        const foot = cell;
        const served = distances.flatMap(({ toExit }, route) => (toExit[foot] < passing[route] ? [route] : []));
        for (const route of served) sites.push({ path: [...path, foot], route, aside: steps - served.length * WORTH_OF_A_ROUTE });
      }
      return sites;
    });
  });
}

function keepsEverybodyFree(before: Grid, after: Grid, zone: readonly number[]): boolean {
  return [[], zone, ...zone.map((cell) => [cell])].every((barred) => {
    const [was, is] = [before, after].map((grid) => distancesFrom(grid, [centreCell(grid.size)], (cell) => !barred.includes(cell)).steps);
    return was.every((steps, cell) => steps < 0 || is[cell] >= 0 || isSolid(after, cell));
  });
}

function strewBumps(path: readonly number[], kind: SlideKind, difficulty: Difficulty, random: RandomSource): Bump[] {
  const bumps: Bump[] = [];
  let free = LANES;
  for (let along = FIRST_ROW; along <= path.length - 2 + 0.1; along += ROW_EVERY[kind]) {
    const count = nextRandom(random) < TWO_BUMPS[difficulty] ? 2 : 1;
    const taken = shuffled(LANES, random).slice(0, count);
    const open = LANES.filter((lane) => !taken.includes(lane));
    const reachable = open.filter((lane) => free.some((before) => Math.abs(before - lane) <= 1));
    if (reachable.length === 0) taken.pop();
    free = LANES.filter((lane) => !taken.includes(lane));
    bumps.push(...taken.map((lane) => ({ along, lane })));
  }
  return bumps;
}

export interface PlacedSlides {
  slides: Slide[];
  grid: Grid;
  heights: Int8Array;
}

export function* placeSlides(
  grid: Grid,
  { drops, heights }: Relief,
  routes: readonly Route[],
  count: number,
  difficulty: Difficulty,
  { busy, dangers }: { busy: ReadonlySet<number>; dangers: ReadonlySet<number> },
  maze: CostlyMaze,
  random: RandomSource,
): Generator<void, PlacedSlides | null> {
  const { size } = grid;
  const ways = routes.map(({ path }) => path);
  const ends = ways.map((path) => path[path.length - 1]);
  const usual = costsWithSlides({ ...maze, grid: withDrops(grid, drops) }, [], ends);
  const fromCentre = distancesFrom(grid, [centreCell(size)]).steps;
  const costsAlike = (built: Grid, slides: readonly Slide[]): boolean => {
    const surroundings = maze.hazards.map(({ cell, axis }) => surroundingsOf(built, cell, axis, fromCentre[cell]));
    const open = openSlides(withDrops(built, drops), slides);
    return costsWithSlides({ ...maze, grid: open, surroundings }, slides, ends).every(
      (cost, index) => cost >= usual[index] * CHEAPEST_BY_SLIDE && cost <= usual[index] * DEAREST_BY_SLIDE,
    );
  };
  const kinds: readonly SlideKind[] = nextRandom(random) < 0.5 ? ['park', 'water'] : ['water', 'park'];
  const waiting = shuffled(routes.map((_, route) => route), random);
  const sites = shuffled(sitesOf(grid, heights, routes, busy, dangers), random).sort((a, b) => waiting.indexOf(a.route) - waiting.indexOf(b.route) || a.aside - b.aside);
  const slides: Slide[] = [];
  const served = new Set<number>();
  let built = grid;
  let ground = heights;
  const tryAt = function* ({ path, route }: Site): Generator<void, void> {
    if (slides.some((other) => path.some((cell) => other.path.some((taken) => cellsApart(size, cell, taken) < CELLS_BETWEEN_SLIDES)))) return;
    const filled = walledIn(built, path.slice(1, -1));
    if (routeServed(filled, [ways[route]], path) < 0 || !keepsEverybodyFree(built, filled, maze.zone)) return;
    yield;
    const toExit = stepsTo(filled, ends);
    if (!drops.every((drop) => isWorthTaking(toExit, drop))) return;
    const kind = kinds[slides.length % 2];
    const slide: Slide = { kind, path, bumps: strewBumps(path, kind, difficulty, random) };
    if (!costsAlike(filled, [...slides, slide])) return;
    slides.push(slide);
    served.add(route);
    built = filled;
    ground = levelledUnder(ground, path);
  };
  for (const isForAnother of [true, false]) {
    for (const site of sites) {
      if (slides.length === count) return { slides, grid: built, heights: ground };
      if (isForAnother && served.has(site.route)) continue;
      yield* tryAt(site);
      yield;
    }
  }
  return slides.length === count ? { slides, grid: built, heights: ground } : null;
}
