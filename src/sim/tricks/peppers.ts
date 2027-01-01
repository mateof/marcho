import { lengthOf } from '../math';
import { nextRandom } from '../random';
import { shooChaser } from '../chaser';
import type { Level, MatchState, PlayerState } from '../types';
import { addBody } from './bodies';
import { grant } from './effects';
import { hasFreeHand, isAtHand } from './slaps';
import { FIRE, PEPPER, WARN_TICKS } from './tables';
import type { Blow, Tricks } from './types';

const TICK_SEED = 15487469;
const PLACE_SEED = 49979687;

export function isHot({ seed }: Tricks, tick: number, place: number): boolean {
  return nextRandom({ seed: seed ^ Math.imul(tick + 1, TICK_SEED) ^ Math.imul(place + 1, PLACE_SEED) }) < PEPPER.hotShare;
}

export function eatPepper(_level: Level, state: MatchState, index: number): Blow[] {
  const tricks = state.tricks!;
  const player = state.players[index];
  if (!isHot(tricks, state.tick, player.place)) {
    grant(player, 'pepper');
    return [];
  }
  tricks.threats.push({ trick: 'fire', by: index, victim: index, x: player.x, z: player.z, ticksLeft: WARN_TICKS.fire, isDodged: false });
  state.events.push({ type: 'pepperBurns', player: index });
  return [];
}

export function breatheFire({ players }: MatchState, tricks: Tricks, by: number): Blow[] {
  const { x, z, facingX, facingZ } = players[by];
  addBody(tricks, { trick: 'fire', by, x, z, vx: facingX, vz: facingZ, ticksLeft: FIRE.ticks, bouncesLeft: 0, passed: [by] });
  return [];
}

export function isInTheFire(level: Level, breather: PlayerState, spot: { x: number; z: number }): boolean {
  const { x, z, facingX, facingZ } = breather;
  const aside = Math.abs((spot.x - x) * facingZ - (spot.z - z) * facingX);
  return aside < FIRE.halfWidth && isAtHand(level, breather, spot, FIRE.reach);
}

export function burn(level: Level, state: MatchState, tricks: Tricks): Blow[] {
  const blows: Blow[] = [];
  for (const fire of tricks.bodies) {
    if (fire.trick !== 'fire') continue;
    const breather = state.players[fire.by];
    fire.ticksLeft = hasFreeHand(breather) ? fire.ticksLeft - 1 : 0;
    Object.assign(fire, { x: breather.x, z: breather.z, vx: breather.facingX, vz: breather.facingZ });
    if (fire.ticksLeft === 0) continue;
    const warnedAt = state.tick - (FIRE.ticks - fire.ticksLeft) - WARN_TICKS.fire;
    if (isInTheFire(level, breather, state.chaser)) shooChaser(state);
    state.players.forEach((player, victim) => {
      if (player.mode === 'out' || fire.passed.includes(victim) || !isInTheFire(level, breather, player)) return;
      const settle = (): number => fire.passed.push(victim);
      blows.push({ victim, by: fire.by, trick: 'fire', distance: lengthOf(player.x - breather.x, player.z - breather.z), warnedAt, settle });
    });
  }
  return blows;
}
