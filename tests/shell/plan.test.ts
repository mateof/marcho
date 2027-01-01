import { afterEach, describe, expect, it, vi } from 'vitest';
import { pickMap, planMatch } from '../../src/shell/plan';
import { fingerprint } from '../../src/sim/fingerprint';
import { generateLevel } from '../../src/sim/maze/generate';
import { MAP_IDS, type MapId } from '../../src/sim/types';
import { parseProfile } from '../../src/storage/profile';

vi.mock('../../src/sim/maps', async (original) => {
  const { TRIALS, withTrialRules } = await import('../support/trialMaps');
  return withTrialRules(await original<typeof import('../../src/sim/maps')>(), TRIALS);
});

afterEach(() => vi.restoreAllMocks());

describe('the random place', () => {
  it('never repeats the last place, and any other can come up', () => {
    const random = vi.spyOn(Math, 'random');
    for (const previous of [null, ...MAP_IDS]) {
      const seen = new Set<MapId>();
      for (let share = 0; share < 1; share += 0.01) {
        random.mockReturnValue(share);
        seen.add(pickMap('random', previous));
      }
      expect([...seen].sort(), String(previous)).toEqual(MAP_IDS.filter((id) => id !== previous).sort());
    }
  });

  it('leaves a chosen place alone, also when it was the last one', () => {
    expect(MAP_IDS.map((id) => pickMap(id, id))).toEqual(MAP_IDS);
  });
});

it.each([
  [undefined, 1800],
  ['30', 1800],
  ['60', 3600],
  ['45', 1800],
])('gives the race the time for the others as data: with %s saved, %i ticks', (lastCall, ticks) => {
  const profile = parseProfile(JSON.stringify({ settings: { lastCall } }), 'gl');
  expect(planMatch(profile, 'porto', 7, 0).courtesyTicks).toBe(ticks);
});

it('gives the race its place and its seed as data, so that the same plan is always the same maze', () => {
  const profile = parseProfile(JSON.stringify({ settings: { map: 'random' } }), 'gl');
  const plan = planMatch(profile, 'redes', 7, 2);
  expect(plan).toEqual(planMatch(profile, 'redes', 7, 2));
  expect(plan).toMatchObject({ map: 'redes', seed: 7, round: 2, rules: { slaps: false, items: true } });
  const print = (): string => fingerprint(generateLevel(plan.difficulty, plan.seed, plan.round, plan.map));
  expect(print()).toBe(print());
});
