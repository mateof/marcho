export const ROUND_CYCLE = 6;

export function roundOf(seed: number): number {
  return (seed - 1) % ROUND_CYCLE;
}
