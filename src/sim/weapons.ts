import { letGo } from './dogs';
import { lengthOf } from './math';
import { centreX, centreZ } from './space';
import { CHASER, WEAPON } from './tuning';
import type { Level, MatchState } from './types';

const FRONT = 0.5;

export function isInAim(
  thrower: { x: number; z: number; facingX: number; facingZ: number },
  target: { x: number; z: number },
): boolean {
  const toX = target.x - thrower.x;
  const toZ = target.z - thrower.z;
  const distance = lengthOf(toX, toZ);
  if (distance > WEAPON.reach) return false;
  return toX * thrower.facingX + toZ * thrower.facingZ >= distance * FRONT;
}

export function useWeapon(state: MatchState, index: number): void {
  const player = state.players[index];
  const { chaser } = state;
  if (!player.armed || chaser.mode === 'defeated' || !isInAim(player, chaser)) {
    state.events.push({ type: 'gesture', player: index });
    return;
  }
  if (chaser.mode === 'biting' && chaser.target !== null) letGo(state, chaser.target);
  player.armed = false;
  player.carries = null;
  chaser.mode = 'defeated';
  chaser.modeTicks = CHASER.returnTicks;
  chaser.target = null;
  state.events.push({ type: 'chaserDefeated', player: index });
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
