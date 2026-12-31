import { expect, it, vi } from 'vitest';
import { roundOf } from '../../../tools/balance/rounds';
import { walkRoute } from '../../../tools/balance/routes';
import { generateLevel } from '../../../src/sim/maze/generate';
import { spreadOf } from '../../../src/sim/maze/placeHazards';
import { DIFFICULTIES } from '../../../src/sim/types';

vi.mock('../../../src/sim/maps', async (original) => {
  const { withTrialMazes } = await import('../../support/trialMaps');
  const rules = await import('../../../src/sim/maze/rules');
  return withTrialMazes(await original<typeof import('../../../src/sim/maps')>(), {
    corme: { ...rules.DENSE_BLOCKS, relief: rules.HILLY_RELIEF, streams: rules.BROOK },
    castros: { ...rules.BLOCKS, relief: rules.STEEP_RELIEF, streams: rules.BROOK },
  });
});

const WALKED_LEVELS = 40;
const MOST_MEASURED_SPREAD = 0.12;
const CASES = (['corme', 'castros'] as const).flatMap((map) => DIFFICULTIES.map((difficulty) => ({ map, difficulty })));

it.each(CASES)('over the relief of $map on $difficulty the routes still cost much the same', ({ map, difficulty }) => {
  const seconds = { short: 0, middle: 0, long: 0 };
  for (let seed = 1; seed <= WALKED_LEVELS; seed++) {
    const level = generateLevel(difficulty, seed, roundOf(seed), map);
    level.exits.forEach(({ kind }, exit) => {
      seconds[kind] += walkRoute(level, { exit, skill: 'normal', withChaser: true, seat: seed }) / (kind === 'middle' ? 2 : 1);
    });
  }
  expect(spreadOf(Object.values(seconds))).toBeLessThanOrEqual(MOST_MEASURED_SPREAD);
});
