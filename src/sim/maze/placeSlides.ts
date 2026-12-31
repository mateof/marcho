import { nextRandom, type RandomSource } from '../random';
import { SLIDE, SLIDES, type Bump, type Slide, type SlideKind } from '../slides';
import { DIFFICULTIES, type Difficulty, type Drop } from '../types';
import { isSolid } from './blocks';
import { distancesFrom, stepsTo } from './distances';
import { type Route, shuffled } from './exits';
import { centreCell, columnOf, type Grid, isOpen, isPlaza, neighbour, opposite, rowOf, SIDES } from './grid';
import { cheapestRoutes, type CostlyMaze, STRAIGHT_TICKS_PER_CELL } from './routeCost';

export const FEWEST_SOLID_CELLS = 2;
export const MOST_SOLID_CELLS = 5;
export const CELLS_SAVED_BY_A_SLIDE = 3;
export const CELLS_BETWEEN_SLIDES = 6;
export const CHEAPEST_BY_SLIDE = 0.99;
const WORTH_OF_A_CELL = 4;
const FIRST_ROW = 1.9;
const ROW_EVERY: Record<SlideKind, number> = { park: 0.95, water: 1.3 };
const LANES = [-1, 0, 1] as const;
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

function pathsThroughBlocks(grid: Grid, routes: readonly Route[], busy: ReadonlySet<number>, dangers: ReadonlySet<number>): number[][] {
  const { size } = grid;
  const toExit = stepsTo(grid, routes.map(({ path }) => path[path.length - 1]));
  const isFree = (cell: number): boolean => cell >= 0 && !isSolid(grid, cell) && !isPlaza(size, cell) && !busy.has(cell);
  const isCleanFoot = (cell: number): boolean =>
    SIDES.every((side) => !isOpen(grid, cell, side) || !dangers.has(neighbour(size, cell, side)));
  return Array.from(grid.open, (_, from) => from).filter(isFree).flatMap((from) =>
    SIDES.filter((side) => !isOpen(grid, from, opposite(side))).flatMap((side) => {
      const path = [from];
      let cell = neighbour(size, from, side);
      while (cell >= 0 && isSolid(grid, cell) && path.length <= MOST_SOLID_CELLS) {
        path.push(cell);
        cell = neighbour(size, cell, side);
      }
      if (path.length <= FEWEST_SOLID_CELLS || !isFree(cell) || !isCleanFoot(cell)) return [];
      return toExit[from] - toExit[cell] - path.length >= CELLS_SAVED_BY_A_SLIDE ? [[...path, cell]] : [];
    }),
  );
}

function strewBumps(path: readonly number[], kind: SlideKind, difficulty: Difficulty, random: RandomSource): Bump[] {
  const bumps: Bump[] = [];
  let free: readonly number[] = LANES;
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

export function placeSlides(
  grid: Grid,
  routes: readonly Route[],
  count: number,
  difficulty: Difficulty,
  { busy, dangers }: { busy: ReadonlySet<number>; dangers: ReadonlySet<number> },
  maze: CostlyMaze,
  random: RandomSource,
): Slide[] | null {
  const { size } = grid;
  const ends = routes.map(({ path }) => path[path.length - 1]);
  const usual = costsWithSlides(maze, [], ends);
  const kinds: readonly SlideKind[] = nextRandom(random) < 0.5 ? ['park', 'water'] : ['water', 'park'];
  const fromRoutes = distancesFrom(grid, routes.flatMap(({ path }) => path)).steps;
  const worth = (path: readonly number[]): number => path.length * WORTH_OF_A_CELL - fromRoutes[path[0]];
  const paths = shuffled(pathsThroughBlocks(grid, routes, busy, dangers), random).sort((a, b) => worth(b) - worth(a));
  const slides: Slide[] = [];
  for (const path of paths) {
    if (slides.length === count) break;
    if (slides.some((other) => path.some((cell) => other.path.some((taken) => cellsApart(size, cell, taken) < CELLS_BETWEEN_SLIDES)))) continue;
    const kind = kinds[slides.length % 2];
    const slide: Slide = { kind, path, bumps: strewBumps(path, kind, difficulty, random) };
    const together = [...slides, slide];
    const open = openSlides(maze.grid, together);
    const fromCentre = distancesFrom(open, [centreCell(size)]).steps;
    if (routes.some(({ path: route }, index) => fromCentre[ends[index]] < route.length - 1)) continue;
    if (costsWithSlides({ ...maze, grid: open }, together, ends).some((cost, index) => cost < usual[index] * CHEAPEST_BY_SLIDE)) continue;
    slides.push(slide);
  }
  return slides.length === count ? slides : null;
}
