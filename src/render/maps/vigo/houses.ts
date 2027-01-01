import { PaintedShape } from '../../core/PaintedShape';
import { arcade } from '../../kit/arcade';
import { balcony, type Hole, opening, plinth, shutters, sideOpening } from '../../kit/facade';
import { BLOCK, blockHouse, cornerHouse, houseModel, plainBlock, plainRow, plainSide, rowHouse, sideHouse, SIZES } from '../../kit/houses';
import { fairyLights } from '../../kit/landmarks/street';
import { MATERIALS } from '../../kit/materials';
import { distantHedge, hedge } from '../../kit/walls';
import type { HouseModel, HouseStyle } from '../../maze/TownView';
import { container, distantStack, stacks } from './containers';
import { bastion, distantGarden, gardens } from './gardens';
import { BULBS, TONES } from './tones';

type Size = HouseModel['size'];

const SLOPE = { front: 2.85, crest: 0.75 };
const PAINT = [MATERIALS.shutter, 0x3f7f6a] as const;
const ROW_ARCADE = { height: 0.5, out: 0.1, pillar: 0.1 };
const BLOCK_ARCADE = { height: 1.06, out: 0.24, pillar: 0.17 };

const lightsAlong = ({ fixed }: PaintedShape, width: number, y: number, z: number, count: number, size = 0.13): void =>
  fairyLights(fixed, [-width / 2, y, z], [width / 2, y, z], { count, size, colours: BULBS, sag: 0.05 });

const spread = (count: number, width: number): readonly number[] => Array.from({ length: count }, (_, index) => ((index + 0.5) / count - 0.5) * width);

const harbourRow = (bays: number) => (size: Size): PaintedShape =>
  rowHouse(size, (shape, z) => {
    const { width, height } = size;
    arcade(shape.fixed, { ...ROW_ARCADE, z, width: width * 0.97, bays }, { stone: TONES.trim, step: TONES.trim });
    spread(2, width * 0.9).forEach((x, index) => {
      const hole: Hole = { x, y: 0.8, width: 0.34, height: 0.32, z };
      opening(shape.fixed, hole, MATERIALS.glass, TONES.trim);
      shutters(shape.fixed, hole, PAINT[index]);
    });
    lightsAlong(shape, width, height * 0.74, z + 0.2, bays * 2);
  }, TONES.trim);

const harbourBlock = (bays: number) => (size: Size): PaintedShape =>
  blockHouse(size, SLOPE, (shape, z) => {
    const { width } = size;
    arcade(shape.fixed, { ...BLOCK_ARCADE, z, width: width * 0.94, bays }, { stone: TONES.trim, step: TONES.trim });
    for (const x of spread(bays, width * 0.9)) {
      const hole: Hole = { x, y: 1.6, width: 0.46, height: 0.66, z };
      opening(shape.fixed, hole, MATERIALS.glass, TONES.trim);
      if (bays < 3) shutters(shape.fixed, hole, PAINT[0]);
      opening(shape.fixed, { ...hole, y: 2.4, height: 0.44 }, MATERIALS.glass, TONES.trim);
    }
    lightsAlong(shape, width, SLOPE.front - 0.1, z + 0.24, bays * 2, 0.19);
  }, TONES.trim);

const smoking = (house: (size: Size) => PaintedShape, x: number) => (size: Size): PaintedShape => {
  const shape = house(size);
  shape.coat.box([0.44, 1, 0.44], 0xe8e4e0, { at: [x * size.width, SLOPE.front + 0.66, 0.3], glow: 0.3 });
  shape.fixed.box([0.56, 0.12, 0.56], TONES.tile, { at: [x * size.width, SLOPE.front + 1.2, 0.3] });
  return shape;
};

const harbourDistance = (size: Size): PaintedShape =>
  plainRow(size, ({ fixed }, z) => {
    for (const x of [-0.34, 0.34]) fixed.panel(0.48, 0.42, MATERIALS.door, { at: [x, 0.34, z + 0.02] });
  });

