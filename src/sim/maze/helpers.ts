import { nextRandom, type RandomSource } from '../random';
import { ADVICE } from '../tuning';
import type { Advice, Exit, Helper, HelperKind } from '../types';
import { distancesFrom } from './distances';
import { type Route, shuffled } from './exits';
import { centreCell, type Grid, isPlaza, neighbour, openSides, type Side } from './grid';

const EARLIEST = 0.2;
const LATEST = 0.8;
const LONGEST_POCKET = 5;

export function placeHelpers(
  grid: Grid,
  routes: readonly Route[],
  kind: HelperKind,
  isTaken: (cell: number) => boolean,
  random: RandomSource,
): Helper[] | null {
  const gentle = [
    routes.find((route) => route.kind === 'long')!,
    shuffled(
      routes.filter((route) => route.kind === 'middle'),
      random,
    )[0],
  ];
  const helpers: Helper[] = [];
  for (const { path } of gentle) {
    const corners = path
      .slice(Math.ceil(path.length * EARLIEST), Math.floor(path.length * LATEST))
      .filter((cell) => openSides(grid, cell).length > 2 && !isPlaza(grid.size, cell) && !isTaken(cell));
    if (corners.length === 0) return null;
    helpers.push({ kind, cell: corners[Math.floor(nextRandom(random) * corners.length)] });
  }
  return helpers;
}

function pocketBehind(grid: Grid, junction: number, side: Side, exits: readonly number[]): number {
  const { steps } = distancesFrom(grid, [neighbour(grid.size, junction, side)], (cell) => cell !== junction);
  if ([centreCell(grid.size), ...exits].some((cell) => steps[cell] >= 0)) return 0;
  return steps.filter((step) => step >= 0).length;
}

export function bestSideAt(grid: Grid, junction: number, exits: readonly number[]): Side {
  const { steps } = distancesFrom(grid, exits);
  return openSides(grid, junction).reduce((best, side) =>
    steps[neighbour(grid.size, junction, side)] < steps[neighbour(grid.size, junction, best)] ? side : best,
  );
}

export function adviceFor(
  grid: Grid,
  helpers: readonly Helper[],
  exits: readonly Pick<Exit, 'cell'>[],
  random: RandomSource,
): Advice[] {
  const ends = exits.map(({ cell }) => cell);
  return helpers.flatMap(({ kind, cell }, helper) => {
    if (kind !== 'quico') return [];
    const right = bestSideAt(grid, cell, ends);
    const wrong = openSides(grid, cell).filter(
      (side) => side !== right && pocketBehind(grid, cell, side, ends) <= LONGEST_POCKET,
    );
    const isSure = nextRandom(random) < ADVICE.misleads && wrong.length > 0;
    const points = isSure ? wrong[Math.floor(nextRandom(random) * wrong.length)] : right;
    return openSides(grid, cell).map((from) => ({ helper, from, points, isSure }));
  });
}
