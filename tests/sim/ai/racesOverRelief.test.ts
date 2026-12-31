import { expect, it, vi } from 'vitest';
import { runRace } from '../../../tools/balance/race';
import { roundOf } from '../../../tools/balance/rounds';
import { walkRoute } from '../../../tools/balance/routes';
import { createBot, seatInputs } from '../../../src/sim/ai/bots';
import { createMatch, IDLE_INPUT, skipOverview, stepMatch } from '../../../src/sim/match';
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

const RACES = 30;
const WALKED_LEVELS = 60;
const MOST_MEASURED_SPREAD = 0.12;
const CASES = (['corme', 'castros'] as const).flatMap((map) => DIFFICULTIES.map((difficulty) => ({ map, difficulty })));

it.each(CASES)('over the relief of $map on $difficulty somebody always gets out, and some rivals take a drop', ({ map, difficulty }) => {
  let falls = 0;
  for (let seed = 1; seed <= RACES; seed++) {
    const level = generateLevel(difficulty, seed, roundOf(seed), map);
    const state = createMatch(level, { players: 3 });
    const seats = [0, 1, 2].map((seat) => createBot(level, difficulty, seat));
    skipOverview(state);
    while (!state.over) {
      stepMatch(level, state, seatInputs(level, state, seats, IDLE_INPUT));
      falls += state.events.filter(({ type }) => type === 'fall').length;
    }
    expect(state.players.some(({ finishedAt }) => finishedAt !== null)).toBe(true);
  }
  expect(falls).toBeGreaterThan(0);
});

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

it('a race over relief and streams ends the same when it is repeated', () => {
  const race = (): string => JSON.stringify(runRace(generateLevel('normal', 5, 4, 'corme'), ['easy', 'normal', 'hard']).state);
  expect(race()).toBe(race());
});
