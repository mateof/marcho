import { hazardTouches, isHazardActive, mechanicOf, penaltyOf } from './hazards';
import { approach, clamp, lengthOf } from './math';
import { centreCell, EAST, isJunction, isPlaza, neighbour, NORTH, SOUTH, WEST } from './maze/grid';
import { cellAt, centreX, centreZ } from './space';
import { INPUT_RANGE, LOOKOUT, MAZE, PENALTY, PLAYER } from './tuning';
import type { Hazard, Level, MatchState, PlayerInput, PlayerState } from './types';
import { hasPassage, keepInsideWalls } from './walls';

const SNUG = MAZE.corridor / 2 - PLAYER.radius - 0.05;
const NEAR_GAP = 0.6;
const CENTRING = 1.5;
const STRONGEST_CENTRING = 0.35;
const DIAGONAL = 0.5;

const START_X = [1, 0, -1, 0];
const START_Z = [0, 1, 0, -1];

function startSpot(place: number): { x: number; z: number } {
  return { x: START_X[place % 4] * PLAYER.startRing, z: START_Z[place % 4] * PLAYER.startRing };
}

export function createPlayer(size: number, place: number): PlayerState {
  const { x, z } = startSpot(place);
  const knot = centreCell(size);
  return {
    x,
    z,
    vx: 0,
    vz: 0,
    facingX: START_X[place % 4],
    facingZ: START_Z[place % 4],
    place: place % 4,
    mode: 'running',
    modeTicks: 0,
    shieldTicks: 0,
    airTicks: 0,
    jumpMemory: 0,
    jumpHeld: false,
    actHeld: false,
    armed: false,
    stillTicks: 0,
    lookoutTicks: 0,
    knot,
    thread: [knot],
    reelPath: [],
    reelTicks: 0,
    reelFromX: x,
    reelFromZ: z,
    exit: null,
    finishedAt: null,
  };
}

export function heightOf(airTicks: number): number {
  const share = airTicks / PLAYER.jumpTicks;
  return PLAYER.jumpHeight * 4 * share * (1 - share);
}

export function isExposed(player: PlayerState): boolean {
  return player.mode === 'running' && player.shieldTicks === 0;
}

function steer(level: Level, x: number, z: number, wantX: number, wantZ: number): { x: number; z: number } {
  const strength = lengthOf(wantX, wantZ);
  if (strength === 0) return { x: 0, z: 0 };
  const scale = strength > 1 ? 1 / strength : 1;
  const wanted = { x: wantX * scale, z: wantZ * scale };
  const cell = cellAt(level.size, x, z);
  if (cell < 0 || isPlaza(level.size, cell)) return wanted;
  const alongX = Math.abs(wanted.x) >= Math.abs(wanted.z);
  const major = alongX ? wanted.x : wanted.z;
  const minor = alongX ? wanted.z : wanted.x;
  if (Math.abs(minor) >= Math.abs(major) * DIAGONAL) return wanted;
  const lateral = alongX ? z - centreZ(level.size, cell) : x - centreX(level.size, cell);
  const push = Math.abs(major);
  const ahead = alongX ? (major > 0 ? EAST : WEST) : major > 0 ? SOUTH : NORTH;
  let correction = minor;
  if (hasPassage(level, cell, ahead)) {
    correction =
      Math.abs(lateral) > SNUG
        ? -Math.sign(lateral) * push
        : clamp(-lateral * CENTRING, -STRONGEST_CENTRING, STRONGEST_CENTRING) * push;
  } else if (Math.abs(lateral) > NEAR_GAP) {
    const beside = alongX ? (lateral > 0 ? SOUTH : NORTH) : lateral > 0 ? EAST : WEST;
    const next = neighbour(level.size, cell, beside);
    if (next >= 0 && hasPassage(level, cell, beside) && hasPassage(level, next, ahead)) {
      correction = Math.sign(lateral) * push;
    }
  }
  return alongX ? { x: major, z: correction } : { x: correction, z: major };
}

function placeInHazard(level: Level, hazard: Hazard, x: number, z: number): { along: number; across: number } {
  const offsetX = x - centreX(level.size, hazard.cell);
  const offsetZ = z - centreZ(level.size, hazard.cell);
  return hazard.axis === 'x' ? { along: offsetX, across: offsetZ } : { along: offsetZ, across: offsetX };
}

