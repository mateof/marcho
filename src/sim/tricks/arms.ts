import { lengthOf } from '../math';
import { isPlaza, opposite, type Side, SIDES, STEP_X, STEP_Z } from '../maze/grid';
import { cellAt } from '../space';
import type { Level, MatchState } from '../types';
import { canBeHit, isFairVictim } from './blows';
import { isStraightWalk } from './lines';
import { ARM, WARN_TICKS } from './tables';
import type { Blow, Threat, Tricks } from './types';

function isDownTheLine(level: Level, state: MatchState, from: number, to: number, reach: number, sides: readonly Side[]): boolean {
  const { size } = level;
  const [self, other] = [state.players[from], state.players[to]];
  if (lengthOf(other.x - self.x, other.z - self.z) > reach) return false;
  const here = cellAt(size, self.x, self.z);
  const there = cellAt(size, other.x, other.z);
  if (here < 0 || there < 0) return false;
  return sides.some((side) => isStraightWalk(level, here, there, side, reach) && isStraightWalk(level, there, here, opposite(side), reach));
}

export function armTargetOf(level: Level, state: MatchState, index: number): number | null {
  const { tricks, players } = state;
  if (tricks === null) return null;
  const { x, z, facingX, facingZ } = players[index];
  const cell = cellAt(level.size, x, z);
  if (cell < 0 || isPlaza(level.size, cell)) return null;
  const ahead = SIDES.reduce((best, side) =>
    STEP_X[side] * facingX + STEP_Z[side] * facingZ > STEP_X[best] * facingX + STEP_Z[best] * facingZ ? side : best,
  );
  let nearest: number | null = null;
  let least = Infinity;
  players.forEach((other, victim) => {
    const gapX = other.x - x;
    const gapZ = other.z - z;
    const distance = lengthOf(gapX, gapZ);
    if (victim === index || distance >= least || gapX * STEP_X[ahead] + gapZ * STEP_Z[ahead] <= 0) return;
    if (!isDownTheLine(level, state, index, victim, ARM.reach, [ahead]) || !canBeHit(level, state, tricks, victim, 'polbo')) return;
    nearest = victim;
    least = distance;
  });
  return nearest;
}

export function reachOut(level: Level, state: MatchState, index: number): Blow[] | null {
  const victim = armTargetOf(level, state, index);
  if (victim === null) return null;
  const { x, z } = state.players[index];
  state.tricks!.threats.push({ trick: 'polbo', by: index, victim, x, z, ticksLeft: WARN_TICKS.polbo, isDodged: false });
  state.events.push({ type: 'trickWarns', player: victim, trick: 'polbo', by: index });
  return [];
}

export function closeTheArm(level: Level, state: MatchState, { by, victim, isDodged }: Threat, tricks: Tricks): Blow[] {
  if (!isFairVictim(level, state, victim)) return [];
  if (isDodged || !isDownTheLine(level, state, by, victim, ARM.landReach, SIDES)) {
    state.events.push({ type: 'trickMisses', player: victim, trick: 'polbo', by, why: isDodged ? 'jumped' : 'short' });
    return [];
  }
  const { x, z } = state.players[by];
  const target = state.players[victim];
  return [{ victim, by, trick: 'polbo', distance: lengthOf(target.x - x, target.z - z), settle: () => (tricks.shakes[victim].count = 0) }];
}