const harbourBlockAfar = (size: Size): PaintedShape =>
  plainBlock(size, SLOPE, ({ fixed }, z) => {
    for (const x of [-0.45, 0.45]) {
      fixed.panel(0.66, 0.86, MATERIALS.door, { at: [x, 0.6, z + 0.02] });
      fixed.panel(0.44, 1.2, MATERIALS.glass, { at: [x, 1.95, z + 0.02], glow: 0.1 });
    }
  });

const shopRow = (size: Size): PaintedShape =>
  rowHouse(size, (shape, z) => {
    const { width, height } = size;
    const { fixed } = shape;
    spread(2, width * 0.94).forEach((x, index) => {
      opening(fixed, { x, y: 0.33, width: width * 0.4, height: 0.42, z }, MATERIALS.lamp, TONES.slate);
      fixed.panel(width * 0.42, 0.17, index ? TONES.bauble : 0x2f6f6a, { at: [x, 0.58, z + 0.09], turn: [-0.8, 0, 0] });
    });
    for (const x of spread(4, width * 0.94)) opening(fixed, { x, y: 0.85, width: 0.3, height: 0.34, z }, MATERIALS.glass, TONES.trim);
    lightsAlong(shape, width, height * 0.74, z + 0.2, 8);
  }, TONES.trim);

const cityFloors = (shape: PaintedShape, width: number, z: number, bays: number): void => {
  const { fixed } = shape;
  for (const x of spread(2, width * 0.9)) {
    opening(fixed, { x, y: 0.56, width: width * 0.38, height: 0.76, z }, MATERIALS.lamp, TONES.slate);
    fixed.panel(width * 0.42, 0.3, TONES.bauble, { at: [x, 1.04, z + 0.13], turn: [-0.8, 0, 0] });
  }
  for (const x of spread(bays, width * 0.9)) for (const y of [1.66, 2.42]) opening(fixed, { x, y, width: 0.46, height: 0.6, z }, MATERIALS.glass, MATERIALS.lime);
  fixed.panel(width * 0.96, 0.1, MATERIALS.lime, { at: [0, 2.04, z + 0.03] });
};

const cityBlock = (size: Size): PaintedShape =>
  blockHouse(size, SLOPE, (shape, z) => {
    cityFloors(shape, size.width, z, 4);
    balcony(shape.fixed, { x: 0, y: 1.3, width: size.width * 0.5, z, out: 0.22 }, MATERIALS.ironwork);
    lightsAlong(shape, size.width, SLOPE.front - 0.1, z + 0.24, 6, 0.19);
  }, TONES.trim);

const domedBlock = (size: Size): PaintedShape =>
  blockHouse(size, SLOPE, (shape, z) => {
    cityFloors(shape, size.width, z, 3);
    const [x, across] = [size.width / 2 - 0.62, z - 0.62];
    shape.coat.cylinder(0.62, 0.62, 0.5, 6, 0xffffff, { at: [x, 2.95, across], glow: 0.3 });
    shape.roof.dome(0.7, 0xffffff, { at: [x, 3.06, across], scale: [1, 0.62, 1] }, 6, 2);
  }, TONES.trim);

const cityDistance = (size: Size): PaintedShape =>
  plainRow(size, ({ fixed }, z) => {
    fixed.panel(size.width * 0.8, 0.3, MATERIALS.lamp, { at: [0, 0.34, z + 0.02], glow: 0.1 });
    fixed.panel(size.width * 0.8, 0.28, MATERIALS.glass, { at: [0, 0.82, z + 0.02], glow: 0.1 });
  });

const cityBlockAfar = (size: Size): PaintedShape =>
  plainBlock(size, SLOPE, ({ fixed }, z) => {
    fixed.panel(size.width * 0.86, 0.66, MATERIALS.lamp, { at: [0, 0.6, z + 0.02], glow: 0.1 });
    for (const y of [1.66, 2.42]) fixed.panel(size.width * 0.8, 0.5, MATERIALS.glass, { at: [0, y, z + 0.02], glow: 0.1 });
  });

