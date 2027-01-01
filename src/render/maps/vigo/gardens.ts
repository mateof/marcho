import { PaintedShape } from '../../core/PaintedShape';
import { COAT } from '../../kit/facade';
import { BLOCK } from '../../kit/houses';
import { MATERIALS } from '../../kit/materials';
import { crate, type Point, side, strip } from '../../kit/solids';
import { foliage } from '../../kit/walls';
import type { HouseModel } from '../../maze/TownView';
import { TONES } from './tones';

type Size = HouseModel['size'];

const RAMPART = 2.5;
const LAWN = 0xdfeccc;

export function bastion(size: Size): PaintedShape {
  const shape = new PaintedShape();
  const { coat, roof, fixed } = shape;
  const { width, depth } = size;
  const half = depth / 2;
  const wall: readonly Point[] = [[half, 0], [half - 0.3, RAMPART], [half - 0.62, RAMPART]];
  coat.add(strip(wall, -width / 2, width / 2), 0xffffff, COAT);
  const outline: readonly Point[] = [[half, 0], [half - 0.3, RAMPART], [-half, BLOCK.back], [-half, 0]];
  for (const at of [-1, 1]) coat.add(side(outline, (at * width) / 2), 0xc8c8cc, COAT);
  for (let row = 0; row < 4; row++) {
    for (let stone = 0; stone < 3; stone++) coat.panel(width * 0.27, 0.42, [0xdadade, 0xb8b8be, 0xececee][(stone + row) % 3], { at: [((stone + 0.5) / 3 - 0.5) * width * 0.94 + (row % 2 ? 0.1 : -0.1), 0.34 + row * 0.56, half - 0.02 - row * 0.067], turn: [-0.12, 0, 0], glow: COAT.glow });
  }
  roof.add(strip([[half - 0.62, RAMPART - 0.16], [0, RAMPART + 0.3], [-half, BLOCK.back]], -width / 2, width / 2), LAWN);
  for (let tooth = 0; tooth < 4; tooth++) crate(coat, [width * 0.15, 0.3, 0.34], 0xffffff, [((tooth + 0.5) / 4 - 0.5) * width * 0.96, RAMPART + 0.14, half - 0.46], COAT.glow);
  const x = width / 2 - 0.5;
  coat.cylinder(0.36, 0.42, 1, 6, 0xffffff, { at: [x, RAMPART + 0.2, half - 0.5], glow: COAT.glow });
  fixed.cone(0.5, 0.5, 6, TONES.tile, { at: [x, RAMPART + 0.9, half - 0.5] });
  fixed.panel(0.16, 0.36, MATERIALS.door, { at: [x, RAMPART + 0.34, half - 0.08] });
  return shape;
}

const TERRACES = [
  { front: 1.9, back: 0.95, top: 1.25 },
  { front: 0.95, back: -0.3, top: 2.2 },
  { front: -0.3, back: -1.9, top: BLOCK.back },
] as const;

type Topiary = (shape: PaintedShape, x: number, y: number, z: number) => void;

const ball: Topiary = ({ roof }, x, y, z) => {
  roof.ball(0.46, 0xffffff, { at: [x, y + 0.34, z] }, 5, 3);
};

const spire: Topiary = ({ roof }, x, y, z) => {
  for (const [radius, tall, up] of [[0.5, 0.7, 0.35], [0.34, 0.6, 0.85]] as const) roof.cone(radius, tall, 6, 0xffffff, { at: [x, y + up, z] });
};

const garden = (topiary: Topiary, spots: readonly number[]) => (size: Size): PaintedShape => {
  const shape = new PaintedShape();
  const { width } = size;
  TERRACES.forEach(({ front, back, top }, terrace) => {
    const [deep, z] = [front - back, (front + back) / 2];
    if (terrace === 0) {
      crate(shape.coat, [width, 0.55, deep], 0xdadade, [0, 0.275, z], COAT.glow);
      foliage(shape, [width, top - 0.55, deep], [0, 0.55 + (top - 0.55) / 2, z]);
    } else if (terrace === 1) {
      foliage(shape, [width, top - 0.9, deep], [0, 0.9 + (top - 0.9) / 2, z]);
    } else crate(shape.roof, [width, top, deep], 0xc9d6c4, [0, top / 2, z]);
  });
  for (const x of spots) topiary(shape, x * width, TERRACES[1].top, 0.32);
  return shape;
};

export const gardens = [garden(ball, [-0.28, 0.28]), garden(spire, [0])];

export function distantGarden(size: Size): PaintedShape {
  const shape = new PaintedShape();
  const { width } = size;
  for (const { front, back, top } of TERRACES) crate(shape.roof, [width, top, front - back], front > 1 ? 0xffffff : 0xd6e0d0, [0, top / 2, (front + back) / 2]);
  return shape;
}
