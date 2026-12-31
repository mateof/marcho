import type { Level } from '../../sim/types';
import { keepInsideWalls } from '../../sim/walls';

interface Spot {
  x: number;
  z: number;
}

const STEP = 0.1;
const ROOM = 0.2;

export function clearWay(level: Level, from: Spot, way: Spot, most: number): number {
  const long = Math.hypot(way.x, way.z);
  if (long === 0) return most;
  for (let far = STEP; far < most; far += STEP) {
    const spot = { x: from.x + (way.x / long) * far, z: from.z + (way.z / long) * far };
    const kept = { ...spot };
    keepInsideWalls(level, kept, ROOM);
    if (Math.hypot(kept.x - spot.x, kept.z - spot.z) > 0.001) return far - STEP;
  }
  return most;
}
