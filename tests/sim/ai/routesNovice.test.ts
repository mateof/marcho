import { expect, it } from 'vitest';
import { walkRoute } from '../../../tools/balance/routes';
import { generateLevel } from '../../../src/sim/maze/generate';
import { MATCH } from '../../../src/sim/tuning';
import { meanTimes } from '../../support/routeStudy';

it('the long route rewards the novice', () => {
  const { short, middle, long } = meanTimes('normal', 'easy');
  expect(long).toBeLessThan(Math.min(middle, short));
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
