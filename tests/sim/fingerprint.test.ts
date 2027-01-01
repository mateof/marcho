import { expect, it } from 'vitest';
import { fingerprint } from '../../src/sim/fingerprint';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { DIFFICULTIES, type Difficulty } from '../../src/sim/types';
import { runRace } from '../../tools/balance/race';

const KNOWN: readonly [Difficulty, number, string, string][] = [
  ['easy', 0, 'f30b9173', '102c07a9'],
  ['normal', 1, '15ee8328', '4ffd9e26'],
  ['hard', 2, '373f2978', '6ac033dd'],
];

it.each(KNOWN)('the %s maze of round %i and its race end as they did in Chromium, Firefox and WebKit', (difficulty, round, maze, race) => {
  const level = generateLevel(difficulty, round + 1, round);
  expect(fingerprint(level)).toBe(maze);
  expect(fingerprint(runRace(level, [...DIFFICULTIES, difficulty]).state)).toBe(race);
});

it('is the same however high the body was when it went over a drop, as that is only for the picture', () => {
  const state = createMatch(generateLevel('easy', 1), { players: 1 });
  const falling = (jumpHeight?: number): string => {
    state.players[0].fall = { into: 'drop', ticksLeft: 9, toX: 1, toZ: 2, ...(jumpHeight === undefined ? {} : { jumpHeight }) };
    return fingerprint(state);
  };
  expect(falling(0.8)).toBe(falling());
  expect(falling(0)).toBe(falling());
});
