import { nextRandom, type RandomSource } from '../random';
import { centreX, centreZ } from '../space';
import { TURBOS, type Turbo } from '../turbos';
import { distancesFrom } from './distances';
import { type Route, shuffled } from './exits';
import { corridorAxis, type Grid, isLevel, isPlaza } from './grid';

export const TURBOS_PER_ROUTE = 2;
export const CELLS_TO_BRAKE = 3;
const CELLS_BETWEEN_TURBOS = 6;

export function placeTurbos(
  grid: Grid,
  heights: Int8Array,
  routes: readonly Route[],
  isTaken: (cell: number) => boolean,
  dangers: readonly number[],
  random: RandomSource,
): Turbo[] | null {
  const { size } = grid;
  const fromDanger = distancesFrom(grid, dangers).steps;
  const visits = new Map<number, number>();
  for (const { path } of routes) for (const cell of path) visits.set(cell, (visits.get(cell) ?? 0) + 1);
  const turbos: Turbo[] = [];
  for (const { path } of routes) {
    const steps = path.flatMap((cell, step) => {
      const isClean = !isTaken(cell) && !isPlaza(size, cell) && fromDanger[cell] >= CELLS_TO_BRAKE && isLevel(grid, heights, cell);
      return isClean && visits.get(cell) === 1 && corridorAxis(grid, cell) !== null ? [step] : [];
    });
    const chosen: number[] = [];
    for (const step of shuffled(steps, random)) {
      if (chosen.length === TURBOS_PER_ROUTE) break;
      if (chosen.every((other) => Math.abs(other - step) >= CELLS_BETWEEN_TURBOS)) chosen.push(step);
    }
    if (chosen.length < TURBOS_PER_ROUTE) return null;
    for (const step of chosen) {
      const cell = path[step];
      const aside = nextRandom(random) < 0.5 ? -TURBOS.aside : TURBOS.aside;
      const isAlongX = corridorAxis(grid, cell) === 'x';
      turbos.push({ cell, x: centreX(size, cell) + (isAlongX ? 0 : aside), z: centreZ(size, cell) + (isAlongX ? aside : 0) });
    }
  }
  return turbos;
}
