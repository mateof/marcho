import { botInput, createBot } from '../../src/sim/ai/bots';
import { createMatch, stepMatch } from '../../src/sim/match';
import { MATCH } from '../../src/sim/tuning';
import type { Difficulty, Level } from '../../src/sim/types';

const DETERMINED = -1e6;

export interface RouteOptions {
  exit: number;
  skill: Difficulty;
  withChaser: boolean;
  seat?: number;
}

export function walkRoute(level: Level, { exit, skill, withChaser, seat = 0 }: RouteOptions): number {
  const state = createMatch(level, { players: 1 });
  state.tick = -1;
  if (!withChaser) {
    state.chaser.mode = 'defeated';
    state.chaser.modeTicks = Infinity;
  }
  const mind = createBot(level, skill, seat);
  mind.passages = [...level.passages];
  mind.sureOfTheWay = true;
  mind.hesitatesUntil = 0;
  mind.exitBias = level.exits.map((_, index) => (index === exit ? DETERMINED : 0));
  while (!state.over && state.tick < MATCH.limitTicks) stepMatch(level, state, [botInput(level, state, 0, mind)]);
  return state.tick;
}
