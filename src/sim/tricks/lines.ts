import { neighbour, type Side } from '../maze/grid';
import { MAZE } from '../tuning';
import type { Level } from '../types';
import { hasPassage } from '../walls';

export function isStraightWalk(level: Level, from: number, to: number, side: Side, reach: number): boolean {
  let cell = from;
  for (let step = 0; cell !== to; step++) {
    if (step * MAZE.cell >= reach || !hasPassage(level, cell, side)) return false;
    cell = neighbour(level.size, cell, side);
    if (cell < 0) return false;
  }
  return true;
}
