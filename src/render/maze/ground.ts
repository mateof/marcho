import type { Level } from '../../sim/types';

export type GroundAt = (x: number, z: number) => number;

export function groundOf(_level: Level): GroundAt {
  return () => 0;
}
