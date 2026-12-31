import { nextRandom, type RandomSource } from '../random';
import { distancesFrom, shortenThrough } from './distances';
import { centreCell, type Grid, isOpen, isPlaza, link, neighbour, openSides, opposite, type Side, SIDES } from './grid';

const LOOP_SHARE = 0.45;

function wouldOpenSquare(grid: Grid, cell: number, side: Side): boolean {
  const next = neighbour(grid.size, cell, side);
  return SIDES.some((across) => {
    if (across % 2 === side % 2) return false;
    if (!isOpen(grid, cell, across) || !isOpen(grid, next, across)) return false;
    return isOpen(grid, neighbour(grid.size, cell, across), side);
  });
}

export function canOpen(grid: Grid, cell: number, side: Side): boolean {
  const next = neighbour(grid.size, cell, side);
  if (next < 0 || isPlaza(grid.size, cell) || isPlaza(grid.size, next)) return false;
  return !wouldOpenSquare(grid, cell, side);
}

export function openLoops(grid: Grid, exits: readonly number[], random: RandomSource): void {
  const fromCentre = distancesFrom(grid, [centreCell(grid.size)]).steps;
  const routes = exits.map((exit) => ({ steps: fromCentre[exit], toExit: distancesFrom(grid, [exit]).steps }));
  const shortensAny = (from: number, to: number): boolean =>
    routes.some(
      ({ toExit, steps }) => fromCentre[from] + 1 + toExit[to] < steps || fromCentre[to] + 1 + toExit[from] < steps,
    );
  for (let cell = 0; cell < grid.open.length; cell++) {
    const [only, ...others] = openSides(grid, cell);
    if (others.length > 0 || nextRandom(random) >= LOOP_SHARE) continue;
    const walls = SIDES.filter(
      (side) => side !== only && canOpen(grid, cell, side) && !shortensAny(cell, neighbour(grid.size, cell, side)),
    );
    if (walls.length === 0) continue;
    const ahead = opposite(only);
    const next = link(grid, cell, walls.includes(ahead) ? ahead : walls[Math.floor(nextRandom(random) * walls.length)]);
    for (const steps of [fromCentre, ...routes.map(({ toExit }) => toExit)]) shortenThrough(grid, steps, cell, next);
  }
}
