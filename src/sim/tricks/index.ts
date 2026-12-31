import type { Level, MatchState } from '../types';
import { landBlows, turnOf } from './blows';
import { ITEMS, TRICK_LIMITS } from './tables';
import type { Ask, Blow, ItemId, TrickRules, Tricks } from './types';

export type Move = (level: Level, state: MatchState, index: number) => Blow[] | null;

const TRICK_SEED = 48271;

export const NO_TRICKS: TrickRules = { slaps: false, items: false };

export const ITEM_MOVES: Partial<Record<ItemId, Move>> = {};

export function createTricks(level: Level, rules: TrickRules): Tricks | null {
  if (!rules.slaps && !rules.items) return null;
  const seed = Math.imul(level.seed + 1, TRICK_SEED);
  return { rules: { ...rules }, seed, farReadyAt: TRICK_LIMITS.calmTicks, bodies: [], hits: [] };
}

function useItem(level: Level, state: MatchState, tricks: Tricks, index: number): Blow[] | null {
  const player = state.players[index];
  const { item } = player;
  if (item === null) return null;
  const { isFar } = ITEMS[item];
  if (isFar && state.tick < tricks.farReadyAt) {
    state.events.push({ type: 'itemWaits', player: index, item });
    return [];
  }
  const blows = ITEM_MOVES[item]?.(level, state, index) ?? null;
  if (blows === null) return null;
  player.item = null;
  if (isFar) tricks.farReadyAt = state.tick + TRICK_LIMITS.farTicks;
  state.events.push({ type: 'itemUsed', player: index, item });
  return blows;
}

function answer(level: Level, state: MatchState, tricks: Tricks, { player, button }: Ask): Blow[] {
  const blows = useItem(level, state, tricks, player);
  if (blows === null && button === 'act') state.events.push({ type: 'gesture', player });
  return blows ?? [];
}

export function stepTricks(level: Level, state: MatchState, asks: readonly Ask[]): void {
  const { tricks } = state;
  if (tricks === null) return;
  const inTurn = [...asks].sort((a, b) => turnOf(state, tricks, a.player) - turnOf(state, tricks, b.player));
  landBlows(
    level,
    state,
    tricks,
    inTurn.flatMap((ask) => answer(level, state, tricks, ask)),
  );
}
