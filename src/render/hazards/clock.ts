import { HAZARD_VARIANTS, type HazardPose, hazardPose, hazardTick, isHazardCalm, mechanicOf } from '../../sim/hazards';
import { centreX, centreZ } from '../../sim/space';
import { MAZE } from '../../sim/tuning';
import type { Hazard, Level, MatchState, Mover } from '../../sim/types';

export const MOVER_HEARD = 32;
const SHOUT_TICKS = 36;
const PATIENCE_TICKS = { greet: 132, sink: 90 };

type Timing = Pick<(typeof HAZARD_VARIANTS)[keyof typeof HAZARD_VARIANTS], 'activeTicks' | 'period' | 'warnTicks'>;

export const isAlwaysOn = ({ activeTicks, period }: Timing): boolean => activeTicks >= period;

export const isOnTheRoad = ({ isActive }: Mover, { stage }: HazardPose): boolean => isActive || stage === 'warning';

export function announced(pose: HazardPose, timing: Timing): HazardPose {
  if (isAlwaysOn(timing)) return { ...pose, stage: 'idle', progress: 1 };
  if (timing.warnTicks > 0 || pose.stage !== 'idle' || pose.ticksLeft > SHOUT_TICKS) return pose;
  return { ...pose, stage: 'warning', progress: 1 - pose.ticksLeft / SHOUT_TICKS };
}

function impatienceOf({ size }: Level, { cell, axis, variant }: Hazard, { players }: MatchState): number {
  const { reach } = mechanicOf(variant);
  return Math.max(
    0,
    ...players.map((player) => {
      const { greetTicks, sinkTicks } = player;
      const [gapX, gapZ] = [Math.abs(player.x - centreX(size, cell)), Math.abs(player.z - centreZ(size, cell))];
      const [along, across] = axis === 'x' ? [gapX, gapZ] : [gapZ, gapX];
      if (along > reach || across > MAZE.cell / 2) return 0;
      return Math.min(1, Math.max(greetTicks / PATIENCE_TICKS.greet, sinkTicks / PATIENCE_TICKS.sink));
    }),
  );
}

function calmPose(hazard: Hazard, state: MatchState, index: number, pose: HazardPose): HazardPose {
  const { warnTicks } = HAZARD_VARIANTS[hazard.variant];
  const ticksLeft = state.hazardClocks[index].calmUntil - state.tick;
  const resting = { ...pose, stage: 'idle', progress: 1 } as const;
  if (!mechanicOf(hazard.variant).isAlwaysThere || ticksLeft > warnTicks) return resting;
  const wakesActive = hazardPose(hazard, hazardTick(state, index) + ticksLeft).stage === 'active';
  if (wakesActive) return { ...pose, stage: 'warning', progress: 1 - ticksLeft / warnTicks, ticksLeft };
  return pose.stage === 'warning' ? pose : resting;
}

function hasRestedSinceCalm(state: MatchState, index: number, { progress, ticksLeft }: HazardPose): boolean {
  const rested = (progress * ticksLeft) / (1 - progress);
  return rested > state.tick - state.hazardClocks[index].calmUntil + 0.5;
}

export function poseOfHazard(level: Level, state: MatchState, index: number): HazardPose {
  const hazard = level.hazards[index];
  const timing = HAZARD_VARIANTS[hazard.variant];
  const pose = announced(hazardPose(hazard, hazardTick(state, index)), timing);
  if (isHazardCalm(state, index)) return calmPose(hazard, state, index, pose);
  if (pose.stage === 'idle' && !isAlwaysOn(timing)) return hasRestedSinceCalm(state, index, pose) ? { ...pose, progress: 1 } : pose;
  const impatience = isAlwaysOn(timing) ? impatienceOf(level, hazard, state) : 0;
  return impatience > 0 ? { ...pose, stage: 'warning', progress: impatience } : pose;
}

export function stageTicks({ variant }: Pick<Hazard, 'variant'>, stage: Exclude<HazardPose['stage'], 'idle'>): number {
  const { activeTicks, warnTicks } = HAZARD_VARIANTS[variant];
  return stage === 'active' ? activeTicks : warnTicks || SHOUT_TICKS;
}
