import { type BufferGeometry } from 'three';
import { ShapeBuilder } from '../../../core/ShapeBuilder';
import { rock } from '../../../kit/rocks';
import { scatter, WALL } from '../../../maze/wallLayout';

export const ROCKS = [0x0e5c6b, 0x12687a, 0x0b4d5c, 0x176f78];
const WEED = 0x2f7d5c;

const LUMPS: readonly (readonly (readonly [x: number, width: number, share: number])[])[] = [
  [[-0.86, 1.06, 1], [0.02, 1.02, 0.88], [0.86, 1.06, 1.04]],
  [[-0.72, 1.3, 0.92], [0.5, 1.5, 1.06]],
  [[-0.95, 0.86, 0.86], [-0.2, 1.1, 1.06], [0.76, 1.2, 0.94]],
];

function starfish(shape: ShapeBuilder, x: number, y: number, z: number): void {
  for (let arm = 0; arm < 5; arm++) {
    const turn = (arm / 5) * Math.PI * 2 + 0.3;
    shape.ball(0.1, 0xe98a5b, { at: [x + Math.cos(turn) * 0.11, y, z + Math.sin(turn) * 0.11], turn: [0, -turn, 0], scale: [1.3, 0.4, 0.55] }, 4, 2);
  }
}

export function praiaRun(variant: number): BufferGeometry {
  const shape = new ShapeBuilder();
  const { height, length, thickness } = WALL;
  shape.box([length + 0.1, height * 0.6, thickness * 0.94], ROCKS[2], { at: [0, height * 0.3, 0] }, 0.14);
  LUMPS[variant].forEach(([x, width, share], index) => {
    const chance = (salt: number): number => scatter(variant * 9 + index, salt, 5);
    rock(shape, ROCKS[Math.floor(chance(1) * ROCKS.length)], { x, width, height: height * share, depth: thickness * 0.62, spin: chance(2) * 3, tilt: (chance(3) - 0.5) * 0.16 });
  });
  if (variant === 0) starfish(shape, 0.86, height * 1.05, 0.06);
  if (variant === 1) {
    for (let index = 0; index < 4; index++) {
      const x = -1.05 + index * 0.16;
      shape.ball(0.07, 0x24304f, { at: [x, height * 0.9 - Math.abs(index - 1.5) * 0.03, 0.16 + (index % 2) * 0.07], turn: [0.7, index, 0], scale: [0.6, 1.3, 0.8] }, 5, 3);
    }
  }
  if (variant === 2) {
    for (const [x, tilt] of [[-0.5, 0.5], [-0.24, -0.3]]) {
      shape.ball(0.11, WEED, { at: [x, height * 1.02, 0.05], turn: [0.4, 0, tilt], scale: [0.55, 2, 0.4] }, 5, 3);
    }
    shape.ball(0.1, 0xf1e6d2, { at: [0.78, height * 0.97, 0.05], scale: [1, 0.8, 1] }, 6, 3);
  }
  return shape.build({ floor: 0.6, reach: height });
}

export function praiaPost(): BufferGeometry {
  const shape = new ShapeBuilder();
  const { height, thickness } = WALL;
  shape.dome(1, ROCKS[1], { at: [0, height * 0.3, 0], turn: [0, 0.6, 0], scale: [thickness * 0.72, height * 0.76, thickness * 0.72] }, 6, 3);
  return shape.build({ floor: 0.6, reach: height });
}
