import { expect, it, vi } from 'vitest';
import { castFor } from '../../src/sim/cast';
import { fingerprint } from '../../src/sim/fingerprint';
import { PLAYABLE_MAPS, rulesOf } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import { SIDES } from '../../src/sim/maze/grid';
import { DIFFICULTIES, MAP_IDS } from '../../src/sim/types';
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
  expect(PLAYABLE_MAPS).toEqual(['porto', 'redes']);
  expect(MAP_IDS).toHaveLength(7);
  expect(() => rulesOf('vigo')).toThrow('vigo');
});

it.each(PLAYABLE_MAPS)('fixes neither the walls nor the blocks nor the ground nor any exit of %s, whatever the difficulty', (map) => {
  for (const difficulty of DIFFICULTIES) {
    const levels = Array.from({ length: 12 }, (_, seed) => generateLevel(difficulty, seed + 1, 0, map));
    expect(new Set(levels.map(({ open }) => open.join())).size, difficulty).toBe(levels.length);
    const blocks = levels.map(({ open }) => Array.from(open, (_, cell) => cell).filter((cell) => open[cell] === 0));
    expect(new Set(blocks.map((cells) => cells.join())).size, difficulty).toBe(rulesOf(map).blocks ? levels.length : 1);
    const grounds = levels.map(({ heights, drops, streams }) => JSON.stringify([heights.join(), drops, streams]));
    expect(new Set(grounds).size, difficulty).toBe(rulesOf(map).relief ? levels.length : 1);
    for (const side of SIDES) {
      const places = levels.map(({ exits }) => exits.find((exit) => exit.side === side)?.cell);
      expect(new Set(places).size, `${difficulty} ${side}`).toBeGreaterThan(1);
    }
  }
});
