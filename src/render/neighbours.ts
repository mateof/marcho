import type { ChaserKind, HelperKind } from './roles';
import type { Hazard, Level, MatchState, PlayerState, SimEvent } from '../sim/types';

export interface Placed {
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
}

export interface Mover extends Placed {
  hazard: number;
  isActive: boolean;
}

export interface Truce {
  x: number;
  z: number;
  radius: number;
  endsAt: number;
}

export interface Helper {
  kind: HelperKind;
  cell: number;
}

export interface Advice {
  helper: number;
  from: number;
  points: number;
  isSure: boolean;
}

interface HazardExtras {
  kind?: string;
  look?: number;
  track?: readonly number[];
}

interface LevelExtras {
  chaser?: ChaserKind;
  helpers?: readonly Helper[];
  advice?: readonly Advice[];
}

interface PlayerExtras {
  heldBy?: number | null;
  greetTicks?: number;
  hasteTicks?: number;
  sinkTicks?: number;
  bittenTicks?: number;
  isPatched?: boolean;
  carries?: 'chestnut' | 'loaf' | null;
  danceTicks?: number;
  adviceHeard?: number | null;
}

interface StateExtras {
  movers?: readonly Mover[];
  pack?: readonly Placed[];
  truces?: readonly Truce[];
  hazardClocks?: readonly { delay: number; calmUntil: number }[];
}

export type NeighbourEvent =
  | { type: 'caught' | 'released' | 'greet' | 'shove' | 'loaf'; player: number; hazard: number }
  | { type: 'moverWarns'; hazard: number }
  | { type: 'bite' | 'letGo' | 'dogSits'; player: number }
  | { type: 'shout'; player: number; count: number }
  | { type: 'truceStarts'; player: number; helper: number }
  | { type: 'truceEnds'; helper: number }
  | { type: 'advice'; player: number; advice: number };

export type WorldEvent = SimEvent | NeighbourEvent;

export const hazardExtras = (hazard: Hazard & HazardExtras): HazardExtras => hazard;
export const levelExtras = (level: Level & LevelExtras): LevelExtras => level;
export const playerExtras = (player: PlayerState & PlayerExtras): PlayerExtras => player;
export const stateExtras = (state: MatchState & StateExtras): StateExtras => state;

export function carriedBy(player: PlayerState): 'chestnut' | 'loaf' | null {
  const { carries } = playerExtras(player);
  return carries === undefined ? (player.armed ? 'chestnut' : null) : carries;
}
