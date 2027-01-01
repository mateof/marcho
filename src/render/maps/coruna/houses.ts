import type { PaintedShape } from '../../core/PaintedShape';
import type { ShapeBuilder } from '../../core/ShapeBuilder';
import { balcony, flowers, gallery, type Hole, opening, sideOpening } from '../../kit/facade';
import { BLOCK, blockHouse, cornerHouse, houseModel, plainBlock, plainRow, plainSide, rowHouse, sideHouse, SIZES } from '../../kit/houses';
import { MATERIALS } from '../../kit/materials';
import { crate } from '../../kit/solids';
import { distantBank, distantDryWall, distantParapet, dryWall, grassyBank, parapet } from '../../kit/walls';
import type { HouseModel, HouseStyle } from '../../maze/TownView';
import { distantTerrace, terraces } from './terrace';
import { TONES } from './tones';

type Size = HouseModel['size'];

const SHINE = 0.55;
type Pane = readonly (readonly [inset: number, color: number, lift: number, glow: number])[];

const FRAMED: Pane = [[0, MATERIALS.lime, 0.02, SHINE], [0.15, MATERIALS.glass, 0.035, SHINE]];
const BARE: Pane = [[0, MATERIALS.glass, 0.02, 0.1]];
const TALL_SLOPE = { front: 2.9, crest: 0.8 };
const TALL_BACK = BLOCK.back;
const STONE_SLOPE = { front: 2.75, crest: 0.7 };

interface Pitch {
  eaves: readonly [number, number];
  ridge: readonly [number, number];
}

function skylights(shape: ShapeBuilder, width: number, count: number, { eaves, ridge }: Pitch, pane = FRAMED): void {
  const [out, rise] = [eaves[0] - ridge[0], ridge[1] - eaves[1]];
  const [run, facing] = [Math.abs(out), Math.sign(out)];
  const long = Math.hypot(run, rise);
  const turn = [-Math.atan2(run, rise * facing), 0, 0] as const;
  const wide = (width / count) * 0.76;
  for (let index = 0; index < count; index++) {
    const x = ((index + 0.5) / count - 0.5) * width * 0.94;
    for (const [inset, color, lift, glow] of pane) {
      const [y, z] = [(eaves[1] + ridge[1]) / 2 + (lift * run) / long, (eaves[0] + ridge[0]) / 2 + (lift * rise * facing) / long];
      shape.panel(wide - inset, long * 0.74 - inset, color, { at: [x, y, z], turn, glow });
    }
  }
}

function sideSkylights({ fixed }: PaintedShape, { width, height }: Size, count: number, length: number, pane = FRAMED): void {
  const [run, eaves] = [width / 2 + 0.17, height * 0.74 + 0.03];
  const rise = height - eaves;
  const long = Math.hypot(run, rise);
  for (const facing of [-1, 1]) {
    for (let index = 0; index < count; index++) {
      for (const [inset, color, lift, glow] of pane) {
        const at = [facing * (run / 2 + (lift * rise) / long), (eaves + height) / 2 + (lift * run) / long, (index + 0.5 - count / 2) * (length + 0.14)] as const;
        fixed.panel(long * 0.74 - inset, length - inset, color, { at, turn: [-Math.PI / 2, facing * Math.atan2(rise, run), 0], glow });
      }
    }
  }
}

const side = (size: Size): PaintedShape =>
  sideHouse(size, ({ fixed }, half) => {
    for (const x of [-half, half]) {
      sideOpening(fixed, { x, y: 0.43, width: 0.36, height: 0.62, z: -0.36 }, MATERIALS.door);
      sideOpening(fixed, { x, y: 0.6, width: 0.5, height: 0.5, z: 0.32 });
    }
  }, MATERIALS.granite);

const glazedSide = (size: Size): PaintedShape => {
  const shape = side(size);
  sideSkylights(shape, size, 2, 0.56);
  crate(shape.fixed, [0.16, 0.06, size.depth], MATERIALS.lime, [0, size.height + 0.05, 0], SHINE);
  return shape;
};

const glazedSideAfar = (size: Size): PaintedShape => {
  const shape = plainSide(size);
  sideSkylights(shape, size, 1, size.depth * 0.84, BARE);
  return shape;
};

const corner = houseModel(SIZES.corner, (size) => cornerHouse(size, ({ fixed }, z) => opening(fixed, { x: 0, y: size.height * 0.544, width: 0.36, height: 0.5, z }), MATERIALS.granite));
const gableEnd = houseModel(SIZES.side, side);
const glazedGableEnd = houseModel(SIZES.side, glazedSide);
const farGableEnd = houseModel(SIZES.side, plainSide);
const farGlazedGableEnd = houseModel(SIZES.side, glazedSideAfar);

