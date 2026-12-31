import { type Grid, isOpen, neighbour, type Side, SIDES } from './grid';

export interface CheapestPaths {
  cost: Float64Array;
  previous: Int32Array;
}

class CellQueue {
  private readonly cells: number[] = [];
  private readonly costs: number[] = [];

  get length(): number {
    return this.cells.length;
  }

  push(cell: number, cost: number): void {
    let at = this.cells.length;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (this.costs[parent] <= cost) break;
      this.cells[at] = this.cells[parent];
      this.costs[at] = this.costs[parent];
      at = parent;
    }
    this.cells[at] = cell;
    this.costs[at] = cost;
  }

  pop(): { cell: number; cost: number } {
    const first = { cell: this.cells[0], cost: this.costs[0] };
    const cell = this.cells.pop()!;
    const cost = this.costs.pop()!;
    const count = this.cells.length;
    if (count === 0) return first;
    let at = 0;
    for (;;) {
      let child = at * 2 + 1;
      if (child >= count) break;
      if (child + 1 < count && this.costs[child + 1] < this.costs[child]) child += 1;
      if (this.costs[child] >= cost) break;
      this.cells[at] = this.cells[child];
      this.costs[at] = this.costs[child];
      at = child;
    }
    this.cells[at] = cell;
    this.costs[at] = cost;
    return first;
  }
}

export function cheapestFrom(
  size: number,
  start: number,
  stepCost: (from: number, side: Side, to: number, soFar: number) => number,
): CheapestPaths {
  const cost = new Float64Array(size * size).fill(Infinity);
  const previous = new Int32Array(size * size).fill(-1);
  const queue = new CellQueue();
  cost[start] = 0;
  queue.push(start, 0);
  while (queue.length > 0) {
    const reached = queue.pop();
    if (reached.cost > cost[reached.cell]) continue;
    for (const side of SIDES) {
      const next = neighbour(size, reached.cell, side);
      if (next < 0) continue;
      const total = reached.cost + stepCost(reached.cell, side, next, reached.cost);
      if (total >= cost[next]) continue;
      cost[next] = total;
      previous[next] = reached.cell;
      queue.push(next, total);
    }
  }
  return { cost, previous };
}

export function cheapestInGrid(grid: Grid, start: number, enterCost: (cell: number) => number): CheapestPaths {
  return cheapestFrom(grid.size, start, (from, side, to) => (isOpen(grid, from, side) ? enterCost(to) : Infinity));
}
