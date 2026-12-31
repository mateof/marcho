import { expect, it } from 'vitest';
import { fingerprint } from '../../src/sim/fingerprint';
import { generateLevel } from '../../src/sim/maze/generate';
import { DIFFICULTIES, type Difficulty } from '../../src/sim/types';
import { runRace } from '../../tools/balance/race';

const KNOWN: readonly [Difficulty, number, string, string][] = [
  ['easy', 0, '1b3b8af8', '6bfd01f9'],
  ['normal', 1, 'd0edadaa', '7e14abc2'],
  ['hard', 2, '7bffcce7', 'd8fc66a8'],
];

it.each(KNOWN)('the %s maze of round %i and its race end as they did in Chromium, Firefox and WebKit', (difficulty, round, maze, race) => {
  const level = generateLevel(difficulty, round + 1, round);
  expect(fingerprint(level)).toBe(maze);
  expect(fingerprint(runRace(level, [...DIFFICULTIES, difficulty]).state)).toBe(race);
});
