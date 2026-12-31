import type { RandomSource } from '../random';

export const ITEM_IDS = ['queimada', 'paraugas', 'allo', 'herbas', 'pemento', 'platano', 'orballo', 'vieira', 'tinta', 'polbo'] as const;

export type ItemId = (typeof ITEM_IDS)[number];

export const EFFECT_IDS = [
  'flame',
  'umbrella',
  'garlic',
  'herbs',
  'pepper',
  'rush',
  'slapped',
  'scalded',
  'slipping',
  'seated',
  'inked',
  'drizzled',
  'gripped',
  'winded',
  'grazed',
  'bumped',
] as const;

export type EffectId = (typeof EFFECT_IDS)[number];

export type Effects = Record<EffectId, number>;

export const TRICK_IDS = ['slap', 'chestnut', 'loaf', 'fire', 'platano', 'orballo', 'vieira', 'tinta', 'polbo'] as const;

export type TrickId = (typeof TRICK_IDS)[number];

export interface TrickRules {
  slaps: boolean;
  items: boolean;
}

export interface Hit {
  tick: number;
  victim: number;
  by: number;
  trick: TrickId;
}

export interface TrickBody {
  id: number;
  trick: TrickId;
  by: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  ticksLeft: number;
  bouncesLeft: number;
  warned: number[];
  passed: number[];
}

export interface Basket {
  cell: number;
  openedBy: number[];
}

export interface Slap {
  by: number;
  victim: number;
  ticksLeft: number;
}

export interface Tricks extends RandomSource {
  rules: TrickRules;
  fair: ItemId[];
  baskets: Basket[];
  lastItems: (ItemId | null)[];
  slaps: Slap[];
  slapReadyAt: number[];
  farReadyAt: number;
  bodiesMade: number;
  bodies: TrickBody[];
  hits: Hit[];
}

export interface Blow {
  victim: number;
  by: number;
  trick: TrickId;
  distance: number;
}

export type Verdict = 'hit' | 'umbrella' | 'jumped' | 'spared' | 'unfair';

export interface Ask {
  player: number;
  button: 'act' | 'item';
}

export type TrickEvent =
  | { type: 'basket'; player: number; basket: number; item: ItemId }
  | { type: 'itemUsed'; player: number; item: ItemId }
  | { type: 'itemWaits'; player: number; item: ItemId }
  | { type: 'trickWarns'; player: number; trick: TrickId; by: number }
  | { type: 'trick'; player: number; trick: TrickId; by: number }
  | { type: 'trickMisses'; player: number; trick: TrickId; by: number; why: 'jumped' | 'spared' | 'short' }
  | { type: 'umbrellaFlips'; player: number; trick: TrickId | 'gull' }
  | { type: 'effectEnds'; player: number; effect: EffectId };
