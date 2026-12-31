import { corridorWith } from '../../tools/balance/corridor';
import type { HazardVariantId } from '../../src/sim/hazards';
import { createMatch, stepMatch } from '../../src/sim/match';
import { EAST, unlink } from '../../src/sim/maze/grid';
import { centreX } from '../../src/sim/space';
import { INPUT_RANGE } from '../../src/sim/tuning';
import type { Difficulty, Level, MatchState, PlayerInput, PlayerState, SimEvent } from '../../src/sim/types';

export const EASTWARDS: PlayerInput = { x: INPUT_RANGE, z: 0, jump: false, act: false, item: false };
export const WESTWARDS: PlayerInput = { x: -INPUT_RANGE, z: 0, jump: false, act: false, item: false };
export const STILL: PlayerInput = { x: 0, z: 0, jump: false, act: false, item: false };
export const JUMPING: PlayerInput = { ...STILL, jump: true };

export const EDGE = 6;

export interface Arena {
  level: Level;
  state: MatchState;
  player: PlayerState;
  hazardX: number;
  run: (input: PlayerInput, ticks: number) => SimEvent[];
}

export function startAt(level: Level, players = 1): MatchState {
  const state = createMatch(level, { players });
  state.tick = 0;
  return state;
}

export function arenaWith(variant: HazardVariantId | null, offset = 0, difficulty: Difficulty = 'normal'): Arena {
  const level = corridorWith(variant, offset, difficulty);
  const state = startAt(level);
  const run = (input: PlayerInput, ticks: number): SimEvent[] => {
    const events: SimEvent[] = [];
    for (let tick = 0; tick < ticks; tick++) {
      stepMatch(level, state, [input]);
      events.push(...state.events);
    }
    return events;
  };
  const hazardX = variant ? centreX(level.size, level.hazards[0].cell) : 0;
  return { level, state, player: state.players[0], hazardX, run };
}

export function corridorWithDrop(): Arena & { high: number; low: number } {
  const arena = arenaWith(null);
  const { level } = arena;
  const [high, low] = level.exits[0].path.slice(EDGE);
  unlink(level, high, EAST);
  level.passages.set(level.open);
  level.passages[high] |= 1 << EAST;
  level.passages[level.exits[0].cell] |= 1 << EAST;
  level.drops.push({ from: high, to: low });
  return { ...arena, high, low };
}
