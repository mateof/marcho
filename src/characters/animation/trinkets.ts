import { smooth } from '../math';
import type { PersonId } from '../people';
import type { Point } from '../rig';
import { CLAPS, DIZZY_SECONDS, JUGGLE_BEAT, JUGGLE_SECONDS, KISS_SECONDS, NOTE_BEAT, type PlayerClip, SQUEAK_SECONDS, WAVE_HITS } from './playerClips';
import { TAU } from './pose';

export const TRINKET_KINDS = ['skein', 'potato', 'moth', 'splash', 'puff', 'fish', 'note', 'shout'] as const;
export type TrinketKind = (typeof TRINKET_KINDS)[number];

export interface Trinket {
  kind: TrinketKind;
  at: Point;
  turn: Point;
  size: number;
  tall?: number;
  flap?: number;
}

export const DIZZY_SKEINS = 3;

const skeins = (seconds: number): Trinket[] =>
  Array.from({ length: DIZZY_SKEINS }, (_, index) => {
    const turn = seconds * TAU * 1.1 + (index / DIZZY_SKEINS) * TAU;
    const gone = ((index + 1) / DIZZY_SKEINS) * DIZZY_SECONDS;
    return {
      kind: 'skein',
      at: [Math.cos(turn) * 0.5, 1.5 + Math.sin(turn * 2) * 0.03, Math.sin(turn) * 0.5],
      turn: [turn * 1.4, turn, 0],
      size: smooth(0, 0.1, seconds) * smooth(gone, gone - 0.09, seconds),
    };
  });

const juggled = (seconds: number): Trinket[] =>
  [0, 1, 2].map((index) => {
    const cycle = JUGGLE_BEAT * 3;
    const share = ((seconds + index * JUGGLE_BEAT) % cycle) / cycle;
    const across = share < 0.5 ? share * 4 - 1 : 3 - share * 4;
    const arc = share < 0.5 ? share * 2 : share * 2 - 1;
    return {
      kind: 'potato',
      at: [across * 0.25, 0.7 + arc * (1 - arc) * 4 * 0.95, 0.42],
      turn: [seconds * 7 + index, seconds * 4, index],
      size: smooth(0.02, 0.2, seconds) * smooth(JUGGLE_SECONDS + 0.05, JUGGLE_SECONDS - 0.12, seconds),
    };
  });

const moths = (seconds: number): Trinket[] =>
  Array.from({ length: 9 }, (_, index) => {
    const start = 0.4 + index * 0.05;
    const life = Math.max(0, seconds - start);
    const turn = index * 2.4 + life * (index % 2 ? 1.6 : -1.3);
    const reach = 0.45 + smooth(0, 0.9, life) * (0.16 + (index % 3) * 0.09);
    return {
      kind: 'moth',
      at: [Math.sin(turn) * reach, 0.45 + (index % 4) * 0.2 + smooth(0, 2.4, life) * 0.55 + Math.sin(life * 6 + index) * 0.03, Math.cos(turn) * reach],
      turn: [0.3, turn + Math.PI / 2, Math.sin(life * 5 + index) * 0.25],
      size: smooth(0, 0.2, life) * smooth(3.15, 2.7, seconds) * (0.8 + (index % 3) * 0.2),
      flap: Math.sin(life * TAU * 5 + index),
    };
  });

const wave = (seconds: number): Trinket[] => {
  const fall = smooth(WAVE_HITS - 0.35, WAVE_HITS + 0.22, seconds);
  const spread = smooth(WAVE_HITS + 0.12, WAVE_HITS + 0.5, seconds);
  const drained = smooth(WAVE_HITS + 0.4, WAVE_HITS + 1.3, seconds);
  const drops: Trinket[] = Array.from({ length: 10 }, (_, index) => {
    const life = Math.max(0, seconds - WAVE_HITS);
    const turn = (index / 10) * TAU + 0.2;
    const reach = 0.3 + life * 1.1;
    const height = 1.15 + life * (1.4 + (index % 3) * 0.4) - life * life * 5.2;
    return { kind: 'splash', at: [Math.sin(turn) * reach, Math.max(0.04, height), Math.cos(turn) * reach], turn: [0, turn, 0], tall: 1.6, size: life > 0 ? 0.17 * smooth(0.75, 0.45, life) : 0 };
  });
  const body: Trinket = {
    kind: 'splash',
    at: [0, 2.5 - fall * 2.44, 0],
    turn: [0, seconds * 1.5, 0],
    size: smooth(WAVE_HITS - 0.4, WAVE_HITS - 0.2, seconds) * (1.1 + spread * 0.7) * (1 - drained),
    tall: 1.7 - spread * 1.62,
  };
  return [body, ...drops];
};

