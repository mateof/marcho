import { PaintedShape } from '../../core/PaintedShape';
import { arcade } from '../../kit/arcade';
import { COAT, gallery, type Hole, opening, shutters } from '../../kit/facade';
import { BLOCK, blockHouse, gableEndOf, houseModel, litCorner, plainBlock, plainRow, plainSide, rowHouse, SIZES, solid, spread } from '../../kit/houses';
import { MATERIALS } from '../../kit/materials';
import { crate, strip } from '../../kit/solids';
import { distantHedge, hedge } from '../../kit/walls';
import type { HouseModel, HouseStyle } from '../../maze/TownView';
import { groveAfar, groves } from './groves';
import { HARVEST, TONES } from './tones';

type Size = HouseModel['size'];

const SLOPE = { front: 2.85, crest: 0.75 };
const PORCH = { stone: TONES.trim, back: TONES.shade, step: TONES.paleGranite };

const porchRow = (size: Size): PaintedShape =>
  rowHouse(size, ({ fixed }, z) => {
    const { width } = size;
    arcade(fixed, { z, width: width * 0.97, height: 0.58, out: 0.12, pillar: 0.08, bays: Math.round(width / 0.46), head: 'lintel' }, PORCH);
    spread(2, width * 0.94).forEach((x, index) => {
      const hole: Hole = { x, y: 0.84, width: 0.34, height: 0.34, z };
      opening(fixed, hole, index ? TONES.glass : TONES.lamp);
      shutters(fixed, hole, MATERIALS.lime);
    });
  }, TONES.granite);

const porchBlock = (bays: number, hasGallery: boolean) => (size: Size): PaintedShape =>
  blockHouse(size, SLOPE, (shape, z) => {
    const { width } = size;
    const { fixed } = shape;
    arcade(fixed, { z, width: width * 0.96, height: 1.16, out: 0.26, pillar: 0.16, bays, head: 'lintel' }, PORCH);
    if (hasGallery) gallery(shape, { x: 0, y: 2.06, width: width * 0.84, height: 1.3, z, out: 0.2, panes: bays, rows: 2, pane: { width: (width * 0.7) / bays, height: 0.48 } });
    else for (const x of spread(bays - 1, width * 0.94)) {
      opening(fixed, { x, y: 1.72, width: 0.44, height: 0.72, z }, TONES.lamp);
      opening(fixed, { x, y: 2.5, width: 0.44, height: 0.42, z });
    }
  }, TONES.granite);

const afar = houseModel(SIZES.narrow, (size) => plainRow(size, ({ fixed }, z) => void fixed.panel(size.width * 0.84, 0.5, TONES.shade, { at: [0, 0.4, z + 0.02] })));

const blockAfar = (size: Size): PaintedShape => plainBlock(size, SLOPE, ({ fixed }, z) => void fixed.panel(size.width * 0.8, 1.1, TONES.shade, { at: [0, 0.75, z + 0.02] }));

const grille = ({ fixed }: PaintedShape, { x, y, width, height, z }: Hole): void => {
  opening(fixed, { x, y, width, height, z }, TONES.shade, TONES.gold);
  for (const bar of [-0.25, 0, 0.25]) fixed.panel(0.035, height - 0.1, TONES.paleGranite, { at: [x + bar * width, y, z + 0.04] });
};

const barredRow = (size: Size): PaintedShape =>
  rowHouse(size, (shape, z) => {
    const { width } = size;
    for (const x of spread(Math.round(width / 0.7), width * 0.96)) grille(shape, { x, y: 0.62, width: 0.42, height: 0.56, z });
    crate(shape.fixed, [width, 0.09, 0.12], TONES.gold, [0, 0.98, z + 0.05]);
  }, TONES.sandstone);

