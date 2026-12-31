import { expect, it, vi } from 'vitest';
import { winningSeconds } from '../../../tools/balance/race';

vi.mock('../../../src/sim/maps', async (original) => {
  const { withTrialMazes } = await import('../../support/trialMaps');
  const { BLOCKS, DENSE_BLOCKS } = await import('../../../src/sim/maze/rules');
  return withTrialMazes(await original<typeof import('../../../src/sim/maps')>(), { coruna: BLOCKS, vigo: DENSE_BLOCKS });
});

const RACES = 80;
const VARIANTS = [
  { name: 'blocks', map: 'coruna' },
  { name: 'dense blocks', map: 'vigo' },
] as const;

it.each(VARIANTS)('with $name, normal keeps its longer routes because fewer dead ends to get lost in make the first of three rivals quicker', ({ map }) => {
  const seconds = winningSeconds('normal', 3, RACES, map);
  expect(seconds[RACES / 2]).toBeGreaterThanOrEqual(60);
  expect(seconds[RACES / 2]).toBeLessThanOrEqual(120);
  expect(seconds[RACES - 1]).toBeLessThan(240);
});
