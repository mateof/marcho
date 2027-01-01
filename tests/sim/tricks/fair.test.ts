import { describe, expect, it } from 'vitest';
import { fairOf } from '../../../src/sim/tricks/fair';
import { SPECIALITIES } from '../../../src/sim/tricks/tables';
import { ITEM_IDS } from '../../../src/sim/tricks/types';
import { DIFFICULTIES, MAP_IDS } from '../../../src/sim/types';

const GENTLE = 2;

describe('the fair', () => {
  it('has all ten items in every three races in a row, five different ones in each, on every map', () => {
    for (const map of MAP_IDS) {
      for (const difficulty of DIFFICULTIES) {
        const first = difficulty === 'easy' ? GENTLE : 0;
        for (let block = 0; block < 60; block++) {
          const races = [0, 1, 2].map((race) => fairOf({ map, difficulty, round: first + block * 3 + race }));
          for (const fair of races) expect(new Set(fair).size, `${map} ${difficulty} ${block}`).toBe(5);
          expect([...new Set(races.flat())].sort(), `${map} ${difficulty} ${block}`).toEqual([...ITEM_IDS].sort());
        }
      }
    }
  });

  it('always has the speciality of the map, and its spare when the row already had it', () => {
    for (const map of MAP_IDS) {
      const { item, spare } = SPECIALITIES[map];
      const fairs = [0, 1, 2].map((round) => fairOf({ map, difficulty: 'normal', round }));
      for (const fair of fairs) expect(fair).toContain(item);
      expect(fairs.some((fair) => fair.at(-1) === spare), map).toBe(true);
    }
  });

  it('starts with three easy items in the first two races of the easiest difficulty', () => {
    for (const round of [0, 1]) expect(fairOf({ map: 'vigo', difficulty: 'easy', round })).toEqual(['queimada', 'platano', 'pemento']);
    expect(fairOf({ map: 'vigo', difficulty: 'easy', round: 2 })).toHaveLength(5);
    expect(fairOf({ map: 'vigo', difficulty: 'hard', round: 0 })).toHaveLength(5);
  });

  it('does not keep the same order for ever, and repeats it for the same race', () => {
    const orders = Array.from({ length: 30 }, (_, block) => [0, 1, 2].map((race) => fairOf({ map: 'porto', difficulty: 'normal', round: block * 3 + race })[0]).join());
    expect(new Set(orders).size).toBe(6);
    expect(fairOf({ map: 'porto', difficulty: 'normal', round: 7 })).toEqual(fairOf({ map: 'porto', difficulty: 'normal', round: 7 }));
  });
});
