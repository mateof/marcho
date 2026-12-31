import { expect, it } from 'vitest';
import { roundOf } from '../../../tools/balance/rounds';
import { walkRoute } from '../../../tools/balance/routes';
import { generateLevel } from '../../../src/sim/maze/generate';
import { spreadOf } from '../../../src/sim/maze/placeHazards';
import { BLOCKS, DENSE_BLOCKS } from '../../../src/sim/maze/rules';
import { DIFFICULTIES } from '../../../src/sim/types';

const WALKED_LEVELS = 90;
const MOST_MEASURED_SPREAD = 0.12;
const CASES = DIFFICULTIES.flatMap((difficulty) => [
  { name: 'blocks', rules: BLOCKS, difficulty },
  { name: 'dense blocks', rules: DENSE_BLOCKS, difficulty },
]);

it.each(CASES)('with $name, the routes of $difficulty still cost an average player much the same', ({ rules, difficulty }) => {
  const seconds = { short: 0, middle: 0, long: 0 };
  for (let seed = 1; seed <= WALKED_LEVELS; seed++) {
    const level = generateLevel(difficulty, seed, roundOf(seed), rules);
    level.exits.forEach(({ kind }, exit) => {
      seconds[kind] += walkRoute(level, { exit, skill: 'normal', withChaser: true, seat: seed }) / (kind === 'middle' ? 2 : 1);
    });
  }
  expect(spreadOf(Object.values(seconds))).toBeLessThanOrEqual(MOST_MEASURED_SPREAD);
});
