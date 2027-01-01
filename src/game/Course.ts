import { botInput, createBot, type Seat } from '../sim/ai/bots';
import { createMatch, IDLE_INPUT, stepMatch } from '../sim/match';
import type { Level, MatchState, PlayerInput } from '../sim/types';
import { type Driver, Hands } from '../net/Hands';
import type { Timeline } from '../net/Timeline';
import type { MatchSetup } from './contract';

export function stateFor(level: Level, { seats, round, courtesyTicks, rules }: MatchSetup): MatchState {
  return createMatch(level, { players: seats.length, round, courtesyTicks, rules });
}

export class Course {
  count = 0;
  inputs: PlayerInput[];
  readonly state: MatchState;
  readonly hands: Hands;
  private readonly rivals: Seat[];
  private readonly reliefs: Seat[];

  constructor(
    private readonly level: Level,
    private readonly setup: MatchSetup,
    private readonly timeline: Timeline,
  ) {
    this.state = stateFor(level, setup);
    this.hands = Hands.of(setup.seats.length);
    this.inputs = setup.seats.map(() => IDLE_INPUT);
    this.rivals = setup.seats.map(({ skill }, seat) => (skill === null ? null : createBot(level, skill, seat)));
    this.reliefs = setup.seats.map(() => null);
  }

  get drivers(): Driver[] {
    return this.setup.seats.map((_, seat) => (this.isMachine(seat) ? 'machine' : this.hands.driverOf(seat, Math.max(0, this.count - 1))));
  }

  isMachine(seat: number): boolean {
    return (this.rivals[seat] ?? this.reliefs[seat]) !== null;
  }

  step(): void {
    const asked = this.hands.step(this.count, this.timeline.at(this.count));
    this.inputs = asked.map((input, seat) => {
      const mind = this.mindOf(seat);
      return mind ? botInput(this.level, this.state, seat, mind) : input;
    });
    stepMatch(this.level, this.state, this.inputs);
    this.count += 1;
  }

  private mindOf(seat: number): Seat {
    if (this.rivals[seat]) return this.rivals[seat];
    const needsRelief = this.hands.driverOf(seat, this.count) === 'machine';
    this.reliefs[seat] = needsRelief ? (this.reliefs[seat] ?? createBot(this.level, this.setup.difficulty, seat)) : null;
    return this.reliefs[seat];
  }
}
