import { expect, it } from 'vitest';
import { winningSeconds } from '../../../tools/balance/race';

const RACES = 80;

it.each([1, 2, 3])('the first of %i rivals leaves a normal maze in 60 to 120 seconds of median, so a person has time to win', (rivals) => {
  const median = winningSeconds('normal', rivals, RACES)[RACES / 2];
  expect(median).toBeGreaterThanOrEqual(60);
  expect(median).toBeLessThanOrEqual(120);
});
