import type { Route } from './exits';
import { type Grid, isPlaza, neighbour, openSides, unlink } from './grid';
import type { BlockRules } from './rules';

export function isSolid(grid: Grid, cell: number): boolean {
  return grid.open[cell] === 0;
}

export function fillDeadEnds(grid: Grid, routes: readonly Pick<Route, 'path'>[], { longest }: BlockRules): void {
  const walked = new Set(routes.flatMap(({ path }) => path));
  const isDeadEnd = (cell: number): boolean =>
    openSides(grid, cell).length === 1 && !walked.has(cell) && !isPlaza(grid.size, cell);
  const ends = Array.from(grid.open, (_, cell) => cell).filter(isDeadEnd);
  for (const end of ends) {
    let cell = end;
    for (let filled = 0; filled < longest && isDeadEnd(cell); filled++) {
      const [side] = openSides(grid, cell);
      unlink(grid, cell, side);
      cell = neighbour(grid.size, cell, side);
    }
  }
}