const glazedRow = (panes: number) => (size: Size): PaintedShape =>
  rowHouse(size, (shape, z) => {
    const { width } = size;
    gallery(shape, { x: 0, y: 0.78, width: width * 0.93, height: 0.56, z, out: 0.1, panes, pane: { width: (width * 0.93) / panes - 0.07, height: 0.19 }, rows: 2, glow: SHINE });
    const doors = Math.round(panes / 2);
    for (let door = 0; door < doors; door++) opening(shape.fixed, { x: ((door + 0.5) / doors - 0.5) * width * 0.9, y: 0.27, width: 0.38, height: 0.4, z }, MATERIALS.door, MATERIALS.granite);
    skylights(shape.fixed, width, doors, { eaves: [0.47, 1.094], ridge: [0, size.height] });
    skylights(shape.fixed, width, 1, { eaves: [-0.47, 1.094], ridge: [0, size.height] });
    crate(shape.fixed, [width - 0.26, 0.06, 0.14], MATERIALS.lime, [0, size.height + 0.05, 0], SHINE);
  }, MATERIALS.granite);

const glazedBlock = (panes: number) => (size: Size): PaintedShape =>
  blockHouse(size, TALL_SLOPE, (shape, z) => {
    const wide = size.width * 0.86;
    gallery(shape, { x: 0, y: 1.8, width: wide, height: 1.92, z, out: 0.24, panes, pane: { width: wide / panes - 0.08, height: 0.48 }, rows: 3, glow: SHINE });
    const arches = Math.round(panes / 2);
    for (let arch = 0; arch < arches; arch++) opening(shape.fixed, { x: ((arch + 0.5) / arches - 0.5) * wide, y: 0.42, width: 0.44, height: 0.7, z }, MATERIALS.door, MATERIALS.granite);
    skylights(shape.fixed, size.width, arches, { eaves: [z + 0.2, TALL_SLOPE.front - 0.02], ridge: [TALL_SLOPE.crest, size.height - 0.09] });
    skylights(shape.fixed, size.width, Math.round(size.width / 1.2), { eaves: [-z - 0.1, TALL_BACK], ridge: [TALL_SLOPE.crest, size.height - 0.09] });
    crate(shape.fixed, [size.width - 0.26, 0.08, 0.24], MATERIALS.lime, [0, size.height - 0.02, TALL_SLOPE.crest], SHINE);
  }, MATERIALS.granite);

const glazedDistance = (size: Size): PaintedShape =>
  plainRow(size, ({ fixed }, half) => {
    for (const x of [-0.45, 0, 0.45]) fixed.panel(0.34, 0.42, MATERIALS.glass, { at: [x, size.height * 0.56, half + 0.02], glow: SHINE });
    for (const facing of [-1, 1]) skylights(fixed, size.width, 1, { eaves: [facing * (half + 0.12), size.height * 0.76], ridge: [0, size.height] }, BARE);
  });

const glazedBlockAfar = (size: Size): PaintedShape =>
  plainBlock(size, TALL_SLOPE, ({ fixed }, half) => {
    for (const y of [1.35, 2.25]) for (const x of [-0.4, 0.4]) fixed.panel(0.66, 0.66, MATERIALS.glass, { at: [x, y, half + 0.02], glow: SHINE });
    for (const eaves of [[half + 0.2, TALL_SLOPE.front], [-half, TALL_BACK]] as const) skylights(fixed, size.width, 1, { eaves, ridge: [TALL_SLOPE.crest, size.height - 0.1] }, BARE);
  });

const stoneRow = (bays: number) => (size: Size): PaintedShape =>
  rowHouse(size, ({ fixed }, z) => {
    const room = size.width - 0.3;
    for (let bay = 0; bay < bays; bay++) {
      const x = ((bay + 0.5) / bays - 0.5) * room;
      if (bay % 2 === 0) opening(fixed, { x, y: 0.38, width: 0.42, height: 0.6, z }, MATERIALS.wood, TONES.paleStone);
      else opening(fixed, { x, y: 0.46, width: 0.36, height: 0.38, z }, MATERIALS.glass, TONES.paleStone);
      opening(fixed, { x, y: 0.88, width: 0.36, height: 0.3, z }, MATERIALS.glass, TONES.paleStone);
    }
    if (bays > 2) balcony(fixed, { x: 0, y: 0.69, width: size.width * 0.46, z, out: 0.15 }, MATERIALS.ironwork);
    else flowers(fixed, [room / 4, 0.7, z + 0.07], MATERIALS.petal);
  }, TONES.paleStone);

