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
import { isCarried } from './setbacks';
import { RIDES } from './slides';
import { createTricks, NO_TRICKS, stepTricks } from './tricks';
import { isHelpless, wearOff } from './tricks/effects';
import { mostSpeedBehindVictim } from './tricks/slaps';
import type { Ask, TrickRules } from './tricks/types';
import { stepTruces } from './truces';
import { MATCH, RULES } from './tuning';
import type { GullFrequency, Level, MatchPhase, MatchState, PlayerInput, PlayerState } from './types';
import { collectWeapons, throwAtChaser } from './weapons';

export const IDLE_INPUT: PlayerInput = { x: 0, z: 0, jump: false, act: false, item: false };

export interface MatchOptions {
  players: number;
  round?: number;
  gulls?: GullFrequency;
  courtesyTicks?: number;
  rules?: TrickRules;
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
    tricks: createTricks(level, options.players, options.rules ?? NO_TRICKS),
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

function hasFreeHands(player: PlayerState): boolean {
  return player.mode === 'running' && !isCarried(player);
}

function actOnTheStreet(level: Level, state: MatchState, index: number): boolean {
  if (state.players[index].bittenTicks > 0 && shoutAtDogs(level, state, index)) return true;
  if (greet(level, state, index) || askForMusic(level, state, index) || shoutAtDogs(level, state, index)) return true;
  if (throwAtChaser(state, index)) return true;
  if (state.tricks !== null) return false;
  state.events.push({ type: 'gesture', player: index });
  return true;
}

export function stepMatch(level: Level, state: MatchState, inputs: readonly PlayerInput[]): void {
  state.events = [];
  if (state.over) return;
  state.tick += 1;
  if (state.tick < 0) {
    state.players.forEach((player, index) => {
      const { jump, act, item } = inputs[index] ?? IDLE_INPUT;
      player.jumpHeld = jump;
      player.actHeld = act;
      player.itemHeld = item;
    });
    return;
  }
  if (state.tick === 0) state.events.push({ type: 'go' });
  stepTruces(level, state);
  const asks: Ask[] = [];
  const mostSpeeds = state.players.map((_, index) => mostSpeedBehindVictim(level, state, index));
  state.players.forEach((player, index) => {
    const input = inputs[index] ?? IDLE_INPUT;
    const isFree = hasFreeHands(player) && !isHelpless(player);
    const acts = isFree && input.act && !player.actHeld;
    const usesItem = isFree && input.item && !player.itemHeld;
    stepPlayer(level, state, index, input, mostSpeeds[index]);
    if (hasFreeHands(player) && player.heldBy === null) {
      if (acts) {
        if (!actOnTheStreet(level, state, index)) asks.push({ player: index, button: 'act' });
      } else if (usesItem) asks.push({ player: index, button: 'item' });
    }
    hearAdvice(level, state, index);
  });
  wearOff(state);
  RIDES.meetTurbos(level, state);
  stepTricks(level, state, asks, inputs);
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
