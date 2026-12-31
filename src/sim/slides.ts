import { approach, clamp } from './math';
import { neighbour, type Side, SIDES, STEP_X, STEP_Z } from './maze/grid';
import { cellAt, centreX, centreZ, keepInCell } from './space';
import { burdenOf, grant, isHelpless } from './tricks/effects';
import { INPUT_RANGE, MAZE, PLAYER } from './tuning';
import { meetTurbos } from './turbos';
import type { Level, MatchState, PlayerInput, PlayerState } from './types';

export type SlideKind = 'park' | 'water';

export interface Bump {
  along: number;
  lane: number;
}

export interface Slide {
  kind: SlideKind;
  path: number[];
  bumps: Bump[];
}

export interface Sliding {
  slide: number;
  along: number;
  lane: number;
  speed: number;
  drift: number;
  seatTicks: number;
  hopTicks: number;
  isTucked: boolean;
  isClean: boolean;
}

export type RideEvent =
  | { type: 'slideStarts'; player: number; slide: number }
  | { type: 'slideBumps'; player: number; slide: number }
  | { type: 'slideEnds'; player: number; slide: number; isClean: boolean }
  | { type: 'turbo'; player: number; turbo: number };

export interface Rides {
  startsSliding: (level: Level, state: MatchState, index: number, fromX: number, fromZ: number) => boolean;
  keepSliding: (level: Level, state: MatchState, index: number, input: PlayerInput) => void;
  meetTurbos: (level: Level, state: MatchState) => void;
}

export const SLIDE = {
  laneWidth: 0.72,
  rim: 1.2,
  laneTicks: 9,
  besideRimPace: 0.25,
  seatTicks: 12,
  tuckPace: 1.2,
  tuckedSwing: 0.5,
  brakePace: 0.7,
  hopTicks: 22,
  hopHeight: 0.6,
  clearHeight: 0.28,
  bumpAlong: 0.5,
  bumpAcross: 0.6,
  startsAt: 0.5,
  endsBeforeCentre: 0.3,
  shieldTicks: 30,
  cleanRushTicks: 45,
};

export interface SlideFeel {
  pace: number;
  quickensIn: number;
  swingTicks: number;
  settleTicks: number;
  homing: number;
  canBrake: boolean;
  cleans: boolean;
  rebound: number;
}

export const SLIDES: Record<SlideKind, SlideFeel> = {
  park: { pace: 1.4, quickensIn: 12, swingTicks: 1, settleTicks: 1, homing: 1, canBrake: true, cleans: false, rebound: 0 },
  water: { pace: 1.6, quickensIn: 30, swingTicks: 21, settleTicks: 7, homing: 0.15, canBrake: false, cleans: true, rebound: 0.6 },
};

export function sideOfSlide(size: number, { path }: Pick<Slide, 'path'>): Side {
  return SIDES.find((side) => neighbour(size, path[0], side) === path[1])!;
}

export function placeOnSlide(level: Pick<Level, 'size'>, slide: Pick<Slide, 'path'>, along: number, lane: number): { x: number; z: number } {
  const side = sideOfSlide(level.size, slide);
  const isAlongX = STEP_X[side] !== 0;
  const across = lane * SLIDE.laneWidth;
  return {
    x: centreX(level.size, slide.path[0]) + STEP_X[side] * along * MAZE.cell + (isAlongX ? 0 : across),
    z: centreZ(level.size, slide.path[0]) + STEP_Z[side] * along * MAZE.cell + (isAlongX ? across : 0),
  };
}

export function isUnderSlide({ slides }: Pick<Level, 'slides'>, cell: number, beyond: number): boolean {
  return slides.some(({ path }) => path.includes(cell) && path.includes(beyond));
}

export const LANES: readonly number[] = [-1, 0, 1];

export function freeLanesAt({ bumps }: Pick<Slide, 'bumps'>, along: number): number[] {
  return LANES.filter((lane) => !bumps.some((bump) => bump.lane === lane && Math.abs(bump.along - along) * MAZE.cell < SLIDE.bumpAlong));
}

