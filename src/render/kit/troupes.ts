import type { Troupe } from '../roles';

const ENDS_OF_THE_STRETCH = [[-3.75, -1.02], [-3.75, 1.02], [3.75, -1.02], [3.75, 1.02]] as const;

export const waveTroupe = (turns: readonly [number, number, number, number] = [0, 0, 0, 0]): Troupe => ({
  count: ENDS_OF_THE_STRETCH.length,
  spots: ENDS_OF_THE_STRETCH.map(([along, across], index) => [along, across, turns[index]]),
});
