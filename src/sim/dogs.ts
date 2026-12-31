import { lengthOf } from './math';
import { cellAt, keepInCell } from './space';
import { DOGS, PENALTY } from './tuning';
import type { Level, MatchState } from './types';

const DRAGGED_BEHIND = 0.6;

export function isDog({ chaser }: Pick<Level, 'chaser'>): boolean {
  return chaser === 'cans';
}

function sit(state: MatchState, index: number): void {
  state.chaser.mode = 'sitting';
  state.chaser.modeTicks = DOGS.sitTicks;
  state.chaser.target = null;
  state.events.push({ type: 'dogSits', player: index });
}

export function bite(state: MatchState, index: number): void {
  const player = state.players[index];
  if (player.shoutTicks > DOGS.shoutWait - DOGS.shoutTicks) {
    sit(state, index);
    return;
  }
  player.bittenTicks = DOGS.bittenTicks;
  player.shouts = 0;
  state.chaser.mode = 'biting';
  state.chaser.target = index;
  state.events.push({ type: 'bite', player: index });
}

export function letGo(state: MatchState, index: number): void {
  const player = state.players[index];
  player.bittenTicks = 0;
  player.isPatched = true;
  player.shieldTicks = PENALTY.shieldTicks;
  if (state.chaser.mode === 'biting' && state.chaser.target === index) {
    state.chaser.mode = 'returning';
    state.chaser.target = null;
  }
  state.events.push({ type: 'letGo', player: index });
}

export function stepBite(level: Level, state: MatchState): void {
  const { chaser } = state;
  const index = chaser.target!;
  const player = state.players[index];
  if (player.mode === 'reeled' || player.mode === 'out' || player.heldBy !== null || player.fall?.into === 'drop' || player.slide !== null) {
    letGo(state, index);
    return;
  }
  chaser.x = player.x - player.facingX * DRAGGED_BEHIND;
  chaser.z = player.z - player.facingZ * DRAGGED_BEHIND;
  keepInCell(level.size, chaser, cellAt(level.size, player.x, player.z));
  chaser.facingX = player.facingX;
  chaser.facingZ = player.facingZ;
  player.bittenTicks -= 1;
  if (player.bittenTicks <= 0) letGo(state, index);
}

export function shoutAtDogs(level: Level, state: MatchState, index: number): boolean {
  const player = state.players[index];
  const { chaser } = state;
  if (!isDog(level)) return false;
  if (player.bittenTicks > 0) {
    player.shouts += 1;
    state.events.push({ type: 'shout', player: index, count: player.shouts });
    if (player.shouts >= DOGS.shoutsToFree) letGo(state, index);
    return true;
  }
  if (chaser.mode !== 'chasing' && chaser.mode !== 'warning') return false;
  if (lengthOf(chaser.x - player.x, chaser.z - player.z) > DOGS.shoutReach) return false;
  if (player.shoutTicks > 0) return true;
  player.shoutTicks = DOGS.shoutWait;
  state.events.push({ type: 'shout', player: index, count: 0 });
  return true;
}
