import { hasPassage } from '../../sim/walls';
import { EAST, isPlaza, neighbour, NORTH, opposite, type Side, SOUTH, WEST } from '../../sim/maze/grid';
import { MAZE } from '../../sim/tuning';
import type { Level } from '../../sim/types';
import { zoneAt } from './zones';

export const WALL = {
  height: 1.35,
  thickness: MAZE.cell - MAZE.corridor,
  length: MAZE.corridor,
};

export const WALL_VARIANTS = 3;

export interface WallPiece {
  x: number;
  z: number;
  shape: 'run' | 'post';
  along: 'x' | 'z';
  zone: number;
  variant: number;
}

export function scatter(a: number, b: number, seed: number): number {
  let value = Math.imul(a + 101, 374761393) ^ Math.imul(b + 57, 668265263) ^ Math.imul(seed + 13, 1274126177);
  value = Math.imul(value ^ (value >>> 13), 1103515245);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

export function isWalled(level: Level, cell: number, side: Side): boolean {
  const beyond = neighbour(level.size, cell, side);
  return !hasPassage(level, cell, side) && (beyond < 0 || !hasPassage(level, beyond, opposite(side)));
}

export function layWalls(level: Level): WallPiece[] {
  const { size, seed } = level;
  const pieces: WallPiece[] = [];
  const middle = (index: number): number => (index - (size - 1) / 2) * MAZE.cell;
  const edge = (index: number): number => (index - size / 2) * MAZE.cell;
  const add = (x: number, z: number, shape: WallPiece['shape'], along: WallPiece['along']): void => {
    const chance = scatter(Math.round(x * 10), Math.round(z * 10), seed);
    pieces.push({ x, z, shape, along, zone: zoneAt(seed, x, z), variant: Math.floor(chance * WALL_VARIANTS) });
  };
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const cell = row * size + column;
      if (isWalled(level, cell, EAST)) add(edge(column + 1), middle(row), 'run', 'z');
      if (isWalled(level, cell, SOUTH)) add(middle(column), edge(row + 1), 'run', 'x');
      if (column === 0 && isWalled(level, cell, WEST)) add(edge(0), middle(row), 'run', 'z');
      if (row === 0 && isWalled(level, cell, NORTH)) add(middle(column), edge(0), 'run', 'x');
    }
  }
  const isInside = (row: number, column: number): boolean =>
    row >= 0 && column >= 0 && row < size && column < size && isPlaza(size, row * size + column);
  for (let row = 0; row <= size; row++) {
    for (let column = 0; column <= size; column++) {
      const isOpenGround = [0, 1].every((up) => [0, 1].every((left) => isInside(row - up, column - left)));
      if (!isOpenGround) add(edge(column), edge(row), 'post', 'x');
    }
  }
  return pieces;
}
