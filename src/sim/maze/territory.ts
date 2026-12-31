import type { RandomSource } from '../random';
import { CHASER, MAZE, PLAYER, RULES } from '../tuning';
import type { Difficulty, Territory } from '../types';
import { isSolid } from './blocks';
import { distancesFrom } from './distances';
import { type Route, shuffled } from './exits';
import { centreCell, type Grid, isOpen, neighbour, SIDES } from './grid';

const CLOSEST_TO_CENTRE = 7;
const REACTION_TICKS = 15;
const WEAPON_REACH = 6;
const WEAPON_GAP = 3;
export const WEAPON_COUNT = 2;

export function canEscapeFrom(grid: Grid, territory: Territory, difficulty: Difficulty, start: number): boolean {
  const cells = new Set(territory.cells);
  const fromDen = distancesFrom(grid, [territory.den]).steps;
  const ticksPerCell = MAZE.cell / PLAYER.speed;
  const chaserTicksPerCell = MAZE.cell / RULES[difficulty].chaserSpeed;
  const steps = new Map([[start, 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (!cells.has(cell)) return true;
    for (const side of SIDES) {
      const next = neighbour(grid.size, cell, side);
      if (!isOpen(grid, cell, side) || steps.has(next)) continue;
      const taken = steps.get(cell)! + 1;
      if (REACTION_TICKS + taken * ticksPerCell >= CHASER.warnTicks + fromDen[next] * chaserTicksPerCell) continue;
      steps.set(next, taken);
      queue.push(next);
    }
  }
  return false;
}

export function cellsTrappedBehind(grid: Grid, den: number, exits: readonly number[]): number[] {
  const { steps } = distancesFrom(grid, [centreCell(grid.size), ...exits], (cell) => cell !== den);
  return Array.from(steps, (_, cell) => cell).filter((cell) => cell !== den && !isSolid(grid, cell) && steps[cell] < 0);
}

export function findTerritory(grid: Grid, routes: Route[], difficulty: Difficulty, random: RandomSource): Territory | null {
  const brave = routes.find(({ kind }) => kind === 'short')!;
  const others = new Set(routes.filter((route) => route !== brave).flatMap(({ path }) => path));
  const onBrave = new Set(brave.path);
  const fromCentre = distancesFrom(grid, [centreCell(grid.size)]).steps;
  const exits = routes.map(({ path }) => path[path.length - 1]);
  const { length } = brave.path;
  const dens = brave.path
    .slice(Math.ceil(length * 0.35), Math.floor(length * 0.85))
    .flatMap((cell) => SIDES.filter((side) => isOpen(grid, cell, side)).map((side) => neighbour(grid.size, cell, side)))
    .filter((cell) => !onBrave.has(cell));
  for (const den of shuffled([...new Set(dens)], random)) {
    const { steps } = distancesFrom(grid, [den]);
    const cells: number[] = [];
    steps.forEach((away, cell) => {
      if (away >= 0 && away <= CHASER.zoneReach) cells.push(cell);
    });
    if (cells.some((cell) => others.has(cell) || fromCentre[cell] < CLOSEST_TO_CENTRE)) continue;
    if (cellsTrappedBehind(grid, den, exits).length > 0) continue;
    const territory = { den, cells };
    if (cells.every((cell) => cell === den || canEscapeFrom(grid, territory, difficulty, cell))) return territory;
  }
  return null;
}

export function placeWeapons(
  grid: Grid,
  routes: Route[],
  territory: Territory,
  isTaken: (cell: number) => boolean,
): number[] | null {
  const brave = routes.find(({ kind }) => kind === 'short')!;
  const zone = new Set(territory.cells);
  const walked = new Set(routes.flatMap(({ path }) => path));
  const isOutside = (cell: number): boolean => !zone.has(cell);
  const entrance = brave.path.findIndex((cell) => zone.has(cell));
  const fromCentre = distancesFrom(grid, [centreCell(grid.size)], isOutside).steps;
  const fromEntrance = distancesFrom(grid, [brave.path[entrance - 1]], isOutside).steps;
  const candidates = Array.from(fromEntrance, (steps, cell) => ({ cell, steps }))
    .filter(({ cell, steps }) => steps >= 1 && steps <= WEAPON_REACH && fromCentre[cell] > 2 && !isTaken(cell))
    .sort((a, b) => Number(walked.has(a.cell)) - Number(walked.has(b.cell)) || a.steps - b.steps || a.cell - b.cell);
  const chosen: number[] = [];
  for (const { cell } of candidates) {
    const apart = distancesFrom(grid, [cell]).steps;
    if (chosen.every((other) => apart[other] >= WEAPON_GAP)) chosen.push(cell);
    if (chosen.length === WEAPON_COUNT) return chosen;
  }
  return null;
}
