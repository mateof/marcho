import { clamp } from '../../sim/math';
import { type Side, SIDES, STEP_X, STEP_Z, neighbour } from '../../sim/maze/grid';
import { cellAt, centreX, centreZ } from '../../sim/space';
import { MAZE, RELIEF } from '../../sim/tuning';
import type { Level } from '../../sim/types';
import { hasPassage } from '../../sim/walls';

export type GroundAt = (x: number, z: number) => number;

export interface Lie {
  y: number;
  alongX: number;
  alongZ: number;
}

export const SLOPE_FROM = 0.5;
export const SHORE_FROM = 4.6;
export const CLIFF = RELIEF.levelHeight * 0.75;

const HALF = MAZE.cell / 2;
const INSIDE = HALF * 0.9999;

export const isHilly = ({ heights }: Pick<Level, 'heights'>): boolean => heights.some((height) => height !== 0);

function isUnderSlide({ slides }: Level, cell: number, beyond: number): boolean {
  return slides.some(({ path }) => path.includes(cell) && path.includes(beyond));
}

export function heightAtSide(level: Level, cell: number, side: Side): number | null {
  const beyond = neighbour(level.size, cell, side);
  if (isUnderSlide(level, cell, beyond)) return Math.max(level.heights[cell], level.heights[beyond]);
  if (!hasPassage(level, cell, side)) return null;
  const isDrop = level.drops.some(({ from, to }) => from === cell && to === beyond);
  return beyond < 0 || isDrop ? level.heights[cell] : (level.heights[cell] + level.heights[beyond]) / 2;
}

export function groundOf(level: Level): GroundAt {
  if (!isHilly(level)) return () => 0;
  const { size, heights } = level;
  const edges = Array.from(heights, (_, cell) => SIDES.map((side) => heightAtSide(level, cell, side)));
  const edge = size * HALF * 0.9999;
  return (x, z) => {
    const [nearX, nearZ] = [clamp(x, -edge, edge), clamp(z, -edge, edge)];
    const cell = cellAt(size, nearX, nearZ);
    const [offsetX, offsetZ] = [nearX - centreX(size, cell), nearZ - centreZ(size, cell)];
    let [total, weights] = [heights[cell], 1];
    for (const side of SIDES) {
      const height = edges[cell][side];
      const out = offsetX * STEP_X[side] + offsetZ * STEP_Z[side];
      if (height === null || out <= SLOPE_FROM) continue;
      const weight = (out - SLOPE_FROM) / Math.max(HALF - out, HALF - INSIDE);
      total += height * weight;
      weights += weight;
    }
    const past = Math.max(Math.abs(x), Math.abs(z)) - size * HALF;
    return (total / weights) * RELIEF.levelHeight * clamp(1 - past / SHORE_FROM, 0, 1);
  };
}

export interface Slope {
  x: number;
  z: number;
  turn: number;
}

export function slopesOf(level: Level): Slope[] {
  const { size, heights } = level;
  return Array.from(heights.keys()).flatMap((cell) =>
    SIDES.filter((side) => hasPassage(level, cell, side) && !isUnderSlide(level, cell, neighbour(size, cell, side)) && heights[neighbour(size, cell, side)] > heights[cell]).map((side) => ({
      x: centreX(size, cell) + STEP_X[side] * HALF,
      z: centreZ(size, cell) + STEP_Z[side] * HALF,
      turn: Math.atan2(-STEP_X[side], -STEP_Z[side]),
    })),
  );
}

export function lieOf(groundAt: GroundAt, x: number, z: number, reach = 0.6): Lie {
  const y = groundAt(x, z);
  const slope = (stepX: number, stepZ: number): number => {
    const [ahead, behind] = [1, -1].map((way) => groundAt(x + stepX * way * reach, z + stepZ * way * reach) - y).map((rise) => (Math.abs(rise) > CLIFF ? 0 : rise));
    return (ahead - behind) / (reach * 2);
  };
  return { y, alongX: slope(1, 0), alongZ: slope(0, 1) };
}
