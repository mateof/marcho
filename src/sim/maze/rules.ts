import type { Difficulty } from '../types';
import { CELLS_SAVED, LONG_ROUTE_CELLS, type Range } from './exits';

export interface BlockRules {
  longest: number;
}

export interface ReliefRules {
  hills: number;
  top: number;
  zone?: number;
  drops: Record<Difficulty, number>;
}

export interface StreamRules {
  leaps: Record<Difficulty, number>;
  fords: number;
  bridges: number;
}

export interface MazeRules {
  longRoute: Record<Difficulty, Range>;
  shortSaves: Record<Difficulty, Range>;
  loopShare: number;
  blocks: BlockRules | null;
  relief: ReliefRules | null;
  streams: StreamRules | null;
  hasTurbos: boolean;
  slides: Record<Difficulty, number> | null;
}

export const THIN_WALLS: MazeRules = {
  longRoute: LONG_ROUTE_CELLS,
  shortSaves: { easy: CELLS_SAVED.short, normal: CELLS_SAVED.short, hard: CELLS_SAVED.short },
  loopShare: 0.45,
  blocks: null,
  relief: null,
  streams: null,
  hasTurbos: false,
  slides: null,
};
export const BLOCKS: MazeRules = {
  ...THIN_WALLS,
  longRoute: { ...LONG_ROUTE_CELLS, normal: [76, 96], hard: [92, 116] },
  blocks: { longest: 4 },
};
export const DENSE_BLOCKS: MazeRules = {
  ...THIN_WALLS,
  longRoute: { ...LONG_ROUTE_CELLS, normal: [82, 102], hard: [92, 116] },
  loopShare: 0.3,
  blocks: { longest: 6 },
};

export const GENTLE_RELIEF: ReliefRules = { hills: 6, top: 3, drops: { easy: 2, normal: 2, hard: 3 } };
export const HILLY_RELIEF: ReliefRules = { hills: 8, top: 4, drops: { easy: 2, normal: 3, hard: 4 } };
export const STEEP_RELIEF: ReliefRules = { hills: 7, top: 6, drops: { easy: 2, normal: 3, hard: 5 } };
export const PLAYGROUND: Record<Difficulty, number> = { easy: 2, normal: 2, hard: 3 };
export const BROOK: StreamRules = { leaps: { easy: 2, normal: 2, hard: 3 }, fords: 1, bridges: 1 };
