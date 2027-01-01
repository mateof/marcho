import { whereItWouldBe } from '../gulls';
import { lengthOf } from '../math';
import type { Level, MatchState } from '../types';
import { isWithinThrow, letFly } from '../weapons';
import { canBeHit, nearestOf } from './blows';
import { RING, WARN_TICKS } from './tables';
import type { Blow, Threat, Tricks } from './types';

export function throwTargetOf(level: Level, state: MatchState, index: number): number | null {
  const { tricks, players } = state;
  const thrower = players[index];
  if (!tricks?.rules.items || !thrower.armed) return null;
  const withinThrow = Array.from(players.keys()).filter(
    (victim) => victim !== index && isWithinThrow(thrower, players[victim]) && canBeHit(level, state, tricks, victim, 'chestnut'),
  );
  return nearestOf(state, tricks, index, withinThrow);
}

export function throwAtRival(level: Level, state: MatchState, tricks: Tricks, index: number): boolean {
  const victim = throwTargetOf(level, state, index);
  if (victim === null) return false;
  const thrower = state.players[index];
  const trick = thrower.carries === 'loaf' ? 'loaf' : 'chestnut';
  const spot = whereItWouldBe(level, state.players[victim], WARN_TICKS[trick]);
  letFly(thrower, spot);
  tricks.threats.push({ trick, by: index, victim, ...spot, ticksLeft: WARN_TICKS[trick], isDodged: false });
  state.events.push({ type: 'thrown', player: index, trick }, { type: 'trickWarns', player: victim, trick, by: index });
  return true;
}

export function dropInTheRing({ players, events }: MatchState, { trick, by, victim: aimedAt, x, z }: Threat): Blow[] {
  const blows = players.flatMap((player, victim): Blow[] => {
    const distance = lengthOf(player.x - x, player.z - z);
    return victim === by || player.mode === 'out' || distance > RING.radius ? [] : [{ victim, by, trick, distance }];
  });
  if (blows.length === 0) events.push({ type: 'trickMisses', player: aimedAt, trick, by, why: 'short' });
  return blows;
}
