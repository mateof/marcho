import { PaintedShape } from '../core/PaintedShape';
import type { ShapeBuilder } from '../core/ShapeBuilder';
import type { HouseModel, HouseStyle } from '../maze/TownView';
import { COAT, opening, parapets, PLINTH_HEIGHT, plinth, SHADE, sideOpening } from './facade';
import { MATERIALS } from './materials';
import { crate, type Point, side, strip } from './solids';

type Size = HouseModel['size'];
type Front = (shape: PaintedShape, half: number) => void;

interface Slope {
  front: number;
  crest: number;
}

const ROW = { depth: 0.6, height: 1.4 };
export const SIZES = {
  corner: { width: 0.75, depth: 0.75, height: 1.4 },
  narrow: { ...ROW, width: 1.4 },
  wide: { ...ROW, width: 2.3 },
  side: { width: 0.6, depth: 1.5, height: 1.4 },
  yard: { width: 0.6, depth: 1.5, height: 1.5 },
  deep: { width: 1.8, depth: 3.8, height: 3.45 },
  manor: { width: 3.6, depth: 3.8, height: 3.5 },
} satisfies Record<string, Size>;

const BACK_SLOPE = 0xd8ccd4;
const ALONG = { turn: [0, Math.PI / 2, 0] } as const;
const EAVES = 0.17;
const ROW_EAVES = 0.76;
const SIDE_EAVES = 0.74;
const CORNER_EAVES = 0.8;
const YARD_WALL = 1.06;
const BACK = 1.32;
const LOW = 0.34;
const LOW_EAVES = 0.94;

export const BLOCK = { back: BACK, lid: LOW_EAVES, shrinks: true };

export function houseModel(size: Size, draw: (size: Size) => PaintedShape, { back = size.height, lid = LOW, shrinks = false } = {}): HouseModel {
  return { size, back, lid, shrinks, build: () => draw(size).build(0.85, 1.2) };
}

export function mirrored(size: Size, draw: (turn: 1 | -1) => (size: Size) => PaintedShape, form?: Partial<typeof BLOCK>): HouseModel {
  return { ...houseModel(size, draw(1), form), others: [houseModel(size, draw(-1), form)] };
}

const MIDDLE = [0, 0, 0] as const;

export function turnedRow({ width, depth }: Size, draw: (layers: Pick<PaintedShape, 'coat' | 'fixed' | 'roof'>, long: number, deep: number) => void, hasPlinth = true): PaintedShape {
  const shape = new PaintedShape();
  const turn = width < depth ? Math.PI / 2 : 0;
  if (hasPlinth) plinth(shape, width, depth);
  shape.coat.placed(MIDDLE, turn, (coat) => void shape.fixed.placed(MIDDLE, turn, (fixed) => void shape.roof.placed(MIDDLE, turn, (roof) => draw({ coat, fixed, roof }, Math.max(width, depth), Math.min(width, depth)))));
  return shape;
}

export const spread = (count: number, width: number): readonly number[] => Array.from({ length: count }, (_, index) => ((index + 0.5) / count - 0.5) * width);

export function rowHouse({ width, depth, height }: Size, front: Front, base?: number): PaintedShape {
  const shape = new PaintedShape();
  const { coat, roof } = shape;
  const [half, eaves] = [depth / 2, height * ROW_EAVES];
  coat.add(strip([[half, 0], [half, eaves]], -width / 2, width / 2), SHADE, COAT);
  const reach = half + EAVES;
  roof.add(strip([[reach, eaves - 0.05], [reach, eaves + 0.03], [0, height]], -width / 2, width / 2), SHADE);
  roof.add(strip([[0, height], [-reach, eaves + 0.03]], -width / 2, width / 2), BACK_SLOPE);
  parapets(shape, [[reach - 0.02, eaves], [reach - 0.02, eaves + 0.09], [0, height + 0.07], [-reach, eaves + 0.09]], width, depth);
  plinth(shape, width, depth, base);
  front(shape, half);
  return shape;
}

