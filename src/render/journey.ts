import { MATCH } from '../sim/tuning';
import { blendShots, type Shot } from './CameraRig';

const DROP_AT = -(MATCH.descentTicks + MATCH.countdownTicks);
const FADE_TICKS = 9;
const WIDEST = 1.6;

export interface Journey {
  overview: number;
  descent: number;
  fade: number;
}

export function journeyAt(tick: number, isReduced: boolean): Journey {
  if (isReduced) {
    const since = tick - DROP_AT;
    const isUp = since < 0;
    const fade = Math.max(0, 1 - Math.abs(since) / FADE_TICKS);
    return { overview: isUp ? 1 : 0, descent: isUp ? 0 : 1, fade };
  }
  const descent = Math.min(1, Math.max(0, (tick - DROP_AT) / MATCH.descentTicks));
  return { overview: Math.max(0, 1 - descent * 2.5), descent, fade: 0 };
}

export function shotAt({ descent }: Journey, above: Shot, below: Shot): Shot {
  if (descent <= 0) return above;
  return descent >= 1 ? below : blendShots(above, below, descent);
}

export function visionAt({ descent }: Journey, mazeHalf: number, radius: number): number {
  const widest = mazeHalf * WIDEST;
  if (descent <= 0) return Infinity;
  const eased = descent * descent * (3 - 2 * descent);
  return widest * (radius / widest) ** eased;
}
