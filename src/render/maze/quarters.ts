import { centreX, centreZ } from '../../sim/space';
import type { Side } from '../../sim/maze/grid';
import type { Level } from '../../sim/types';

export const QUARTERS = ['corredoira', 'praia', 'peirao', 'praza'] as const;
export type Quarter = (typeof QUARTERS)[number];

export const QUARTER_COLOURS: Record<Quarter, { wall: number; floor: number }> = {
  corredoira: { wall: 0x56684a, floor: 0xd9c79a },
  praia: { wall: 0x0e5c6b, floor: 0xe0b27a },
  peirao: { wall: 0x2f6f8f, floor: 0xdcebea },
  praza: { wall: 0x8a3f5c, floor: 0xebdcc8 },
};

export function sideTowards(x: number, z: number): Side {
  if (Math.abs(x) > Math.abs(z)) return x > 0 ? 0 : 2;
  return z > 0 ? 1 : 3;
}

export function quarterOnSide(seed: number, side: Side): Quarter {
  return QUARTERS[(((seed + side) % 4) + 4) % 4];
}

export function quarterAt(seed: number, x: number, z: number): Quarter {
  return quarterOnSide(seed, sideTowards(x, z));
}

export function quarterOfCell({ size, seed }: Pick<Level, 'size' | 'seed'>, cell: number): Quarter {
  return quarterAt(seed, centreX(size, cell), centreZ(size, cell));
}