export function cloud(seconds: number, start: number, from: Point, size: number, count = 5, lasts = 0.8): Trinket[] {
  const life = seconds - start;
  if (life <= 0 || life >= lasts) return [];
  const share = life / lasts;
  return Array.from({ length: count }, (_, index) => {
    const turn = index * 2.4 + start * 5;
    const reach = size * (0.4 + share * 1.6);
    return {
      kind: 'puff',
      at: [from[0] + Math.sin(turn) * reach, from[1] + share * size * (1.4 + (index % 3) * 0.5), from[2] + Math.cos(turn) * reach * 0.7],
      turn: [turn, turn * 2, 0],
      size: size * smooth(0, 0.2, share) * smooth(1, 0.45, share) * (0.75 + (index % 3) * 0.2),
    };
  });
}

export function tune(seconds: number, from: number, to: number, mouth: Point): Trinket[] {
  const found: Trinket[] = [];
  for (let start = from, index = 0; start < to; start += NOTE_BEAT, index++) {
    const life = seconds - start;
    if (life <= 0 || life >= 1.3) continue;
    const side = index % 2 ? 1 : -1;
    found.push({ kind: 'note', at: [mouth[0] + side * (0.12 + life * 0.38), mouth[1] + life * 0.75, mouth[2] + Math.sin(life * 6) * 0.05], turn: [0, 0, side * Math.sin(life * 7) * 0.3], size: smooth(0, 0.15, life) * smooth(1.3, 0.95, life) });
  }
  return found;
}

const flour = (seconds: number): Trinket[] => {
  const feet = [0.4, 1.2, 2, 2.8].flatMap((start, index) => cloud(seconds, start, [index % 2 ? 0.2 : -0.2, 0.08, 0.1], 0.13, 4, 0.7));
  return [...feet, ...cloud(seconds, 1.75, [0, 0.5, 0], 0.24, 9, 1.3)];
};

const flyingFish = (seconds: number): Trinket[] => {
  const share = (seconds - 0.6) / (KISS_SECONDS - 0.6);
  if (share <= 0) return [];
  const after = seconds - KISS_SECONDS;
  if (share < 1) {
    const arc = 4 * share * (1 - share);
    return [{ kind: 'fish', at: [-0.44 - share * 0.03, 0.95 + share * 0.08 + arc * 1.0, 0.18 + share * 0.05], turn: [0, 0, -share * TAU + Math.PI * 0.5], size: 1 }];
  }
  return [{ kind: 'fish', at: [-0.47 - smooth(0.6, 1.2, after) * 0.5, 1.03 - smooth(0.6, 1.2, after) * 0.6, 0.23], turn: [0, 0, Math.PI * 0.5 + Math.sin(after * 14) * 0.18], size: smooth(1.25, 0.95, after) }];
};

const CHEERS: Record<PersonId, (seconds: number) => Trinket[]> = {
  maruxa: juggled,
  dorinda: moths,
  suso: wave,
  carmina: flour,
  pura: flyingFish,
  anxo: (seconds) => tune(seconds, 0.3, 2.6, [0, 1.2, 0.4]),
};

const GESTURES: Partial<Record<PersonId, (seconds: number) => Trinket[]>> = {
  carmina: (seconds) => CLAPS.flatMap((moment) => cloud(seconds, moment, [0, 0.68, 0.46], 0.2, 7)),
  anxo: (seconds) => tune(seconds, SQUEAK_SECONDS, SQUEAK_SECONDS + 0.1, [-0.05, 1.1, 0.45]),
};

export function trinketsAt(person: PersonId, clip: PlayerClip, seconds: number): Trinket[] {
  if (clip === 'dizzy') return skeins(seconds);
  if (clip === 'cheer') return CHEERS[person](seconds);
  return clip === 'gesture' ? (GESTURES[person]?.(seconds) ?? []) : [];
}