const stoneBlock = (bays: number) => (size: Size): PaintedShape =>
  blockHouse(size, STONE_SLOPE, ({ fixed }, z) => {
    const { width } = size;
    for (let bay = 0; bay < bays; bay++) {
      const x = ((bay + 0.5) / bays - 0.5) * width * 0.86;
      const upper: Hole = { x, y: 2.3, width: 0.42, height: 0.5, z };
      if (bay % 2 === 0) opening(fixed, { x, y: 0.55, width: 0.56, height: 0.86, z }, MATERIALS.wood, TONES.paleStone);
      else opening(fixed, { x, y: 0.62, width: 0.46, height: 0.5, z }, MATERIALS.glass, TONES.paleStone);
      opening(fixed, { x, y: 1.5, width: 0.46, height: 0.72, z }, MATERIALS.glass, TONES.paleStone);
      opening(fixed, upper, MATERIALS.glass, TONES.paleStone);
      if (bay % 3 === 1) flowers(fixed, [x, 1.28, z + 0.28], MATERIALS.petal);
    }
    balcony(fixed, { x: 0, y: 1.1, width: width * 0.7, z, out: 0.24 }, MATERIALS.ironwork);
    fixed.panel(width * 0.9, 0.09, TONES.paleStone, { at: [0, 1.96, z + 0.03] });
  }, TONES.paleStone);

const stoneDistance = (size: Size): PaintedShape =>
  plainRow(size, ({ fixed }, half) => {
    for (const x of [-0.32, 0.32]) fixed.panel(0.36, 0.42, MATERIALS.glass, { at: [x, size.height * 0.4712, half + 0.02], glow: 0.1 });
  });

const stoneBlockAfar = (size: Size): PaintedShape =>
  plainBlock(size, STONE_SLOPE, ({ fixed }, half) => {
    for (const y of [0.65, 1.5, 2.3]) for (const x of [-0.4, 0.4]) fixed.panel(0.44, 0.52, y < 1 && x < 0 ? MATERIALS.wood : MATERIALS.glass, { at: [x, y, half + 0.02], glow: 0.1 });
  });

const glazedFront = houseModel(SIZES.wide, glazedRow(5));

const galleries: HouseStyle = {
  corner,
  narrow: glazedFront,
  wide: glazedFront,
  side: glazedGableEnd,
  yard: glazedGableEnd,
  deep: houseModel(SIZES.deep, glazedBlock(4), BLOCK),
  manor: houseModel(SIZES.manor, glazedBlock(6), BLOCK),
  plain: houseModel(SIZES.narrow, glazedDistance),
  plainSide: farGlazedGableEnd,
  plainBlock: houseModel(SIZES.deep, glazedBlockAfar, BLOCK),
};

const stoneHouses: HouseStyle = {
  corner,
  narrow: houseModel(SIZES.narrow, stoneRow(2)),
  wide: houseModel(SIZES.wide, stoneRow(3)),
  side: gableEnd,
  yard: gableEnd,
  deep: houseModel(SIZES.deep, stoneBlock(2), BLOCK),
  manor: houseModel(SIZES.manor, stoneBlock(4), BLOCK),
  plain: houseModel(SIZES.narrow, stoneDistance),
  plainSide: farGableEnd,
  plainBlock: houseModel(SIZES.deep, stoneBlockAfar, BLOCK),
};

interface WallPieces {
  run(size: Size, along: 'x' | 'z'): PaintedShape;
  blocks: readonly ((size: Size) => PaintedShape)[];
  farRun(size: Size): PaintedShape;
  farSide?(size: Size): PaintedShape;
  farBlock(size: Size): PaintedShape;
}

function walled({ run, blocks, farRun, farSide, farBlock }: WallPieces): HouseStyle {
  const row = houseModel(SIZES.wide, (size) => run(size, 'x'));
  const column = houseModel(SIZES.side, (size) => run(size, 'z'));
  const plain = houseModel(SIZES.narrow, farRun);
  const plainBlock = houseModel(SIZES.deep, farBlock, BLOCK);
  const [solid, ...others] = blocks.map((block) => (block === farBlock ? plainBlock : houseModel(SIZES.manor, block, BLOCK)));
  const block = { ...solid, others };
  return {
    corner: row,
    narrow: row,
    wide: row,
    side: column,
    yard: column,
    deep: block,
    manor: block,
    plain,
    plainSide: farSide ? houseModel(SIZES.side, farSide) : plain,
    plainBlock,
  };
}

const dryWalls = walled({ run: dryWall, blocks: [grassyBank], farRun: distantDryWall, farBlock: distantBank });
const parapets = walled({ run: parapet, blocks: [...terraces, distantTerrace], farRun: distantParapet, farSide: distantParapet, farBlock: distantTerrace });

export const styles = [galleries, stoneHouses, dryWalls, parapets] as const;
