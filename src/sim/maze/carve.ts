import { nextRandom, type RandomSource } from '../random';
import { centreCell, type Grid, isPlaza, link, neighbour, type Side, SIDES } from './grid';

const STRAIGHTNESS = 0.7;
const LONGEST_BURST = 4;

interface Tip {
  cell: number;
  side: Side;
}

function openPlaza(grid: Grid): void {
  const count = grid.size * grid.size;
  for (let cell = 0; cell < count; cell++) {
    if (!isPlaza(grid.size, cell)) continue;
    for (const side of SIDES) {
      if (isPlaza(grid.size, neighbour(grid.size, cell, side))) link(grid, cell, side);
    }
  }
}

function pick<T>(random: RandomSource, values: readonly T[]): T {
  return values[Math.floor(nextRandom(random) * values.length)];
}

function growBranches(grid: Grid, random: RandomSource, straightness: number): void {
  const isFree = (cell: number, side: Side): boolean => {
    const next = neighbour(grid.size, cell, side);
    return next >= 0 && grid.open[next] === 0;
  };
  const branches = SIDES.map((side): Tip[] => {
    const door = neighbour(grid.size, centreCell(grid.size), side);
    return [{ cell: link(grid, door, side), side }];
  });
  while (branches.some((branch) => branch.length > 0)) {
    for (const branch of branches) {
      const burst = 1 + Math.floor(nextRandom(random) * LONGEST_BURST);
      for (let i = 0; i < burst && branch.length > 0; i++) {
        const { cell, side: heading } = branch[branch.length - 1];
        const goesStraight = isFree(cell, heading) && nextRandom(random) < straightness;
        const free = goesStraight ? [heading] : SIDES.filter((side) => isFree(cell, side));
        if (free.length === 0) {
          branch.pop();
          continue;
        }
        const side = pick(random, free);
        branch.push({ cell: link(grid, cell, side), side });
      }
    }
  }
}

export function carve(size: number, random: RandomSource, straightness = STRAIGHTNESS): Grid {
  const grid: Grid = { size, open: new Uint8Array(size * size) };
  openPlaza(grid);
  growBranches(grid, random, straightness);
  return grid;
}