const baroque = (bays: number) => (size: Size): PaintedShape =>
  blockHouse(size, SLOPE, (shape, z) => {
    const { width } = size;
    const { fixed } = shape;
    for (const x of spread(bays + 1, width * (1 + 1 / bays) * 0.92)) crate(fixed, [0.2, 2.62, 0.14], TONES.gold, [x, 1.4, z + 0.05]);
    crate(fixed, [width, 0.14, 0.26], TONES.gold, [0, 2.7, z + 0.1]);
    spread(bays, width * 0.92).forEach((x, bay) => {
      if (bay === (bays - 1) / 2) {
        opening(fixed, { x, y: 0.78, width: 0.7, height: 1.3, z }, MATERIALS.door, TONES.gold);
        fixed.cylinder(0.34, 0.34, 0.1, 6, TONES.gold, { at: [x, 2.06, z + 0.03], turn: [Math.PI / 2, 0, 0] });
        fixed.panel(0.34, 0.34, TONES.lamp, { at: [x, 2.06, z + 0.09], turn: [0, 0, Math.PI / 4], glow: 0.3 });
        return;
      }
      grille(shape, { x, y: 0.9, width: 0.56, height: 0.9, z });
      for (const tilt of [0, Math.PI / 4]) fixed.panel(0.38, 0.38, TONES.gold, { at: [x, 2.06, z + 0.03 + tilt * 0.02], turn: [0, 0, tilt] });
    });
  }, TONES.sandstone);

const DECK = 1.1;
const FLAT = 0.6;

function sleepingCat(shape: PaintedShape['fixed'], x: number, y: number, z: number): void {
  shape.ball(0.34, TONES.cat, { at: [x, y + 0.16, z], scale: [1.2, 0.6, 0.9] }, 6, 3);
  shape.ball(0.19, TONES.cat, { at: [x + 0.32, y + 0.2, z + 0.16] }, 5, 3);
  for (const side of [-0.1, 0.1]) shape.cone(0.07, 0.15, 3, TONES.cat, { at: [x + 0.32 + side, y + 0.4, z + 0.16] });
  shape.rod([x - 0.36, y + 0.08, z + 0.1], [x + 0.1, y + 0.07, z + 0.36], 0.055, 3, MATERIALS.lime);
}

const backstage = ({ width, depth }: Size): PaintedShape => {
  const shape = new PaintedShape();
  const { fixed, coat, roof } = shape;
  const half = depth / 2;
  crate(coat, [width, DECK, half - FLAT], 0xffffff, [0, DECK / 2, (half + FLAT) / 2], COAT.glow);
  spread(5, width * 0.96).forEach((x, board) => {
    const tall = [2.5, 2.95, 3.4, 2.95, 2.5][board];
    crate(fixed, [width * 0.188, tall, 0.12], board % 2 ? 0xc99a62 : 0xb98750, [x, tall / 2, FLAT]);
  });
  for (const y of [1.5, 2.3]) fixed.panel(width * 0.96, 0.13, MATERIALS.darkWood, { at: [0, y, FLAT + 0.08] });
  for (const x of [-0.36, 0.36]) fixed.rod([x * width, 2.5, FLAT + 0.1], [x * width, DECK, half - 0.2], 0.07, 3, MATERIALS.darkWood);
  sleepingCat(fixed, 0, DECK, 1.3);
  roof.add(strip([[FLAT, 2.3], [-half, BLOCK.back], [-half, 0]], -width / 2, width / 2), 0xffffff);
  return shape;
};

