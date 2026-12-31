import type { GroundAt } from './ground';

export interface Footprint {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface Footing extends Footprint {
  top: number;
  bottom: number;
}

const BESIDE = 0.06;
const SQUARE = 0.1;
const BLOCK_DEPTH = 2;

function besides({ x, z, width, depth }: Footprint): readonly (readonly [x: number, z: number])[] {
  const [halfWidth, halfDepth] = [width / 2 + BESIDE, depth / 2 + BESIDE];
  if (Math.abs(width - depth) < SQUARE) return [-1, 1].flatMap((across) => [-1, 1].map((along) => [x + across * halfWidth, z + along * halfDepth] as const));
  return [-1, 1].map((side) => (width > depth ? [x, z + side * halfDepth] : [x + side * halfWidth, z]));
}

function around({ x, z, width, depth }: Footprint): readonly (readonly [x: number, z: number])[] {
  const [halfWidth, halfDepth] = [width / 2 + BESIDE, depth / 2 + BESIDE];
  return [-1, 0, 1].flatMap((across) => [-1, 0, 1].map((along) => [x + across * halfWidth, z + along * halfDepth] as const));
}

export function footingOf(place: Footprint, groundAt: GroundAt): Footing {
  const { x, z, width, depth } = place;
  const isBlock = Math.min(width, depth) > 1 && depth > BLOCK_DEPTH;
  const top = isBlock ? groundAt(x, z) : Math.max(...besides(place).map(([atX, atZ]) => groundAt(atX, atZ)));
  return { x, z, width, depth, top, bottom: Math.min(top, ...around(place).map(([atX, atZ]) => groundAt(atX, atZ))) };
}
