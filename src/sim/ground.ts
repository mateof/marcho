import { neighbour, SIDES, STEP_X, STEP_Z } from './maze/grid';
import { cellAt, centreX, centreZ } from './space';
import { PLAYER, RELIEF, STREAM } from './tuning';
import type { Level, MatchState, PlayerState, Stream } from './types';

export function dropAt(level: Level, x: number, z: number, nextX: number, nextZ: number): number {
  if (level.drops.length === 0) return -1;
  const from = cellAt(level.size, x, z);
  const to = cellAt(level.size, nextX, nextZ);
  return from === to ? -1 : level.drops.findIndex((drop) => drop.from === from && drop.to === to);
}

export function fallDown(level: Level, state: MatchState, index: number, drop: number, jumpHeight: number): void {
  const player = state.players[index];
  const { from, to } = level.drops[drop];
  const side = SIDES.find((candidate) => neighbour(level.size, from, candidate) === to)!;
  const isAlongX = STEP_X[side] !== 0;
  player.airTicks = 0;
  player.jumpMemory = 0;
  player.facingX = STEP_X[side];
  player.facingZ = STEP_Z[side];
  player.fall = {
    into: 'drop',
    ticksLeft: RELIEF.fallTicks,
    toX: isAlongX ? centreX(level.size, to) : player.x,
    toZ: isAlongX ? player.z : centreZ(level.size, to),
    jumpHeight,
  };
  state.events.push({ type: 'fall', player: index, drop });
}

export function keepFalling(player: PlayerState): void {
  const fall = player.fall!;
  player.vx = (fall.toX - player.x) / fall.ticksLeft;
  player.vz = (fall.toZ - player.z) / fall.ticksLeft;
  player.x += player.vx;
  player.z += player.vz;
  fall.ticksLeft -= 1;
  if (fall.ticksLeft > 0) return;
  player.fall = null;
  if (fall.into === 'drop') return;
  player.vx = 0;
  player.vz = 0;
}

export function placeInStream(level: Level, { cell, axis }: Stream, x: number, z: number): { along: number; across: number } {
  const offsetX = x - centreX(level.size, cell);
  const offsetZ = z - centreZ(level.size, cell);
  return axis === 'x' ? { along: offsetX, across: offsetZ } : { along: offsetZ, across: offsetX };
}

export function isWading(level: Level, { x, z, airTicks }: PlayerState): boolean {
  if (airTicks > 0 || level.streams.length === 0) return false;
  const cell = cellAt(level.size, x, z);
  return level.streams.some(
    (stream) =>
      stream.kind === 'ford' && stream.cell === cell && Math.abs(placeInStream(level, stream, x, z).along) < STREAM.fordReach,
  );
}

function bankOf(level: Level, stream: Stream, { dryBank, thread }: PlayerState, along: number): number {
  if (dryBank !== 0) return dryBank;
  const cameFrom = thread[thread.length - 2];
  if (cameFrom === undefined) return along < 0 ? -1 : 1;
  return Math.sign(placeInStream(level, stream, centreX(level.size, cameFrom), centreZ(level.size, cameFrom)).along) || 1;
}

export function meetStreams(level: Level, state: MatchState, index: number, height: number): void {
  if (level.streams.length === 0) return;
  const player = state.players[index];
  const cell = cellAt(level.size, player.x, player.z);
  const stream = level.streams.findIndex(({ kind, cell: wet }) => kind === 'leap' && wet === cell);
  if (stream < 0) {
    player.dryBank = 0;
    return;
  }
  if (height >= STREAM.clearHeight) return;
  const { along, across } = placeInStream(level, level.streams[stream], player.x, player.z);
  if (Math.abs(along) >= STREAM.reach) {
    if (player.airTicks === 0) player.dryBank = Math.sign(along);
    return;
  }
  const bank = bankOf(level, level.streams[stream], player, along) * (STREAM.reach + PLAYER.radius);
  const isAlongX = level.streams[stream].axis === 'x';
  player.airTicks = 0;
  player.jumpMemory = 0;
  player.fall = {
    into: 'stream',
    ticksLeft: STREAM.outTicks,
    toX: centreX(level.size, cell) + (isAlongX ? bank : across),
    toZ: centreZ(level.size, cell) + (isAlongX ? across : bank),
  };
  state.events.push({ type: 'splash', player: index, stream });
}
