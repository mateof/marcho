import { IDLE_INPUT } from '../match';
import type { PlayerInput } from '../types';
import type { BotMind } from './mind';
import type { BotView } from './view';

export const RIDE_PLAYS: { slide: (mind: BotMind, view: BotView) => PlayerInput } = {
  slide: () => IDLE_INPUT,
};
