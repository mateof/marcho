import { describe, expect, it } from 'vitest';
import { cheapestSide, problemsOf } from '../../tools/balance/levels';
import { roundOf } from '../../tools/balance/rounds';
import { fingerprint } from '../../src/sim/fingerprint';
import { generateLevel } from '../../src/sim/maze/generate';
import type { Difficulty, Level } from '../../src/sim/types';

const REPEATED = 50;
const MOST_SHARE_OF_A_SIDE = 0.3;

function share(levels: readonly Level[], holds: (level: Level) => boolean): number {
  return levels.filter(holds).length / levels.length;
}

function cheapestKind(level: Level, skill: Difficulty): string {
  return level.exits.reduce((best, exit) => (exit.costs[skill] < best.costs[skill] ? exit : best)).kind;
}

export function studyLevels(difficulty: Difficulty, firstSeed: number, lastSeed: number): void {
  describe(`${difficulty} mazes ${firstSeed} to ${lastSeed}`, () => {
    const seeds = Array.from({ length: lastSeed - firstSeed + 1 }, (_, index) => firstSeed + index);
    const levels = seeds.map((seed) => generateLevel(difficulty, seed, roundOf(seed)));

    it('are connected, with four fair exits, safe hazards, the cast of the round, an escape from everybody and weapons at hand', () => {
      const broken = levels.flatMap((level) => problemsOf(level).map((problem) => `seed ${level.seed}: ${problem}`));
      expect(broken).toEqual([]);
    });

    it('suit the skilled with the short route and the novice with the long one', () => {
      expect(share(levels, (level) => cheapestKind(level, 'hard') === 'short')).toBe(1);
      expect(share(levels, (level) => cheapestKind(level, 'easy') === 'long')).toBe(1);
    });

    it('never favour the same side of the map', () => {
      for (const side of [0, 1, 2, 3]) {
        expect(share(levels, (level) => cheapestSide(level, 'normal') === side)).toBeLessThanOrEqual(MOST_SHARE_OF_A_SIDE);
      }
    });

    it('come out the same when the seed is repeated', () => {
      for (const level of levels.slice(0, REPEATED)) {
        expect(fingerprint(generateLevel(difficulty, level.seed, level.round))).toBe(fingerprint(level));
      }
    });
  });
}
