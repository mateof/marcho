import type { Difficulty, RouteKind } from '../types';

export type Penalty =
  | { type: 'stun'; ticks: number; pushSpeed: number; pushes?: 'along' }
  | { type: 'hold'; ticks: number }
  | { type: 'fling'; ticks: number }
  | { type: 'ride' }
  | { type: 'reel'; to: 'knot' | 'centre' };

export interface CrossingCost {
  delay: number;
  fails: number;
}

export type Pulse = readonly [start: number, ticks: number];

export interface Roaming {
  speed: number;
  fewestCells: number;
  mostCells: number;
}

export interface Drag {
  pace: number;
  biteTicks: number;
}

export interface HazardVariant {
  period: number;
  activeTicks: number;
  warnTicks: number;
  jumpable: boolean;
  pulses?: readonly Pulse[];
  givesLoaf?: true;
  roams?: Roaming;
  difficulties: readonly Difficulty[];
  routes: readonly RouteKind[];
  penalty: Record<Difficulty, Penalty>;
  costs: Record<Difficulty, CrossingCost>;
}

export interface Contact {
  turn: number;
  along: number;
  across: number;
  height: number;
  isMoving: boolean;
  isActive: boolean;
}

export interface Mechanic {
  reach: number;
  isSolid: boolean;
  shape: Record<string, number>;
  demands?: 'stillness' | 'jumping';
  isAlwaysThere?: true;
  isGreeter?: true;
  drag?: Drag;
  flings?: (turn: number) => 1 | -1;
  bodyAt?: (turn: number) => number;
  touches: (variant: HazardVariant, contact: Contact) => boolean;
  variants: Record<string, HazardVariant>;
}

export const TOUCH_RADIUS = 0.3;

export function always(penalty: Penalty): Record<Difficulty, Penalty> {
  return { easy: penalty, normal: penalty, hard: penalty };
}
