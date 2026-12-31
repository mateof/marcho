import { HAZARD_VARIANTS, hazardPhase, hazardTick, isHazardActive, mechanicOf, penaltyOf } from './hazards';
import type { Roaming } from './hazards/mechanic';
import { lengthOf } from './math';
import { isJunction, isOpen, SIDES, STEP_X, STEP_Z } from './maze/grid';
import { isExposed, release, shove } from './setbacks';
import { cellAt, centreX, centreZ } from './space';
import { CONVOY, INPUT_RANGE, MAZE, PENALTY, PLAYER } from './tuning';
import type { Hazard, Level, MatchState, Mover, PlayerInput } from './types';
import { keepInsideWalls } from './walls';

const PUSHES = 0.5;
const HEAD_ON = 0.5;

export function hasBody({ variant }: Hazard): boolean {
  return HAZARD_VARIANTS[variant].roams !== undefined || mechanicOf(variant).bodyAt !== undefined;
}

function placeOnTrack(level: Level, { track }: Hazard, travelled: number): Omit<Mover, 'hazard' | 'isActive'> {
  const step = Math.min(Math.floor(travelled / MAZE.cell), track.length - 2);
  const [from, to] = [track[step], track[step + 1]];
  const share = Math.min(travelled / MAZE.cell - step, 1);
  const facingX = (centreX(level.size, to) - centreX(level.size, from)) / MAZE.cell;
  const facingZ = (centreZ(level.size, to) - centreZ(level.size, from)) / MAZE.cell;
  return {
    x: centreX(level.size, from) + facingX * share * MAZE.cell,
    z: centreZ(level.size, from) + facingZ * share * MAZE.cell,
    facingX: Math.round(facingX),
    facingZ: Math.round(facingZ),
  };
}

export function trackTicks(track: readonly number[], { speed }: Roaming): number {
  return ((track.length - 1) * MAZE.cell) / speed;
}

function moverOf(level: Level, state: MatchState, index: number): Mover {
  const hazard = level.hazards[index];
  const { period, roams } = HAZARD_VARIANTS[hazard.variant];
  if (roams) {
    const phase = hazardPhase(hazard, state.tick);
    const isActive = state.tick > 0 && phase < trackTicks(hazard.track, roams);
    return { hazard: index, isActive, ...placeOnTrack(level, hazard, isActive ? phase * roams.speed : 0) };
  }
  const tick = hazardTick(state, index);
  const turn = hazardPhase(hazard, tick) / period;
  const along = mechanicOf(hazard.variant).bodyAt!(turn);
  const isAlongX = hazard.axis === 'x';
  return {
    hazard: index,
    isActive: isHazardActive(hazard, tick),
    x: centreX(level.size, hazard.cell) + (isAlongX ? along : 0),
    z: centreZ(level.size, hazard.cell) + (isAlongX ? 0 : along),
    facingX: isAlongX ? 1 : 0,
    facingZ: isAlongX ? 0 : 1,
  };
}

function takesTheTurning(level: Level, mover: Mover, cell: number, input: PlayerInput): boolean {
  if (!isJunction(level, cell)) return false;
  const fromMiddle = lengthOf(mover.x - centreX(level.size, cell), mover.z - centreZ(level.size, cell));
  if (fromMiddle > CONVOY.junctionRoom) return false;
  return SIDES.some((side) => {
    if (Math.abs(STEP_X[side]) === Math.abs(mover.facingX) || !isOpen(level, cell, side)) return false;
    return input.x * STEP_X[side] + input.z * STEP_Z[side] > INPUT_RANGE * PUSHES;
  });
}

function carry(level: Level, state: MatchState, mover: Mover, index: number, input: PlayerInput): void {
  const player = state.players[index];
  const cell = cellAt(level.size, mover.x, mover.z);
  const isFree = takesTheTurning(level, mover, cell, input);
  if (mover.isActive && !isFree) {
    const before = cellAt(level.size, player.x, player.z);
    player.x = mover.x + mover.facingX * CONVOY.carryGap;
    player.z = mover.z + mover.facingZ * CONVOY.carryGap;
    player.facingX = mover.facingX;
    player.facingZ = mover.facingZ;
    if (cellAt(level.size, player.x, player.z) !== before) player.rideCells += 1;
    if (player.rideCells < CONVOY.mostRideCells) return;
  }
  player.shieldTicks = PENALTY.shieldTicks;
  release(state, index);
}

function meetMover(level: Level, state: MatchState, mover: Mover, index: number): void {
  const player = state.players[index];
  if (!mover.isActive || !isExposed(player) || player.bittenTicks > 0) return;
  const gapX = player.x - mover.x;
  const gapZ = player.z - mover.z;
  const gap = lengthOf(gapX, gapZ);
  if (gap >= CONVOY.contact) return;
  const isAhead = gapX * mover.facingX + gapZ * mover.facingZ > gap * HEAD_ON;
  const { variant } = level.hazards[mover.hazard];
  const isOutrunning = player.vx * mover.facingX + player.vz * mover.facingZ > (HAZARD_VARIANTS[variant].roams?.speed ?? 0);
  if (penaltyOf(variant, level.difficulty).type === 'ride') {
    player.heldBy = mover.hazard;
    player.rideCells = 0;
    player.airTicks = 0;
    player.vx = 0;
    player.vz = 0;
    state.events.push({ type: 'caught', player: index, hazard: mover.hazard });
  } else if (isAhead && !isOutrunning) shove(state, index, mover.hazard, mover);
  else {
    const missing = CONVOY.contact - gap;
    player.x += (gap > 0 ? gapX / gap : -mover.facingX) * missing;
    player.z += (gap > 0 ? gapZ / gap : -mover.facingZ) * missing;
    keepInsideWalls(level, player, PLAYER.radius);
  }
}

function clearTheWay(state: MatchState, { x, z, facingX, facingZ }: Mover): void {
  const half = CONVOY.truceBehind / 2;
  state.truces = state.truces.filter(({ helper }) => helper !== null);
  state.truces.push({
    helper: null,
    x: x - facingX * half,
    z: z - facingZ * half,
    radius: half + MAZE.cell / 2,
    endsAt: state.tick + CONVOY.truceLinger,
  });
}

export function stepMovers(level: Level, state: MatchState, inputs: readonly PlayerInput[]): void {
  state.movers = level.hazards.flatMap((hazard, index) => (hasBody(hazard) ? [moverOf(level, state, index)] : []));
  for (const mover of state.movers) {
    const hazard = level.hazards[mover.hazard];
    const { period, warnTicks, roams } = HAZARD_VARIANTS[hazard.variant];
    const phase = hazardPhase(hazard, hazardTick(state, mover.hazard));
    if (warnTicks > 0 && phase === period - warnTicks && !mechanicOf(hazard.variant).isAlwaysThere) {
      state.events.push({ type: 'moverWarns', hazard: mover.hazard });
    }
    if (!roams) continue;
    state.players.forEach((player, index) => {
      if (player.heldBy === mover.hazard && player.mode === 'running') carry(level, state, mover, index, inputs[index]);
      else meetMover(level, state, mover, index);
    });
    if (mover.isActive && hazard.kind === 'chelo') clearTheWay(state, mover);
  }
}
