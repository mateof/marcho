import { smooth } from '../math';
import type { PersonId } from '../people';
import type { Point } from '../rig';
import { DIZZY_SECONDS, JUGGLE_BEAT, JUGGLE_SECONDS, type PlayerClip, WAVE_HITS } from './playerClips';
import { TAU } from './pose';

export const TRINKET_KINDS = ['skein', 'potato', 'moth', 'splash'] as const;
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

export function trinketsAt(person: PersonId, clip: PlayerClip, seconds: number): Trinket[] {
  if (clip === 'dizzy') return skeins(seconds);
  if (clip !== 'cheer') return [];
  if (person === 'maruxa') return juggled(seconds);
  return person === 'dorinda' ? moths(seconds) : wave(seconds);
}