export function hopHeightOf({ hopTicks }: Pick<Sliding, 'hopTicks'>): number {
  const share = hopTicks / SLIDE.hopTicks;
  return SLIDE.hopHeight * 4 * share * (1 - share);
}

export function readRide(level: Pick<Level, 'size'>, slide: Pick<Slide, 'path'>, { x, z }: Pick<PlayerInput, 'x' | 'z'>): { sideways: number; downhill: number } {
  const side = sideOfSlide(level.size, slide);
  const isAlongX = STEP_X[side] !== 0;
  const downhill = isAlongX ? x * STEP_X[side] : z * STEP_Z[side];
  const sideways = isAlongX ? z : x;
  const isSideways = Math.abs(sideways) >= Math.abs(downhill);
  const least = INPUT_RANGE / 3;
  return {
    sideways: isSideways && Math.abs(sideways) >= least ? Math.sign(sideways) : 0,
    downhill: !isSideways && Math.abs(downhill) >= least ? Math.sign(downhill) : 0,
  };
}

export function laneAfterCoasting(kind: SlideKind, { lane, drift }: Pick<Sliding, 'lane' | 'drift'>): number {
  return lane + (Math.abs(drift) * drift * SLIDE.laneTicks * SLIDES[kind].settleTicks) / 2;
}

export function seatOn(slide: number, lane = 0): Sliding {
  return { slide, along: SLIDE.startsAt, lane, speed: 1, drift: 0, seatTicks: SLIDE.seatTicks, hopTicks: 0, isTucked: false, isClean: true };
}

function rinse(state: MatchState, index: number): void {
  const player = state.players[index];
  if (player.stainTicks > 0) state.events.push({ type: 'cleaned', player: index });
  if (player.effects.inked > 0) state.events.push({ type: 'effectEnds', player: index, effect: 'inked' });
  player.stainTicks = 0;
  player.effects.inked = 0;
}

export function startsSliding(level: Level, state: MatchState, index: number, fromX: number, fromZ: number): boolean {
  if (level.slides.length === 0) return false;
  const player = state.players[index];
  const from = cellAt(level.size, fromX, fromZ);
  const to = cellAt(level.size, player.x, player.z);
  const slide = from === to ? -1 : level.slides.findIndex(({ path }) => path[0] === from && path[1] === to);
  if (slide < 0) return false;
  if (player.mode !== 'running' || isHelpless(player)) {
    keepInCell(level.size, player, from);
    return false;
  }
  const ride = level.slides[slide];
  const side = sideOfSlide(level.size, ride);
  const across = STEP_X[side] !== 0 ? player.z - centreZ(level.size, from) : player.x - centreX(level.size, from);
  player.slide = seatOn(slide, clamp(across / SLIDE.laneWidth, -1, 1));
  player.airTicks = 0;
  player.jumpMemory = 0;
  player.vx = 0;
  player.vz = 0;
  player.facingX = STEP_X[side];
  player.facingZ = STEP_Z[side];
  if (SLIDES[ride.kind].cleans) rinse(state, index);
  state.events.push({ type: 'slideStarts', player: index, slide });
  return true;
}

function swing(ride: Sliding, kind: SlideKind, sideways: number): boolean {
  const { swingTicks, settleTicks, homing, rebound } = SLIDES[kind];
  const fastest = (ride.isTucked ? SLIDE.tuckedSwing : 1) / SLIDE.laneTicks;
  const middle = clamp(Math.round(ride.lane), -1, 1);
  const wanted = sideways === 0 ? clamp((middle - ride.lane) * homing, -fastest, fastest) : sideways * fastest;
  ride.drift = approach(ride.drift, wanted, 1 / SLIDE.laneTicks / (sideways === 0 ? settleTicks : swingTicks));
  const isLeaving = Math.abs(ride.lane) >= 1 && ride.drift * ride.lane > 0;
  const before = Math.abs(ride.lane);
  ride.lane += ride.drift * (isLeaving ? SLIDE.besideRimPace : 1);
  if (Math.abs(ride.lane) < SLIDE.rim) return false;
  ride.lane = clamp(ride.lane, -SLIDE.rim, SLIDE.rim);
  ride.drift *= -rebound;
  return before < SLIDE.rim;
}

