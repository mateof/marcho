import { letGo } from '../dogs';
import type { Level, MatchState, PlayerInput } from '../types';
import { armTargetOf, reachOut } from './arms';
import { layBaskets, openBaskets } from './baskets';
import { landBlows, turnOf, watchTheFeet } from './blows';
import { drift, hasRivalsInside, sendCloud, squirtInk } from './clouds';
import { grant } from './effects';
import { fairOf } from './fair';
import { canDropPeel, dropPeel, treadOnPeels } from './peels';
import { burn, eatPepper } from './peppers';
import { shakeOff } from './shakes';
import { rollOn, rollShell } from './shells';
import { bringHandsDown, raiseHand } from './slaps';
import { ITEMS, TRICK_LIMITS } from './tables';
import { comeTrue } from './threats';
import { throwAtRival } from './throws';
import type { Ask, Blow, EffectId, ItemId, TrickRules, Tricks } from './types';

export type Move = (level: Level, state: MatchState, index: number) => Blow[] | null;

const TRICK_SEED = 48271;

export const NO_TRICKS: TrickRules = { slaps: false, items: false };

const givesItself =
  (effect: EffectId): Move =>
  (_level, state, index) => {
    grant(state.players[index], effect);
    return [];
  };

export const ITEM_MOVES: Partial<Record<ItemId, Move>> = {
  queimada: givesItself('flame'),
  paraugas: givesItself('umbrella'),
  allo: (level, state, index) => {
    if (state.players[index].bittenTicks > 0) letGo(state, index);
    return givesItself('garlic')(level, state, index);
  },
  herbas: givesItself('herbs'),
  pemento: eatPepper,
  platano: dropPeel,
  orballo: sendCloud,
  vieira: rollShell,
  tinta: squirtInk,
  polbo: reachOut,
};

export function createTricks(level: Level, players: number, rules: TrickRules): Tricks | null {
  if (!rules.slaps && !rules.items) return null;
  const seed = Math.imul(level.seed + 1, TRICK_SEED);
  return {
    rules: { ...rules },
    seed,
    fair: rules.items ? fairOf(level) : [],
    baskets: rules.items ? layBaskets(level, { seed }) : [],
    lastItems: Array.from({ length: players }, () => null),
    slaps: [],
    slapReadyAt: Array.from({ length: players }, () => 0),
    threats: [],
    cloud: null,
    puddles: [],
    shakes: Array.from({ length: players }, () => ({ x: 0, z: 0, count: 0 })),
    farReadyAt: TRICK_LIMITS.calmTicks,
    bodiesMade: 0,
    bodies: [],
    hits: [],
    dancedAt: Array.from({ length: players }, () => 0),
    fellAt: Array.from({ length: players }, () => 0),
    landedAt: Array.from({ length: players }, () => 0),
  };
}

export type Hitch = 'itemWaits' | 'nobodyInRange' | 'badSpot' | 'nobodyLeft';

export function hitchOf(level: Level, state: MatchState, item: ItemId, index: number): Hitch | null {
  const { tricks, tick } = state;
  if (tricks === null) return 'itemWaits';
  if ((ITEMS[item].isFar || item === 'polbo') && !hasRivalsInside(state, index)) return 'nobodyLeft';
  if (ITEMS[item].isFar) return tick >= tricks.farReadyAt ? null : 'itemWaits';
  if (item === 'platano') return canDropPeel(level, state, index) ? null : 'badSpot';
  if (item === 'polbo') return armTargetOf(level, state, index) !== null ? null : 'nobodyInRange';
  return item === 'vieira' && tricks.bodies.some(({ trick, by }) => trick === 'vieira' && by === index) ? 'itemWaits' : null;
}

export function isItemReady(level: Level, state: MatchState, index: number): boolean {
  const { item } = state.players[index];
  return item !== null && hitchOf(level, state, item, index) === null;
}

function useItem(level: Level, state: MatchState, tricks: Tricks, index: number): Blow[] | null {
  const player = state.players[index];
  const { item } = player;
  if (item === null) return null;
  const { isFar } = ITEMS[item];
  if (!isItemReady(level, state, index)) {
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
  if (button === 'act' && (raiseHand(level, state, tricks, player) || throwAtRival(level, state, tricks, player))) return [];
  const blows = useItem(level, state, tricks, player);
  if (blows === null && button === 'act') state.events.push({ type: 'gesture', player });
  return blows ?? [];
}

export function stepTricks(level: Level, state: MatchState, asks: readonly Ask[], inputs: readonly (PlayerInput | undefined)[]): void {
  const { tricks } = state;
  if (tricks === null) return;
  watchTheFeet(state, tricks);
  shakeOff(level, state, tricks, inputs);
  const inTheAir = [rollOn(level, state, tricks), treadOnPeels(state, tricks), burn(level, state, tricks), drift(level, state, tricks), comeTrue(level, state, tricks), bringHandsDown(level, state, tricks)];
  const inTurn = [...asks].sort((a, b) => turnOf(state, tricks, a.player) - turnOf(state, tricks, b.player));
  const asked = inTurn.flatMap((ask) => answer(level, state, tricks, ask));
  landBlows(level, state, tricks, [...inTheAir.flat(), ...asked]);
  tricks.bodies = tricks.bodies.filter(({ ticksLeft }) => ticksLeft > 0);
  openBaskets(level, state, tricks);
}
