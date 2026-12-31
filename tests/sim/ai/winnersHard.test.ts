import { expect, it } from 'vitest';
import { generateLevel } from '../../../src/sim/maze/generate';
import { winningSeconds, winningTime } from '../../../tools/balance/race';
import { roundOf } from '../../../tools/balance/rounds';
import { MATCH } from '../../../src/sim/tuning';

const RACES = 80;

it.each([1, 2, 3])('the first of %i rivals leaves a hard maze in 60 seconds of median or more, so the race is not over at once', (rivals) => {
  const median = winningSeconds('hard', rivals, RACES)[RACES / 2];
  expect(median).toBeGreaterThanOrEqual(60);
});

it.each([231, 240])('a rival lost among dead ends ends up recalling the map everybody saw and gets out, seed %i', (seed) => {
  expect(winningTime(generateLevel('hard', seed, roundOf(seed)), 1)).toBeLessThan(MATCH.limitTicks);
});
