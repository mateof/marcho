import type { Difficulty, Level, MatchState, PlayerInput } from '../types';
import { decide } from './driver';
import { type BotMind, createMind } from './mind';
import { observe } from './view';

export type Seat = BotMind | null;

export function createBot(level: Level, skill: Difficulty, seat: number): BotMind {
  return createMind(level, skill, Math.imul(level.seed + 1, 31337) + seat * 7919);
}

export function botInput(level: Level, state: MatchState, seat: number, mind: BotMind): PlayerInput {
  return decide(mind, observe(level, state, seat));
}

export function seatInputs(
  level: Level,
  state: MatchState,
  seats: readonly Seat[],
  playerInput: PlayerInput,
): PlayerInput[] {
  return seats.map((mind, seat) => (mind ? botInput(level, state, seat, mind) : playerInput));
}
