import { letGo } from './dogs';
import { lengthOf } from './math';
import { centreX, centreZ } from './space';
import { CHASER, WEAPON } from './tuning';
import type { Level, MatchState, PlayerState } from './types';

export function isWithinThrow(thrower: { x: number; z: number }, target: { x: number; z: number }): boolean {
  return lengthOf(target.x - thrower.x, target.z - thrower.z) <= WEAPON.reach;
}

function turnTowards(player: PlayerState, { x, z }: { x: number; z: number }): void {
  const distance = lengthOf(x - player.x, z - player.z);
  player.throwTicks = WEAPON.throwTicks;
  if (distance === 0) return;
  player.facingX = (x - player.x) / distance;
  player.facingZ = (z - player.z) / distance;
}

export function letFly(player: PlayerState, target: { x: number; z: number }): void {
  turnTowards(player, target);
  player.armed = false;
  player.carries = null;
}

export function throwAtChaser(state: MatchState, index: number): boolean {
  const player = state.players[index];
  const { chaser } = state;
  if (!player.armed || chaser.mode === 'defeated' || !isWithinThrow(player, chaser)) return false;
  if (chaser.mode === 'biting' && chaser.target !== null) letGo(state, chaser.target);
  letFly(player, chaser);
  chaser.mode = 'defeated';
  chaser.modeTicks = CHASER.returnTicks;
  chaser.target = null;
  state.events.push({ type: 'chaserDefeated', player: index });
  return true;
}

export function collectWeapons(level: Level, state: MatchState): void {
  state.players.forEach((player, index) => {
    if (player.mode !== 'running' || player.armed) return;
    const weapon = level.weapons.findIndex(
      (cell, candidate) =>
        state.weapons[candidate].readyAt <= state.tick &&
        lengthOf(player.x - centreX(level.size, cell), player.z - centreZ(level.size, cell)) < WEAPON.pickupRadius,
    );
    if (weapon < 0) return;
    player.armed = true;
    player.carries = 'chestnut';
    state.weapons[weapon].readyAt = state.tick + WEAPON.regrowTicks;
    state.events.push({ type: 'pickup', player: index, weapon });
  });
}
