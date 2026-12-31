import { HAZARD_VARIANTS, type HazardVariantId, mechanicOf, sideCellsOf, VARIANT_IDS } from '../hazards';
import { nextRandom, type RandomSource } from '../random';
import { CHASER_COSTS, MAZE } from '../tuning';
import { DIFFICULTIES, type Difficulty, type Hazard, type RouteKind, type Territory } from '../types';
import { distancesFrom, pathTo } from './distances';
import { hazardSteps, type Route, shuffled } from './exits';
import { centreCell, corridorAxis, type Grid } from './grid';
import { cheapestRoutes, type CostlyMaze, crossingCost, surroundingsOf, TICKS_PER_CELL } from './routeCost';

export const MOST_SPREAD = 0.1;
const WANTED_SPREAD = 0.02;
const AIM: Record<RouteKind, number> = { short: 0.97, middle: 1, long: 0.99 };
const CLEAR_WIN = 0.03;
const MOST_DETOURS = 6;
const OVERSHOOT = 1.15;
const CARE = 0.75;
const SAFE_GAP = MAZE.cell / 2;

export const FEWEST_HAZARDS: Record<RouteKind, number> = { short: 4, middle: 3, long: 2 };

export type RouteCosts = Record<Difficulty, number>;

export interface PlacedHazards {
  hazards: Hazard[];
  costs: RouteCosts[];
}

export function spreadOf(costs: readonly number[]): number {
  return Math.max(...costs) / Math.min(...costs) - 1;
}

function winsBy(routes: readonly Route[], costs: readonly number[], kind: RouteKind): number {
  const own = costs[routes.findIndex((route) => route.kind === kind)];
  return Math.min(...costs.filter((_, index) => routes[index].kind !== kind)) / own - 1;
}

function isFair(routes: readonly Route[], costs: readonly RouteCosts[]): boolean {
  return (
    spreadOf(costs.map(({ normal }) => normal)) <= MOST_SPREAD &&
    winsBy(routes, costs.map(({ hard }) => hard), 'short') >= CLEAR_WIN &&
    winsBy(routes, costs.map(({ easy }) => easy), 'long') >= CLEAR_WIN
  );
}

export function placeHazards(
  grid: Grid,
  routes: readonly Route[],
  territory: Territory,
  difficulty: Difficulty,
  random: RandomSource,
): PlacedHazards | null {
  const fromCentre = distancesFrom(grid, [centreCell(grid.size)]).steps;
  const zone = new Set(territory.cells);
  const visits = new Map<number, number>();
  for (const { path } of routes) for (const cell of path) visits.set(cell, (visits.get(cell) ?? 0) + 1);
  const brave = routes.find(({ kind }) => kind === 'short')!;
  const maze: CostlyMaze & { hazards: Hazard[]; surroundings: ReturnType<typeof surroundingsOf>[] } = {
    grid,
    difficulty,
    hazards: [],
    surroundings: [],
    zone: territory.cells,
    zoneSteps: brave.path.filter((cell) => zone.has(cell)).length,
  };
  const isTaken = (cell: number): boolean =>
    zone.has(cell) || (visits.get(cell) ?? 0) > 1 || maze.hazards.some((hazard) => hazard.cell === cell);
  const countOn = ({ path }: Route): number => maze.hazards.filter(({ cell }) => path.includes(cell)).length;

  const add = (route: Route, path: readonly number[], budget: number): boolean => {
    const already = maze.hazards.flatMap(({ cell, variant }) => {
      const step = path.indexOf(cell);
      return step >= 0 ? [{ step, variant }] : [];
    });
    const fits = (step: number, variant: HazardVariantId): boolean => {
      const axis = corridorAxis(grid, path[step]);
      for (let away = 1; away <= sideCellsOf(variant); away++) {
        if (corridorAxis(grid, path[step - away]) !== axis || corridorAxis(grid, path[step + away]) !== axis) return false;
      }
      return already.every((other) => {
        const cells = Math.abs(other.step - step);
        const isRepeated = cells === 2 && HAZARD_VARIANTS[other.variant].mechanic === HAZARD_VARIANTS[variant].mechanic;
        const gap = cells * MAZE.cell - mechanicOf(other.variant).reach - mechanicOf(variant).reach;
        return cells >= 2 && !isRepeated && gap >= SAFE_GAP;
      });
    };
    const suited = VARIANT_IDS.filter(
      (id) => HAZARD_VARIANTS[id].difficulties.includes(difficulty) && HAZARD_VARIANTS[id].routes.includes(route.kind),
    );
    const steps = hazardSteps(grid, path).filter((step) => !isTaken(path[step]));
    for (const step of shuffled(steps, random)) {
      const cell = path[step];
      const axis = corridorAxis(grid, cell)!;
      const surroundings = surroundingsOf(grid, cell, axis, fromCentre[cell]);
      const costFor = (id: HazardVariantId, skill: Difficulty): number =>
        crossingCost(id, difficulty, skill, surroundings);
      const suits = (id: HazardVariantId): number => {
        const [easy, normal, hard] = DIFFICULTIES.map((skill) => costFor(id, skill));
        if (route.kind === 'short') return easy - hard;
        return route.kind === 'long' ? normal - easy : easy - normal - (normal - hard);
      };
      const [first, second = first] = shuffled(suited, random).filter(
        (id) => fits(step, id) && costFor(id, 'normal') <= budget,
      );
      if (!first) continue;
      const variant = nextRandom(random) < CARE && suits(second) > suits(first) ? second : first;
      const offset = Math.floor(nextRandom(random) * HAZARD_VARIANTS[variant].period);
      maze.hazards.push({ cell, axis, variant, offset });
      maze.surroundings.push(surroundings);
      return true;
    }
    return false;
  };

  for (const route of routes) {
    for (let i = 0; i < FEWEST_HAZARDS[route.kind]; i++) if (!add(route, route.path, Infinity)) return null;
  }
  const directCosts = (): number[] =>
    routes.map(({ path }) =>
      maze.hazards.reduce(
        (sum, { cell, variant }, index) =>
          path.includes(cell) ? sum + crossingCost(variant, difficulty, 'normal', maze.surroundings[index]) : sum,
        (path.length - 1) * TICKS_PER_CELL + (path === brave.path ? CHASER_COSTS.normal : 0),
      ),
    );
  const evenOut = (costs: readonly number[], pathOf: (route: Route) => readonly number[]): boolean => {
    const aimed = costs.map((cost, index) => cost / AIM[routes[index].kind]);
    const lowest = Math.min(...aimed);
    const missing = Math.max(...aimed) - lowest;
    if (missing <= lowest * WANTED_SPREAD) return false;
    const route = routes[aimed.indexOf(lowest)];
    return add(route, pathOf(route), missing * OVERSHOOT);
  };
  while (evenOut(directCosts(), ({ path }) => path));
  for (let detour = 0; detour < MOST_DETOURS; detour++) {
    const search = cheapestRoutes(maze, 'normal');
    const costs = routes.map(({ path }) => search.cost[path[path.length - 1]]);
    if (!evenOut(costs, ({ path }) => pathTo(search, path[path.length - 1]))) break;
  }
  const searches = DIFFICULTIES.map((skill) => cheapestRoutes(maze, skill).cost);
  const costs = routes.map(({ path }): RouteCosts => {
    const [easy, normal, hard] = searches.map((cost) => Math.round(cost[path[path.length - 1]]));
    return { easy, normal, hard };
  });
  const long = routes.find(({ kind }) => kind === 'long')!;
  return isFair(routes, costs) && countOn(brave) > countOn(long) ? { hazards: maze.hazards, costs } : null;
}