function stun(state: MatchState, index: number, hazard: number, ticks: number): void {
  const player = state.players[index];
  player.mode = 'stunned';
  player.modeTicks = ticks;
  player.airTicks = 0;
  player.vx = 0;
  player.vz = 0;
  state.events.push({ type: 'stun', player: index, hazard });
}

function pathBackWithoutLoops(thread: readonly number[]): number[] {
  const path: number[] = [];
  for (let i = thread.length - 1; i >= 0; i = thread.indexOf(thread[i]) - 1) path.push(thread[i]);
  return path;
}

export function reel(level: Level, state: MatchState, index: number, to: 'knot' | 'centre', hazard: number | null): void {
  const player = state.players[index];
  player.mode = 'reeled';
  player.reelTicks = to === 'knot' ? PENALTY.knotTicks : PENALTY.centreTicks;
  player.modeTicks = player.reelTicks;
  player.airTicks = 0;
  player.vx = 0;
  player.vz = 0;
  player.reelFromX = player.x;
  player.reelFromZ = player.z;
  const laid = to === 'knot' ? player.thread.slice(player.thread.lastIndexOf(player.knot)) : player.thread;
  player.reelPath = pathBackWithoutLoops(laid);
  if (to === 'centre') player.knot = centreCell(level.size);
  state.events.push({ type: 'reel', player: index, to, hazard });
}

function punish(level: Level, state: MatchState, index: number, hazardIndex: number, along: number): void {
  const player = state.players[index];
  const { axis, variant } = level.hazards[hazardIndex];
  const penalty = penaltyOf(variant, level.difficulty);
  if (penalty.type === 'reel') {
    reel(level, state, index, penalty.to, hazardIndex);
    return;
  }
  stun(state, index, hazardIndex, penalty.ticks);
  const away = along < 0 ? -penalty.pushSpeed : penalty.pushSpeed;
  if (axis === 'x') player.vx = away;
  else player.vz = away;
}

function reelPoint(level: Level, player: PlayerState, step: number): { x: number; z: number } {
  if (step === 0) return { x: player.reelFromX, z: player.reelFromZ };
  const cell = player.reelPath[Math.min(step, player.reelPath.length) - 1];
  const isLast = step >= player.reelPath.length;
  if (isLast && cell === centreCell(level.size)) return startSpot(player.place);
  return { x: centreX(level.size, cell), z: centreZ(level.size, cell) };
}

function followReel(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  player.modeTicks -= 1;
  const last = player.reelPath.length;
  const progress = (1 - player.modeTicks / player.reelTicks) * last;
  const step = Math.min(Math.floor(progress), last - 1);
  const from = reelPoint(level, player, step);
  const to = reelPoint(level, player, step + 1);
  player.x = from.x + (to.x - from.x) * (progress - step);
  player.z = from.z + (to.z - from.z) * (progress - step);
  if (player.modeTicks > 0) return;
  player.mode = 'running';
  player.shieldTicks = PENALTY.shieldTicks;
  player.thread.push(player.knot);
  player.reelPath = [];
  state.events.push({ type: 'reelEnd', player: index });
}

function moveBody(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  const beforeX = player.x;
  const beforeZ = player.z;
  const from = cellAt(level.size, beforeX, beforeZ);
  player.x += player.vx;
  player.z += player.vz;
  keepInsideWalls(level, player, PLAYER.radius);
  for (const hazardIndex of level.hazardsNear[from]) {
    const hazard = level.hazards[hazardIndex];
    const { isSolid, reach } = mechanicOf(hazard.variant);
    if (!isSolid || !isHazardActive(hazard, state.tick)) continue;
    const { along } = placeInHazard(level, hazard, player.x, player.z);
    if (Math.abs(along) >= reach) continue;
    const before = placeInHazard(level, hazard, beforeX, beforeZ).along;
    const caught = Math.abs(before) < reach;
    const shift = (before < 0 ? -reach : reach) - along;
    if (hazard.axis === 'x') player.x += shift;
    else player.z += shift;
    if (caught && isExposed(player)) punish(level, state, index, hazardIndex, before);
  }
}

function leaveThread(level: Level, player: PlayerState): void {
  const cell = cellAt(level.size, player.x, player.z);
  if (cell === player.thread[player.thread.length - 1]) return;
  player.thread.push(cell);
  if (isJunction(level, cell)) player.knot = cell;
}

