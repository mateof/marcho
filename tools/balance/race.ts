import { createBot, seatInputs } from '../../src/sim/ai/bots';
import { createMatch, IDLE_INPUT, skipOverview, stepMatch } from '../../src/sim/match';
import type { Difficulty, Level, MatchState } from '../../src/sim/types';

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

export function runRace(level: Level, skills: readonly Difficulty[]): RaceResult {
  const state = createMatch(level, { players: skills.length });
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
