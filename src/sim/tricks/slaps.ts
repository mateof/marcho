import { lengthOf } from '../math';
import { neighbour, SIDES } from '../maze/grid';
import { isCarried } from '../setbacks';
import { cellAt } from '../space';
import type { Level, MatchState, PlayerState } from '../types';
import { canBeHit, isFairVictim } from './blows';
import { grant, isHelpless } from './effects';
import { isLevelWay } from './lines';
import { SLAP } from './tables';
import type { Blow, Tricks } from './types';

const HALF_OF_A_RIGHT_ANGLE = Math.sqrt(0.5);

type Spot = Pick<PlayerState, 'x' | 'z'>;

export function isAtHand(
  grid: { size: number; passages: ArrayLike<number> },
  from: Spot & Pick<PlayerState, 'facingX' | 'facingZ'>,
  to: Spot,
  reach: number,
): boolean {
  const gapX = to.x - from.x;
  const gapZ = to.z - from.z;
  const distance = lengthOf(gapX, gapZ);
  if (distance > reach || gapX * from.facingX + gapZ * from.facingZ < distance * HALF_OF_A_RIGHT_ANGLE) return false;
  const here = cellAt(grid.size, from.x, from.z);
  const there = cellAt(grid.size, to.x, to.z);
  if (here < 0 || there < 0) return false;
  return here === there || SIDES.some((side) => neighbour(grid.size, here, side) === there && isLevelWay(grid, here, side));
}

export function slapTargetOf(level: Level, state: MatchState, index: number): number | null {
  const { tricks, players } = state;
  if (!tricks?.rules.slaps || tricks.slapReadyAt[index] > state.tick) return null;
  let nearest: number | null = null;
  let least = Infinity;
  players.forEach((other, victim) => {
    if (victim === index || !isAtHand(level, players[index], other, SLAP.startReach) || !canBeHit(level, state, tricks, victim, 'slap')) return;
    const distance = lengthOf(other.x - players[index].x, other.z - players[index].z);
    if (distance >= least) return;
    nearest = victim;
    least = distance;
  });
  return nearest;
}

export function raiseHand(level: Level, state: MatchState, tricks: Tricks, index: number): boolean {
  const victim = slapTargetOf(level, state, index);
  if (victim === null) return false;
  tricks.slaps.push({ by: index, victim, ticksLeft: SLAP.warnTicks });
  tricks.slapReadyAt[index] = state.tick + SLAP.againTicks;
  state.events.push({ type: 'trickWarns', player: victim, trick: 'slap', by: index });
  return true;
}

export function hasFreeHand(player: PlayerState): boolean {
  return player.mode === 'running' && player.heldBy === null && player.bittenTicks === 0 && !isCarried(player) && !isHelpless(player);
}

export function mostSpeedBehindVictim(level: Level, state: MatchState, index: number): number {
  const { tricks, players } = state;
  const slap = tricks?.slaps.find(({ by }) => by === index);
  if (!slap || !isFairVictim(level, state, slap.victim) || !isAtHand(level, players[index], players[slap.victim], SLAP.landReach)) return Infinity;
  return lengthOf(players[slap.victim].vx, players[slap.victim].vz);
}

export function bringHandsDown(level: Level, state: MatchState, tricks: Tricks): Blow[] {
  const blows: Blow[] = [];
  tricks.slaps = tricks.slaps.filter(({ by }) => hasFreeHand(state.players[by]));
  for (const slap of tricks.slaps) {
    const { by, victim } = slap;
    slap.ticksLeft -= 1;
    if (slap.ticksLeft > 0) continue;
    if (!isFairVictim(level, state, victim)) {
      tricks.slapReadyAt[by] = state.tick;
      continue;
    }
    const slapper = state.players[by];
    const target = state.players[victim];
    grant(slapper, 'winded');
    if (isAtHand(level, slapper, target, SLAP.landReach)) {
      blows.push({ victim, by, trick: 'slap', distance: lengthOf(target.x - slapper.x, target.z - slapper.z) });
    } else state.events.push({ type: 'trickMisses', player: victim, trick: 'slap', by, why: 'short' });
  }
  tricks.slaps = tricks.slaps.filter(({ ticksLeft }) => ticksLeft > 0);
  return blows;
}
