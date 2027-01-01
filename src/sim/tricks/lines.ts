import { neighbour, opposite, type Side } from '../maze/grid';
import { isUnderSlide } from '../slides';
import { MAZE } from '../tuning';
import type { Level } from '../types';
import { hasPassage } from '../walls';

export function isLevelWay({ size, passages }: { size: number; passages: ArrayLike<number> }, cell: number, side: Side): boolean {
  const beyond = neighbour(size, cell, side);
  return beyond >= 0 && ((passages[cell] >> side) & 1) === 1 && ((passages[beyond] >> opposite(side)) & 1) === 1;
}

export function brokenFloor({ drops, streams, slides }: Level): number[] {
  return [...drops.flatMap(({ from, to }) => [from, to]), ...streams.map(({ cell }) => cell), ...slides.flatMap(({ path }) => path)];
}

export function isStreetAhead(level: Level, cell: number, side: Side): boolean {
  return hasPassage(level, cell, side) && !isUnderSlide(level, cell, neighbour(level.size, cell, side));
}

export function isStraightWalk(level: Level, from: number, to: number, side: Side, reach: number): boolean {
  let cell = from;
  for (let step = 0; cell !== to; step++) {
    if (step * MAZE.cell >= reach || !isStreetAhead(level, cell, side)) return false;
    cell = neighbour(level.size, cell, side);
    if (cell < 0) return false;
  }
  return true;
}
