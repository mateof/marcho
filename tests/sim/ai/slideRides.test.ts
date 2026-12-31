import { expect, it } from 'vitest';
import { createBot, seatInputs } from '../../../src/sim/ai/bots';
import { createMatch, IDLE_INPUT, skipOverview, stepMatch } from '../../../src/sim/match';
import { generateLevel } from '../../../src/sim/maze/generate';
import type { Difficulty } from '../../../src/sim/types';
import { roundOf } from '../../../tools/balance/rounds';

const RACES = 40;
const SEATS = [0, 1, 2, 3];

function hasARide(difficulty: Difficulty, seed: number): boolean {
  const level = generateLevel(difficulty, seed, roundOf(seed), 'redes');
  const state = createMatch(level, { players: SEATS.length });
  const seats = SEATS.map((seat) => createBot(level, difficulty, seat));
  skipOverview(state);
  while (!state.over) {
    stepMatch(level, state, seatInputs(level, state, seats, IDLE_INPUT));
    if (state.events.some(({ type }) => type === 'slideStarts')) return true;
  }
  return false;
}

it.each([
  ['easy', 0.35],
  ['normal', 0.65],
  ['hard', 0.8],
] as const)('somebody goes down a slide in most races, and on %s in more than %d of them', (difficulty, share) => {
  const rides = Array.from({ length: RACES }, (_, index) => hasARide(difficulty, index + 1)).filter(Boolean);
  expect(rides.length / RACES).toBeGreaterThan(share);
});
