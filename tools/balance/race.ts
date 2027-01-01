import { createBot, seatInputs } from '../../src/sim/ai/bots';
import { createMatch, IDLE_INPUT, skipOverview, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { TICK_RATE } from '../../src/sim/tuning';
import type { TrickRules } from '../../src/sim/tricks/types';
import type { Difficulty, Level, MapId, MatchState } from '../../src/sim/types';
import { roundOf } from './rounds';

export interface RaceResult {
  state: MatchState;
  stuns: number;
  shoves: number;
  caught: number;
  bites: number;
  knots: number;
  centres: number;
  defeats: number;
  changesOfMind: number[];
}

export function runRace(level: Level, skills: readonly Difficulty[], rules?: TrickRules): RaceResult {
  const state = createMatch(level, { players: skills.length, rules });
  const seats = skills.map((skill, seat) => createBot(level, skill, seat));
  const result: RaceResult = { state, stuns: 0, shoves: 0, caught: 0, bites: 0, knots: 0, centres: 0, defeats: 0, changesOfMind: [] };
  skipOverview(state);
  while (!state.over) {
    stepMatch(level, state, seatInputs(level, state, seats, IDLE_INPUT));
    for (const event of state.events) {
      if (event.type === 'stun') result.stuns += 1;
      if (event.type === 'shove') result.shoves += 1;
      if (event.type === 'caught') result.caught += 1;
      if (event.type === 'bite') result.bites += 1;
      if (event.type === 'reel' && event.to === 'knot') result.knots += 1;
      if (event.type === 'reel' && event.to === 'centre') result.centres += 1;
      if (event.type === 'chaserDefeated') result.defeats += 1;
    }
  }
  result.changesOfMind = seats.map(({ changesOfMind }) => changesOfMind);
  return result;
}

export function winningTime(level: Level, rivals: number): number {
  const state = createMatch(level, { players: rivals + 1, round: level.round });
  const seats = Array.from({ length: rivals + 1 }, (_, seat) => (seat === 0 ? null : createBot(level, level.difficulty, seat)));
  skipOverview(state);
  while (!state.over && state.players.every(({ mode }) => mode !== 'out')) {
    stepMatch(level, state, seatInputs(level, state, seats, IDLE_INPUT));
  }
  return Math.min(...state.players.map(({ finishedAt }) => finishedAt ?? Infinity));
}

export function winningSeconds(difficulty: Difficulty, rivals: number, races: number, map: MapId = 'porto'): number[] {
  return Array.from({ length: races }, (_, index) =>
    winningTime(generateLevel(difficulty, index + 1, roundOf(index + 1), map), rivals) / TICK_RATE,
  ).sort((a, b) => a - b);
}
