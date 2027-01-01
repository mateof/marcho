import { castFor, chaserOf, helperOf, wholeRound } from '../cast';
import { sideCellsOf } from '../hazards';
import { rulesOf } from '../maps';
import { nextRandom, type RandomSource } from '../random';
import { RULES } from '../tuning';
import type { Difficulty, Exit, Hazard, Level, MapId, RouteKind, Stream, Territory } from '../types';
import { fillDeadEnds } from './blocks';
import { carve } from './carve';
import { cellsUnder, placeConvoys } from './convoys';
import { distancesFrom } from './distances';
import { openRoutes, type Route, shuffled } from './exits';
import { centreCell, type Grid, isJunction, isPlaza, neighbour, type Side, SIDES } from './grid';
import { adviceFor, placeHelpers } from './helpers';
import { openLoops } from './loops';
import { type PlacedHazards, placeHazards } from './placeHazards';
import { openSlides, placeSlides } from './placeSlides';
import { placeStreams } from './placeStreams';
import { placeTurbos } from './placeTurbos';
import { type Ground, raise, withDrops } from './relief';
import { findTerritory, placeWeapons } from './territory';

export const GENERATOR_VERSION = 4;
const MOST_ATTEMPTS = 1024;
const PLACEMENT_TRIES = 8;
export const LOOKOUT_COUNT = 3;
const LOOKOUT_FROM_CENTRE = 6;
export const FLAT_CELLS_AT_AN_EXIT = 3;

const KNOTS: Record<RouteKind, Exit['knots']> = { long: 1, middle: 2, short: 3 };

function placeLookouts(grid: Grid, isTaken: (cell: number) => boolean, random: RandomSource): number[] | null {
  const fromCentre = distancesFrom(grid, [centreCell(grid.size)]).steps;
  const junctions = Array.from(fromCentre, (_, cell) => cell).filter(
    (cell) => isJunction(grid, cell) && !isPlaza(grid.size, cell) && fromCentre[cell] >= LOOKOUT_FROM_CENTRE && !isTaken(cell),
  );
  const chosen: number[] = [];
  for (const cell of shuffled(junctions, random)) {
    const { steps } = distancesFrom(grid, [cell]);
    if (chosen.every((other) => steps[other] >= grid.size / 2)) chosen.push(cell);
    if (chosen.length === LOOKOUT_COUNT) return chosen;
  }
  return null;
}

function exitsOf(routes: readonly Route[], { hazards, costs }: PlacedHazards): Exit[] {
  return routes
    .map(({ side, kind, path }, index): Exit => ({
      side,
      cell: path[path.length - 1],
      kind,
      knots: KNOTS[kind],
      path,
      hazards: hazards.flatMap(({ cell }, hazard) => (path.includes(cell) ? [hazard] : [])),
      costs: costs[index],
    }))
    .sort((a, b) => a.side - b.side);
}

function hazardsNear(grid: Grid, { hazards }: PlacedHazards): number[][] {
  const near = Array.from(grid.open, (): number[] => []);
  hazards.forEach(({ cell, axis, variant }, index) => {
    near[cell].push(index);
    for (const side of SIDES) {
      if ((side % 2 === 0) !== (axis === 'x')) continue;
      let beside = cell;
      for (let step = 0; step < sideCellsOf(variant); step++) {
        beside = neighbour(grid.size, beside, side);
        near[beside].push(index);
      }
    }
  });
  return near;
}

function groundOf(
  grid: Grid,
  routes: readonly Route[],
  territory: Territory,
  hazards: readonly Hazard[],
  convoys: readonly Hazard[],
  streams: readonly Stream[],
  taken: ReadonlySet<number>,
): Ground {
  const lineOf = (cell: number, axis: Hazard['axis']): number[] => {
    const step = axis === 'x' ? 1 : grid.size;
    return [cell - step, cell, cell + step];
  };
  const underHazards = hazards.map((hazard) => cellsUnder(grid, hazard).sort((a, b) => a - b));
  const byStreams = streams.map(({ cell, axis }) => lineOf(cell, axis));
  const doorsteps = routes.map(({ path }) => path.slice(-FLAT_CELLS_AT_AN_EXIT));
  const dangers = new Set([...underHazards, ...byStreams, ...convoys.map(({ track }) => track), territory.cells].flat());
  const plaza = SIDES.flatMap((side) => {
    const door = neighbour(grid.size, centreCell(grid.size), side);
    return [centreCell(grid.size), neighbour(grid.size, door, ((side + 1) % 4) as Side), door];
  });
  const { steps, previous } = distancesFrom(grid, [territory.den]);
  const zone = territory.cells.filter((cell) => steps[cell] > 0).map((cell) => [previous[cell], cell]);
  return {
    flats: [plaza, ...zone, ...doorsteps, ...underHazards, ...byStreams],
    busy: new Set([...taken, ...dangers, ...doorsteps.flat()]),
    dangers,
  };
}

