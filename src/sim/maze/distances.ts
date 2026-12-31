import { type Grid, isOpen, neighbour, opposite, SIDES } from './grid';

export interface Distances {
  steps: Int32Array;
  previous: Int32Array;
}

export function distancesFrom(grid: Grid, starts: readonly number[], allowed?: (cell: number) => boolean): Distances {
  const count = grid.size * grid.size;
  const steps = new Int32Array(count).fill(-1);
  const previous = new Int32Array(count).fill(-1);
  const queue = [...starts];
  for (const start of starts) steps[start] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const side of SIDES) {
      if (!isOpen(grid, cell, side)) continue;
      const next = neighbour(grid.size, cell, side);
      if (steps[next] >= 0 || (allowed && !allowed(next))) continue;
      steps[next] = steps[cell] + 1;
      previous[next] = cell;
      queue.push(next);
    }
  }
  return { steps, previous };
}

export function stepsTo({ size, open }: Grid, ends: readonly number[]): Int32Array {
  const steps = new Int32Array(size * size).fill(-1);
  const queue = [...ends];
  for (const end of ends) steps[end] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const side of SIDES) {
      const before = neighbour(size, cell, side);
      if (before < 0 || steps[before] >= 0 || ((open[before] >> opposite(side)) & 1) === 0) continue;
      steps[before] = steps[cell] + 1;
      queue.push(before);
    }
  }
  return steps;
}

export function pathTo(distances: Pick<Distances, 'previous'>, target: number): number[] {
  const path: number[] = [];
  for (let cell = target; cell >= 0; cell = distances.previous[cell]) path.push(cell);
  return path.reverse();
}

export function shortenThrough(grid: Grid, steps: Int32Array, a: number, b: number): void {
  const queue = steps[a] < steps[b] ? [a] : [b];
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const side of SIDES) {
      if (!isOpen(grid, cell, side)) continue;
      const next = neighbour(grid.size, cell, side);
      if (steps[next] <= steps[cell] + 1) continue;
      steps[next] = steps[cell] + 1;
      queue.push(next);
    }
  }
}
