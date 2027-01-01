import type { Hands } from '../net/Hands';
import type { GroundAt } from '../render/maze/ground';
import type { Snapshot } from '../render/WorldView';
import { IDLE_INPUT, stepMatch } from '../sim/match';
import type { Level, MatchState, PlayerInput, SimEvent } from '../sim/types';
import type { Course } from './Course';
import { type Moment, momentOf, snapshotBetween } from './moments';

export interface SentInput {
  tick: number;
  input: PlayerInput;
}

function copyOf<Value>(value: Value): Value {
  if (typeof value !== 'object' || value === null) return value;
  if (Array.isArray(value)) return value.map(copyOf) as Value;
  const copy: Record<string, unknown> = {};
  for (const field in value) copy[field] = copyOf(value[field]);
  return copy as Value;
}

export class Forecast {
  count: number;
  readonly state: MatchState;
  private readonly base: number;
  private readonly hands: Hands;
  private readonly machines: readonly (PlayerInput | null)[];
  private before: Moment;
  private after: Moment;

  constructor(
    private readonly level: Level,
    private readonly groundAt: GroundAt,
    private readonly own: number,
    course: Course,
  ) {
    this.base = course.count;
    this.count = course.count;
    this.state = copyOf(course.state);
    this.state.events = [];
    this.hands = course.hands.copy();
    const hasBegun = course.state.tick >= 0;
    this.machines = course.inputs.map((input, seat) => (course.isMachine(seat) ? (hasBegun ? input : IDLE_INPUT) : null));
    this.after = momentOf(level, this.state, groundAt);
    this.before = this.after;
  }

  step(sent: readonly SentInput[], isDrawn: boolean): readonly SimEvent[] {
    const given = sent.filter(({ tick }) => Math.max(tick, this.base) === this.count).map(({ input }) => ({ seat: this.own, input }));
    const asked = this.hands.step(this.count, given);
    stepMatch(this.level, this.state, asked.map((input, seat) => this.machines[seat] ?? input));
    this.state.over = false;
    this.count += 1;
    this.before = this.after;
    if (isDrawn) this.after = momentOf(this.level, this.state, this.groundAt);
    return this.state.events;
  }

  snapshot(share: number): Snapshot {
    return snapshotBetween(this.before, this.after, share, this.state, this.groundAt);
  }
}
