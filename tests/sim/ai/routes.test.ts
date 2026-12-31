import { describe, expect, it } from 'vitest';
import { walkRoute } from '../../../tools/balance/routes';
import { generateLevel } from '../../../src/sim/maze/generate';
import { spreadOf } from '../../../src/sim/maze/placeHazards';
import { MATCH } from '../../../src/sim/tuning';
import { DIFFICULTIES, type Difficulty, type RouteKind } from '../../../src/sim/types';

const KINDS: readonly RouteKind[] = ['short', 'middle', 'long'];
const WALKED_LEVELS = 40;

function meanTimes(difficulty: Difficulty, skill: Difficulty): Record<RouteKind, number> {
  const times: Record<RouteKind, number[]> = { short: [], middle: [], long: [] };
  for (let seed = 1; seed <= WALKED_LEVELS; seed++) {
    const level = generateLevel(difficulty, seed);
    level.exits.forEach(({ kind }, exit) => times[kind].push(walkRoute(level, { exit, skill, withChaser: true, seat: seed })));
  }
  const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
  return { short: mean(times.short), middle: mean(times.middle), long: mean(times.long) };
}

describe('the routes, walked in the simulation by somebody who knows the way', () => {
  it.each(DIFFICULTIES)('cost an average player much the same on %s', (difficulty) => {
    const times = meanTimes(difficulty, 'normal');
    expect(spreadOf(KINDS.map((kind) => times[kind]))).toBeLessThanOrEqual(0.12);
  });

  it('never trap a rival in the same ambush for the whole race', () => {
    const level = generateLevel('easy', 74);
    const exit = level.exits.findIndex(({ kind }) => kind === 'short');
    expect(walkRoute(level, { exit, skill: 'normal', withChaser: true, seat: 74 })).toBeLessThan(MATCH.limitTicks / 2);
  });

  it('reward the skilled on the short one and the novice on the long one', () => {
    const skilled = meanTimes('normal', 'hard');
    const novice = meanTimes('normal', 'easy');
    expect(skilled.short).toBeLessThan(Math.min(skilled.middle, skilled.long));
    expect(novice.long).toBeLessThan(Math.min(novice.middle, novice.short));
  });
});
