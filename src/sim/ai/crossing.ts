import { HAZARD_VARIANTS, hazardTouches, mechanicOf } from '../hazards';
import { heightOf } from '../player';
import { PLAYER } from '../tuning';
import type { Hazard } from '../types';

export interface Approach {
  hazard: Hazard;
  tick: number;
  distance: number;
  speed: number;
  heading: 1 | -1;
  across: number;
}

const LONGEST_CROSSING = 120;
const FEWEST_SAFE_JUMPS = 3;
const BEYOND = 0.05;

function isCrossedSafely(approach: Approach, clockError: number, jumpAfter: number | null): boolean {
  const { hazard, tick, heading, across } = approach;
  const reach = mechanicOf(hazard.variant).reach + BEYOND;
  let { distance, speed } = approach;
  for (let ticks = 1; ticks < LONGEST_CROSSING; ticks++) {
    speed = Math.min(PLAYER.speed, speed + PLAYER.acceleration);
    distance -= speed;
    if (distance <= -reach) return true;
    if (distance >= reach) continue;
    const inAir = jumpAfter === null ? -1 : ticks - jumpAfter;
    const height = inAir > 0 && inAir < PLAYER.jumpTicks ? heightOf(inAir) : 0;
    if (hazardTouches(hazard, tick + ticks + clockError, -heading * distance, across, height)) return false;
  }
  return false;
}

export function canRunThrough(approach: Approach, clockError: number, caution: number): boolean {
  return [0, -caution, caution].every((margin) => isCrossedSafely(approach, clockError + margin, null));
}

export function bestJump(approach: Approach, clockError: number): number | null {
  const { hazard, distance } = approach;
  if (!HAZARD_VARIANTS[hazard.variant].jumpable) return null;
  const latest = Math.ceil((distance + mechanicOf(hazard.variant).reach) / PLAYER.speed) + PLAYER.jumpTicks / 2;
  let best: number | null = null;
  let longest = FEWEST_SAFE_JUMPS - 1;
  let run = 0;
  for (let after = 0; after <= latest; after++) {
    run = isCrossedSafely(approach, clockError, after) ? run + 1 : 0;
    if (run <= longest) continue;
    longest = run;
    best = after - Math.floor(run / 2);
  }
  return best;
}
