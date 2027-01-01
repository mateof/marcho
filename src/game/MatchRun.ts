import { createBot, type Seat, seatInputs } from '../sim/ai/bots';
import { createMatch, IDLE_INPUT, skipOverview, stepMatch } from '../sim/match';
import { generateLevel } from '../sim/maze/generate';
import { TICK_RATE } from '../sim/tuning';
import type { Level, MatchState, PlayerInput, SimEvent } from '../sim/types';
import { type GroundAt, groundOf } from '../render/maze/ground';
import type { Snapshot } from '../render/WorldView';
import type { MatchSetup } from './contract';
import { type Moment, momentOf, snapshotBetween } from './moments';

const STEP = 1 / TICK_RATE;
const MOST_STEPS = 6;

export function levelFor({ map, difficulty, seed, round }: MatchSetup): Level {
  return generateLevel(difficulty, seed, round, map);
}

export class MatchRun {
  readonly state: MatchState;
  readonly isShowcase: boolean;
  readonly isOnline = false;
  input: PlayerInput = IDLE_INPUT;
  private readonly seats: Seat[];
  private before: Moment;
  private after: Moment;
  private pending = 0;
  private readonly groundAt: GroundAt;

  constructor(
    readonly level: Level,
    { seats, round, courtesyTicks, rules }: MatchSetup,
  ) {
    this.groundAt = groundOf(level);
    this.state = createMatch(level, { players: seats.length, round, courtesyTicks, rules });
    this.seats = seats.map(({ skill }, seat) => (skill === null ? null : createBot(level, skill, seat)));
    this.isShowcase = seats.every(({ skill }) => skill !== null);
    this.after = momentOf(level, this.state, this.groundAt);
    this.before = this.after;
  }

  skipOverview(): void {
    skipOverview(this.state);
  }

  advance(seconds: number): SimEvent[] {
    this.pending = Math.min(this.pending + seconds, MOST_STEPS * STEP);
    const events: SimEvent[] = [];
    while (this.pending >= STEP) {
      this.pending -= STEP;
      stepMatch(this.level, this.state, seatInputs(this.level, this.state, this.seats, this.input));
      events.push(...this.state.events);
      this.before = this.after;
      this.after = momentOf(this.level, this.state, this.groundAt);
    }
    return events;
  }

  snapshot(): Snapshot {
    return snapshotBetween(this.before, this.after, this.pending / STEP, this.state, this.groundAt);
  }
}
