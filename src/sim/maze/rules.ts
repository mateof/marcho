import type { Difficulty } from '../types';
import { LONG_ROUTE_CELLS, type Range } from './exits';

export interface BlockRules {
  longest: number;
}

export interface MazeRules {
  longRoute: Record<Difficulty, Range>;
  loopShare: number;
  blocks: BlockRules | null;
}

export const THIN_WALLS: MazeRules = { longRoute: LONG_ROUTE_CELLS, loopShare: 0.45, blocks: null };
export const BLOCKS: MazeRules = {
  longRoute: { ...LONG_ROUTE_CELLS, normal: [72, 92] },
  loopShare: 0.45,
  blocks: { longest: 4 },
};
export const DENSE_BLOCKS: MazeRules = {
  longRoute: { ...LONG_ROUTE_CELLS, normal: [76, 96] },
  loopShare: 0.3,
  blocks: { longest: 6 },
};
