import { wrap } from '../math';
import { MAZE } from '../tuning';
import type { Difficulty, Hazard, MatchState } from '../types';
import type { HazardVariant, Mechanic, Penalty, Pulse } from './mechanic';
import { bar } from './mechanics/bar';
import { convoy } from './mechanics/convoy';
import { dance } from './mechanics/dance';
import { fire } from './mechanics/fire';
import { gate } from './mechanics/gate';
import { gaze } from './mechanics/gaze';
import { greeting } from './mechanics/greeting';
import { laser } from './mechanics/laser';
import { patrol } from './mechanics/patrol';
import { sinking } from './mechanics/sinking';
import { spikes } from './mechanics/spikes';
import { wave } from './mechanics/wave';

export const MECHANICS = {
  spikes,
  gate,
  bar,
  fire,
  laser,
  dance,
  gaze,
  greeting,
  patrol,
  sinking,
  wave,
  convoy,
} satisfies Record<string, Mechanic>;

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

function pulsesOf({ pulses, activeTicks }: HazardVariant): readonly Pulse[] {
  return pulses ?? [[0, activeTicks]];
}

export function isHazardActive(hazard: HazardClock, tick: number): boolean {
  const phase = hazardPhase(hazard, tick);
  return pulsesOf(HAZARD_VARIANTS[hazard.variant]).some(([start, ticks]) => phase >= start && phase < start + ticks);
}

export function restPhaseOf(variant: HazardVariantId): number {
  const { period } = HAZARD_VARIANTS[variant];
  const pulses = pulsesOf(HAZARD_VARIANTS[variant]);
  let rest = 0;
  let longest = -1;
  pulses.forEach(([start, ticks], index) => {
    const next = index + 1 < pulses.length ? pulses[index + 1][0] : period + pulses[0][0];
    if (next - start - ticks <= longest) return;
    longest = next - start - ticks;
    rest = start + ticks;
  });
  return wrap(rest, period);
}

export function hazardTouches(
  hazard: HazardClock,
  tick: number,
  along: number,
  across: number,
  height: number,
  isMoving = true,
): boolean {
  const mechanic = mechanicOf(hazard.variant);
  if (Math.abs(along) >= mechanic.reach) return false;
  const isActive = isHazardActive(hazard, tick);
  if (!isActive && !mechanic.isAlwaysThere) return false;
  const variant = HAZARD_VARIANTS[hazard.variant];
  const turn = hazardPhase(hazard, tick) / variant.period;
  return mechanic.touches(variant, { turn, along, across, height, isMoving, isActive });
}

export type HazardStage = 'idle' | 'warning' | 'active';

export interface HazardPose {
  stage: HazardStage;
  progress: number;
  ticksLeft: number;
  turn: number;
}

export function hazardPose(hazard: HazardClock, tick: number): HazardPose {
  const variant = HAZARD_VARIANTS[hazard.variant];
  const { period, warnTicks } = variant;
  const phase = hazardPhase(hazard, tick);
  const turn = phase / period;
  const pulses = pulsesOf(variant);
  let restsAt = 0;
  let strikesAt = period + pulses[0][0];
  for (const [start, ticks] of pulses) {
    if (phase >= start && phase < start + ticks) {
      return { stage: 'active', progress: (phase - start) / ticks, ticksLeft: start + ticks - phase, turn };
    }
    if (phase < start) strikesAt = Math.min(strikesAt, start);
    else restsAt = start + ticks;
  }
  const warnsAt = Math.max(restsAt, strikesAt - warnTicks);
  if (phase >= warnsAt) {
    return { stage: 'warning', progress: (phase - warnsAt) / (strikesAt - warnsAt), ticksLeft: strikesAt - phase, turn };
  }
  return { stage: 'idle', progress: (phase - restsAt) / (warnsAt - restsAt), ticksLeft: warnsAt - phase, turn };
}

export function hazardTick(state: Pick<MatchState, 'tick' | 'hazardClocks'>, index: number): number {
  return state.tick - (state.hazardClocks[index]?.delay ?? 0);
}

export function isHazardCalm(state: Pick<MatchState, 'tick' | 'hazardClocks'>, index: number): boolean {
  return state.tick < (state.hazardClocks[index]?.calmUntil ?? 0);
}
