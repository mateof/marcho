import { CAMERA_TILT } from '../CameraRig';
import type { GroundAt } from './ground';
import { WALL, type WallPiece } from './wallLayout';

const FALL_PER_SECOND = 7;
const BODY_HALF_WIDTH = 0.6;
const FEET_BEHIND = 0.25;
const BUCKET = 4;

export interface Standing {
  x: number;
  z: number;
  reach?: number;
  ground?: number;
}

export interface Screen {
  x: number;
  z: number;
  width: number;
  depth: number;
  back: number;
  base?: number;
}

export function screenOf({ x, z, shape, along }: WallPiece): Screen {
  const width = shape === 'run' && along === 'x' ? WALL.length : WALL.thickness;
  const depth = shape === 'run' && along === 'z' ? WALL.length : WALL.thickness;
  return { x, z, width, depth, back: WALL.height };
}

export function hides({ x, z, width, depth, back, base = 0 }: Screen, body: Standing, tilt = CAMERA_TILT): boolean {
  if (Math.abs(body.x - x) >= width / 2 + BODY_HALF_WIDTH) return false;
  const front = z - depth / 2;
  return body.z <= front + 0.01 && body.z + (body.reach ?? FEET_BEHIND) > front - (base + back - (body.ground ?? 0)) / Math.tan(tilt);
}

export class WallLowering {
  readonly dips: Float32Array;
  private readonly buckets = new Map<string, number[]>();
  private moving = new Set<number>();

  constructor(
    private readonly screens: readonly Screen[],
    private readonly groundAt: GroundAt = () => 0,
  ) {
    this.dips = new Float32Array(screens.length);
    screens.forEach(({ x, z }, index) => {
      const key = this.keyOf(x, z);
      const bucket = this.buckets.get(key);
      if (bucket) bucket.push(index);
      else this.buckets.set(key, [index]);
    });
  }

  update(bodies: readonly Standing[], delta: number, tilt = CAMERA_TILT): readonly number[] {
    const wanted = new Set<number>();
    for (const { x, z, reach } of bodies) {
      const body = { x, z, reach, ground: this.groundAt(x, z) };
      for (let row = -1; row <= 1; row++) {
        for (let column = -1; column <= 1; column++) {
          for (const index of this.buckets.get(this.keyOf(body.x + column * BUCKET, body.z + row * BUCKET)) ?? []) {
            if (hides(this.screens[index], body, tilt)) wanted.add(index);
          }
        }
      }
    }
    for (const index of wanted) this.moving.add(index);
    const changed: number[] = [];
    for (const index of this.moving) {
      const goal = wanted.has(index) ? 1 : 0;
      const step = Math.min(1, delta * FALL_PER_SECOND);
      const dip = goal > this.dips[index] ? Math.min(goal, this.dips[index] + step) : Math.max(goal, this.dips[index] - step);
      if (dip !== this.dips[index]) changed.push(index);
      this.dips[index] = dip;
      if (dip === 0) this.moving.delete(index);
    }
    return changed;
  }

  private keyOf(x: number, z: number): string {
    return `${Math.floor(x / BUCKET)}:${Math.floor(z / BUCKET)}`;
  }
}
