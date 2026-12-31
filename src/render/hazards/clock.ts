import { HAZARD_VARIANTS, type HazardPose, hazardPose, mechanicOf } from '../../sim/hazards';
import { centreX, centreZ } from '../../sim/space';
import { MAZE } from '../../sim/tuning';
import type { Hazard, Level, MatchState } from '../../sim/types';
import { playerExtras, stateExtras } from '../neighbours';

const SHOUT_TICKS = 36;
const PATIENCE_TICKS = { greet: 132, sink: 90 };

type Timing = Pick<(typeof HAZARD_VARIANTS)[keyof typeof HAZARD_VARIANTS], 'activeTicks' | 'period' | 'warnTicks'>;

export const isAlwaysOn = ({ activeTicks, period }: Timing): boolean => activeTicks >= period;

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
      const { greetTicks = 0, sinkTicks = 0 } = playerExtras(player);
      const [gapX, gapZ] = [Math.abs(player.x - centreX(size, cell)), Math.abs(player.z - centreZ(size, cell))];
      const [along, across] = axis === 'x' ? [gapX, gapZ] : [gapZ, gapX];
      if (along > reach || across > MAZE.cell / 2) return 0;
      return Math.min(1, Math.max(greetTicks / PATIENCE_TICKS.greet, sinkTicks / PATIENCE_TICKS.sink));
    }),
  );
}

export function poseOfHazard(level: Level, state: MatchState, index: number): HazardPose {
  const hazard = level.hazards[index];
  const timing = HAZARD_VARIANTS[hazard.variant];
  const { delay, calmUntil } = stateExtras(state).hazardClocks?.[index] ?? { delay: 0, calmUntil: -Infinity };
  const pose = announced(hazardPose(hazard, state.tick - delay), timing);
  if (state.tick < calmUntil) return { ...pose, stage: 'idle', progress: 1 };
  const impatience = isAlwaysOn(timing) ? impatienceOf(level, hazard, state) : 0;
  return impatience > 0 ? { ...pose, stage: 'warning', progress: impatience } : pose;
}

export function stageTicks({ variant }: Pick<Hazard, 'variant'>, stage: HazardPose['stage']): number {
  const { period, activeTicks, warnTicks } = HAZARD_VARIANTS[variant];
  const warned = warnTicks || SHOUT_TICKS;
  if (stage === 'active') return activeTicks;
  return stage === 'warning' ? warned : period - activeTicks - warned;
}
