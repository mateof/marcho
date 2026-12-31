import { describe, expect, it } from 'vitest';
import { runRace } from '../../../tools/balance/race';
import { generateLevel } from '../../../src/sim/maze/generate';
import { TICK_RATE } from '../../../src/sim/tuning';
import { roundOf } from '../../../tools/balance/rounds';

describe('rivals of the machine', () => {
  it('leave a normal maze in 60 to 120 seconds of median, and always before the limit', () => {
    const times = Array.from({ length: 60 }, (_, index) => {
      const { state } = runRace(generateLevel('normal', index + 1, roundOf(index + 1)), ['normal']);
      expect(state.players[0].finishedAt).not.toBeNull();
      return state.players[0].finishedAt! / TICK_RATE;
    }).sort((a, b) => a - b);
    const median = (times[29] + times[30]) / 2;
    expect(median).toBeGreaterThanOrEqual(60);
    expect(median).toBeLessThanOrEqual(120);
  });

  it('settle on an exit instead of going back and forth between them', () => {
    const seeds = [3, 72, 150, 333, ...Array.from({ length: 20 }, (_, index) => index + 1)];
    for (const seed of seeds) {
      const { state, changesOfMind } = runRace(generateLevel('normal', seed, roundOf(seed)), ['normal']);
      expect(state.players[0].finishedAt, `seed ${seed}`).not.toBeNull();
      expect(changesOfMind[0], `seed ${seed}`).toBeLessThanOrEqual(5);
    }
  });
});
