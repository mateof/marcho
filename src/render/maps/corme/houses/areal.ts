import { PaintedShape } from '../../../core/PaintedShape';
import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { COAT, SHADE } from '../../../kit/facade';
import { BLOCK, houseModel, mirrored, SIZES, turnedRow } from '../../../kit/houses';
import { MATERIALS } from '../../../kit/materials';
import { crate, type Point, side, strip } from '../../../kit/solids';
import type { HouseModel, HouseStyle } from '../../../maze/TownView';
import { TONES } from '../tones';

type Size = HouseModel['size'];
type Layers = Pick<PaintedShape, 'coat' | 'fixed'>;

const GRASSES = [0xe6efc4, SHADE, 0xc2cf9e] as const;
const SHADY_SAND = 0xb08c58;
const TUFTS = [[-0.4, 0.62, 0.5], [0.42, 0.62, 0.5], [0, 0.72, -0.3]] as const;

function marram(shape: ShapeBuilder, x: number, y: number, z: number, size: number): void {
  for (const blade of [-1, 0, 1]) shape.cone(0.1 * size, 0.62 * size, 3, GRASSES[blade + 1], { at: [x + blade * 0.12 * size, y + 0.26 * size, z], turn: [0.1, 0, blade * -0.38] });
}

function upturnedHull({ coat, fixed }: Layers, y: number, z: number, long: number, tall: number, wide: number): void {
  coat.dome(1, SHADE, { at: [0, y, z], scale: [long / 2, tall, wide / 2], glow: COAT.glow }, 9, 3);
  crate(fixed, [long * 0.66, 0.1, 0.09], TONES.boat, [0, y + tall * 0.96, z]);
  for (const facing of [-1, 1]) fixed.panel(long * 0.72, 0.1, MATERIALS.lime, { at: [0, y + tall * 0.2, z + facing * (wide / 2 + 0.035)], turn: [0, facing > 0 ? 0 : Math.PI, 0] });
}

const beachedBoat = (size: Size): PaintedShape =>
  turnedRow(size, ({ coat, fixed, roof }, long, deep) => {
    crate(fixed, [long, 0.5, deep * 0.96], TONES.sand, [0, 0.25, 0], 0.1);
    upturnedHull({ coat, fixed }, 0.46, 0, long * 0.94, 0.88, deep * 1.16);
    for (const end of [-0.45, 0.45]) marram(roof, end * long, 0.5, 0.1, 1);
  });

const grassyDune = (size: Size): PaintedShape =>
  turnedRow(size, ({ fixed, roof }, long, deep) => {
    crate(fixed, [long, 0.84, deep * 0.96], TONES.sand, [0, 0.42, 0], 0.1);
    crate(roof, [long, 0.12, deep + 0.1], GRASSES[2], [0, 0.88, 0]);
    const clumps = Math.round(long / 0.26);
    for (let clump = 0; clump < clumps; clump++) marram(roof, ((clump + 0.5) / clumps - 0.5) * long, 0.9, clump % 2 ? 0.12 : -0.12, 1);
  });

const farBoat = (size: Size): PaintedShape =>
  turnedRow(size, ({ coat, roof }, long, deep) => {
    crate(roof, [long, 0.56, deep], GRASSES[2], [0, 0.28, 0]);
    coat.dome(1, SHADE, { at: [0, 0.5, 0], scale: [long * 0.46, 0.86, deep * 0.56], glow: COAT.glow }, 4, 2);
  }, false);

const sandHill = (turn: number) => ({ width, depth, height }: Size): PaintedShape => {
  const shape = new PaintedShape();
  const { fixed, roof } = shape;
  const half = depth / 2;
  const grass: readonly Point[] = [[half * 0.5, height * 0.64], [half * 0.16, height * 0.78], [-half * 0.3, height * 0.66], [-half, BLOCK.back]];
  const outline: readonly Point[] = [[half, 0], [half, 0.7], [half * 0.86, height * 0.4], ...grass];
  fixed.add(strip(outline.slice(0, 4), -width / 2, width / 2), TONES.sand, { glow: 0.12 });
  for (const at of [-1, 1]) fixed.add(side([...outline, [-half, 0]], (at * width) / 2), SHADY_SAND, { glow: 0.1 });
  roof.add(strip(grass, -width / 2, width / 2), SHADE);
  if (!turn) return shape;
  for (const [x, y, z] of TUFTS) marram(roof, x * width, height * y, z * half, 1.7);
  if (turn > 0) upturnedHull(shape, height * 0.52, half * 0.42, width * 0.8, 1.05, 1.5);
  else for (let pale = 0; pale < 7; pale++) crate(fixed, [0.16, 0.8 + (pale % 3) * 0.1, 0.07], pale % 2 ? MATERIALS.pole : TONES.boat, [(pale / 6 - 0.5) * width * 0.9, 0.5, half + 0.06]);
  return shape;
};

const column = houseModel(SIZES.side, beachedBoat);
const grasses = houseModel(SIZES.narrow, grassyDune);
const far = houseModel(SIZES.narrow, farBoat);
const block = mirrored(SIZES.manor, sandHill, BLOCK);

export const areal: HouseStyle = {
  corner: grasses,
  narrow: grasses,
  wide: houseModel(SIZES.wide, beachedBoat),
  side: column,
  yard: column,
  deep: block,
  manor: block,
  plain: far,
  plainSide: far,
  plainBlock: houseModel(SIZES.deep, sandHill(0), BLOCK),
};
