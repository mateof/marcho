import { cellAt, centreX, centreZ } from '../space';
import { LOOKOUT, MAZE, RULES } from '../tuning';
import type { ChaserMode, Exit, Hazard, Level, MatchState, PlayerState } from '../types';

export interface SeenCell {
  cell: number;
  passages: number;
  hazard: Hazard | null;
  hasWeapon: boolean;
}

export interface SeenChaser {
  x: number;
  z: number;
  mode: ChaserMode;
}

export interface BotView {
  tick: number;
  cell: number;
  self: Pick<
    PlayerState,
    'x' | 'z' | 'vx' | 'vz' | 'facingX' | 'facingZ' | 'mode' | 'shieldTicks' | 'airTicks' | 'armed' | 'place'
  >;
  look: () => SeenCell[];
  chaser: SeenChaser | null;
}

export interface Briefing {
  size: number;
  exits: Pick<Exit, 'cell' | 'side' | 'kind'>[];
  zone: number[];
}

export function briefingOf(level: Level): Briefing {
  return {
    size: level.size,
    exits: level.exits.map(({ cell, side, kind }) => ({ cell, side, kind })),
    zone: [...level.territory.cells],
  };
}

export function visionRadiusOf(level: Level, player: PlayerState): number {
  return player.lookoutTicks > 0 ? LOOKOUT.viewCells * MAZE.cell : RULES[level.difficulty].visionRadius;
}

export function isInSight(level: Level, player: PlayerState, x: number, z: number): boolean {
  const radius = visionRadiusOf(level, player);
  const gapX = x - player.x;
  const gapZ = z - player.z;
  return gapX * gapX + gapZ * gapZ <= radius * radius;
}

function cellsInSight(level: Level, player: PlayerState): number[] {
  const reach = Math.ceil(visionRadiusOf(level, player) / MAZE.cell);
  const cells: number[] = [];
  for (let row = -reach; row <= reach; row++) {
    for (let column = -reach; column <= reach; column++) {
      const cell = cellAt(level.size, player.x + column * MAZE.cell, player.z + row * MAZE.cell);
      if (cell >= 0 && isInSight(level, player, centreX(level.size, cell), centreZ(level.size, cell))) cells.push(cell);
    }
  }
  return cells;
}

export function observe(level: Level, state: MatchState, index: number): BotView {
  const player = state.players[index];
  const { x, z, vx, vz, facingX, facingZ, mode, shieldTicks, airTicks, armed, place } = player;
  const { chaser } = state;
  return {
    tick: state.tick,
    cell: cellAt(level.size, x, z),
    self: { x, z, vx, vz, facingX, facingZ, mode, shieldTicks, airTicks, armed, place },
    look: () =>
      cellsInSight(level, player).map((cell) => ({
        cell,
        passages: level.passages[cell],
        hazard: level.hazards[level.hazardsNear[cell].find((hazard) => level.hazards[hazard].cell === cell) ?? -1] ?? null,
        hasWeapon: level.weapons.some((weapon, order) => weapon === cell && state.weapons[order].readyAt <= state.tick),
      })),
    chaser:
      chaser.mode !== 'defeated' && isInSight(level, player, chaser.x, chaser.z)
        ? { x: chaser.x, z: chaser.z, mode: chaser.mode }
        : null,
  };
}
