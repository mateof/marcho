import { neighbour, SIDES } from '../../sim/maze/grid';
import { centreX, centreZ } from '../../sim/space';

export interface Strand {
  from: readonly [x: number, z: number];
  to: readonly [x: number, z: number];
  plies: 1 | 2;
}

const LANES = [-0.27, 0.27, -0.74, 0.74];

export const laneOf = (player: number): number => LANES[player % LANES.length];

export class ThreadTrail {
  readonly strands: Strand[] = [];
  private readonly edges = new Map<string, number>();
  private laid = 1;

  constructor(
    private readonly size: number,
    private readonly lane: number,
  ) {}

  spot(cell: number): readonly [x: number, z: number] {
    return [centreX(this.size, cell) + this.lane, centreZ(this.size, cell) + this.lane];
  }

  follow(thread: readonly number[]): number[] {
    const changed: number[] = [];
    for (; this.laid < thread.length - 1; this.laid++) {
      const index = this.lay(thread[this.laid - 1], thread[this.laid]);
      if (index !== null) changed.push(index);
    }
    return changed;
  }

  private lay(from: number, to: number): number | null {
    if (!SIDES.some((side) => neighbour(this.size, from, side) === to)) return null;
    const key = `${Math.min(from, to)}:${Math.max(from, to)}`;
    const known = this.edges.get(key);
    if (known === undefined) {
      this.edges.set(key, this.strands.length);
      this.strands.push({ from: this.spot(from), to: this.spot(to), plies: 1 });
      return this.strands.length - 1;
    }
    if (this.strands[known].plies === 2) return null;
    this.strands[known] = { ...this.strands[known], plies: 2 };
    return known;
  }
}
