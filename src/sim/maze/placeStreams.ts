import type { RandomSource } from '../random';
import type { Difficulty, Stream, StreamKind } from '../types';
import { distancesFrom } from './distances';
import { hazardSteps, type Route, shuffled } from './exits';
import { corridorAxis, type Grid } from './grid';
import type { StreamRules } from './rules';

export const CELLS_FROM_DANGER = 3;

export function placeStreams(
  grid: Grid,
  routes: readonly Route[],
  { leaps, fords, bridges }: StreamRules,
  difficulty: Difficulty,
  isTaken: (cell: number) => boolean,
  dangers: readonly number[],
  random: RandomSource,
): Stream[] | null {
  const kinds: StreamKind[] = [
    ...Array<StreamKind>(leaps[difficulty]).fill('leap'),
    ...Array<StreamKind>(fords).fill('ford'),
    ...Array<StreamKind>(bridges).fill('bridge'),
  ];
  const streams: Stream[] = [];
  const hasRoom = (cell: number): boolean => {
    const { steps } = distancesFrom(grid, [cell]);
    return [...dangers, ...streams.map((stream) => stream.cell)].every((danger) => steps[danger] >= CELLS_FROM_DANGER);
  };
  let turns = shuffled(routes, random);
  for (const kind of kinds) {
    const route = turns.find(({ path }) => {
      const steps = hazardSteps(grid, path).filter((step) => !isTaken(path[step]));
      const step = shuffled(steps, random).find((candidate) => hasRoom(path[candidate]));
      if (step === undefined) return false;
      streams.push({ cell: path[step], axis: corridorAxis(grid, path[step])!, kind });
      return true;
    });
    if (!route) return null;
    turns = [...turns.filter((other) => other !== route), route];
  }
  return streams;
}
