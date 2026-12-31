import { describe, expect, it } from 'vitest';
import { castFor, KIND_VARIANTS } from '../../src/sim/cast';
import { mechanicOf } from '../../src/sim/hazards';
import { DIFFICULTIES, type Difficulty, type HazardKind, type NeighbourKind } from '../../src/sim/types';

const EVERYBODY: readonly NeighbourKind[] = [
  ...(Object.keys(KIND_VARIANTS) as HazardKind[]),
  'xabaril',
  'cans',
  'farruco',
  'quico',
];
const NEVER_TOGETHER: readonly (readonly [NeighbourKind, NeighbourKind])[] = [
  ['fuco', 'lector'],
  ['balbina', 'moncho'],
  ['remedios', 'navallas'],
];
const ROUNDS = 24;

function castsFrom(difficulty: Difficulty, first: number, count: number): NeighbourKind[][] {
  return Array.from({ length: count }, (_, index) => castFor(difficulty, first + index));
}

describe('the cast of each round', () => {
  it.each(DIFFICULTIES)('has eight different neighbours on %s, and never two who play alike', (difficulty) => {
    for (const cast of castsFrom(difficulty, 0, ROUNDS)) {
      expect(new Set(cast).size).toBe(8);
      expect(cast).toHaveLength(8);
      for (const pair of NEVER_TOGETHER) expect(pair.every((kind) => cast.includes(kind)), pair.join()).toBe(false);
    }
  });

  it('brings all nineteen in any three rounds in a row, on easy once the two gentle rounds are over', () => {
    expect(EVERYBODY).toHaveLength(19);
    for (const [difficulty, first] of [['easy', 2], ['normal', 0], ['hard', 0]] as const) {
      for (let round = first; round < ROUNDS; round++) {
        expect(new Set(castsFrom(difficulty, round, 3).flat()).size, `${difficulty} from ${round}`).toBe(19);
      }
    }
  });

  it('keeps the peliqueiro away from the first two rounds on easy', () => {
    expect(castsFrom('easy', 0, 2).flat()).not.toContain('peliqueiro');
    expect(castFor('easy', 2)).toContain('peliqueiro');
  });

  it('has somebody who sends you back to the last junction in every round, so mistakes always cost', () => {
    for (const cast of castsFrom('normal', 0, 3)) {
      expect(cast.filter((kind) => ['lector', 'fuco', 'pementos'].includes(kind)).length).toBeGreaterThan(0);
    }
  });

  it('never asks for a greeting from two people at once', () => {
    for (const cast of castsFrom('hard', 0, ROUNDS)) {
      const greeters = cast.filter((kind) => kind in KIND_VARIANTS && mechanicOf(KIND_VARIANTS[kind as HazardKind][0]).isGreeter);
      expect(greeters.length).toBeLessThanOrEqual(1);
    }
  });
});
