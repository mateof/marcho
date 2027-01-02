import { SEA_LEVEL } from '../maze/coast';
import type { TownMapLook } from '../maps';
import { dorna, rowingBoat } from './landmarks/shore';

interface Fleet {
  startsWith: 'dorna' | 'rowingBoat';
  turns: { dorna: number; rowingBoat: number };
}

const SPREAD_OUT: Fleet = { startsWith: 'dorna', turns: { dorna: 1.3, rowingBoat: 1.9 } };

export const fleet = (hulls: readonly number[], { startsWith, turns }: Fleet = SPREAD_OUT): NonNullable<TownMapLook['buildBoat']> => (shape, x, z, index, side) => {
  const hull = hulls[(index + side) % hulls.length];
  if ((index % 2 === 0) === (startsWith === 'dorna')) dorna(shape, x, SEA_LEVEL - 0.15, z, index * turns.dorna + side, hull, true);
  else shape.placed([x, SEA_LEVEL - 0.08, z], index * turns.rowingBoat + side, (boat) => rowingBoat(boat, hull));
};
