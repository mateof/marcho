import { expect, it } from 'vitest';
import { winningSeconds } from '../../../tools/balance/race';
import { BLOCKS, DENSE_BLOCKS } from '../../../src/sim/maze/rules';

const RACES = 80;
const VARIANTS = [
  { name: 'blocks', rules: BLOCKS },
  { name: 'dense blocks', rules: DENSE_BLOCKS },
];

it.each(VARIANTS)('with $name, normal keeps its longer routes because fewer dead ends to get lost in make the first of three rivals quicker', ({ rules }) => {
  const seconds = winningSeconds('normal', 3, RACES, rules);
  expect(seconds[RACES / 2]).toBeGreaterThanOrEqual(60);
  expect(seconds[RACES / 2]).toBeLessThanOrEqual(120);
  expect(seconds[RACES - 1]).toBeLessThan(240);
});
