import { hazardTick, isHazardActive, isHazardCalm, mechanicOf } from './hazards';
import { dropAt, fallDown, keepFalling, meetStreams } from './ground';
import { approach, clamp, lengthOf } from './math';
import { centreCell, EAST, isJunction, isPlaza, neighbour, NORTH, SOUTH, WEST } from './maze/grid';
import { cellAt, centreX, centreZ } from './space';
import { meetHazards, paceOf } from './neighbours';
import { INPUT_RANGE, LOOKOUT, MAZE, PENALTY, PLAYER } from './tuning';
import { isExposed, placeInHazard, punish, release } from './setbacks';
import { RIDES } from './slides';
import { gripOf, isHelpless, noEffects } from './tricks/effects';
import { mostSpeedBehindVictim } from './tricks/slaps';
import { zigzag } from './tricks/sway';
import type { Level, MatchState, PlayerInput, PlayerState } from './types';
import { hasPassage, keepInsideWalls } from './walls';

const SNUG = MAZE.corridor / 2 - PLAYER.radius - 0.05;
const FREE_WIDTH = MAZE.corridor / 2 - PLAYER.radius;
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
    itemHeld: false,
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
    heldBy: null,
    greeted: [],
    hasteTicks: 0,
    sinkTicks: 0,
    bittenTicks: 0,
    shouts: 0,
    isPatched: false,
    carries: null,
    holdToX: x,
    holdToZ: z,
    greetTicks: 0,
    greetSide: 0,
    danceTicks: 0,
    shoutTicks: 0,
    throwTicks: 0,
    stainTicks: 0,
    loafReadyAt: 0,
    rideCells: 0,
    adviceHeard: null,
    fall: null,
    dryBank: 0,
    slide: null,
    sips: [],
    item: null,
    effects: noEffects(),
    guardTicks: 0,
  };
}

export function heightOf(airTicks: number): number {
  const share = airTicks / PLAYER.jumpTicks;
  return PLAYER.jumpHeight * 4 * share * (1 - share);
}

function steer(level: Level, { x, z, effects }: PlayerState, wantX: number, wantZ: number): { x: number; z: number } {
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
  if (effects.herbs > 0 && Math.abs(lateral) <= FREE_WIDTH) return wanted;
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

function reelPoint(level: Level, player: PlayerState, step: number): { x: number; z: number } {
  if (step === 0) return { x: player.reelFromX, z: player.reelFromZ };
  const cell = player.reelPath[Math.min(step, player.reelPath.length) - 1];
  const isLast = step >= player.reelPath.length;
  if (isLast && cell === centreCell(level.size)) return startSpot(player.place);
  return { x: centreX(level.size, cell), z: centreZ(level.size, cell) };
}

export function reelSpot(level: Level, player: PlayerState, modeTicks: number): { x: number; z: number } {
  const last = player.reelPath.length;
  const progress = (1 - modeTicks / player.reelTicks) * last;
  const step = Math.min(Math.floor(progress), last - 1);
  const from = reelPoint(level, player, step);
  const to = reelPoint(level, player, step + 1);
  return { x: from.x + (to.x - from.x) * (progress - step), z: from.z + (to.z - from.z) * (progress - step) };
}

function followReel(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  player.modeTicks -= 1;
  Object.assign(player, reelSpot(level, player, player.modeTicks));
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
  const drop = dropAt(level, beforeX, beforeZ, player.x, player.z);
  if (drop >= 0) {
    fallDown(level, state, index, drop, heightOf(player.airTicks));
    return;
  }
  if (RIDES.startsSliding(level, state, index, beforeX, beforeZ)) return;
  keepInsideWalls(level, player, PLAYER.radius);
  for (const hazardIndex of level.hazardsNear[from]) {
    const hazard = level.hazards[hazardIndex];
    const { isSolid, reach } = mechanicOf(hazard.variant);
    if (!isSolid || isHazardCalm(state, hazardIndex) || !isHazardActive(hazard, hazardTick(state, hazardIndex))) continue;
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
  if (player.fall) {
    keepFalling(player);
    leaveThread(level, player);
  } else if (player.slide) {
    RIDES.keepSliding(level, state, index, input);
    leaveThread(level, player);
  } else if (player.mode === 'reeled') {
    followReel(level, state, index);
  } else if (player.mode === 'stunned') {
    if (player.heldBy === null) {
      const slowing = PENALTY.pushSpeed / PENALTY.pushTicks;
      player.vx = approach(player.vx, 0, slowing);
      player.vz = approach(player.vz, 0, slowing);
      moveBody(level, state, index);
    } else {
      player.x += (player.holdToX - player.x) / player.modeTicks;
      player.z += (player.holdToZ - player.z) / player.modeTicks;
    }
    if (isOutside(level, player)) {
      escape(level, state, index);
      return;
    }
    leaveThread(level, player);
    player.modeTicks -= 1;
    if (player.modeTicks === 0) {
      player.mode = 'running';
      player.shieldTicks = PENALTY.shieldTicks;
      release(state, index);
    }
  } else if (player.heldBy !== null) {
    leaveThread(level, player);
  } else {
    if (player.shieldTicks > 0) player.shieldTicks -= 1;
    if (player.hasteTicks > 0) player.hasteTicks -= 1;
    if (player.danceTicks > 0) player.danceTicks -= 1;
    if (player.shoutTicks > 0) player.shoutTicks -= 1;
    if (player.throwTicks > 0) player.throwTicks -= 1;
    const isBusy = player.danceTicks > 0 || isHelpless(player);
    jumpOrFall(state, index, isBusy ? { ...input, jump: false } : input);
    const push = isBusy ? 0 : 1 / INPUT_RANGE;
    const wanted = steer(level, player, input.x * push, input.z * push);
    const speed = Math.min(PLAYER.speed * paceOf(level, player), mostSpeedBehindVictim(level, state, index));
    const acceleration = PLAYER.acceleration * gripOf(player);
    player.vx = approach(player.vx, wanted.x * speed, acceleration);
    player.vz = approach(player.vz, wanted.z * speed, acceleration);
    const strength = lengthOf(wanted.x, wanted.z);
    if (strength > 0 && player.throwTicks === 0) {
      player.facingX = wanted.x / strength;
      player.facingZ = wanted.z / strength;
    }
    if (strength > 0) zigzag(level, player);
    moveBody(level, state, index);
    if (isOutside(level, player)) {
      escape(level, state, index);
      return;
    }
    leaveThread(level, player);
    meetStreams(level, state, index, heightOf(player.airTicks));
    meetHazards(level, state, index);
    useLookouts(level, state, index, player.vx === 0 && player.vz === 0);
  }
  player.jumpHeld = input.jump;
  player.actHeld = input.act;
  player.itemHeld = input.item;
}