export function cornerHouse({ width, depth, height }: Size, front: Front, base?: number): PaintedShape {
  const shape = new PaintedShape();
  const eaves = height * CORNER_EAVES;
  crate(shape.coat, [width, eaves, depth], SHADE, [0, eaves / 2, 0], COAT.glow);
  plinth(shape, width, depth, base);
  crate(shape.roof, [width + 0.16, 0.07, depth + 0.16], SHADE, [0, eaves, 0]);
  shape.roof.cone((width + 0.1) * Math.SQRT1_2, height - eaves, 4, SHADE, { at: [0, (height + eaves) / 2 + 0.03, 0], turn: [0, Math.PI / 4, 0] });
  front(shape, depth / 2);
  return shape;
}

export function sideHouse({ width, depth, height }: Size, front: Front, base?: number): PaintedShape {
  const shape = new PaintedShape();
  const { coat, parapet, roof } = shape;
  const [half, long, eaves] = [width / 2, depth / 2, height * SIDE_EAVES];
  const reach = half + EAVES;
  sideWalls(coat, half, long, eaves, height);
  roof.add(strip([[reach, eaves - 0.05], [reach, eaves + 0.03], [0, height]], -long, long), SHADE, ALONG);
  roof.add(strip([[0, height], [-reach, eaves + 0.03], [-reach, eaves - 0.05]], -long, long), BACK_SLOPE, ALONG);
  parapet.add(strip([[reach, eaves + 0.07], [0, height + 0.05], [-reach, eaves + 0.07]], long - 0.09, long), SHADE, { ...COAT, ...ALONG });
  crate(roof, [0.12, 0.05, depth], MATERIALS.ridge, [0, height + 0.02, 0]);
  plinth(shape, width, depth, base);
  front(shape, half);
  return shape;
}

function sideWalls(coat: ShapeBuilder, half: number, long: number, eaves: number, height: number): void {
  const gable: readonly Point[] = [[half, 0], [half, eaves], [0, height - 0.02], [-half, eaves], [-half, 0]];
  for (const wall of [gable.slice(0, 2), gable.slice(3)]) coat.add(strip(wall, -long, long), SHADE, { ...COAT, ...ALONG });
  coat.add(side(gable, -long), SHADE, { ...COAT, ...ALONG });
}

export function yardHouse({ width, depth }: Size, furnish: (shape: PaintedShape, wall: number) => void): PaintedShape {
  const shape = new PaintedShape();
  crate(shape.coat, [width, YARD_WALL, depth], SHADE, [0, YARD_WALL / 2, 0], COAT.glow);
  crate(shape.roof, [width + EAVES * 2, 0.09, depth], SHADE, [0, YARD_WALL + 0.04, 0]);
  plinth(shape, width, depth);
  furnish(shape, YARD_WALL);
  return shape;
}

export function blockHouse({ width, depth, height }: Size, { front: eaves, crest }: Slope, front: Front, base?: number): PaintedShape {
  const shape = new PaintedShape();
  const { fixed, coat, roof } = shape;
  const [half, ridge] = [depth / 2, height - 0.17];
  coat.add(strip([[half, 0], [half, eaves]], -width / 2, width / 2), SHADE, COAT);
  roof.add(strip([[half + 0.2, eaves - 0.12], [half + 0.2, eaves - 0.02], [crest, ridge + 0.08]], -width / 2, width / 2), SHADE);
  roof.add(strip([[crest, ridge + 0.08], [-half - 0.1, BACK]], -width / 2, width / 2), BACK_SLOPE);
  crate(roof, [width - 0.2, 0.1, 0.16], MATERIALS.ridge, [0, ridge + 0.1, crest]);
  parapets(shape, [[half + 0.02, eaves - 0.02], [half + 0.02, eaves + 0.06], [crest, height], [-half, BACK + 0.08]], width, depth);
  plinth(shape, width, depth, base);
  for (const at of [-1, 1]) fixed.panel(0.15, eaves - 0.1, MATERIALS.stone, { at: [at * (width / 2 - 0.09), (eaves - 0.1) / 2, half + 0.01] });
  front(shape, half);
  return shape;
}

