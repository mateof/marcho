import { expect, it } from 'vitest';
import { fingerprint } from '../../src/sim/fingerprint';
import { generateLevel } from '../../src/sim/maze/generate';
import { DIFFICULTIES, type Difficulty } from '../../src/sim/types';
import { runRace } from '../../tools/balance/race';

const KNOWN: readonly [Difficulty, number, string, string][] = [
  ['easy', 0, '932bede8', '547b2490'],
  ['normal', 1, '5aa76a3d', 'af45650f'],
  ['hard', 2, '373f2978', '6ac033dd'],
];

it.each(KNOWN)('the %s maze of round %i and its race end as they did in Chromium, Firefox and WebKit', (difficulty, round, maze, race) => {
  const level = generateLevel(difficulty, round + 1, round);
  expect(fingerprint(level)).toBe(maze);
  expect(fingerprint(runRace(level, [...DIFFICULTIES, difficulty]).state)).toBe(race);
});
