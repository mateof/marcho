import { IDLE_INPUT } from '../sim/match';
import { TICK_RATE } from '../sim/tuning';
import type { PlayerInput } from '../sim/types';
import { squeezeInputs } from './inputs';
import type { Change } from './Timeline';

export const STILL_AFTER = TICK_RATE / 2;
export const MACHINE_AFTER = TICK_RATE * 8;

export type Driver = 'person' | 'nobody' | 'machine';

interface Hand {
  held: PlayerInput;
  offSince: number | null;
  hasQuit: boolean;
}

export class Hands {
  private constructor(private readonly hands: Hand[]) {}

  static of(seats: number): Hands {
    return new Hands(Array.from({ length: seats }, () => ({ held: IDLE_INPUT, offSince: null, hasQuit: false })));
  }

  copy(): Hands {
    return new Hands(this.hands.map((hand) => ({ ...hand })));
  }

  driverOf(seat: number, tick: number): Driver {
    const { offSince, hasQuit } = this.hands[seat];
    if (hasQuit) return 'machine';
    if (offSince === null || tick - offSince < STILL_AFTER) return 'person';
    return tick - offSince < MACHINE_AFTER ? 'nobody' : 'machine';
  }

  step(tick: number, changes: readonly Change[]): PlayerInput[] {
    const given = this.hands.map((): PlayerInput[] => []);
    for (const change of changes) {
      if ('input' in change) given[change.seat].push(change.input);
      else if ('hasQuit' in change) this.hands[change.seat].hasQuit = true;
      else this.hands[change.seat].offSince = change.isOnline ? null : (this.hands[change.seat].offSince ?? tick);
    }
    return this.hands.map((hand, seat) => {
      if (given[seat].length > 0) hand.held = given[seat].at(-1)!;
      if (this.driverOf(seat, tick) !== 'person') hand.held = IDLE_INPUT;
      else if (given[seat].length > 1) return squeezeInputs(given[seat]);
      return hand.held;
    });
  }
}
