import { columnOf, rowOf } from './maze/grid';
import { MAZE } from './tuning';

export function centreX(size: number, cell: number): number {
  return (columnOf(size, cell) - (size - 1) / 2) * MAZE.cell;
}

export function centreZ(size: number, cell: number): number {
  return (rowOf(size, cell) - (size - 1) / 2) * MAZE.cell;
}

export function cellAt(size: number, x: number, z: number): number {
  const column = Math.floor(x / MAZE.cell + size / 2);
  const row = Math.floor(z / MAZE.cell + size / 2);
  return column < 0 || row < 0 || column >= size || row >= size ? -1 : row * size + column;
}