function quicken(ride: Sliding, kind: SlideKind, downhill: number): void {
  const { pace, quickensIn, canBrake } = SLIDES[kind];
  ride.isTucked = downhill > 0 && ride.hopTicks === 0;
  const isBraking = downhill < 0 && canBrake && ride.hopTicks === 0;
  const wanted = pace * (ride.isTucked ? SLIDE.tuckPace : isBraking ? SLIDE.brakePace : 1);
  ride.speed = approach(ride.speed, wanted, pace / quickensIn);
}

function hop(state: MatchState, index: number, isPressed: boolean): void {
  const ride = state.players[index].slide!;
  if (ride.hopTicks > 0) ride.hopTicks = (ride.hopTicks + 1) % SLIDE.hopTicks;
  else if (isPressed) {
    ride.hopTicks = 1;
    state.events.push({ type: 'jump', player: index });
  }
}

export function isPassingOver(ride: Pick<Sliding, 'along' | 'lane'>, { along, lane }: Bump): boolean {
  return Math.abs(along - ride.along) * MAZE.cell < SLIDE.bumpAlong && Math.abs(lane - ride.lane) < SLIDE.bumpAcross;
}

function meetsBump({ bumps }: Slide, ride: Sliding): boolean {
  return hopHeightOf(ride) < SLIDE.clearHeight && bumps.some((bump) => isPassingOver(ride, bump));
}

function leaveSlide(state: MatchState, index: number, side: Side): void {
  const player = state.players[index];
  const { slide, isClean } = player.slide!;
  player.slide = null;
  player.vx = STEP_X[side] * PLAYER.speed;
  player.vz = STEP_Z[side] * PLAYER.speed;
  player.shieldTicks = Math.max(player.shieldTicks, SLIDE.shieldTicks);
  if (isClean) {
    const left = player.effects.rush;
    grant(player, 'rush');
    player.effects.rush = Math.max(left, SLIDE.cleanRushTicks);
  }
  state.events.push({ type: 'slideEnds', player: index, slide, isClean });
}

function moveTo(level: Level, player: PlayerState, slide: Slide): void {
  const { along, lane } = player.slide!;
  const { x, z } = placeOnSlide(level, slide, along, lane);
  player.vx = x - player.x;
  player.vz = z - player.z;
  player.x = x;
  player.z = z;
}

export function keepSliding(level: Level, state: MatchState, index: number, input: PlayerInput): void {
  const player = state.players[index];
  const ride = player.slide!;
  const slide = level.slides[ride.slide];
  if (ride.seatTicks > 0) {
    ride.seatTicks -= 1;
    return;
  }
  const { sideways, downhill } = readRide(level, slide, input);
  hop(state, index, input.jump && !player.jumpHeld);
  quicken(ride, slide.kind, downhill);
  const scrapes = swing(ride, slide.kind, sideways);
  const bumps = player.effects.bumped === 0 && meetsBump(slide, ride);
  if (scrapes) grant(player, 'grazed');
  if (bumps) grant(player, 'bumped');
  if (scrapes || bumps) {
    ride.isClean = false;
    state.events.push({ type: 'slideBumps', player: index, slide: ride.slide });
  }
  ride.along += (PLAYER.speed * ride.speed * burdenOf(player)) / MAZE.cell;
  moveTo(level, player, slide);
  if (ride.along >= slide.path.length - 1 - SLIDE.endsBeforeCentre) leaveSlide(state, index, sideOfSlide(level.size, slide));
}

export const RIDES: Rides = { startsSliding, keepSliding, meetTurbos };
