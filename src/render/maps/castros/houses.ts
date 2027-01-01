import type { Triple } from '../../core/ShapeBuilder';
import { PaintedShape } from '../../core/PaintedShape';
import { COAT, SHADE } from '../../kit/facade';
import { BLOCK, houseModel, SIZES } from '../../kit/houses';
import { MATERIALS } from '../../kit/materials';
import { crate, side, strip } from '../../kit/solids';
import { distantDryWall, dryWall } from '../../kit/walls';
import type { HouseModel, HouseStyle } from '../../maze/TownView';
import { boulder, COURSES, engravedSlab, hut, loft, type Plan, ruin } from './stonework';
import { TONES } from './tones';

type Size = HouseModel['size'];
type Axis = 'x' | 'z';
type Ground = typeof GRASS;
type Wall = (size: Size, along: Axis) => PaintedShape;
type Piece = (shape: PaintedShape, place: (spot: Triple) => Triple, run: number, width: number, index: number) => void;

const YARD = 1.1;
const GRASS = { yard: 0x9dba66, inside: 0x86a04e };
const EARTH = { yard: 0xc2a274, inside: TONES.bareEarth };

const blockOf = (size: Size, draw: (shape: PaintedShape) => void, yard = YARD): HouseModel =>
  houseModel(size, ({ width, depth }) => {
    const shape = new PaintedShape();
    crate(shape.coat, [width, yard, depth], 0xb4b4bc, [0, yard / 2, 0], COAT.glow);
    draw(shape);
    return shape;
  }, BLOCK);

const terrace = (size: Size, ground: Ground, draw: (shape: PaintedShape) => void): HouseModel =>
  blockOf(size, (shape) => {
    const { coat, fixed, roof } = shape;
    const columns = Math.round(size.width / 1.2);
    const wide = size.width / columns;
    for (let stone = 0; stone < columns * 3; stone++) coat.panel(wide - 0.08, 0.3, COURSES[(stone * 2) % 3], { at: [((stone % columns) + 0.5) * wide - size.width / 2, (Math.floor(stone / columns) + 0.5) * 0.36, 1.912], ...COAT });
    fixed.panel(size.width, size.depth, ground.yard, { at: [0, YARD + 0.01, 0], turn: [-Math.PI / 2, 0, 0] });
    crate(roof, [size.width + 0.04, 0.12, 0.3], SHADE, [0, YARD + 0.05, 1.79]);
    draw(shape);
  });

const hutOn = (size: Size, ground: Ground, plan: Plan, eaves: number, top: number): HouseModel => terrace(size, ground, (shape) => hut(shape, [0, YARD, -0.1], plan, eaves, top, 12, COURSES, SHADE));
const ruinOn = (size: Size, ground: Ground, plan: Plan, height: number, hasHearth = true): HouseModel => terrace(size, ground, (shape) => ruin(shape, [0, YARD, -0.15], plan, height, 12, COURSES, COURSES, ground.inside, hasHearth));

const roundHut = (ground: Ground): HouseModel => hutOn(SIZES.manor, ground, [1.5, 1.5], 1, 2.2);
const ovalHut = hutOn(SIZES.manor, EARTH, [1.56, 1.2], 0.95, 1.95);
const longHut = (ground: Ground): HouseModel => hutOn(SIZES.deep, ground, [0.78, 1.35], 0.95, 1.65);
const roundRuin = (ground: Ground): HouseModel => ruinOn(SIZES.manor, ground, [1.5, 1.5], 0.85);
const ovalRuin = ruinOn(SIZES.manor, EARTH, [1.6, 1.15], 0.7, false);
const longRuin = (ground: Ground): HouseModel => ruinOn(SIZES.deep, ground, [0.8, 1.5], 0.75, false);
const shortRuin = ruinOn(SIZES.deep, EARTH, [0.8, 1.05], 0.9);

const rocks = blockOf(SIZES.manor, ({ roof }) => {
  for (const [x, z, radius, tall] of [[-0.85, 0.75, 1.05, 1.1], [0.85, 0.7, 1, 0.9], [0.1, -0.55, 1.35, 1.65]]) boulder(roof, [x, 0.5 + tall * 0.7, z], [radius, tall, radius], COURSES[x > 0.5 ? 0 : 2], x * 3);
}, 0.7);
const engravedRock = blockOf(SIZES.manor, (shape) => {
  boulder(shape.roof, [0, 1.5, -0.7], [1.7, 1.5, 1.1], COURSES[2], 0.5);
  engravedSlab(shape, [0, 1.65, 0.25], 2.7, SHADE, [[-0.19, 0.11, 0.24], [0.26, -0.11, 0.17]]);
}, 0.7);

