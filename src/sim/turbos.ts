import { lengthOf } from './math';
import { isCarried } from './setbacks';
import { grant } from './tricks/effects';
import type { Level, MatchState } from './types';

export interface Turbo {
  cell: number;
  x: number;
  z: number;
}

export interface Sip {
  turbo: number;
  readyAt: number;
}

export const TURBOS = {
  aside: 0.65,
  reach: 1,
  againTicks: 720,
};

export function meetTurbos(level: Level, state: MatchState): void {
  if (level.turbos.length === 0) return;
  state.players.forEach((player, index) => {
    player.sips = player.sips.filter(({ readyAt }) => readyAt > state.tick);
    if (player.mode !== 'running' || player.heldBy !== null || isCarried(player)) return;
    const turbo = level.turbos.findIndex(({ x, z }) => lengthOf(player.x - x, player.z - z) < TURBOS.reach);
    if (turbo < 0 || player.sips.some((sip) => sip.turbo === turbo)) return;
    grant(player, 'rush');
    player.sips.push({ turbo, readyAt: state.tick + TURBOS.againTicks });
    state.events.push({ type: 'turbo', player: index, turbo });
  });
}
