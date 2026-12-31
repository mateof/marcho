import { expect, it } from 'vitest';
import { roundOf } from '../../tools/balance/rounds';
import { walkRoute } from '../../tools/balance/routes';
import { generateLevel } from '../../src/sim/maze/generate';
import { spreadOf } from '../../src/sim/maze/placeHazards';
import type { Difficulty, RouteKind } from '../../src/sim/types';

const KINDS: readonly RouteKind[] = ['short', 'middle', 'long'];
const WALKED_LEVELS = 42;
const MOST_MEASURED_SPREAD = 0.12;

export function meanTimes(difficulty: Difficulty, skill: Difficulty): Record<RouteKind, number> {
  const times: Record<RouteKind, number[]> = { short: [], middle: [], long: [] };
  for (let seed = 1; seed <= WALKED_LEVELS; seed++) {
    const level = generateLevel(difficulty, seed, roundOf(seed));
    level.exits.forEach(({ kind }, exit) => times[kind].push(walkRoute(level, { exit, skill, withChaser: true, seat: seed })));
  }
  const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
  return { short: mean(times.short), middle: mean(times.middle), long: mean(times.long) };
}

export function studyRoutes(difficulty: Difficulty): void {
  it(`the routes of ${difficulty}, walked by an average player who knows the way, cost much the same`, () => {
    const times = meanTimes(difficulty, 'normal');
    expect(spreadOf(KINDS.map((kind) => times[kind]))).toBeLessThanOrEqual(MOST_MEASURED_SPREAD);
  });
}
