import type { EffectId, ItemId, TrickId } from './types';

export interface Effect {
  ticks: number;
  pace: number;
  grip: number;
  turn: 'gift' | 'harm' | null;
  isHelpless: boolean;
  shields: boolean;
}

const PLAIN: Effect = { ticks: 0, pace: 1, grip: 1, turn: null, isHelpless: false, shields: false };
const GIFT: Effect = { ...PLAIN, turn: 'gift' };
const HARM: Effect = { ...PLAIN, turn: 'harm' };

export const EFFECTS: Record<EffectId, Effect> = {
  flame: { ...GIFT, ticks: 180, shields: true },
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
};
