import { describe, expect, it, vi } from 'vitest';
import { problemsOf } from '../../../tools/balance/levels';
import { roundOf } from '../../../tools/balance/rounds';
import { generateLevel } from '../../../src/sim/maze/generate';
import { settle } from '../../../src/sim/maze/relief';
import { DIFFICULTIES } from '../../../src/sim/types';

vi.mock('../../../src/sim/maps', async (original) => {
  const { withTrialMazes } = await import('../../support/trialMaps');
  const rules = await import('../../../src/sim/maze/rules');
  return withTrialMazes(await original<typeof import('../../../src/sim/maps')>(), {
    redes: { ...rules.BLOCKS, relief: rules.GENTLE_RELIEF, streams: rules.BROOK },
    corme: { ...rules.DENSE_BLOCKS, relief: rules.HILLY_RELIEF, streams: rules.BROOK },
    castros: { ...rules.BLOCKS, relief: rules.STEEP_RELIEF, streams: rules.BROOK },
  });
});

const SIZE = 5;
const LEVELS = 90;
const PROFILES = [
  { name: 'gentle', map: 'redes', climbs: 2 },
  { name: 'hilly', map: 'corme', climbs: 3 },
  { name: 'steep', map: 'castros', climbs: 5 },
] as const;
const CASES = PROFILES.flatMap((profile) => DIFFICULTIES.map((difficulty) => ({ ...profile, difficulty })));

describe('the heights', () => {
  it('leave one level at most between neighbours, two at a drop, and none inside what must be flat', () => {
    const wanted = new Int8Array(SIZE * SIZE);
    wanted[0] = 6;
    const heights = settle(SIZE, wanted, [[1, 2]], [{ from: 20, to: 21 }])!;
    expect(heights[0] - heights[1]).toBe(1);
    expect(heights[1]).toBe(heights[2]);
    expect(heights[20] - heights[21]).toBe(2);
  });

  it('give up when a drop is asked for inside flat ground', () => {
    expect(settle(SIZE, new Int8Array(SIZE * SIZE), [[6, 7]], [{ from: 6, to: 7 }])).toBeNull();
  });
});

it.each(CASES)(
  '$name relief on $difficulty keeps every rule: drops are one way and always a shortcut, nobody is shut in, and hazards, exits, plaza and territory are flat',
  ({ map, difficulty, climbs }) => {
    const levels = Array.from({ length: LEVELS }, (_, index) => generateLevel(difficulty, index + 1, roundOf(index + 1), map));
    expect(levels.flatMap((level) => problemsOf(level).map((problem) => `seed ${level.seed}: ${problem}`))).toEqual([]);
    const spans = levels.map(({ heights }) => Math.max(...heights) - Math.min(...heights)).sort((a, b) => a - b);
    expect(spans[LEVELS / 2]).toBeGreaterThanOrEqual(climbs);
    expect(new Set(levels.map(({ heights }) => heights.join())).size).toBe(LEVELS);
    expect(new Set(levels.map(({ drops }) => JSON.stringify(drops))).size).toBeGreaterThan(LEVELS * 0.9);
  },
);

it('Porto Marchar stays flat and dry', () => {
  for (const difficulty of DIFFICULTIES) {
    const { heights, drops, streams } = generateLevel(difficulty, 1);
    expect([heights.every((height) => height === 0), drops, streams]).toEqual([true, [], []]);
  }
});
