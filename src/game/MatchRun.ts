import { createBot, type Seat, seatInputs } from '../sim/ai/bots';
import { createMatch, IDLE_INPUT, skipOverview, stepMatch } from '../sim/match';
import { generateLevel } from '../sim/maze/generate';
import { TICK_RATE } from '../sim/tuning';
import type { Level, MatchState, PlayerInput, SimEvent } from '../sim/types';
import { type Place, placeOf } from '../render/actors/Players';
import type { Placed } from '../render/neighbours';
import type { Snapshot } from '../render/WorldView';
import type { MatchSetup } from './contract';

const STEP = 1 / TICK_RATE;
const MOST_STEPS = 6;

interface Moment {
  places: Place[];
  chaser: Placed;
}

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

function momentOf({ players, chaser }: MatchState): Moment {
  const { x, z, facingX, facingZ } = chaser;
  return { places: players.map(placeOf), chaser: { x, z, facingX, facingZ } };
}

export function levelFor({ difficulty, seed }: MatchSetup): Level {
  return generateLevel(difficulty, seed);
}

export class MatchRun {
  readonly state: MatchState;
  readonly isShowcase: boolean;
  input: PlayerInput = IDLE_INPUT;
  private readonly seats: Seat[];
  private before: Moment;
  private after: Moment;
  private pending = 0;

  constructor(
    readonly level: Level,
    { seats, round }: MatchSetup,
  ) {
    this.state = createMatch(level, { players: seats.length, round });
    this.seats = seats.map(({ skill }, seat) => (skill === null ? null : createBot(level, skill, seat)));
    this.isShowcase = seats.every(({ skill }) => skill !== null);
    this.after = momentOf(this.state);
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
      this.after = momentOf(this.state);
    }
    return events;
  }

  snapshot(): Snapshot {
    const share = this.pending / STEP;
    return {
      state: this.state,
      tick: this.state.tick + share - 1,
      places: this.after.places.map((place, index) => {
        const from = this.before.places[index];
        return { x: between(from.x, place.x, share), z: between(from.z, place.z, share), height: between(from.height, place.height, share) };
      }),
      chaser: { ...this.after.chaser, x: between(this.before.chaser.x, this.after.chaser.x, share), z: between(this.before.chaser.z, this.after.chaser.z, share) },
    };
  }
}
