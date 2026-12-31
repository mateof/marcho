import { expect, it } from 'vitest';
import { fingerprint } from '../../src/sim/fingerprint';
import { generateLevel } from '../../src/sim/maze/generate';
import { DIFFICULTIES, type Difficulty } from '../../src/sim/types';
import { runRace } from '../../tools/balance/race';

const KNOWN: readonly [Difficulty, string, string][] = [
  ['easy', '3d7b889f', 'a60856e4'],
  ['normal', '3219d3ed', '92810614'],
  ['hard', 'fb90deb2', '35402055'],
];

it.each(KNOWN)('the first %s maze and its race end as they did in Chromium, Firefox and WebKit', (difficulty, maze, race) => {
  const level = generateLevel(difficulty, 1);
  expect(fingerprint(level)).toBe(maze);
  expect(fingerprint(runRace(level, [...DIFFICULTIES, difficulty]).state)).toBe(race);
});
