import { expect, it, vi } from 'vitest';
import { castFor } from '../../src/sim/cast';
import { fingerprint } from '../../src/sim/fingerprint';
import { PLAYABLE_MAPS, rulesOf } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import { MAP_IDS, type MapId } from '../../src/sim/types';
import { problemsOf } from '../../tools/balance/levels';

vi.mock('../../src/sim/maps', async (original) => {
  const { withTrialRules } = await import('../support/trialMaps');
  return withTrialRules(await original<typeof import('../../src/sim/maps')>(), ['redes']);
});

it('makes the maze and chooses the neighbours with the rules of its map', () => {
  const [porto, redes] = (['porto', 'redes'] as const).map((map) => generateLevel('normal', 6, 1, map));
  expect([porto.map, redes.map]).toEqual(['porto', 'redes']);
  expect(redes.open).not.toEqual(porto.open);
  expect([porto.chaser, redes.chaser]).toEqual(['cans', 'xabaril']);
  expect(redes.cast).toEqual(castFor('normal', 1, 'redes'));
  expect(problemsOf(redes)).toEqual([]);
});

it('takes the first map when nobody asks for one', () => {
  expect(generateLevel('easy', 4, 2)).toEqual(generateLevel('easy', 4, 2, 'porto'));
});

it('tells apart in the fingerprint two equal mazes of different maps, and leaves out the name of the first one', () => {
  const level = generateLevel('easy', 4);
  const { map, ...withoutMap } = level;
  expect(map).toBe('porto');
  expect(fingerprint(level)).toBe(fingerprint(withoutMap as typeof level));
  expect(fingerprint({ ...level, map: 'redes' })).not.toBe(fingerprint(level));
});

it('offers the maps in the order of the list and refuses one without rules', () => {
  expect(PLAYABLE_MAPS).toEqual(expect.arrayContaining(['porto', 'redes']));
  expect(PLAYABLE_MAPS).toEqual(MAP_IDS.filter((id) => PLAYABLE_MAPS.includes(id)));
  expect(MAP_IDS).toHaveLength(7);
  expect(() => rulesOf('nowhere' as MapId)).toThrow('nowhere');
});
