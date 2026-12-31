import type { Level, MatchState, PlayerInput, PlayerState } from '../types';
import type { TrickBody, TrickRules } from '../tricks/types';
import type { BotMind } from './mind';
import { type BotView, isInSight } from './view';

export interface SeenRival extends Pick<PlayerState, 'x' | 'z' | 'vx' | 'vz' | 'facingX' | 'facingZ' | 'mode' | 'airTicks'> {
  seat: number;
}

export interface SeenTricks {
  rules: TrickRules;
  rivals: SeenRival[];
  bodies: TrickBody[];
}

export function seeTricks(level: Level, { tricks, players }: MatchState, index: number): SeenTricks | null {
  if (tricks === null) return null;
  const self = players[index];
  return {
    rules: tricks.rules,
    rivals: players.flatMap(({ x, z, vx, vz, facingX, facingZ, mode, airTicks }, seat) =>
      seat !== index && mode !== 'out' && isInSight(level, self, x, z) ? [{ seat, x, z, vx, vz, facingX, facingZ, mode, airTicks }] : [],
    ),
    bodies: tricks.bodies.filter(({ x, z }) => isInSight(level, self, x, z)),
  };
}

export type TrickPlay = (mind: BotMind, view: BotView, tricks: SeenTricks, input: PlayerInput) => PlayerInput;

export const TRICK_PLAYS: TrickPlay[] = [];

export function playTricks(mind: BotMind, view: BotView, input: PlayerInput): PlayerInput {
  const { tricks } = view;
  if (tricks === null) return input;
  return TRICK_PLAYS.reduce((played, play) => play(mind, view, tricks, played), input);
}
