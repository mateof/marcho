import { PaintedShape } from '../../core/PaintedShape';
import { COAT } from '../../kit/facade';
import { BLOCK } from '../../kit/houses';
import { MATERIALS } from '../../kit/materials';
import { crate } from '../../kit/solids';
import { foliage } from '../../kit/walls';
import type { HouseModel } from '../../maze/TownView';
import { TONES } from './tones';

type Size = HouseModel['size'];

const LAWN = 0.62;
const GRASS = 0xdceac4;

function lawn({ width, depth }: Size): PaintedShape {
  const shape = new PaintedShape();
  const { coat, roof } = shape;
  crate(coat, [width, 0.4, depth], 0xffffff, [0, 0.2, 0], COAT.glow);
  crate(roof, [width - 0.1, LAWN - 0.4, depth - 0.1], GRASS, [0, (LAWN + 0.4) / 2, 0]);
  foliage(shape, [width, BLOCK.back - LAWN, 0.9], [0, (BLOCK.back + LAWN) / 2, 0.45 - depth / 2]);
  return shape;
}

const oaks = (size: Size): PaintedShape => {
  const shape = lawn(size);
  for (const [x, z, tall] of [[-0.24, 0.5, 2.5], [0.26, -0.3, 2.8]] as const) {
    shape.fixed.cylinder(0.16, 0.3, tall - 0.6, 3, MATERIALS.darkWood, { at: [x * size.width, (tall - 0.2) / 2 + 0.2, z] });
    for (const [across, up, along, radius] of [[-0.34, -0.1, 0.2, 0.68], [0.3, 0.2, -0.1, 0.74]] as const) shape.roof.ball(radius, up > 0 ? 0xffffff : 0xd4e2cc, { at: [x * size.width + across, tall + up, z + along], scale: [1, 0.8, 1] }, 5, 3);
  }
  return shape;
};

const camellias = (size: Size): PaintedShape => {
  const shape = lawn(size);
  const { fixed, roof } = shape;
  for (const [x, petal] of [[-0.27, TONES.camellia], [0.27, MATERIALS.lime]] as const) {
    roof.ball(0.86, 0xffffff, { at: [x * size.width, 1.5, -0.1], scale: [0.9, 1.1, 0.9] }, 6, 3);
    for (let bloom = 0; bloom < 9; bloom++) {
      const [turn, up] = [bloom * 2.4, 1.1 + (bloom % 4) * 0.34];
      const reach = 0.76 * Math.sqrt(1 - ((up - 1.5) / 1.1) ** 2);
      fixed.panel(0.24, 0.24, petal, { at: [x * size.width + Math.sin(turn) * reach, up, -0.1 + Math.abs(Math.cos(turn)) * reach], turn: [-0.5, 0, Math.PI / 4], glow: 0.2 });
    }
  }
  for (const [y, z, tall] of [[LAWN + 0.14, 1.26, 0.28], [LAWN + 0.5, 1.02, 0.4]] as const) crate(fixed, [1.2, tall, tall > 0.3 ? 0.08 : 0.4], MATERIALS.bench, [0, y, z]);
  return shape;
};

export const groveAfar = ({ width, depth }: Size): PaintedShape => {
  const shape = new PaintedShape();
  crate(shape.roof, [width, 1.1, depth], 0xa9bd9c, [0, 0.55, 0]);
  for (const [z, tall, tint] of [[-0.24, 2.15, 0xffffff], [0.25, 1.85, 0xdcead2]] as const) shape.roof.ball(1, tint, { at: [0, tall, z * depth], turn: [0, z * 3, 0], scale: [width * 0.56, 1.25, depth * 0.3] }, 5, 2);
  return shape;
};

export const groves = [oaks, camellias];
