import { isSolid } from '../../sim/maze/blocks';
import { isPlaza } from '../../sim/maze/grid';
import { MAZE } from '../../sim/tuning';
import type { Level } from '../../sim/types';
import { hasPassage } from '../../sim/walls';
import { scatter, WALL } from './wallLayout';
import { zoneAt } from './zones';

export const HOUSE_SHAPES = ['corner', 'narrow', 'wide', 'side', 'yard', 'deep', 'manor'] as const;
export type HouseShape = (typeof HOUSE_SHAPES)[number];

export interface Building {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  shape: HouseShape;
  zone: number;
  coat: number;
  shade: number;
}

const CORNER = 0.75;
const REACH = WALL.thickness / 2;
const WIDE_FROM = 1.75;
const YARD_SHARE = 0.24;
const YARD_HEIGHT = 1.1;
const ROW_HEIGHTS = { x: [1.16, 1.46], z: [1.02, 1.74] } as const;
const BLOCK_HEIGHTS = { least: 3.15, spread: 0.3 };
const TOUCHING = 0.35;

type Plot = Omit<Building, 'zone' | 'coat' | 'shade'>;

export function isBeside(one: Plot, other: Plot): boolean {
  return Math.abs(other.x - one.x) < (one.width + other.width) / 2 + TOUCHING && Math.abs(other.z - one.z) < (one.depth + other.depth) / 2 + TOUCHING;
}

export function layTown(level: Level, coats: readonly (readonly number[])[]): Building[] {
  const { size, seed } = level;
  const buildings: Building[] = [];
  const cellAt = (row: number, column: number): number => (row < 0 || column < 0 || row >= size || column >= size ? -1 : row * size + column);
  const underSlides = new Set(level.slides.flatMap(({ path }) => path));
  const isBuilt = (row: number, column: number): boolean => cellAt(row, column) >= 0 && isSolid(level, cellAt(row, column)) && !underSlides.has(cellAt(row, column));
  const edge = (index: number): number => (index - size / 2) * MAZE.cell;
  const chanceAt = (x: number, z: number, salt: number): number => scatter(Math.round(x * 20), Math.round(z * 20), seed + salt);

  const add = (plot: Plot): void => {
    const { x, z } = plot;
    const zone = zoneAt(seed, x, z);
    const beside = buildings.filter((other) => isBeside(plot, other));
    const free = coats[zone].filter((coat) => beside.every((other) => other.coat !== coat));
    const choices = free.length > 0 ? free : coats[zone];
    buildings.push({ ...plot, zone, coat: choices[Math.floor(chanceAt(x, z, 1) * choices.length)], shade: 0.82 + chanceAt(x, z, 8) * 0.36 });
  };

  const hasWall = (row: number, column: number, along: 'x' | 'z'): boolean => {
    const [first, second] = along === 'x' ? [[row - 1, column], [row, column]] : [[row, column - 1], [row, column]];
    const [before, after] = [cellAt(first[0], first[1]), cellAt(second[0], second[1])];
    if (along === 'x' ? column < 0 || column >= size : row < 0 || row >= size) return false;
    if (isBuilt(first[0], first[1]) || isBuilt(second[0], second[1])) return false;
    const [ahead, back] = along === 'x' ? ([1, 3] as const) : ([0, 2] as const);
    return !(before >= 0 && hasPassage(level, before, ahead)) && !(after >= 0 && hasPassage(level, after, back));
  };
  const isCovered = (row: number, column: number): boolean => [0, 1].some((up) => [0, 1].some((left) => isBuilt(row - up, column - left)));
  const isStraight = (row: number, column: number, along: 'x' | 'z'): boolean => {
    const [before, after] = [hasWall(row, column - 1, 'x'), hasWall(row, column, 'x')];
    const [above, below] = [hasWall(row - 1, column, 'z'), hasWall(row, column, 'z')];
    if (isCovered(row, column)) return false;
    return along === 'x' ? before && after && !above && !below : above && below && !before && !after;
  };

  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (!isBuilt(row, column) || isPlaza(size, row * size + column)) continue;
      const west = edge(column) - (isBuilt(row, column - 1) ? 0 : REACH);
      const east = edge(column + 1) + (isBuilt(row, column + 1) ? 0 : REACH);
      const north = edge(row) - (isBuilt(row - 1, column) ? 0 : REACH);
      const south = edge(row + 1) + (isBuilt(row + 1, column) ? 0 : REACH);
      const z = (north + south) / 2;
      const chance = chanceAt((west + east) / 2, z, 2);
      const count = chance < 0.55 ? 2 : 1;
      const width = (east - west) / count;
      for (let index = 0; index < count; index++) {
        const x = west + width * (index + 0.5);
        add({ x, z, width, depth: south - north, height: BLOCK_HEIGHTS.least + chanceAt(x, z, 3) * BLOCK_HEIGHTS.spread, shape: count === 2 ? 'deep' : 'manor' });
      }
    }
  }
  for (let row = 0; row <= size; row++) {
    for (let column = 0; column <= size; column++) {
      const isJoint = hasWall(row, column - 1, 'x') || hasWall(row, column, 'x') || hasWall(row - 1, column, 'z') || hasWall(row, column, 'z');
      if (!isJoint || isCovered(row, column) || isStraight(row, column, 'x') || isStraight(row, column, 'z')) continue;
      const [x, z] = [edge(column), edge(row)];
      add({ x, z, width: CORNER, depth: CORNER, height: 1.3 + chanceAt(x, z, 4) * 0.12, shape: 'corner' });
    }
  }
  const layRow = (row: number, column: number, along: 'x' | 'z'): void => {
    let steps = 1;
    const isOn = (step: number): boolean => (along === 'x' ? isStraight(row, column + step, along) : isStraight(row + step, column, along));
    while (isOn(steps)) steps++;
    const length = steps * MAZE.cell - WALL.thickness;
    const from = edge(along === 'x' ? column : row) + REACH;
    const across = edge(along === 'x' ? row : column);
    const count = Math.max(1, Math.round(length / (1.35 + chanceAt(from, across, 5) * 0.75)));
    const shares = Array.from({ length: count }, (_, index) => 0.8 + chanceAt(from + index, across, 6) * 0.5);
    const total = shares.reduce((sum, share) => sum + share, 0);
    let start = from;
    shares.forEach((share, index) => {
      const width = (share / total) * length;
      const middle = start + width / 2;
      const [x, z] = along === 'x' ? [middle, across] : [across, middle];
      const height = ROW_HEIGHTS[along][(index + row + column) % 2] + chanceAt(x, z, 7) * 0.1;
      if (along === 'x') add({ x, z, width, depth: WALL.thickness, height, shape: width > WIDE_FROM ? 'wide' : 'narrow' });
      else if (chanceAt(x, z, 9) < YARD_SHARE) add({ x, z, width: WALL.thickness, depth: width, height: YARD_HEIGHT, shape: 'yard' });
      else add({ x, z, width: WALL.thickness, depth: width, height, shape: 'side' });
      start += width;
    });
  };
  for (let row = 0; row <= size; row++) {
    for (let column = 0; column <= size; column++) {
      if (hasWall(row, column, 'x') && !(hasWall(row, column - 1, 'x') && isStraight(row, column, 'x'))) layRow(row, column, 'x');
      if (hasWall(row, column, 'z') && !(hasWall(row - 1, column, 'z') && isStraight(row, column, 'z'))) layRow(row, column, 'z');
    }
  }
  return buildings;
}