export function plainRow({ width, depth, height }: Size, front: Front): PaintedShape {
  const shape = new PaintedShape();
  const { coat, roof } = shape;
  const [half, eaves] = [depth / 2, height * ROW_EAVES];
  coat.add(strip([[half, PLINTH_HEIGHT], [half, eaves]], -width / 2, width / 2), SHADE, COAT);
  roof.add(strip([[half + 0.03, 0], [half + 0.03, PLINTH_HEIGHT]], -width / 2, width / 2), MATERIALS.plinth);
  roof.add(strip([[half + 0.12, eaves], [0, height], [-half - 0.12, eaves]], -width / 2, width / 2), SHADE);
  for (const at of [-1, 1]) coat.add(side([[half, 0], [half, eaves], [0, height - 0.02], [-half, eaves], [-half, 0]], (at * width) / 2), SHADE, COAT);
  front(shape, half);
  return shape;
}

export function plainSide({ width, depth, height }: Size): PaintedShape {
  const shape = new PaintedShape();
  const [half, long, eaves] = [width / 2, depth / 2, height * SIDE_EAVES];
  sideWalls(shape.coat, half, long, eaves, height);
  shape.roof.add(strip([[half + EAVES, eaves], [0, height]], -long, long), SHADE, ALONG).add(strip([[0, height], [-half - EAVES, eaves]], -long, long), BACK_SLOPE, ALONG);
  return shape;
}

export function plainBlock({ width, depth, height }: Size, { front: eaves, crest }: Slope, front: Front): PaintedShape {
  const shape = new PaintedShape();
  const { coat, parapet, roof } = shape;
  const half = depth / 2;
  coat.add(strip([[half, PLINTH_HEIGHT], [half, eaves]], -width / 2, width / 2), SHADE, COAT);
  roof.add(strip([[half + 0.04, 0], [half + 0.04, PLINTH_HEIGHT]], -width / 2, width / 2), MATERIALS.plinth);
  roof.add(strip([[half + 0.2, eaves], [crest, height - 0.1], [-half, BACK]], -width / 2, width / 2), SHADE);
  for (const at of [-1, 1]) parapet.add(side([[half, 0], [half, eaves], [crest, height], [-half, BACK], [-half, 0]], (at * width) / 2), SHADE, COAT);
  front(shape, half);
  return shape;
}

export const gableEndOf = (trim: number): HouseModel =>
  houseModel(SIZES.side, (size) =>
    sideHouse(size, ({ fixed }, half) => {
      for (const x of [-half, half]) {
        sideOpening(fixed, { x, y: 0.43, width: 0.36, height: 0.62, z: -0.36 }, MATERIALS.door);
        sideOpening(fixed, { x, y: 0.6, width: 0.5, height: 0.5, z: 0.32 });
      }
    }, trim),
  );

export const litCorner = (trim: number): HouseModel =>
  houseModel(SIZES.corner, (size) => cornerHouse(size, ({ fixed }, z) => opening(fixed, { x: 0, y: size.height * 0.5, width: 0.36, height: 0.5, z }, MATERIALS.lamp, trim), trim));

interface SolidPieces {
  run(size: Size, along: 'x' | 'z'): PaintedShape;
  farRun(size: Size): PaintedShape;
  blocks: readonly ((size: Size) => PaintedShape)[];
  farBlock(size: Size): PaintedShape;
}

export function solid({ run, farRun, blocks, farBlock }: SolidPieces): HouseStyle {
  const row = houseModel(SIZES.wide, (size) => run(size, 'x'));
  const column = houseModel(SIZES.side, (size) => run(size, 'z'));
  const plain = houseModel(SIZES.narrow, farRun);
  const [first, ...others] = blocks.map((block) => houseModel(SIZES.manor, block, BLOCK));
  const block = { ...first, others };
  return { corner: row, narrow: row, wide: row, side: column, yard: column, deep: block, manor: block, plain, plainSide: plain, plainBlock: houseModel(SIZES.deep, farBlock, BLOCK) };
}
