import type { HazardVariantId } from './hazards';
import type { Side } from './maze/grid';

export type Difficulty = 'easy' | 'normal' | 'hard';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export interface Hazard {
  cell: number;
  axis: 'x' | 'z';
  variant: HazardVariantId;
  offset: number;
}

export type RouteKind = 'long' | 'middle' | 'short';

export interface Exit {
  side: Side;
  cell: number;
  kind: RouteKind;
  knots: 1 | 2 | 3;
  path: number[];
  hazards: number[];
  costs: Record<Difficulty, number>;
}

export interface Territory {
  den: number;
  cells: number[];
}

export interface Level {
  version: number;
  seed: number;
  attempt: number;
  difficulty: Difficulty;
  size: number;
  open: Uint8Array;
  passages: Uint8Array;
  exits: Exit[];
  hazards: Hazard[];
  hazardsNear: number[][];
  territory: Territory;
  weapons: number[];
  lookouts: number[];
}

export interface PlayerInput {
  x: number;
  z: number;
  jump: boolean;
  act: boolean;
}

export type PlayerMode = 'running' | 'stunned' | 'reeled' | 'out';

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingX: number;
  facingZ: number;
  place: number;
  mode: PlayerMode;
  modeTicks: number;
  shieldTicks: number;
  airTicks: number;
  jumpMemory: number;
  jumpHeld: boolean;
  actHeld: boolean;
  armed: boolean;
  stillTicks: number;
  lookoutTicks: number;
  knot: number;
  thread: number[];
  reelPath: number[];
  reelTicks: number;
  reelFromX: number;
  reelFromZ: number;
  exit: number | null;
  finishedAt: number | null;
}

export type ChaserMode = 'asleep' | 'warning' | 'chasing' | 'returning' | 'defeated';

export interface ChaserState {
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
  mode: ChaserMode;
  modeTicks: number;
  target: number | null;
  goal: number;
  unseenTicks: number;
}

export interface WeaponState {
  readyAt: number;
}

export type SimEvent =
  | { type: 'go' }
  | { type: 'jump'; player: number }
  | { type: 'land'; player: number }
  | { type: 'stun'; player: number; hazard: number }
  | { type: 'reel'; player: number; to: 'knot' | 'centre'; hazard: number | null }
  | { type: 'reelEnd'; player: number }
  | { type: 'pickup'; player: number; weapon: number }
  | { type: 'gesture'; player: number }
  | { type: 'chaserWakes'; player: number }
  | { type: 'chaserGivesUp' }
  | { type: 'chaserDefeated'; player: number }
  | { type: 'chaserReturns' }
  | { type: 'lookout'; player: number; lookout: number }
  | { type: 'finish'; player: number; exit: number }
  | { type: 'over' };

export type MatchPhase = 'overview' | 'descent' | 'countdown' | 'race' | 'over';

export interface MatchState {
  tick: number;
  endsAt: number;
  over: boolean;
  players: PlayerState[];
  chaser: ChaserState;
  weapons: WeaponState[];
  events: SimEvent[];
}
