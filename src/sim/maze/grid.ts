export type Side = 0 | 1 | 2 | 3;

export const SIDES: readonly Side[] = [0, 1, 2, 3];
export const EAST: Side = 0;
export const SOUTH: Side = 1;
export const WEST: Side = 2;
export const NORTH: Side = 3;

export const STEP_X: readonly number[] = [1, 0, -1, 0];
export const STEP_Z: readonly number[] = [0, 1, 0, -1];

export interface Grid {
  size: number;
  open: Uint8Array;
}

export function opposite(side: Side): Side {
  return ((side + 2) % 4) as Side;
}

export function columnOf(size: number, cell: number): number {
  return cell % size;
}

export function rowOf(size: number, cell: number): number {
  return Math.floor(cell / size);
}

export function centreCell(size: number): number {
  return (size * size - 1) / 2;
}

export function neighbour(size: number, cell: number, side: Side): number {
  if (side === EAST) return cell % size === size - 1 ? -1 : cell + 1;
  if (side === WEST) return cell % size === 0 ? -1 : cell - 1;
  const next = side === SOUTH ? cell + size : cell - size;
  return next < 0 || next >= size * size ? -1 : next;
}

export function isOpen(grid: Grid, cell: number, side: Side): boolean {
  return ((grid.open[cell] >> side) & 1) === 1;
}

export function openSides(grid: Grid, cell: number): Side[] {
  return SIDES.filter((side) => isOpen(grid, cell, side));
}

export function sideBetween(size: number, from: number, to: number): Side {
  const side = SIDES.find((candidate) => neighbour(size, from, candidate) === to);
  if (side === undefined) throw new Error(`Cells ${from} and ${to} are not next to each other`);
  return side;
}

export function link(grid: Grid, cell: number, side: Side): number {
  const next = neighbour(grid.size, cell, side);
  grid.open[cell] |= 1 << side;
  grid.open[next] |= 1 << opposite(side);
  return next;
}

export function unlink(grid: Grid, cell: number, side: Side): void {
  grid.open[cell] &= ~(1 << side);
  grid.open[neighbour(grid.size, cell, side)] &= ~(1 << opposite(side));
}

export function isLevel(grid: Grid, heights: Int8Array, cell: number): boolean {
  return SIDES.every((side) => !isOpen(grid, cell, side) || heights[neighbour(grid.size, cell, side)] === heights[cell]);
}

export function isPlaza(size: number, cell: number): boolean {
  const middle = (size - 1) / 2;
  return Math.abs(columnOf(size, cell) - middle) <= 1 && Math.abs(rowOf(size, cell) - middle) <= 1;
}

export function isJunction(grid: Grid, cell: number): boolean {
  return isPlaza(grid.size, cell) || openSides(grid, cell).length > 2;
}

export function corridorAxis(grid: Grid, cell: number): 'x' | 'z' | null {
  if (isPlaza(grid.size, cell)) return null;
  if (grid.open[cell] === 0b0101) return 'x';
  return grid.open[cell] === 0b1010 ? 'z' : null;
}
