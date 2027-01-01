import { PaintedShape } from '../../core/PaintedShape';
import { COAT, SHADE } from '../../kit/facade';
import { MATERIALS } from '../../kit/materials';
import { crate, type Point, side, strip } from '../../kit/solids';
import { railing } from '../../kit/walls';
import type { HouseModel } from '../../maze/TownView';

type Size = HouseModel['size'];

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

export function terrace(size: Size): PaintedShape {
  const shape = new PaintedShape();
  const { coat, fixed } = shape;
  const { width, depth, height } = size;
  const half = depth / 2;
  const outline = outlineOf(half);
  coat.add(strip(outline.slice(0, 2), -width / 2, width / 2), 0xd8d8de, COAT);
  coat.add(strip(outline.slice(1, 5), -width / 2, width / 2), SHADE, COAT);
  for (const at of [-1, 1]) {
    coat.add(side([[half, 0], [half, DECK], [DECK_BACK, DECK], [DECK_BACK, 0]], (at * width) / 2), 0xd8d8de, COAT);
    coat.add(side([[DECK_BACK, 0], [DECK_BACK, STEP], [-half, STEP], [-half, 0]], (at * width) / 2), 0xd8d8de, COAT);
  }
  crate(coat, [width + 0.06, 0.14, 0.22], SHADE, [0, DECK - 0.07, half - 0.06], COAT.glow);
  for (const y of [0.62, 1.24, 1.82]) fixed.panel(width, 0.035, MATERIALS.plinth, { at: [0, y, half + 0.01] });
  railing(shape, 'x', width, DECK, DECK + RAIL, [0, half - 0.1]);
  crate(fixed, [width * 0.4, 0.1, 0.34], MATERIALS.bench, [-width * 0.16, DECK + 0.3, 0.6]);
  fixed.panel(width * 0.34, 0.26, MATERIALS.ironwork, { at: [-width * 0.16, DECK + 0.13, 0.7] });
  lampPost(shape, width * 0.24, 0.5, height);
  return shape;
}

export function distantTerrace({ width, depth }: Size): PaintedShape {
  const shape = new PaintedShape();
  const half = depth / 2;
  const outline = outlineOf(half);
  shape.coat.add(strip(outline.slice(0, 5), -width / 2, width / 2), 0xe4e4e8, COAT);
  for (const at of [-1, 1]) shape.coat.add(side([[half, 0], [half, DECK], [DECK_BACK, DECK], [DECK_BACK, STEP], [-half, STEP], [-half, 0]], (at * width) / 2), 0xd8d8de, COAT);
  crate(shape.roof, [width, 0.1, 0.1], SHADE, [0, DECK + RAIL, half - 0.1]);
  return shape;
}
