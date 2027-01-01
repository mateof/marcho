import { centreX, centreZ } from '../space';
import type { Side } from './grid';

export const ZONES_PER_MAP = 4;

export function sideTowards(x: number, z: number): Side {
  if (Math.abs(x) > Math.abs(z)) return x > 0 ? 0 : 2;
  return z > 0 ? 1 : 3;
}

export function zoneOnSide(seed: number, side: Side): number {
  return (((seed + side) % ZONES_PER_MAP) + ZONES_PER_MAP) % ZONES_PER_MAP;
}

export function zoneAt(seed: number, x: number, z: number): number {
  return zoneOnSide(seed, sideTowards(x, z));
}

export function zoneOfCell({ size, seed }: { size: number; seed: number }, cell: number): number {
  return zoneAt(seed, centreX(size, cell), centreZ(size, cell));
}
