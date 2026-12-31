import { HAZARD_VARIANTS, mechanicOf, restPhaseOf } from './hazards';
import { lengthOf } from './math';
import { centreX, centreZ } from './space';
import type { Level, MatchState } from './types';

export function isInTruce(state: MatchState, x: number, z: number): boolean {
  return state.truces.some((truce) => lengthOf(x - truce.x, z - truce.z) <= truce.radius);
}

function calm(level: Level, state: MatchState, index: number): void {
  const { variant, offset } = level.hazards[index];
  const clock = state.hazardClocks[index];
  if (mechanicOf(variant).isAlwaysThere) {
    clock.delay += 1;
    clock.calmUntil = state.tick + 1 + HAZARD_VARIANTS[variant].warnTicks;
    return;
  }
  clock.delay = state.tick + offset - restPhaseOf(variant);
  clock.calmUntil = state.tick + 1;
}

export function stepTruces(level: Level, state: MatchState): void {
  state.truces = state.truces.filter(({ helper, endsAt }) => {
    if (state.tick < endsAt) return true;
    if (helper !== null) state.events.push({ type: 'truceEnds', helper });
    return false;
  });
  if (state.truces.length === 0) return;
  level.hazards.forEach(({ cell, variant }, index) => {
    if (HAZARD_VARIANTS[variant].roams) return;
    if (isInTruce(state, centreX(level.size, cell), centreZ(level.size, cell))) calm(level, state, index);
  });
}
