import { wrap } from '../math';
import { MAZE } from '../tuning';
import type { Difficulty, Hazard } from '../types';
import type { HazardVariant, Mechanic, Penalty } from './mechanic';
import { bar } from './mechanics/bar';
import { fire } from './mechanics/fire';
import { gate } from './mechanics/gate';
import { laser } from './mechanics/laser';
import { spikes } from './mechanics/spikes';

export const MECHANICS = { spikes, gate, bar, fire, laser } satisfies Record<string, Mechanic>;

export type MechanicId = keyof typeof MECHANICS;

export type HazardVariantId = {
  [Id in MechanicId]: keyof (typeof MECHANICS)[Id]['variants'];
}[MechanicId];

export interface KnownVariant extends HazardVariant {
  mechanic: MechanicId;
}

export const MECHANIC_IDS = Object.keys(MECHANICS) as MechanicId[];

export const HAZARD_VARIANTS = Object.fromEntries(
  MECHANIC_IDS.flatMap((mechanic) =>
    Object.entries(MECHANICS[mechanic].variants).map(([id, variant]) => [id, { ...variant, mechanic }]),
  ),
) as Record<HazardVariantId, KnownVariant>;

export const VARIANT_IDS = Object.keys(HAZARD_VARIANTS) as HazardVariantId[];

export function mechanicOf(variant: HazardVariantId): Mechanic {
  return MECHANICS[HAZARD_VARIANTS[variant].mechanic];
}

export function sideCellsOf(variant: HazardVariantId): number {
  return Math.max(1, Math.ceil(mechanicOf(variant).reach / MAZE.cell - 0.5));
}

export function penaltyOf(variant: HazardVariantId, difficulty: Difficulty): Penalty {
  return HAZARD_VARIANTS[variant].penalty[difficulty];
}

export type HazardClock = Pick<Hazard, 'variant' | 'offset'>;

export function hazardPhase({ variant, offset }: HazardClock, tick: number): number {
  return wrap(tick + offset, HAZARD_VARIANTS[variant].period);
}

export function isHazardActive(hazard: HazardClock, tick: number): boolean {
  return hazardPhase(hazard, tick) < HAZARD_VARIANTS[hazard.variant].activeTicks;
}

export function hazardTouches(
  hazard: HazardClock,
  tick: number,
  along: number,
  across: number,
  height: number,
): boolean {
  const mechanic = mechanicOf(hazard.variant);
  if (Math.abs(along) >= mechanic.reach || !isHazardActive(hazard, tick)) return false;
  const variant = HAZARD_VARIANTS[hazard.variant];
  return mechanic.touches(variant, { turn: hazardPhase(hazard, tick) / variant.period, along, across, height });
}

export type HazardStage = 'idle' | 'warning' | 'active';

export interface HazardPose {
  stage: HazardStage;
  progress: number;
  ticksLeft: number;
  turn: number;
}

export function hazardPose(hazard: HazardClock, tick: number): HazardPose {
  const { period, activeTicks, warnTicks } = HAZARD_VARIANTS[hazard.variant];
  const phase = hazardPhase(hazard, tick);
  const warnsAt = period - warnTicks;
  const turn = phase / period;
  if (phase < activeTicks) {
    return { stage: 'active', progress: phase / activeTicks, ticksLeft: activeTicks - phase, turn };
  }
  if (phase >= warnsAt) {
    return { stage: 'warning', progress: (phase - warnsAt) / warnTicks, ticksLeft: period - phase, turn };
  }
  return { stage: 'idle', progress: (phase - activeTicks) / (warnsAt - activeTicks), ticksLeft: warnsAt - phase, turn };
}
