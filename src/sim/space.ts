import { clamp } from './math';
import { columnOf, rowOf } from './maze/grid';
import { MAZE } from './tuning';

const INSIDE = MAZE.cell * 0.49;

export function centreX(size: number, cell: number): number {
  return (columnOf(size, cell) - (size - 1) / 2) * MAZE.cell;
}

export function centreZ(size: number, cell: number): number {
  return (rowOf(size, cell) - (size - 1) / 2) * MAZE.cell;
}

export function keepInCell(size: number, body: { x: number; z: number }, cell: number): void {
  const x = centreX(size, cell);
  const z = centreZ(size, cell);
  body.x = clamp(body.x, x - INSIDE, x + INSIDE);
  body.z = clamp(body.z, z - INSIDE, z + INSIDE);
}

export function cellAt(size: number, x: number, z: number): number {
  const column = Math.floor(x / MAZE.cell + size / 2);
  const row = Math.floor(z / MAZE.cell + size / 2);
  return column < 0 || row < 0 || column >= size || row >= size ? -1 : row * size + column;
}

export function nearestCell(size: number, x: number, z: number): number {
  const edge = (size * MAZE.cell) / 2 - (MAZE.cell / 2 - INSIDE);
  return cellAt(size, clamp(x, -edge, edge), clamp(z, -edge, edge));
}
