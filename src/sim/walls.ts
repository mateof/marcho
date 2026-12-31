import { clamp } from './math';
import { isPlaza, neighbour, type Side, SIDES, STEP_X, STEP_Z } from './maze/grid';
import { cellAt, centreX, centreZ } from './space';
import { MAZE } from './tuning';
import type { Level } from './types';

interface Body {
  x: number;
  z: number;
}

const HALF_CELL = MAZE.cell / 2;
const HALF_CORRIDOR = MAZE.corridor / 2;

export function hasPassage(level: Level, cell: number, side: Side): boolean {
  return ((level.passages[cell] >> side) & 1) === 1;
}

function hasPillar(level: Level, cell: number, signX: number, signZ: number): boolean {
  if (!isPlaza(level.size, cell)) return true;
  const besideX = neighbour(level.size, cell, signX > 0 ? 0 : 2);
  const besideZ = neighbour(level.size, cell, signZ > 0 ? 1 : 3);
  return !isPlaza(level.size, besideX) || !isPlaza(level.size, besideZ);
}

function pushOutOfPillar(body: Body, middleX: number, middleZ: number, signX: number, signZ: number, radius: number): void {
  const localX = (body.x - middleX) * signX;
  const localZ = (body.z - middleZ) * signZ;
  const gapX = localX - clamp(localX, HALF_CORRIDOR, HALF_CELL);
  const gapZ = localZ - clamp(localZ, HALF_CORRIDOR, HALF_CELL);
  const squared = gapX * gapX + gapZ * gapZ;
  if (squared >= radius * radius || squared === 0) return;
  const push = radius / Math.sqrt(squared) - 1;
  body.x += gapX * push * signX;
  body.z += gapZ * push * signZ;
}

export function keepInsideWalls(level: Level, body: Body, radius: number): void {
  const cell = cellAt(level.size, body.x, body.z);
  if (cell < 0) return;
  const middleX = centreX(level.size, cell);
  const middleZ = centreZ(level.size, cell);
  const reach = HALF_CORRIDOR - radius;
  for (const side of SIDES) {
    if (hasPassage(level, cell, side)) continue;
    if (STEP_X[side] !== 0) {
      const over = (body.x - middleX) * STEP_X[side] - reach;
      if (over > 0) body.x -= over * STEP_X[side];
    } else {
      const over = (body.z - middleZ) * STEP_Z[side] - reach;
      if (over > 0) body.z -= over * STEP_Z[side];
    }
  }
  for (const signX of [-1, 1]) {
    for (const signZ of [-1, 1]) {
      if (hasPillar(level, cell, signX, signZ)) pushOutOfPillar(body, middleX, middleZ, signX, signZ, radius);
    }
  }
}
