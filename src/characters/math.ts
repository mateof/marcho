export const TAU = Math.PI * 2;

export const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);

export const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

export function smooth(from: number, to: number, value: number): number {
  const share = clamp((value - from) / (to - from), 0, 1);
  return share * share * (3 - 2 * share);
}
