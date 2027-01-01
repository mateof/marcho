import type { Triple } from '../../core/ShapeBuilder';
import { PaintedShape } from '../../core/PaintedShape';
import { COAT, SHADE } from '../../kit/facade';
import { BLOCK, houseModel, SIZES } from '../../kit/houses';
import { MATERIALS } from '../../kit/materials';
import { crate, side, strip } from '../../kit/solids';
import { distantDryWall, dryWall } from '../../kit/walls';
import type { HouseModel, HouseStyle } from '../../maze/TownView';
import { bastion, boulder, drum, engravedSlab, hut } from './stonework';
import { TONES } from './tones';

type Size = HouseModel['size'];
type Axis = 'x' | 'z';
type Wall = (size: Size, along: Axis) => PaintedShape;
type Piece = (shape: PaintedShape, place: (spot: Triple) => Triple, run: number, width: number, index: number) => void;

const YARD = 1.1;
const COURSES = [0xffffff, 0xd2d2d6, 0xe6e6e8] as const;

const blockOf = (draw: (shape: PaintedShape, top: number) => void, yard = YARD): HouseModel =>
  houseModel(SIZES.manor, ({ width, depth, height }) => {
    const shape = new PaintedShape();
    crate(shape.coat, [width, yard, depth], 0xb4b4bc, [0, yard / 2, 0], COAT.glow);
    draw(shape, height);
    return shape;
  }, BLOCK);

const masonry = ({ coat, roof }: PaintedShape): void => {
  for (let stone = 0; stone < 9; stone++) coat.panel(1.1, 0.3, COURSES[(stone * 2) % 3], { at: [((stone % 3) - 1) * 1.17, (Math.floor(stone / 3) + 0.5) * 0.36, 1.912], ...COAT });
  crate(roof, [3.68, 0.1, 0.34], SHADE, [0, YARD + 0.04, 1.77]);
};

const oneHut = blockOf((shape, top) => {
  masonry(shape);
  hut(shape, [0, YARD, -0.12], 1.36, 0.95, top - YARD, 10);
});
const twoHuts = blockOf((shape, top) => {
  masonry(shape);
  hut(shape, [-0.72, YARD, 0.5], 0.86, 0.75, 1.75, 7);
  hut(shape, [0.7, YARD, -0.66], 0.92, 0.9, top - YARD, 7);
});
const coveredRuin = blockOf((shape, top) => {
  masonry(shape);
  drum(shape.coat, [0, YARD, -0.1], 1.4, 1.35, 0.62, 10, SHADE, COAT.glow);
  drum(shape.fixed, [0, YARD + 0.5, -0.1], 1.35, 0, 0.04, 10, MATERIALS.straw);
  for (const x of [-1.3, 1.3]) crate(shape.fixed, [0.1, top - YARD - 0.4, 0.1], MATERIALS.pole, [x, (top + YARD - 0.4) / 2, 0.7]);
  crate(shape.fixed, [3.2, 0.08, 1.9], MATERIALS.lime, [0, top - 0.36, -0.1]);
});
const tower = blockOf((shape, top) => {
  masonry(shape);
  bastion(shape, [0, YARD, 0], 1.58, top - YARD - 0.55);
});
const rocks = blockOf(({ roof }) => {
  for (const [x, z, radius, tall] of [[-0.85, 0.75, 1.05, 1.1], [0.85, 0.7, 1, 0.9], [0.1, -0.55, 1.35, 1.65]]) boulder(roof, [x, 0.5 + tall * 0.7, z], [radius, tall, radius], COURSES[x > 0.5 ? 0 : 2], x * 3);
}, 0.7);
const engravedRock = blockOf((shape) => {
  boulder(shape.roof, [0, 1.5, -0.7], [1.7, 1.5, 1.1], COURSES[2], 0.5);
  engravedSlab(shape, [0, 1.65, 0.25], 2.7, SHADE, [[-0.19, 0.11, 0.24], [0.26, -0.11, 0.17]]);
}, 0.7);

