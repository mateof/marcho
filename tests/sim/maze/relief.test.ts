import { describe, expect, it, vi } from 'vitest';
import { problemsOf } from '../../../tools/balance/levels';
import { roundOf } from '../../../tools/balance/rounds';
import { generateLevel } from '../../../src/sim/maze/generate';
import { settle } from '../../../src/sim/maze/relief';
import { zoneOfCell, ZONES_PER_MAP } from '../../../src/sim/maze/zones';
import { DIFFICULTIES } from '../../../src/sim/types';

vi.mock('../../../src/sim/maps', async (original) => {
  const { withTrialMazes } = await import('../../support/trialMaps');
  const rules = await import('../../../src/sim/maze/rules');
  return withTrialMazes(await original<typeof import('../../../src/sim/maps')>(), {
    redes: { ...rules.BLOCKS, relief: rules.GENTLE_RELIEF, streams: rules.BROOK },
    corme: { ...rules.DENSE_BLOCKS, relief: rules.HILLY_RELIEF, streams: rules.BROOK },
    castros: { ...rules.BLOCKS, relief: rules.STEEP_RELIEF, streams: rules.BROOK },
    vigo: { ...rules.BLOCKS, relief: { ...rules.GENTLE_RELIEF, top: 4, zone: HILLY_ZONE }, streams: rules.BROOK },
  });
});

const HILLY_ZONE = vi.hoisted(() => 2);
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

it.each(DIFFICULTIES)('raises the hills only in the zone that the rules name, on whichever side the seed puts it, on %s', (difficulty) => {
  const highest = Array.from({ length: ZONES_PER_MAP }, () => 0);
  for (let seed = 1; seed <= 24; seed++) {
    const level = generateLevel(difficulty, seed, 0, 'vigo');
    const tops = highest.map((_, zone) => Math.max(...Array.from(level.heights).filter((_height, cell) => zoneOfCell(level, cell) === zone)));
    tops.forEach((top, zone) => (highest[zone] += top / 24));
  }
  const others = highest.filter((_, zone) => zone !== HILLY_ZONE);
  expect(highest[HILLY_ZONE]).toBeGreaterThan(Math.max(...others) + 1);
});

it('Porto Marchar stays flat and dry', () => {
  for (const difficulty of DIFFICULTIES) {
    const { heights, drops, streams } = generateLevel(difficulty, 1);
    expect([heights.every((height) => height === 0), drops, streams]).toEqual([true, [], []]);
  }
});
