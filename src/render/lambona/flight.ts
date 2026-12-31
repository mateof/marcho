import { landsAfter } from '../../sim/gulls';
import { GULLS } from '../../sim/tuning';
import type { Gull, Level, Sky } from '../../sim/types';

export type Mood = 'innocent' | 'laughing' | 'ashamed';
export type At = { x: number; y: number; z: number };

export interface Flight extends At {
  heading: number;
  pitch: number;
  roll: number;
  flap: number;
  cover: number;
}

export interface Manner {
  mood: Mood;
  side: number;
  from: At;
  seconds: number;
  isStill: boolean;
}

const HOVER = 4.1;
const ASIDE = 1.7;
const COMES_FROM = 19;
const GOES_TO = 22;
const STAYS = 0.6;
const LEAN_BACK = -0.5;
const SPREAD = 0.12;

const eased = (share: number): number => share * share * (3 - 2 * share);
const within = (share: number): number => Math.max(0, Math.min(1, share));

export function gullSide({ passesLeft }: Sky, target: number): number {
  return (passesLeft + target) % 2 === 0 ? 1 : -1;
}

export const isAiming = ({ phase }: Gull): boolean => phase === 'following' || phase === 'fixed' || phase === 'falling';

export function fallShare(level: Level, { phase, ticksLeft }: Gull): number {
  if (phase === 'fixed') return within((GULLS.fixedTicks[level.difficulty] - ticksLeft) / landsAfter(level));
  return phase === 'falling' ? within(1 - ticksLeft / landsAfter(level)) : 0;
}

export function flightOf({ phase, ticksLeft, x, z }: Gull, { mood, side, from, seconds, isStill }: Manner): Flight {
  const beat = isStill ? 0 : Math.sin(seconds * 17);
  const bob = isStill ? 0 : Math.sin(seconds * 6) * 0.1;
  const calm = { heading: 0, pitch: LEAN_BACK, roll: 0, flap: SPREAD + beat * 0.55, cover: 0 };
  if (phase === 'following') {
    const away = 1 - eased(within((1 - ticksLeft / GULLS.followTicks) * 1.15));
    const turning = Math.min(1, away * 5);
    return { ...calm, x: x + side * (ASIDE + away * COMES_FROM), y: HOVER + bob, z: z - away * 2, heading: -side * turning * 1.2, pitch: LEAN_BACK * (1 - turning * 0.6) };
  }
  if (phase !== 'leaving') return { ...calm, x: x + side * ASIDE, y: HOVER + bob, z };
  const share = within(1 - ticksLeft / GULLS.leaveTicks);
  const staying = mood === 'innocent' ? 0 : STAYS;
  const reaction = within(share / 0.12) * within((staying + 0.12 - share) / 0.12);
  const gone = within((share - staying) / (1 - staying)) ** 2;
  const turning = Math.min(1, gone * 6);
  const laugh = mood === 'laughing' ? reaction : 0;
  const shake = isStill ? 0.5 : Math.sin(seconds * 26);
  return {
    x: from.x - side * gone * GOES_TO,
    y: from.y + bob + gone * 2 + laugh * Math.abs(shake) * 0.22,
    z: from.z - gone * 2,
    heading: -side * turning * 1.2,
    pitch: LEAN_BACK * (1 - turning * 0.6) - laugh * (0.3 + shake * 0.12),
    roll: laugh * shake * 0.16,
    flap: calm.flap + laugh * 0.35,
    cover: mood === 'ashamed' ? reaction : 0,
  };
}
