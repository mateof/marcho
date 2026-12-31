import { expect, it } from 'vitest';
import { winningSeconds } from '../../../tools/balance/race';

const RACES = 80;
const MOST_EARLY = 0.05;

it.each([1, 2, 3])('the first of %i rivals gives more time to win on easy than on normal, and nearly never leaves before 50 seconds', (rivals) => {
  const easy = winningSeconds('easy', rivals, RACES);
  const normal = winningSeconds('normal', rivals, RACES);
  expect(easy[RACES / 2]).toBeGreaterThanOrEqual(60);
  expect(easy[RACES / 2]).toBeGreaterThanOrEqual(normal[RACES / 2]);
  expect(easy.filter((seconds) => seconds < 50).length / RACES).toBeLessThanOrEqual(MOST_EARLY);
});
