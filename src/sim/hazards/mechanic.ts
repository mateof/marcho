import type { Difficulty, RouteKind } from '../types';

export type Penalty =
  | { type: 'stun'; ticks: number; pushSpeed: number }
  | { type: 'reel'; to: 'knot' | 'centre' };

export interface CrossingCost {
  delay: number;
  fails: number;
}

export interface HazardVariant {
  period: number;
  activeTicks: number;
  warnTicks: number;
  jumpable: boolean;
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
}

export interface Mechanic {
  reach: number;
  isSolid: boolean;
  shape: Record<string, number>;
  touches: (variant: HazardVariant, contact: Contact) => boolean;
  variants: Record<string, HazardVariant>;
}

export const TOUCH_RADIUS = 0.3;

export function always(penalty: Penalty): Record<Difficulty, Penalty> {
  return { easy: penalty, normal: penalty, hard: penalty };
}
