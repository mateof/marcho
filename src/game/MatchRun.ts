import { createBot, type Seat, seatInputs } from '../sim/ai/bots';
import { createMatch, IDLE_INPUT, skipOverview, stepMatch } from '../sim/match';
import { generateLevel } from '../sim/maze/generate';
import { TICK_RATE } from '../sim/tuning';
import type { ChaserState, Gull, Level, MatchState, Mover, PackMember, PlayerInput, SimEvent } from '../sim/types';
import { type Place, placeOf } from '../render/actors/Players';
import { CLIFF, type GroundAt, groundOf } from '../render/maze/ground';
import type { Snapshot } from '../render/WorldView';
import type { MatchSetup } from './contract';

const STEP = 1 / TICK_RATE;
const MOST_STEPS = 6;
const LONGEST_STEP = 1;

interface Moment {
  places: Place[];
  chaser: ChaserState;
  pack: PackMember[];
  movers: Mover[];
  gulls: Gull[];
}

type Spot = Pick<PackMember, 'x' | 'z'>;

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

function momentOf({ players, chaser, pack, movers, gulls }: MatchState): Moment {
  return { places: players.map(placeOf), chaser: { ...chaser }, pack: pack.map((dog) => ({ ...dog })), movers: [...movers], gulls: gulls.map((gull) => ({ ...gull })) };
}

function onTheWay<Body extends Spot>(from: Spot | undefined, to: Body, share: number): Body {
  if (!from || Math.abs(to.x - from.x) + Math.abs(to.z - from.z) > LONGEST_STEP) return to;
  return { ...to, x: between(from.x, to.x, share), z: between(from.z, to.z, share) };
}

function gullOnTheWay(from: Gull, to: Gull, share: number): Gull {
  if (to.phase === 'away') return to;
  const isAppearing = from.phase === 'away';
  return { ...(isAppearing ? to : onTheWay(from, to, share)), ticksLeft: to.ticksLeft + 1 - share };
}

function placeOnTheWay(from: Place, to: Place, share: number, groundAt: GroundAt): Place {
  const [x, z] = [between(from.x, to.x, share), between(from.z, to.z, share)];
  const [start, end] = [groundAt(from.x, from.z), groundAt(to.x, to.z)];
  if (Math.abs(end - start) < CLIFF) return { x, z, height: between(from.height, to.height, share) };
  return { x, z, height: between(start + from.height, end + to.height, share) - groundAt(x, z) };
}

export function levelFor({ map, difficulty, seed, round }: MatchSetup): Level {
  return generateLevel(difficulty, seed, round, map);
}

export class MatchRun {
  readonly state: MatchState;
  readonly isShowcase: boolean;
  input: PlayerInput = IDLE_INPUT;
  private readonly seats: Seat[];
  private before: Moment;
  private after: Moment;
  private pending = 0;
  private readonly groundAt: GroundAt;

  constructor(
    readonly level: Level,
    { seats, round }: MatchSetup,
  ) {
    this.groundAt = groundOf(level);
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
      places: this.after.places.map((place, index) => placeOnTheWay(this.before.places[index], place, share, this.groundAt)),
      chaser: onTheWay(this.before.chaser, this.after.chaser, share),
      pack: this.after.pack.map((dog, index) => onTheWay(this.before.pack[index], dog, share)),
      movers: this.after.movers.map((mover, index) => onTheWay(this.before.movers[index], mover, share)),
      gulls: this.after.gulls.map((gull, index) => gullOnTheWay(this.before.gulls[index], gull, share)),
    };
  }
}
