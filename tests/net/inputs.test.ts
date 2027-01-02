import { describe, expect, it } from 'vitest';
import { readInput, squeezeInputs, writeInput } from '../../src/net/inputs';
import { IDLE_INPUT } from '../../src/sim/match';
import { nextRandom } from '../../src/sim/random';
import type { PlayerInput } from '../../src/sim/types';

const jump: PlayerInput = { ...IDLE_INPUT, jump: true };

describe('the inputs that travel', () => {
  it('come back as they were written, in five letters', () => {
    for (const x of [-127, -1, 0, 64, 127]) {
      for (let buttons = 0; buttons < 8; buttons++) {
        const input = { x, z: 0 - x, jump: (buttons & 1) > 0, act: (buttons & 2) > 0, item: (buttons & 4) > 0 };
        expect(writeInput(input)).toHaveLength(5);
        expect(readInput(writeInput(input))).toEqual(input);
      }
    }
  });

  it.each([undefined, null, 3, {}, '', '7f7f', '7f7f8', '7f7f00', 'ff7f0', '7fff0', 'zz7f0', '7F7F0', '7f7f0\n'])('are refused when they are %j', (data) => {
    expect(readInput(data)).toBeNull();
  });

  it('never leave the range of the race, whatever arrives', () => {
    const chance = { seed: 4 };
    const letters = '0123456789abcdefg-';
    for (let round = 0; round < 10_000; round++) {
      const data = Array.from({ length: 5 }, () => letters[Math.floor(nextRandom(chance) * letters.length)]).join('');
      const input = readInput(data);
      if (input) expect(Math.max(Math.abs(input.x), Math.abs(input.z))).toBeLessThanOrEqual(127);
    }
  });

  it('keep a tap whose press and release fall on the same step', () => {
    expect(squeezeInputs([jump, { ...IDLE_INPUT, x: 9 }])).toEqual({ ...jump, x: 9 });
  });
});
