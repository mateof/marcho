import { corridorWith } from '../../tools/balance/corridor';
import type { HazardVariantId } from '../../src/sim/hazards';
import { createMatch, stepMatch } from '../../src/sim/match';
import { centreX } from '../../src/sim/space';
import { TRICK_LIMITS } from '../../src/sim/tricks/tables';
import type { TrickBody, TrickRules } from '../../src/sim/tricks/types';
import type { Level, MatchState, PlayerInput, SimEvent } from '../../src/sim/types';

export const ALL_TRICKS: TrickRules = { slaps: true, items: true };

export interface TrickArena {
  level: Level;
  state: MatchState;
  placeAt: (index: number, step: number, aside?: number) => void;
  run: (inputs: readonly PlayerInput[], ticks: number) => SimEvent[];
}

export function trickArena(players: number, rules: TrickRules = ALL_TRICKS, variant: HazardVariantId | null = null): TrickArena {
  const level = corridorWith(variant, 0, 'normal');
  const state = createMatch(level, { players, gulls: 'none', rules });
  state.tick = TRICK_LIMITS.calmTicks;
  const placeAt = (index: number, step: number, aside = 0): void => {
    state.players[index].x = centreX(level.size, level.exits[0].path[step]) + aside;
    state.players[index].z = 0;
  };
  state.players.forEach((_, index) => placeAt(index, 4));
  const run = (inputs: readonly PlayerInput[], ticks: number): SimEvent[] => {
    const events: SimEvent[] = [];
    for (let tick = 0; tick < ticks; tick++) {
      stepMatch(level, state, inputs);
      events.push(...state.events);
    }
    return events;
  };
  return { level, state, placeAt, run };
}

export function bodyAt(x: number, z: number): TrickBody {
  return { id: 0, trick: 'platano', by: 1, x, z, vx: 0, vz: 0, ticksLeft: 60, bouncesLeft: 0, warned: [], passed: [] };
}
