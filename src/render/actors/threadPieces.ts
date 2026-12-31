import { neighbour, SIDES } from '../../sim/maze/grid';
import { centreX, centreZ } from '../../sim/space';
import { CLIFF, type GroundAt } from '../maze/ground';

export interface Strand {
  from: readonly [x: number, z: number];
  to: readonly [x: number, z: number];
  plies: 1 | 2;
}

export type Knot = readonly [x: number, y: number, z: number];
export type Span = readonly [from: Knot, to: Knot];

export const MOST_SPANS = 9;
const SPAN_STEP = 0.2;
const SAME_SLOPE = 0.02;
const HANGS_OUT = 0.3;

export function drape(from: readonly [number, number], to: readonly [number, number], groundAt: GroundAt): Span[] {
  const [wayX, wayZ] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(wayX, wayZ);
  const at = (walked: number): Knot => {
    const share = long === 0 ? 0 : walked / long;
    const [x, z] = [from[0] + wayX * share, from[1] + wayZ * share];
    return [x, groundAt(x, z), z];
  };
  const steps = Math.max(1, Math.ceil(long / SPAN_STEP));
  const knots: { knot: Knot; slope: number }[] = [{ knot: at(0), slope: NaN }];
  const add = (knot: Knot, slope: number): void => {
    const last = knots[knots.length - 1];
    if (Math.abs(last.slope - slope) < SAME_SLOPE) last.knot = knot;
    else knots.push({ knot, slope });
  };
  for (let step = 1; step <= steps; step++) {
    let [near, far] = [((step - 1) / steps) * long, (step / steps) * long];
    const [before, after] = [at(near), at(far)];
    const rise = after[1] - before[1];
    if (Math.abs(rise) > CLIFF) {
      for (let halving = 0; halving < 8; halving++) {
        const middle = (near + far) / 2;
        if (Math.abs(at(middle)[1] - before[1]) > CLIFF) far = middle;
        else near = middle;
      }
      const [x, , z] = at(near + (rise < 0 ? HANGS_OUT : -HANGS_OUT));
      add([x, before[1], z], 0);
      add([x, after[1], z], Infinity);
      add(after, 0);
    } else add(after, (rise * steps) / (long || 1));
  }
  return knots.slice(1).map(({ knot }, index) => [knots[index].knot, knot]);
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
