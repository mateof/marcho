import type { HazardVariantId } from './hazards';
import type { Side } from './maze/grid';
import type { RideEvent, Slide, Sliding } from './slides';
import type { Effects, ItemId, TrickEvent, Tricks } from './tricks/types';
import type { Sip, Turbo } from './turbos';

export type Difficulty = 'easy' | 'normal' | 'hard';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export const MAP_IDS = ['porto', 'coruna', 'vigo', 'castros', 'corme', 'redes', 'santiago'] as const;

export type MapId = (typeof MAP_IDS)[number];

export type HazardKind =
  | 'centola'
  | 'polbo'
  | 'necoras'
  | 'berberechos'
  | 'percebes'
  | 'navallas'
  | 'balbina'
  | 'remedios'
  | 'fuco'
  | 'moncho'
  | 'pementos'
  | 'lector'
  | 'herminia'
  | 'peliqueiro'
  | 'chelo';

export type ChaserKind = 'xabaril' | 'cans';

export type HelperKind = 'farruco' | 'quico';

export type NeighbourKind = HazardKind | ChaserKind | HelperKind;

export interface Helper {
  kind: HelperKind;
  cell: number;
}

export interface Advice {
  helper: number;
  from: Side;
  points: Side;
  isSure: boolean;
}

export interface Hazard {
  cell: number;
  axis: 'x' | 'z';
  variant: HazardVariantId;
  offset: number;
  kind: HazardKind;
  look: number;
  track: number[];
}

export interface Drop {
  from: number;
  to: number;
}

export type StreamKind = 'leap' | 'ford' | 'bridge';

export interface Stream {
  cell: number;
  axis: 'x' | 'z';
  kind: StreamKind;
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
  map: MapId;
  version: number;
  seed: number;
  attempt: number;
  difficulty: Difficulty;
  size: number;
  open: Uint8Array;
  passages: Uint8Array;
  heights: Int8Array;
  drops: Drop[];
  streams: Stream[];
  slides: Slide[];
  turbos: Turbo[];
  exits: Exit[];
  hazards: Hazard[];
  hazardsNear: number[][];
  territory: Territory;
  weapons: number[];
  lookouts: number[];
  round: number;
  cast: NeighbourKind[];
  chaser: ChaserKind;
  helpers: Helper[];
  advice: Advice[];
}

export interface PlayerInput {
  x: number;
  z: number;
  jump: boolean;
  act: boolean;
  item: boolean;
}

export interface Fall {
  into: 'drop' | 'stream';
  ticksLeft: number;
  toX: number;
  toZ: number;
  jumpHeight?: number;
}

export type PlayerMode = 'running' | 'stunned' | 'reeled' | 'out';

export type Carried = 'chestnut' | 'loaf';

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
  itemHeld: boolean;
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
  heldBy: number | null;
  greeted: number[];
  hasteTicks: number;
  sinkTicks: number;
  bittenTicks: number;
  shouts: number;
  isPatched: boolean;
  carries: Carried | null;
  holdToX: number;
  holdToZ: number;
  greetTicks: number;
  greetSide: number;
  danceTicks: number;
  shoutTicks: number;
  throwTicks: number;
  stainTicks: number;
  loafReadyAt: number;
  rideCells: number;
  adviceHeard: number | null;
  fall: Fall | null;
  dryBank: number;
  slide: Sliding | null;
  sips: Sip[];
  item: ItemId | null;
  effects: Effects;
  guardTicks: number;
}

export type ChaserMode = 'asleep' | 'warning' | 'chasing' | 'returning' | 'defeated' | 'biting' | 'sitting';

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

export interface Mover {
  hazard: number;
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
  isActive: boolean;
}

export interface PackMember {
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
}

export interface HazardClockState {
  delay: number;
  calmUntil: number;
}

export interface Truce {
  helper: number | null;
  x: number;
  z: number;
  radius: number;
  endsAt: number;
}

export type GullFrequency = 'none' | 'rare' | 'common';

export type GullPhase = 'away' | 'following' | 'fixed' | 'falling' | 'leaving';

export interface Gull {
  target: number;
  phase: GullPhase;
  ticksLeft: number;
  x: number;
  z: number;
}

export interface Sky {
  frequency: GullFrequency;
  seed: number;
  passesLeft: number;
  nextAt: number;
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
  | { type: 'caught'; player: number; hazard: number }
  | { type: 'released'; player: number; hazard: number }
  | { type: 'greet'; player: number; hazard: number }
  | { type: 'shove'; player: number; hazard: number }
  | { type: 'moverWarns'; hazard: number }
  | { type: 'bite'; player: number }
  | { type: 'shout'; player: number; count: number }
  | { type: 'letGo'; player: number }
  | { type: 'dogSits'; player: number }
  | { type: 'loaf'; player: number; hazard: number }
  | { type: 'truceStarts'; player: number; helper: number }
  | { type: 'truceEnds'; helper: number }
  | { type: 'advice'; player: number; advice: number }
  | { type: 'gullWarns'; player: number }
  | { type: 'gullFixes'; player: number }
  | { type: 'splat'; player: number }
  | { type: 'gullMisses'; player: number }
  | { type: 'gullLeaves'; player: number }
  | { type: 'cleaned'; player: number }
  | { type: 'fall'; player: number; drop: number }
  | { type: 'splash'; player: number; stream: number }
  | TrickEvent
  | RideEvent
  | { type: 'finish'; player: number; exit: number }
  | { type: 'over' };

export type MatchPhase = 'overview' | 'descent' | 'countdown' | 'race' | 'over';

export interface MatchState {
  tick: number;
  courtesyTicks: number;
  endsAt: number;
  over: boolean;
  players: PlayerState[];
  chaser: ChaserState;
  weapons: WeaponState[];
  movers: Mover[];
  pack: PackMember[];
  truces: Truce[];
  hazardClocks: HazardClockState[];
  helpersReadyAt: number[];
  sky: Sky;
  gulls: Gull[];
  tricks: Tricks | null;
  events: SimEvent[];
}