const farHut = blockOf(({ coat, roof }, top) => {
  drum(coat, [0, YARD, 0], 1.37, 1.3, 0.6, 6);
  drum(roof, [0, YARD + 0.5, 0], 1.65, 0, top - YARD - 0.6, 7);
});
const farTower = blockOf(({ coat, fixed }, top) => {
  drum(coat, [0, YARD, 0], 1.58, 1.5, top - YARD - 0.5, 6);
  drum(fixed, [0, top - 0.5, 0], 1.5, 0, 0.05, 6, TONES.rampartWalk);
});

const wallOf = (base: number, gap: number, piece: Piece): Wall => ({ width, depth }, along) => {
  const shape = new PaintedShape();
  const length = along === 'x' ? width : depth;
  const count = Math.round(length / gap);
  crate(shape.coat, [width, base, depth], 0xc8c8ce, [0, base / 2, 0], COAT.glow);
  for (let index = 0; index < count; index++) piece(shape, ([run, up, across]) => (along === 'x' ? [run, up, across] : [across, up, run]), ((index + 0.5) / count - 0.5) * length, length / count, index);
  return shape;
};

const slabWall = wallOf(0.84, 0.38, ({ roof }, place, run, width, index) => {
  const tall = 0.9 - [0, 0.16, 0.06, 0.22][index % 4];
  crate(roof, place([width - 0.05, tall, 0.2]), COURSES[index % 3], place([run, 0.5 + tall / 2, 0]));
});
const rockWall = wallOf(0.5, 0.64, ({ roof }, place, run, width, index) => {
  const tall = 0.73 - (index % 2) * 0.13;
  boulder(roof, place([run, 0.3 + tall / 2, 0]), place([width * 0.7, tall, 0.4]), COURSES[index % 3], 0);
});
const ties = wallOf(0.95, 0.5, ({ fixed }, place, run) => crate(fixed, place([0.06, 0.1, 0.34]), MATERIALS.straw, place([run, 1.39, 0])));
const thatchedWall: Wall = (size, along) => {
  const shape = ties(size, along);
  const half = Math.max(size.width, size.depth) / 2;
  const turn: Triple = [0, along === 'x' ? 0 : Math.PI / 2, 0];
  shape.roof.add(strip([[0.44, 0.85], [0.44, 0.97], [0, 1.4], [-0.44, 0.97], [-0.44, 0.85]], -half, half), SHADE, { turn });
  for (const end of [-half, half]) shape.roof.add(side([[0.44, 0.85], [0, 1.4], [-0.44, 0.85]], end), 0xe8dcc8, { turn });
  return shape;
};

const turret = houseModel(SIZES.corner, ({ height }) => {
  const shape = new PaintedShape();
  const { coat, fixed, roof } = shape;
  drum(coat, [0, 0, 0], 0.52, 0.5, height, 9, SHADE, COAT.glow);
  drum(roof, [0, height - 0.12, 0], 0.59, 0, 0.36, 9);
  fixed.panel(0.16, 0.34, TONES.hollow, { at: [0, height * 0.62, 0.54] });
  return shape;
});
const plain = houseModel(SIZES.narrow, distantDryWall);

function styleOf(wall: Wall, block: HouseModel, other: HouseModel | null, plainBlock: HouseModel): HouseStyle {
  const model = (size: Size, along: Axis): HouseModel => houseModel(size, () => wall(size, along));
  const [row, column, corner] = [model(SIZES.wide, 'x'), model(SIZES.side, 'z'), model(SIZES.corner, 'x')];
  corner.others = [corner, turret];
  const deep = other ? { ...block, others: [other] } : block;
  return { corner, narrow: row, wide: row, side: column, yard: column, deep, manor: deep, plain, plainSide: plain, plainBlock };
}

export const styles = [styleOf(dryWall, coveredRuin, oneHut, farHut), styleOf(slabWall, tower, null, farTower), styleOf(thatchedWall, twoHuts, oneHut, farHut), styleOf(rockWall, rocks, engravedRock, farHut)] as const;
