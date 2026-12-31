import { TICK_RATE } from '../tuning';
import type { MapId } from '../types';
import type { EffectId, ItemId, Threat, TrickId } from './types';

export interface Effect {
  ticks: number;
  pace: number;
  grip: number;
  turn: 'gift' | 'harm' | null;
  isHelpless: boolean;
}

const PLAIN: Effect = { ticks: 0, pace: 1, grip: 1, turn: null, isHelpless: false };
const GIFT: Effect = { ...PLAIN, turn: 'gift' };
const HARM: Effect = { ...PLAIN, turn: 'harm' };

export const EFFECTS: Record<EffectId, Effect> = {
  flame: { ...GIFT, ticks: 180 },
  umbrella: { ...PLAIN, ticks: 720 },
  garlic: { ...GIFT, ticks: 360 },
  herbs: { ...GIFT, ticks: 180, pace: 1.5 },
  pepper: { ...GIFT, ticks: 120, pace: 1.4 },
  rush: { ...PLAIN, ticks: 90, pace: 1.35 },
  slapped: { ...HARM, ticks: 60, pace: 0.7 },
  scalded: { ...HARM, ticks: 60, pace: 0.6 },
  slipping: { ...HARM, ticks: 42, grip: 0.18, isHelpless: true },
  seated: { ...HARM, ticks: 42, isHelpless: true },
  inked: { ...HARM, ticks: 150 },
  drizzled: { ...HARM, ticks: 300, pace: 0.9, grip: 1 / 3 },
  gripped: { ...HARM, ticks: 42, isHelpless: true },
  winded: { ...PLAIN, ticks: 24, pace: 0.8 },
  grazed: { ...PLAIN, ticks: 18, pace: 0.7 },
  bumped: { ...PLAIN, ticks: 30, pace: 0.6 },
  wet: { ...PLAIN, ticks: 2, grip: 1 / 3 },
};

export interface Trick {
  effect: EffectId;
  isJumped: boolean;
  isStoppedByUmbrella: boolean;
  againTicks: number;
}

export const TRICKS: Record<TrickId, Trick> = {
  slap: { effect: 'slapped', isJumped: true, isStoppedByUmbrella: false, againTicks: 480 },
  chestnut: { effect: 'scalded', isJumped: false, isStoppedByUmbrella: true, againTicks: 0 },
  loaf: { effect: 'scalded', isJumped: false, isStoppedByUmbrella: true, againTicks: 0 },
  fire: { effect: 'scalded', isJumped: true, isStoppedByUmbrella: false, againTicks: 0 },
  platano: { effect: 'slipping', isJumped: true, isStoppedByUmbrella: false, againTicks: 0 },
  orballo: { effect: 'drizzled', isJumped: false, isStoppedByUmbrella: true, againTicks: 0 },
  vieira: { effect: 'seated', isJumped: true, isStoppedByUmbrella: true, againTicks: 0 },
  tinta: { effect: 'inked', isJumped: false, isStoppedByUmbrella: true, againTicks: 0 },
  polbo: { effect: 'gripped', isJumped: true, isStoppedByUmbrella: false, againTicks: 0 },
};

export interface Item {
  group: 'defence' | 'advance' | 'floor' | 'distance';
  weightAhead: number;
  weightBehind: number;
  isFar: boolean;
}

export const ITEMS: Record<ItemId, Item> = {
  queimada: { group: 'defence', weightAhead: 3, weightBehind: 1, isFar: false },
  paraugas: { group: 'defence', weightAhead: 3, weightBehind: 1, isFar: false },
  allo: { group: 'defence', weightAhead: 2, weightBehind: 2, isFar: false },
  herbas: { group: 'advance', weightAhead: 1, weightBehind: 3, isFar: false },
  pemento: { group: 'advance', weightAhead: 1, weightBehind: 3, isFar: false },
  platano: { group: 'floor', weightAhead: 3, weightBehind: 1, isFar: false },
  orballo: { group: 'floor', weightAhead: 2, weightBehind: 4, isFar: true },
  vieira: { group: 'distance', weightAhead: 1, weightBehind: 2, isFar: false },
  tinta: { group: 'distance', weightAhead: 2, weightBehind: 4, isFar: true },
  polbo: { group: 'distance', weightAhead: 1, weightBehind: 3, isFar: false },
};

export const TRICK_LIMITS = {
  calmTicks: 600,
  respiteTicks: 240,
  farTicks: 720,
  mostHits: 3,
  hitsWithin: 3600,
  cellsFromExit: 3,
  afterDanceTicks: 20,
  afterFallTicks: 20,
};

export const FAIR_ROWS: readonly (readonly ItemId[])[] = [
  ['queimada', 'pemento', 'platano', 'tinta'],
  ['paraugas', 'herbas', 'orballo', 'vieira'],
  ['allo', 'pemento', 'platano', 'polbo'],
];

export const FIRST_FAIR: readonly ItemId[] = ['queimada', 'platano', 'pemento'];

export const SPECIALITIES: Record<MapId, { item: ItemId; spare: ItemId }> = {
  porto: { item: 'polbo', spare: 'tinta' },
  redes: { item: 'platano', spare: 'orballo' },
  coruna: { item: 'tinta', spare: 'polbo' },
  vigo: { item: 'vieira', spare: 'tinta' },
  corme: { item: 'orballo', spare: 'platano' },
  santiago: { item: 'paraugas', spare: 'queimada' },
  castros: { item: 'allo', spare: 'paraugas' },
};

export const BASKETS = {
  onEachWay: 3,
  offTheWays: 2,
  cellsFromCentre: 5,
  pastTheRow: 0.5,
  beforeTheFoot: 1.6,
  reach: 0.9,
};

export const SLAP = {
  startReach: 1.4,
  landReach: 2,
  warnTicks: 21,
  againTicks: 360,
};

export const SHELL = {
  speed: 10 / TICK_RATE,
  radius: 0.35,
  reach: 0.7,
  bounces: 3,
  ticks: 180,
  warnReach: 9,
  spinTicks: 20,
  noticeTicks: 20,
  bouncesBeforeOwn: 2,
};

export const WARN_TICKS: Record<Threat['trick'], number> = {
  chestnut: 36,
  loaf: 36,
  fire: 30,
  orballo: 48,
  tinta: 48,
  polbo: 30,
};

export const RING = {
  radius: 0.65,
};

export const PEEL = {
  behind: 0.8,
  reach: 0.5,
  ticks: 1200,
  mostOwn: 2,
  most: 6,
};

export const PEPPER = {
  hotShare: 1 / 3,
};

export const FIRE = {
  ticks: 60,
  reach: 3,
  halfWidth: 0.9,
};

export const SWAY = {
  width: 0.7,
  ticks: 72,
};

export const GARLIC = {
  keepsAway: 4,
};

export const ARM = {
  reach: 7,
  landReach: 8,
  shakesToFree: 2,
  leastTicks: 24,
};

export const INK = {
  shakenTicks: 18,
  mostShakes: 5,
};

export const CLOUD = {
  passReach: 1.2,
  returnTicks: 60,
  puddleTicks: 240,
  puddleRadius: 0.9,
  puddleGap: 1.4,
};