function sufferHazards(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  const cell = cellAt(level.size, player.x, player.z);
  for (const hazardIndex of level.hazardsNear[cell]) {
    if (!isExposed(player)) return;
    const hazard = level.hazards[hazardIndex];
    if (mechanicOf(hazard.variant).isSolid) continue;
    const { along, across } = placeInHazard(level, hazard, player.x, player.z);
    if (!hazardTouches(hazard, state.tick, along, across, heightOf(player.airTicks))) continue;
    punish(level, state, index, hazardIndex, along);
  }
}

function useLookouts(level: Level, state: MatchState, index: number, isStill: boolean): void {
  const player = state.players[index];
  if (!isStill) {
    player.stillTicks = 0;
    player.lookoutTicks = 0;
    return;
  }
  if (player.lookoutTicks > 0) player.lookoutTicks -= 1;
  const cell = cellAt(level.size, player.x, player.z);
  const lookout = level.lookouts.indexOf(cell);
  const isOnIt =
    lookout >= 0 &&
    lengthOf(player.x - centreX(level.size, cell), player.z - centreZ(level.size, cell)) < LOOKOUT.radius;
  if (!isOnIt) {
    player.stillTicks = 0;
    return;
  }
  player.stillTicks += 1;
  if (player.stillTicks !== LOOKOUT.stillTicks) return;
  player.lookoutTicks = LOOKOUT.viewTicks;
  state.events.push({ type: 'lookout', player: index, lookout });
}

function jumpOrFall(state: MatchState, index: number, input: PlayerInput): void {
  const player = state.players[index];
  if (input.jump && !player.jumpHeld) player.jumpMemory = PLAYER.jumpMemory;
  if (player.airTicks > 0) {
    player.airTicks += 1;
    if (player.airTicks >= PLAYER.jumpTicks) {
      player.airTicks = 0;
      state.events.push({ type: 'land', player: index });
    }
  }
  if (player.jumpMemory > 0 && player.airTicks === 0) {
    player.airTicks = 1;
    player.jumpMemory = 0;
    state.events.push({ type: 'jump', player: index });
  }
  if (player.jumpMemory > 0) player.jumpMemory -= 1;
}

function isOutside(level: Level, player: PlayerState): boolean {
  return cellAt(level.size, player.x, player.z) < 0;
}

function escape(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  const last = player.thread[player.thread.length - 1];
  const exit = level.exits.findIndex(({ cell }) => cell === last);
  player.mode = 'out';
  player.exit = exit;
  player.finishedAt = state.tick;
  player.vx = 0;
  player.vz = 0;
  player.airTicks = 0;
  state.events.push({ type: 'finish', player: index, exit });
}

export function stepPlayer(level: Level, state: MatchState, index: number, input: PlayerInput): void {
  const player = state.players[index];
  if (player.mode === 'out') return;
  if (player.mode === 'reeled') {
    followReel(level, state, index);
  } else if (player.mode === 'stunned') {
    const slowing = PENALTY.pushSpeed / PENALTY.pushTicks;
    player.vx = approach(player.vx, 0, slowing);
    player.vz = approach(player.vz, 0, slowing);
    moveBody(level, state, index);
    if (isOutside(level, player)) {
      escape(level, state, index);
      return;
    }
    leaveThread(level, player);
    player.modeTicks -= 1;
    if (player.modeTicks === 0) {
      player.mode = 'running';
      player.shieldTicks = PENALTY.shieldTicks;
    }
  } else {
    if (player.shieldTicks > 0) player.shieldTicks -= 1;
    jumpOrFall(state, index, input);
    const wanted = steer(level, player.x, player.z, input.x / INPUT_RANGE, input.z / INPUT_RANGE);
    player.vx = approach(player.vx, wanted.x * PLAYER.speed, PLAYER.acceleration);
    player.vz = approach(player.vz, wanted.z * PLAYER.speed, PLAYER.acceleration);
    const strength = lengthOf(wanted.x, wanted.z);
    if (strength > 0) {
      player.facingX = wanted.x / strength;
      player.facingZ = wanted.z / strength;
    }
    moveBody(level, state, index);
    if (isOutside(level, player)) {
      escape(level, state, index);
      return;
    }
    leaveThread(level, player);
    sufferHazards(level, state, index);
    useLookouts(level, state, index, player.vx === 0 && player.vz === 0);
  }
  player.jumpHeld = input.jump;
  player.actHeld = input.act;
}
