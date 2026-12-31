import type { Basket, Slap, TrickBody, TrickId } from '../../sim/tricks/types';
import type { MatchState } from '../../sim/types';

export interface Threat {
  trick: TrickId;
  by: number;
  victim: number;
  x: number;
  z: number;
  ticksLeft: number;
}

interface Cloud {
  holder: number;
  ticksLeft: number;
}

interface Puddle {
  x: number;
  z: number;
  ticksLeft: number;
}

export interface Plot {
  baskets: readonly Basket[];
  slaps: readonly Slap[];
  bodies: readonly TrickBody[];
  threats?: readonly Threat[];
  cloud?: Cloud | null;
  puddles?: readonly Puddle[];
}

export const WARNS: Partial<Record<TrickId, number>> = { chestnut: 36, loaf: 36, fire: 30, orballo: 48, tinta: 48, polbo: 30 };
export const FIRE_TICKS = 60;
export const FIRE_REACH = 3;
export const RING_RADIUS = 0.65;
export const PUDDLE_RADIUS = 0.9;
export const GARLIC_REACH = 4;

export const plotOf = ({ tricks }: Pick<MatchState, 'tricks'>): Plot | null => tricks;

export function isInked(state: MatchState, index: number): boolean {
  return state.players[index].effects.inked > 0 || (plotOf(state)?.threats ?? []).some(({ trick, victim }) => trick === 'tinta' && victim === index);
}

export const comingShare = ({ trick, ticksLeft }: Pick<Threat, 'trick' | 'ticksLeft'>): number => Math.min(1, Math.max(0, 1 - ticksLeft / (WARNS[trick] ?? 30)));
