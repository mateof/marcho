import { wholeRound } from './cast';
import { shoutAtDogs } from './dogs';
import { createChaser, createPack, stepChaser } from './chaser';
import { stepsTo } from './maze/distances';
import { stepMovers } from './movers';
import { askForMusic, greet } from './neighbours';
import { createPlayer, stepPlayer } from './player';
import { cellAt } from './space';
import { hearAdvice } from './advice';
import { createGulls, createSky, stepGulls } from './gulls';
import { stepTruces } from './truces';
import { MATCH, RULES } from './tuning';
import type { GullFrequency, Level, MatchPhase, MatchState, PlayerInput } from './types';
import { collectWeapons, useWeapon } from './weapons';

export const IDLE_INPUT: PlayerInput = { x: 0, z: 0, jump: false, act: false };

export interface MatchOptions {
  players: number;
  round?: number;
  gulls?: GullFrequency;
  courtesyTicks?: number;
}

const DROP_AT = -(MATCH.descentTicks + MATCH.countdownTicks);

export function createMatch(level: Level, options: MatchOptions): MatchState {
  const round = wholeRound(options.round ?? 0);
  const players = Array.from({ length: options.players }, (_, index) => createPlayer(level.size, index + round));
  const tick = DROP_AT - RULES[level.difficulty].overviewTicks;
  return {
    tick,
    courtesyTicks: options.courtesyTicks ?? MATCH.courtesyTicks,
    endsAt: MATCH.limitTicks,
    over: false,
    players,
    chaser: createChaser(level),
    weapons: level.weapons.map(() => ({ readyAt: tick })),
    movers: [],
    pack: createPack(level),
    truces: [],
    hazardClocks: level.hazards.map(() => ({ delay: 0, calmUntil: tick })),
    helpersReadyAt: level.helpers.map(() => tick),
    sky: createSky(level, options.gulls ?? 'common'),
    gulls: createGulls(players),
    events: [],
  };
}

export function skipOverview(state: MatchState): void {
  state.tick = Math.max(state.tick, DROP_AT);
}

export function phaseOf(state: MatchState): MatchPhase {
  if (state.over) return 'over';
  if (state.tick >= 0) return 'race';
  if (state.tick >= -MATCH.countdownTicks) return 'countdown';
  return state.tick >= DROP_AT ? 'descent' : 'overview';
}

function act(level: Level, state: MatchState, index: number): void {
  if (state.players[index].bittenTicks > 0 && shoutAtDogs(level, state, index)) return;
  if (greet(level, state, index) || askForMusic(level, state, index) || shoutAtDogs(level, state, index)) return;
  useWeapon(state, index);
}

export function stepMatch(level: Level, state: MatchState, inputs: readonly PlayerInput[]): void {
  state.events = [];
  if (state.over) return;
  state.tick += 1;
  if (state.tick < 0) {
    state.players.forEach((player, index) => {
      const { jump, act: isActing } = inputs[index] ?? IDLE_INPUT;
      player.jumpHeld = jump;
      player.actHeld = isActing;
    });
    return;
  }
  if (state.tick === 0) state.events.push({ type: 'go' });
  stepTruces(level, state);
  state.players.forEach((player, index) => {
    const input = inputs[index] ?? IDLE_INPUT;
    const acts = input.act && !player.actHeld && player.mode === 'running' && player.fall === null;
    stepPlayer(level, state, index, input);
    if (acts && player.mode === 'running' && player.heldBy === null && player.fall === null) act(level, state, index);
    hearAdvice(level, state, index);
  });
  stepMovers(
    level,
    state,
    state.players.map((_, index) => inputs[index] ?? IDLE_INPUT),
  );
  collectWeapons(level, state);
  stepChaser(level, state);
  stepGulls(level, state);
  if (state.events.some(({ type }) => type === 'finish')) {
    state.endsAt = Math.min(state.endsAt, state.tick + state.courtesyTicks);
  }
  if (state.tick < state.endsAt && state.players.some(({ mode }) => mode !== 'out')) return;
  state.over = true;
  state.events.push({ type: 'over' });
}

export interface Standing {
  player: number;
  place: number;
  exit: number | null;
  finishedAt: number | null;
  cellsLeft: number;
}

export function standingsOf(level: Level, state: MatchState): Standing[] {
  const steps = stepsTo(
    { size: level.size, open: level.passages },
    level.exits.map(({ cell }) => cell),
  );
  const rows = state.players.map(({ x, z, exit, finishedAt }, player) => ({
    player,
    place: 1,
    exit,
    finishedAt,
    cellsLeft: finishedAt === null ? steps[cellAt(level.size, x, z)] : 0,
  }));
  const isAhead = (a: Standing, b: Standing): boolean =>
    a.finishedAt === b.finishedAt
      ? a.cellsLeft < b.cellsLeft
      : (a.finishedAt ?? Infinity) < (b.finishedAt ?? Infinity);
  for (const row of rows) row.place = 1 + rows.filter((other) => isAhead(other, row)).length;
  return rows.sort((a, b) => a.place - b.place || a.player - b.player);
}
