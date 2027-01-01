import { beforeAll, describe, expect, it } from 'vitest';
import { ROUND_CYCLE } from '../../tools/balance/rounds';
import { walkRoute } from '../../tools/balance/routes';
import { generateLevel } from '../../src/sim/maze/generate';
import { spreadOf } from '../../src/sim/maze/placeHazards';
import type { Difficulty, Level } from '../../src/sim/types';

const WALKED_LEVELS = 80;
const TIME_TO_DRAW = 180000;
const CASTS = ROUND_CYCLE / 2;
const TURNS = Array.from({ length: CASTS }, (_, turn) => turn);
const MOST_SPREAD: Partial<Record<Difficulty, number>> = { normal: 0.12, hard: 0.15 };

export function studyRoutesOfRedes(difficulty: Difficulty): void {
  describe.each(TURNS)(`the routes of Redes on ${difficulty} with the neighbours of round %i`, (turn) => {
    let levels: Level[] = [];
    beforeAll(() => {
      levels = Array.from({ length: WALKED_LEVELS }, (_, index) => generateLevel(difficulty, index + 1, turn + (index % 2) * CASTS, 'redes'));
    }, TIME_TO_DRAW);

    it.each([
      { player: 'an average player', skill: 'normal' as const },
      { player: 'an expert', skill: 'hard' as const },
    ])('cost $player much the same', ({ skill }) => {
      const seconds = { short: 0, middle: 0, long: 0 };
      for (const level of levels) {
        level.exits.forEach(({ kind }, exit) => {
          seconds[kind] += walkRoute(level, { exit, skill, withChaser: true, seat: level.seed }) / (kind === 'middle' ? 2 : 1);
        });
      }
      expect(spreadOf(Object.values(seconds))).toBeLessThanOrEqual(MOST_SPREAD[skill]!);
    });
  });
}