const farHut = (yard: number): HouseModel => blockOf(SIZES.manor, ({ coat, fixed, roof }) => {
  fixed.panel(3.6, 3.8, yard, { at: [0, YARD + 0.01, 0], turn: [-Math.PI / 2, 0, 0] });
  loft(coat, [0, YARD, 0], 7, [1.45, 1.5, 0], [1.45, 1.5, 0.95], COURSES, COAT.glow, [-1, 2]);
  loft(roof, [0, YARD, 0], 7, [1.54, 1.6, 0.9], [0, 0.6, 1.55], [SHADE, COURSES[2]]);
});
const farRuin = blockOf(SIZES.manor, ({ coat, fixed, roof }) => {
  fixed.panel(3.6, 3.8, EARTH.yard, { at: [0, YARD + 0.01, 0], turn: [-Math.PI / 2, 0, 0] });
  loft(coat, [0, YARD, 0], 6, [1.6, 1.6, 0], [1.6, 1.6, 0.75, 0.55], COURSES, COAT.glow, [-1, 2]);
  loft(roof, [0, YARD, 0], 6, [1.6, 1.6, 0.75, 0.55], [1.15, 1.15, 0.75, 0.55], [SHADE]);
});

const wallOf = (base: number, gap: number, piece: Piece): Wall => ({ width, depth }, along) => {
  const shape = new PaintedShape();
  const length = along === 'x' ? width : depth;
  const count = Math.round(length / gap);
  crate(shape.coat, [width, base, depth], 0xc8c8ce, [0, base / 2, 0], COAT.glow);
  for (let index = 0; index < count; index++) piece(shape, ([run, up, across]) => (along === 'x' ? [run, up, across] : [across, up, run]), ((index + 0.5) / count - 0.5) * length, length / count, index);
  return shape;
};

const slabWall = wallOf(1.02, 0.5, ({ roof }, place, run, width, index) => {
  const tall = [0.26, 0.36, 0.3, 0.2][index % 4];
  crate(roof, place([width, tall, 0.64 + (index % 2) * 0.08]), COURSES[index % 3], place([run, 1 + tall / 2, 0]));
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

const stub = houseModel(SIZES.corner, () => {
  const shape = new PaintedShape();
  loft(shape.coat, [0, 0, 0], 8, [0.56, 0.54, 0], [0.5, 0.48, 1.16, 1.06, 1.12], COURSES, COAT.glow);
  loft(shape.roof, [0, 0, 0], 8, [0.58, 0.56, 1.1, 1, 1.06], [0.52, 0.5, 1.3, 1.2, 1.26], [SHADE]);
  loft(shape.roof, [0, 0, 0], 8, [0.52, 0.5, 1.3, 1.2, 1.26], [0, 0, 1.24], [COURSES[2]]);
  return shape;
});
const plain = houseModel(SIZES.narrow, distantDryWall);

const choiceOf = ([first, ...others]: readonly HouseModel[]): HouseModel => ({ ...first, others });

function styleOf(wall: Wall, manors: readonly HouseModel[], deeps: readonly HouseModel[], plainBlock: HouseModel): HouseStyle {
  const model = (size: Size, along: Axis): HouseModel => houseModel(size, () => wall(size, along));
  const [row, column, corner] = [model(SIZES.wide, 'x'), model(SIZES.side, 'z'), model(SIZES.corner, 'x')];
  return { corner: choiceOf([corner, stub]), narrow: row, wide: row, side: column, yard: column, deep: choiceOf(deeps), manor: choiceOf(manors), plain, plainSide: plain, plainBlock };
}

export const styles = [
  styleOf(dryWall, [roundHut(GRASS), roundRuin(GRASS)], [longHut(GRASS), longRuin(GRASS)], farHut(GRASS.yard)),
  styleOf(slabWall, [roundRuin(EARTH), ovalRuin], [longRuin(EARTH), shortRuin], farRuin),
  styleOf(thatchedWall, [roundHut(EARTH), ovalHut], [longHut(EARTH)], farHut(EARTH.yard)),
  styleOf(rockWall, [rocks, engravedRock], [rocks, engravedRock], farHut(TONES.wetRock)),
] as const;
