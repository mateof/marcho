import { describe, expect, it } from 'vitest';
import { castFor, GENTLE_ROUNDS, KIND_VARIANTS } from '../../src/sim/cast';
import { mechanicOf } from '../../src/sim/hazards';
import { PLAYABLE_MAPS, rulesOf } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import { SIDES } from '../../src/sim/maze/grid';
import { DIFFICULTIES, type HazardKind } from '../../src/sim/types';
import { problemsOf } from '../../tools/balance/levels';
import { ROUND_CYCLE, roundOf } from '../../tools/balance/rounds';

const LEVELS = 60;
const ROUNDS = Array.from({ length: ROUND_CYCLE }, (_, round) => round);

describe.each(PLAYABLE_MAPS)('the rules of %s', (map) => {
  it.each(DIFFICULTIES)('give mazes without problems on %s, with the neighbours of their round', (difficulty) => {
    const levels = Array.from({ length: LEVELS }, (_, index) => generateLevel(difficulty, index + 1, roundOf(index + 1), map));
    expect(levels.flatMap((level) => problemsOf(level).map((problem) => `seed ${level.seed}: ${problem}`))).toEqual([]);
    for (const { cast, round } of levels) expect(cast).toEqual(castFor(difficulty, round, map));
  });

  it.each(DIFFICULTIES)('bring eight different neighbours to every round on %s, one of them to send you back and at most one to greet', (difficulty) => {
    for (const round of ROUNDS) {
      const cast = castFor(difficulty, round, map);
      expect(cast, `round ${round}`).toHaveLength(8);
      expect(new Set(cast).size, `round ${round}`).toBe(8);
      expect(cast.filter((kind) => ['lector', 'fuco', 'pementos'].includes(kind)).length, `round ${round}`).toBeGreaterThan(0);
      const greeters = cast.filter((kind) => kind in KIND_VARIANTS && mechanicOf(KIND_VARIANTS[kind as HazardKind][0]).isGreeter);
      expect(greeters.length, `round ${round}`).toBeLessThanOrEqual(1);
    }
  });

  it('keep the peliqueiro away from the gentle rounds on easy', () => {
    for (let round = 0; round < GENTLE_ROUNDS; round++) expect(castFor('easy', round, map)).not.toContain('peliqueiro');
  });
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
