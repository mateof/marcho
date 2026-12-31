import { hazardPhase, HAZARD_VARIANTS } from '../../src/sim/hazards';
import { generateLevel } from '../../src/sim/maze/generate';
import { neighbour, openSides, type Side, STEP_X, STEP_Z } from '../../src/sim/maze/grid';
import { stepMatch } from '../../src/sim/match';
import { centreX, centreZ } from '../../src/sim/space';
import { INPUT_RANGE } from '../../src/sim/tuning';
import type { Difficulty, HazardKind, Level, MatchState, PlayerInput, PlayerState, SimEvent } from '../../src/sim/types';
import { startAt, STILL } from './arena';

export interface Scene {
  level: Level;
  state: MatchState;
  players: PlayerState[];
  play: (input: PlayerInput | ((player: PlayerState) => PlayerInput), ticks: number, eachTick?: () => void) => SimEvent[];
}

export function sceneOf(level: Level, players = 1): Scene {
  const state = startAt(level, players);
  return {
    level,
    state,
    players: state.players,
    play: (input, ticks, eachTick) => {
      const events: SimEvent[] = [];
      for (let tick = 0; tick < ticks; tick++) {
        const first = typeof input === 'function' ? input(state.players[0]) : input;
        stepMatch(level, state, [first, ...state.players.slice(1).map(() => STILL)]);
        events.push(...state.events);
        eachTick?.();
      }
      return events;
    },
  };
}

const levels = new Map<string, Level>();

export function sceneIn(difficulty: Difficulty, seed: number, round: number, players = 1): Scene {
  const name = [difficulty, seed, round].join();
  const level = levels.get(name) ?? generateLevel(difficulty, seed, round);
  levels.set(name, level);
  return sceneOf(level, players);
}

export function standOn({ level }: Scene, player: PlayerState, cell: number): void {
  player.x = centreX(level.size, cell);
  player.z = centreZ(level.size, cell);
  player.vx = 0;
  player.vz = 0;
  player.thread = [cell];
  player.knot = cell;
}

export function towardsSide(side: Side): PlayerInput {
  return { ...STILL, x: STEP_X[side] * INPUT_RANGE, z: STEP_Z[side] * INPUT_RANGE };
}

export function sideStreetOf({ level }: Scene, track: readonly number[], step: number): Side | undefined {
  return openSides(level, track[step]).find((side) => {
    const isAcross = Math.abs(STEP_X[side]) !== Math.abs(STEP_X[sideAhead(level, track, step)]);
    return isAcross && !track.includes(neighbour(level.size, track[step], side));
  });
}

export function sideAhead(level: Level, track: readonly number[], step: number): Side {
  const from = Math.min(step, track.length - 2);
  return openSides(level, track[from]).find((side) => neighbour(level.size, track[from], side) === track[from + 1])!;
}

export function convoyOf({ level }: Scene, kind: HazardKind): { index: number; track: number[] } {
  const index = level.hazards.findIndex((hazard) => hazard.kind === kind);
  return { index, track: level.hazards[index].track };
}

export function waitForDeparture({ level, state }: Scene, index: number): void {
  const hazard = level.hazards[index];
  const { period } = HAZARD_VARIANTS[hazard.variant];
  state.tick += period - 1 - hazardPhase(hazard, state.tick);
}
