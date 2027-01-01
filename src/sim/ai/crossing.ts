import { HAZARD_VARIANTS, hazardPhase, hazardTouches, isHazardActive, mechanicOf } from '../hazards';
import { heightOf } from '../player';
import { PLAYER } from '../tuning';
import type { Hazard } from '../types';
import type { Pace } from './pace';

export interface Approach {
  hazard: Hazard;
  tick: number;
  distance: number;
  speed: number;
  pace: Pace;
  heading: 1 | -1;
  across: number;
  calmUntil: number;
}

const LONGEST_CROSSING = 120;
const FEWEST_SAFE_JUMPS = 3;
const FEWEST_JUMPS_OVER_BODIES = 9;
const ARRIVING_TICKS = 6;
const BEYOND = 0.05;

function isCrossedSafely(approach: Approach, clockError: number, jumpAfter: number | null): boolean {
  const { hazard, tick, heading, across, calmUntil, pace } = approach;
  const reach = mechanicOf(hazard.variant).reach + BEYOND;
  let { distance, speed } = approach;
  for (let ticks = 1; ticks < LONGEST_CROSSING; ticks++) {
    speed = Math.min(PLAYER.speed * (ticks <= pace.lasts ? pace.share : 1), speed + PLAYER.acceleration);
    distance -= speed;
    if (distance <= -reach) return true;
    if (distance >= reach || tick + ticks < calmUntil) continue;
    const inAir = jumpAfter === null ? -1 : ticks - jumpAfter;
    const height = inAir > 0 && inAir < PLAYER.jumpTicks ? heightOf(inAir) : 0;
    if (hazardTouches(hazard, tick + ticks + clockError, -heading * distance, across, height)) return false;
  }
  return false;
}

export function canRunThrough(approach: Approach, clockError: number, caution: number): boolean {
  return [0, -caution, caution].every((margin) => isCrossedSafely(approach, clockError + margin, null));
}

export function isFlungAhead({ hazard, tick, distance, heading, pace }: Approach, clockError: number): boolean {
  const { flings, reach } = mechanicOf(hazard.variant);
  if (!flings) return false;
  const arrival = tick + clockError + Math.round((distance - reach) / (PLAYER.speed * pace.share)) + ARRIVING_TICKS;
  return (
    isHazardActive(hazard, arrival) &&
    flings(hazardPhase(hazard, arrival) / HAZARD_VARIANTS[hazard.variant].period) === heading
  );
}

export function bestJump(approach: Approach, clockError: number, caution: number): number | null {
  const { hazard, distance, pace } = approach;
  if (!HAZARD_VARIANTS[hazard.variant].jumpable) return null;
  const { isAlwaysThere } = mechanicOf(hazard.variant);
  const margins = isAlwaysThere ? [0, -caution, caution] : [0];
  const latest = Math.ceil((distance + mechanicOf(hazard.variant).reach) / (PLAYER.speed * Math.min(1, pace.share))) + PLAYER.jumpTicks / 2;
  let best: number | null = null;
  let longest = (isAlwaysThere ? FEWEST_JUMPS_OVER_BODIES : FEWEST_SAFE_JUMPS) - 1;
  let run = 0;
  for (let after = 0; after <= latest; after++) {
    run = margins.every((margin) => isCrossedSafely(approach, clockError + margin, after)) ? run + 1 : 0;
    if (run <= longest) continue;
    longest = run;
    best = after - Math.floor(run / 2);
  }
  return best;
}
