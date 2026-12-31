import { neighbour, EAST, NORTH, SOUTH, WEST } from '../maze/grid';
import { cellAt, centreX, centreZ } from '../space';
import { MAZE, PLAYER } from '../tuning';
import type { Level, PlayerState } from '../types';
import { hasPassage } from '../walls';
import { grant } from './effects';
import { EFFECTS, SWAY } from './tables';

const FREE_WIDTH = MAZE.corridor / 2 - PLAYER.radius;
const STEP = (SWAY.width * 4) / SWAY.ticks;

export function swayAt(ticksLeft: number): number {
  const turn = (EFFECTS.herbs.ticks - ticksLeft + SWAY.ticks / 4) % SWAY.ticks;
  return turn < SWAY.ticks / 2 ? STEP : -STEP;
}

export function zigzag(level: Level, player: PlayerState): void {
  const { effects, facingX, facingZ } = player;
  if (effects.herbs === 0) return;
  const cell = cellAt(level.size, player.x, player.z);
  if (cell < 0) return;
  const push = swayAt(effects.herbs);
  const isAlongX = Math.abs(facingX) >= Math.abs(facingZ);
  const lateral = isAlongX ? player.z - centreZ(level.size, cell) : player.x - centreX(level.size, cell);
  const side = isAlongX ? (push > 0 ? SOUTH : NORTH) : push > 0 ? EAST : WEST;
  const isWalled = !hasPassage(level, cell, side) || neighbour(level.size, cell, side) < 0;
  if (isWalled && (lateral + push) * Math.sign(push) > FREE_WIDTH) {
    if (effects.grazed === 0) grant(player, 'grazed');
    return;
  }
  if (isAlongX) player.z += push;
  else player.x += push;
}