const stall = (size: Size, along: 'x' | 'z'): PaintedShape => {
  const shape = new PaintedShape();
  const { fixed, coat, roof } = shape;
  const { width, depth, height } = size;
  const [length, across] = along === 'x' ? [width, depth] : [depth, width];
  const stripes = Math.round(length / 0.34);
  const laid = (run: number, up: number, aside: number): readonly [number, number, number] => (along === 'x' ? [run, up, aside] : [aside, up, run]);
  crate(coat, [width, 0.56, depth], 0xffffff, [0, 0.28, 0], COAT.glow);
  spread(Math.round(length / 0.44), length).forEach((run, box) => {
    crate(fixed, laid(0.38, 0.14, across * 0.84), MATERIALS.bench, laid(run, 0.62, 0));
    fixed.panel(along === 'x' ? 0.3 : across * 0.7, along === 'x' ? across * 0.7 : 0.3, HARVEST[box % HARVEST.length], { at: laid(run, 0.72, 0), turn: [-Math.PI / 2, 0, 0] });
  });
  for (const end of [-1, 1]) crate(fixed, laid(0.07, 0.7, 0.07), MATERIALS.pole, laid(end * (length / 2 - 0.06), 0.9, 0));
  const reach = across / 2 + 0.17;
  const tent = [[reach, height - 0.26], [reach, height - 0.16], [0, height], [-reach, height - 0.16]] as const;
  spread(stripes, length).forEach((run, stripe) => {
    const isPale = stripe % 3 === 1;
    const [from, to] = [run - length / stripes / 2, run + length / stripes / 2];
    (isPale ? fixed : roof).add(strip(tent, from, to), isPale ? TONES.trim : 0xffffff, { turn: [0, along === 'x' ? 0 : Math.PI / 2, 0] });
  });
  return shape;
};

const distantStall = ({ width, depth, height }: Size): PaintedShape => {
  const shape = new PaintedShape();
  crate(shape.coat, [width, 0.7, depth], 0xffffff, [0, 0.35, 0], COAT.glow);
  crate(shape.roof, [width, 0.2, depth + 0.2], 0xffffff, [0, height - 0.1, 0]);
  return shape;
};

const marketHall = (bays: number) => (size: Size): PaintedShape =>
  blockHouse(size, SLOPE, ({ fixed }, z) => {
    const { width } = size;
    arcade(fixed, { z, width: width * 0.96, height: 1.72, out: 0.2, pillar: 0.3, bays }, { ...PORCH, back: bays > 2 ? TONES.shade : TONES.lamp });
    spread(3, width * 0.9).forEach((x, index) => {
      opening(fixed, { x, y: 2.3, width: 0.5, height: 0.5, z }, TONES.glass, TONES.trim);
      crate(fixed, [0.5, 0.24, 0.24], HARVEST[index], [x, 0.24, z + 0.16]);
    });
  }, TONES.granite);

const distance = { plain: afar, plainSide: houseModel(SIZES.side, plainSide), plainBlock: houseModel(SIZES.deep, blockAfar, BLOCK) };

const rows = (trim: number, row: (size: Size) => PaintedShape): Pick<HouseStyle, 'corner' | 'narrow' | 'wide' | 'side' | 'yard'> => {
  const end = gableEndOf(trim);
  return { corner: litCorner(trim), narrow: houseModel(SIZES.narrow, row), wide: houseModel(SIZES.wide, row), side: end, yard: end };
};

const block = (size: Size, first: (size: Size) => PaintedShape, other: (size: Size) => PaintedShape): HouseModel => ({ ...houseModel(size, first, BLOCK), others: [houseModel(size, other, BLOCK)] });

const porches: HouseStyle = { ...distance, ...rows(TONES.granite, porchRow), deep: block(SIZES.deep, porchBlock(3, false), porchBlock(3, true)), manor: block(SIZES.manor, porchBlock(5, true), porchBlock(4, false)) };
const square: HouseStyle = { ...distance, ...rows(TONES.sandstone, barredRow), deep: houseModel(SIZES.deep, baroque(1), BLOCK), manor: block(SIZES.manor, baroque(3), backstage) };
const market = solid({ run: stall, farRun: distantStall, blocks: [marketHall(3), marketHall(2)], farBlock: blockAfar });
const park = solid({ run: (size, along) => hedge(size, along), farRun: distantHedge, blocks: groves, farBlock: groveAfar });

export const styles = [porches, square, market, park] as const;
