import { type BufferGeometry } from 'three';
import { ShapeBuilder } from '../../../core/ShapeBuilder';
import { scatter, WALL } from '../../../maze/wallLayout';

export const STONES = [0x64705a, 0x56684a, 0x4a5a45, 0x5c6b5e, 0x6d7460];
export const MOSS = [0x5f7a3c, 0x6f8b45];

function stone(shape: ShapeBuilder, seed: number, x: number, y: number, z: number, width: number, height: number, depth: number): void {
  const chance = (index: number): number => scatter(seed, index, 3);
  shape.box([width, height, depth], STONES[Math.floor(chance(0) * STONES.length)], {
    at: [x, y, z],
    turn: [(chance(1) - 0.5) * 0.12, (chance(2) - 0.5) * 0.14, (chance(3) - 0.5) * 0.1],
  }, 0.11);
}

export function corredoiraRun(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const { height, length, thickness } = WALL;
  const low = height * 0.52;
  const seed = variant * 40 + 1;
  const courses = [
    [0.3, 0.38, 0.32],
    [0.42, 0.28, 0.3],
  ].map((shares) => (variant === 1 ? [...shares].reverse() : shares));
  courses.forEach((shares, course) => {
    let from = -length / 2;
    shares.forEach((share, index) => {
      const width = share * length;
      const tall = course === 0 ? low : height - low + (scatter(seed, index, 9) - 0.5) * 0.12;
      stone(shape, seed + course * 10 + index, from + width / 2, course === 0 ? tall / 2 : low + tall / 2 - 0.03, 0, width + 0.03, tall, thickness - course * 0.05);
      from += width;
    });
  });
  const tufts: readonly (readonly [number, number, number])[] = [
    [-0.85, 0.34, 0.1],
    [0.1, 0.26, -0.12],
    [0.8, 0.38, 0.08],
  ];
  tufts.slice(variant === 0 ? 1 : 0, variant === 2 ? 1 : variant === 0 ? 3 : 2).forEach(([x, radius, z], index) =>
    shape.ball(radius, MOSS[index % 2], { at: [x, height - 0.02, z], scale: [1, 0.36, 0.66] }, 6, 3),
  );
  if (variant === 2) {
    for (const [x, z] of [[0.7, 0.05]]) {
      shape.cone(0.07, 0.42, 4, MOSS[0], { at: [x, height + 0.16, z], turn: [z * 3, 0, (x - 0.75) * -1.4] });
      shape.ball(0.075, 0xffd34d, { at: [x + (x - 0.75) * 0.2, height + 0.36, z] }, 5, 3);
    }
  }
  return shape.build({ floor: 0.55, reach: height });
}

export function corredoiraPost(): BufferGeometry {
  const shape = new ShapeBuilder();
  const { height, thickness } = WALL;
  stone(shape, 301, 0, height * 0.27, 0, thickness + 0.1, height * 0.54, thickness + 0.1);
  stone(shape, 302, 0, height * 0.77, 0, thickness + 0.04, height * 0.5, thickness + 0.04);
  shape.ball(0.3, MOSS[0], { at: [0, height, 0], scale: [1, 0.32, 1] }, 6, 3);
  return shape.build({ floor: 0.55, reach: height });
}