const gableEnd = houseModel(SIZES.side, (size) =>
  sideHouse(size, ({ fixed }, half) => {
    for (const x of [-half, half]) {
      sideOpening(fixed, { x, y: 0.43, width: 0.36, height: 0.62, z: -0.36 }, MATERIALS.door);
      sideOpening(fixed, { x, y: 0.6, width: 0.5, height: 0.5, z: 0.32 });
    }
  }, TONES.trim),
);
const farGableEnd = houseModel(SIZES.side, plainSide);
const corner = houseModel(SIZES.corner, (size) => cornerHouse(size, ({ fixed }, z) => opening(fixed, { x: 0, y: size.height * 0.5, width: 0.36, height: 0.5, z }, MATERIALS.lamp, TONES.trim), TONES.trim));

const harbour: HouseStyle = {
  corner,
  narrow: houseModel(SIZES.narrow, harbourRow(2)),
  wide: houseModel(SIZES.wide, harbourRow(3)),
  side: gableEnd,
  yard: gableEnd,
  deep: { ...houseModel(SIZES.deep, harbourBlock(2), BLOCK), others: [houseModel(SIZES.deep, smoking(harbourBlock(1), -0.26), BLOCK)] },
  manor: { ...houseModel(SIZES.manor, smoking(harbourBlock(1), 0.3), BLOCK), others: [houseModel(SIZES.manor, harbourBlock(3), BLOCK)] },
  plain: houseModel(SIZES.narrow, harbourDistance),
  plainSide: farGableEnd,
  plainBlock: houseModel(SIZES.deep, harbourBlockAfar, BLOCK),
};

const shops = houseModel(SIZES.wide, shopRow);
const offices: HouseModel = { ...houseModel(SIZES.manor, cityBlock, BLOCK), others: [houseModel(SIZES.manor, domedBlock, BLOCK)] };

const avenue: HouseStyle = {
  corner,
  narrow: shops,
  wide: shops,
  side: gableEnd,
  yard: gableEnd,
  deep: offices,
  manor: offices,
  plain: houseModel(SIZES.narrow, cityDistance),
  plainSide: farGableEnd,
  plainBlock: houseModel(SIZES.deep, cityBlockAfar, BLOCK),
};

interface SolidPieces {
  run(size: Size, along: 'x' | 'z'): PaintedShape;
  farRun(size: Size): PaintedShape;
  blocks: readonly ((size: Size) => PaintedShape)[];
  farBlock(size: Size): PaintedShape;
}

function solid({ run, farRun, blocks, farBlock }: SolidPieces): HouseStyle {
  const row = houseModel(SIZES.wide, (size) => run(size, 'x'));
  const column = houseModel(SIZES.side, (size) => run(size, 'z'));
  const plain = houseModel(SIZES.narrow, farRun);
  const [first, ...others] = blocks.map((block) => houseModel(SIZES.manor, block, BLOCK));
  const block = { ...first, others };
  return { corner: row, narrow: row, wide: row, side: column, yard: column, deep: block, manor: block, plain, plainSide: plain, plainBlock: houseModel(SIZES.deep, farBlock, BLOCK) };
}

const containerRun = (size: Size, along: 'x' | 'z'): PaintedShape => {
  const shape = new PaintedShape();
  container(shape.coat, [size.width, size.height, size.depth], 0xffffff, [0, 0, 0], { ribs: along === 'x' ? 8 : 2, beams: along === 'x' ? 5 : 1, glow: 0.3 });
  plinth(shape, size.width, size.depth);
  return shape;
};

const distantContainer = (size: Size): PaintedShape => {
  const shape = new PaintedShape();
  container(shape.coat, [size.width, size.height, size.depth], 0xffffff, [0, 0, 0], { ribs: 0, beams: 0, glow: 0.3 });
  return shape;
};

const docks = solid({ run: containerRun, farRun: distantContainer, blocks: stacks, farBlock: distantStack });
const hill = solid({ run: (size, along) => hedge(size, along), farRun: distantHedge, blocks: [bastion, ...gardens], farBlock: distantGarden });

export const styles = [harbour, avenue, docks, hill] as const;
