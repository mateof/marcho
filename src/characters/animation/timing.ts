import { smooth } from '../math';

export type Key = readonly [seconds: number, value: number];

export function keyed(keys: readonly Key[], seconds: number): number {
  const next = keys.findIndex(([when]) => when > seconds);
  if (next < 0) return keys[keys.length - 1][1];
  if (next === 0) return keys[0][1];
  const [from, before] = keys[next - 1];
  const [to, after] = keys[next];
  return before + (after - before) * smooth(from, to, seconds);
}

export const held = (from: number, to: number, seconds: number, ease = 0.14): number => smooth(from, from + ease, seconds) * smooth(to, to - ease, seconds);

export function blinks(seconds: number, moments: readonly number[]): number {
  return Math.max(...moments.map((moment) => Math.max(0, 1 - Math.abs(seconds - moment) / 0.09)));
}