function* tryLevel(difficulty: Difficulty, seed: number, attempt: number, round: number, map: MapId): Generator<void, Level | null> {
  const random = { seed: (Math.imul(seed, 7919) + Math.imul(attempt, 104729)) | 0 };
  nextRandom(random);
  const { size } = RULES[difficulty];
  const rules = rulesOf(map);
  const grid = carve(size, random);
  const routes = openRoutes(grid, rules.longRoute[difficulty], rules.shortSaves[difficulty], random);
  if (!routes) return null;
  yield;
  openLoops(
    grid,
    routes.map(({ path }) => path[path.length - 1]),
    rules.loopShare,
    random,
  );
  if (rules.blocks) fillDeadEnds(grid, routes, rules.blocks);
  const cast = castFor(difficulty, round, map);
  const territory = findTerritory(grid, routes, difficulty, random);
  if (!territory) return null;
  yield;
  let placed: PlacedHazards | null = null;
  for (let tries = 0; tries < PLACEMENT_TRIES && !placed; tries++) {
    placed = yield* placeHazards(grid, routes, territory, difficulty, cast, random);
  }
  if (!placed) return null;
  yield;
  const taken = new Set([...placed.hazards.map(({ cell }) => cell), ...territory.cells]);
  const weapons = placeWeapons(grid, routes, territory, (cell) => taken.has(cell));
  if (!weapons) return null;
  weapons.forEach((cell) => taken.add(cell));
  const helpers = placeHelpers(grid, routes, helperOf(cast), (cell) => taken.has(cell), random);
  if (!helpers) return null;
  helpers.forEach(({ cell }) => taken.add(cell));
  const convoys = placeConvoys(grid, routes, territory, placed.hazards, cast, random);
  if (!convoys) return null;
  yield;
  const lookouts = placeLookouts(grid, (cell) => taken.has(cell), random);
  if (!lookouts) return null;
  lookouts.forEach((cell) => taken.add(cell));
  const dangers = [...placed.hazards, ...convoys].flatMap((hazard) => (hazard.track.length > 0 ? hazard.track : [hazard.cell]));
  const streams = rules.streams
    ? placeStreams(grid, routes, rules.streams, difficulty, (cell) => taken.has(cell), [...dangers, ...territory.cells], random)
    : [];
  if (!streams) return null;
  yield;
  const relief = rules.relief
    ? yield* raise(
        grid,
        routes,
        rules.relief,
        difficulty,
        groundOf(grid, routes, territory, placed.hazards, convoys, streams, taken),
        placed.maze,
        seed,
        random,
      )
    : { heights: new Int8Array(grid.open.length), drops: [] };
  if (!relief) return null;
  yield;
  const edges = relief.drops.flatMap(({ from, to }) => [from, to]);
  const toBrakeFor = [...dangers, ...territory.cells, ...streams.map(({ cell }) => cell), ...edges];
  const turbos = rules.hasTurbos ? placeTurbos(grid, relief.heights, routes, (cell) => taken.has(cell), toBrakeFor, random) : [];
  if (!turbos) return null;
  yield;
  const sharp = new Set([...toBrakeFor, ...placed.hazards.flatMap((hazard) => cellsUnder(grid, hazard))]);
  const underfoot = new Set([...taken, ...sharp, ...turbos.map(({ cell }) => cell), ...routes.flatMap(({ path }) => path.slice(-FLAT_CELLS_AT_AN_EXIT))]);
  const ridden = rules.slides
    ? yield* placeSlides(grid, relief, routes, rules.slides[difficulty], difficulty, { busy: underfoot, dangers: sharp }, placed.maze, random)
    : { slides: [], grid, heights: relief.heights };
  if (!ridden) return null;
  yield;
  const exits = exitsOf(routes, placed);
  const { slides, grid: built, heights } = ridden;
  const oneWay = openSlides(withDrops(built, relief.drops), slides);
  const passages = oneWay.open.slice();
  for (const { cell, side } of exits) passages[cell] |= 1 << side;
  return {
    map,
    version: GENERATOR_VERSION,
    seed,
    attempt,
    difficulty,
    size,
    open: built.open,
    passages,
    heights,
    drops: relief.drops,
    streams,
    slides,
    turbos,
    exits,
    hazards: [...placed.hazards, ...convoys],
    hazardsNear: hazardsNear(built, placed),
    territory,
    weapons,
    lookouts,
    round,
    cast,
    chaser: chaserOf(cast),
    helpers,
    advice: adviceFor(oneWay, helpers, exits, random),
  };
}

export function* levelSteps(difficulty: Difficulty, seed: number, round = 0, map: MapId = 'porto'): Generator<void, Level> {
  for (let attempt = 0; attempt < MOST_ATTEMPTS; attempt++) {
    const level = yield* tryLevel(difficulty, seed, attempt, wholeRound(round), map);
    if (level) return level;
    yield;
  }
  throw new Error(`No ${difficulty} maze for seed ${seed} in ${MOST_ATTEMPTS} attempts`);
}

export function generateLevel(difficulty: Difficulty, seed: number, round = 0, map: MapId = 'porto'): Level {
  const steps = levelSteps(difficulty, seed, round, map);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
