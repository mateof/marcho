import type { Level, MatchState } from '../types';
import { layBaskets, openBaskets } from './baskets';
import { landBlows, turnOf } from './blows';
import { grant } from './effects';
import { fairOf } from './fair';
import { rollOn, rollShell, settleShells } from './shells';
import { bringHandsDown, raiseHand } from './slaps';
import { ITEMS, TRICK_LIMITS } from './tables';
import type { Ask, Blow, ItemId, TrickRules, Tricks } from './types';

export type Move = (level: Level, state: MatchState, index: number) => Blow[] | null;

const TRICK_SEED = 48271;

export const NO_TRICKS: TrickRules = { slaps: false, items: false };

export const ITEM_MOVES: Partial<Record<ItemId, Move>> = {
  queimada: (_level, state, index) => {
    grant(state.players[index], 'flame');
    return [];
  },
  vieira: rollShell,
};

export function atTheFair(race: Parameters<typeof fairOf>[0]): ItemId[] {
  return fairOf(race).filter((item) => ITEM_MOVES[item] !== undefined);
}

export function createTricks(level: Level, players: number, rules: TrickRules): Tricks | null {
  if (!rules.slaps && !rules.items) return null;
  const seed = Math.imul(level.seed + 1, TRICK_SEED);
  return {
    rules: { ...rules },
    seed,
    fair: rules.items ? atTheFair(level) : [],
    baskets: rules.items ? layBaskets(level, { seed }) : [],
    lastItems: Array.from({ length: players }, () => null),
    slaps: [],
    slapReadyAt: Array.from({ length: players }, () => 0),
    farReadyAt: TRICK_LIMITS.calmTicks,
    bodiesMade: 0,
    bodies: [],
    hits: [],
  };
}

export function isItemReady(state: MatchState, index: number): boolean {
  const { item } = state.players[index];
  const { tricks, tick } = state;
  if (item === null || tricks === null) return false;
  if (ITEMS[item].isFar) return tick >= tricks.farReadyAt;
  return item !== 'vieira' || !tricks.bodies.some(({ trick, by }) => trick === 'vieira' && by === index);
}

function useItem(level: Level, state: MatchState, tricks: Tricks, index: number): Blow[] | null {
  const player = state.players[index];
  const { item } = player;
  if (item === null) return null;
  const { isFar } = ITEMS[item];
  if (!isItemReady(state, index)) {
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
  if (button === 'act' && raiseHand(level, state, tricks, player)) return [];
  const blows = useItem(level, state, tricks, player);
  if (blows === null && button === 'act') state.events.push({ type: 'gesture', player });
  return blows ?? [];
}

export function stepTricks(level: Level, state: MatchState, asks: readonly Ask[]): void {
  const { tricks } = state;
  if (tricks === null) return;
  const shells = rollOn(level, state, tricks);
  const slaps = bringHandsDown(level, state, tricks);
  const inTurn = [...asks].sort((a, b) => turnOf(state, tricks, a.player) - turnOf(state, tricks, b.player));
  const asked = inTurn.flatMap((ask) => answer(level, state, tricks, ask));
  settleShells(tricks, shells, landBlows(level, state, tricks, [...shells, ...slaps, ...asked]));
  openBaskets(level, state, tricks);
}
