import { beforeAll, describe, expect, it } from 'vitest';
import { ROUND_CYCLE } from '../../tools/balance/rounds';
import { walkRoute } from '../../tools/balance/routes';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import { spreadOf } from '../../src/sim/maze/placeHazards';
import type { Difficulty, Level, MapId } from '../../src/sim/types';

const WALKED_LEVELS = 80;
const TIME_TO_DRAW = 180000;
const CASTS = ROUND_CYCLE / 2;
const MOST_SPREAD = { average: 0.12, expert: 0.15 };
const MOST_SPREAD_FOR_EXPERTS_IN: Partial<Record<MapId, Partial<Record<Difficulty, number>>>> = { porto: { easy: 0.2, normal: 0.16 } };

export function studyRoutesOfEveryMap(difficulty: Difficulty, turn: number): void {
  describe.each(PLAYABLE_MAPS)(`the routes of %s on ${difficulty} with the neighbours of round ${turn}`, (map) => {
    let levels: Level[] = [];
    beforeAll(() => {
      levels = Array.from({ length: WALKED_LEVELS }, (_, index) => generateLevel(difficulty, index + 1, turn + (index % 2) * CASTS, map));
    }, TIME_TO_DRAW);

    it.each([
      { player: 'an average player', skill: 'normal' as const, most: MOST_SPREAD.average },
      { player: 'an expert', skill: 'hard' as const, most: MOST_SPREAD_FOR_EXPERTS_IN[map]?.[difficulty] ?? MOST_SPREAD.expert },
    ])('cost $player much the same', ({ skill, most }) => {
      const seconds = { short: 0, middle: 0, long: 0 };
      for (const level of levels) {
        level.exits.forEach(({ kind }, exit) => {
          seconds[kind] += walkRoute(level, { exit, skill, withChaser: true, seat: level.seed }) / (kind === 'middle' ? 2 : 1);
        });
      }
      expect(spreadOf(Object.values(seconds))).toBeLessThanOrEqual(most);
    });
  });
}
