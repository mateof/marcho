import { PaintedShape } from '../../core/PaintedShape';
import { COAT, SHADE } from '../../kit/facade';
import { MATERIALS } from '../../kit/materials';
import { crate, type Point, side, strip } from '../../kit/solids';
import { GRANITE_SHADE, railing } from '../../kit/walls';
import type { HouseModel } from '../../maze/TownView';

type Size = HouseModel['size'];
type Furnish = (shape: PaintedShape, width: number, height: number) => void;

const DECK = 2.3;
const STEP = 1.3;
const DECK_BACK = -0.2;
const RAIL = 0.45;

const outlineOf = (half: number): readonly Point[] => [[half, 0], [half, DECK], [DECK_BACK, DECK], [DECK_BACK, STEP], [-half, STEP], [-half, 0]];

function lampPost({ fixed }: PaintedShape, x: number, z: number, height: number): void {
  fixed.rod([x, DECK, z], [x, height - 0.22, z], 0.045, 4, MATERIALS.ironwork);
  fixed.rod([x, height - 0.22, z], [x + 0.3, height - 0.08, z], 0.04, 4, MATERIALS.ironwork);
  fixed.ball(0.15, MATERIALS.lamp, { at: [x + 0.36, height - 0.16, z], glow: 0.4 }, 5, 3);
}

const bench: Furnish = ({ fixed }, width) => {
  crate(fixed, [width * 0.5, 0.1, 0.36], MATERIALS.bench, [0, DECK + 0.3, 0.6]);
  fixed.panel(width * 0.44, 0.26, MATERIALS.ironwork, { at: [0, DECK + 0.13, 0.7] });
};

const planters: Furnish = ({ fixed }, width) => {
  for (const x of [-0.28, 0.28]) {
    crate(fixed, [width * 0.26, 0.3, 0.5], MATERIALS.clay, [x * width, DECK + 0.15, 0.5]);
    fixed.dome(0.3, MATERIALS.leaf, { at: [x * width, DECK + 0.28, 0.5], scale: [1.4, 0.9, 0.8] }, 5, 2);
  }
};

const parasol: Furnish = ({ fixed }, width) => {
  fixed.rod([-width * 0.12, DECK, 0.5], [-width * 0.12, DECK + 0.95, 0.5], 0.04, 3, MATERIALS.lime);
  fixed.cone(0.95, 0.4, 8, MATERIALS.gorse, { at: [-width * 0.12, DECK + 1, 0.5] });
};

const lamp: Furnish = (shape, width, height) => lampPost(shape, width * 0.1, 0.5, height);

const terrace = (furnish: Furnish) => (size: Size): PaintedShape => {
  const shape = new PaintedShape();
  const { coat, fixed } = shape;
  const { width, depth, height } = size;
  const half = depth / 2;
  const outline = outlineOf(half);
  coat.add(strip(outline.slice(0, 2), -width / 2, width / 2), GRANITE_SHADE, COAT);
  coat.add(strip(outline.slice(1, 5), -width / 2, width / 2), SHADE, COAT);
  for (const at of [-1, 1]) {
    coat.add(side([[half, 0], [half, DECK], [DECK_BACK, DECK], [DECK_BACK, 0]], (at * width) / 2), GRANITE_SHADE, COAT);
    coat.add(side([[DECK_BACK, 0], [DECK_BACK, STEP], [-half, STEP], [-half, 0]], (at * width) / 2), GRANITE_SHADE, COAT);
  }
  crate(coat, [width + 0.06, 0.14, 0.22], SHADE, [0, DECK - 0.07, half - 0.06], COAT.glow);
  for (const y of [0.62, 1.24, 1.82]) fixed.panel(width, 0.035, MATERIALS.plinth, { at: [0, y, half + 0.01] });
  railing(shape, 'x', width, DECK, DECK + RAIL, [0, half - 0.1]);
  furnish(shape, width, height);
  return shape;
};

export const terraces = [bench, lamp, planters, parasol].map(terrace);

export function distantTerrace({ width, depth }: Size): PaintedShape {
  const shape = new PaintedShape();
  const half = depth / 2;
  const outline = outlineOf(half);
  shape.coat.add(strip(outline.slice(0, 5), -width / 2, width / 2), 0xe4e4e8, COAT);
  for (const at of [-1, 1]) shape.coat.add(side([[half, 0], [half, DECK], [DECK_BACK, DECK], [DECK_BACK, STEP], [-half, STEP], [-half, 0]], (at * width) / 2), GRANITE_SHADE, COAT);
  crate(shape.roof, [width, 0.1, 0.1], SHADE, [0, DECK + RAIL, half - 0.1]);
  for (const x of [-0.33, 0, 0.33]) shape.roof.panel(0.1, RAIL, SHADE, { at: [x * width, DECK + RAIL / 2, half - 0.1] });
  return shape;
}
