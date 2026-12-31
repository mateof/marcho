import { describe, expect, it } from 'vitest';
import { runRace } from '../../../tools/balance/race';
import { roundOf } from '../../../tools/balance/rounds';
import { generateLevel } from '../../../src/sim/maze/generate';
import { MATCH } from '../../../src/sim/tuning';
import { DIFFICULTIES } from '../../../src/sim/types';

describe('rivals of the machine', () => {
  it.each([
    [88, 3],
    [93, 2],
    [179, 4],
  ])('do not walk up to the chaser and back for ever, seed %i in round %i', (seed, round) => {
    const { state } = runRace(generateLevel('hard', seed, round), ['hard']);
    expect(state.players[0].finishedAt).not.toBeNull();
  });

  it('finish every race of four, on every difficulty', () => {
    for (const difficulty of DIFFICULTIES) {
      for (let seed = 1; seed <= 8; seed++) {
        const { state } = runRace(generateLevel(difficulty, seed, roundOf(seed)), DIFFICULTIES.concat(difficulty));
        expect(state.tick).toBeLessThan(MATCH.limitTicks);
        expect(state.players.some(({ mode }) => mode === 'out')).toBe(true);
      }
    }
  });
});
