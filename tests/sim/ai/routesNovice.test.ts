import { expect, it } from 'vitest';
import { walkRoute } from '../../../tools/balance/routes';
import { generateLevel } from '../../../src/sim/maze/generate';
import { MATCH } from '../../../src/sim/tuning';
import type { RouteKind } from '../../../src/sim/types';
import { roundOf } from '../../../tools/balance/rounds';

const MAZES = 120;

it('the long route rewards the novice', () => {
  const times: Record<RouteKind, number[]> = { short: [], middle: [], long: [] };
  for (let seed = 1; seed <= MAZES; seed++) {
    const level = generateLevel('normal', seed, roundOf(seed));
    level.exits.forEach(({ kind }, exit) => {
      times[kind].push(walkRoute(level, { exit, skill: 'easy', withChaser: true, seat: seed }));
    });
  }
  const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
  expect(mean(times.long)).toBeLessThan(Math.min(mean(times.middle), mean(times.short)));
});

it.each([
  [74, 0],
  [1179, 5],
  [1017, 5],
])('no ambush traps a rival for the whole race, seed %i in round %i', (seed, round) => {
  const level = generateLevel('easy', seed, round);
  const exit = level.exits.findIndex(({ kind }) => kind === 'short');
  expect(walkRoute(level, { exit, skill: 'normal', withChaser: true, seat: seed })).toBeLessThan(MATCH.limitTicks / 2);
});
