import { PaintedShape } from '../../../core/PaintedShape';
import { balcony, COAT, opening, plinth, SHADE, sideOpening } from '../../../kit/facade';
import { BLOCK, cornerHouse, houseModel, plainBlock, plainRow, plainSide, sideHouse, SIZES, yardHouse } from '../../../kit/houses';
import { CLOTHES, MATERIALS } from '../../../kit/materials';
import { crate, type Point, side, strip } from '../../../kit/solids';
import type { HouseModel, HouseStyle } from '../../../maze/TownView';
import { TONES } from '../tones';

type Size = HouseModel['size'];
type Door = readonly [share: number, lift: number, tint: number];

const { cord, door, glass, ironwork, lime, pole, shutter } = MATERIALS;
const WARM = 0xf3d9a4;
const COOL = 0xb4d2dc;
const GREY = 0xd9d6d0;
const OLD_TILES = 0xc9b6a8;
const EAVES = 0.3;
const SLOPE = { front: 2.8, crest: 0.8 };
const LOW_HOLES = [[-0.22, 0.4, 0.6], [0.22, 0.46, 0.32], [-0.22, 0.86, 0.26]] as const;
const TALL_HOLES = [[0, 0.5, 0.78], [0, 1.34, 0.48], [0, 2.06, 0.48]] as const;

function hangingLine({ fixed }: PaintedShape, from: number, to: number, y: number, z: number, count: number): void {
  const wide = (to - from) / count;
  crate(fixed, [to - from, 0.025, 0.025], cord, [(from + to) / 2, y, z]);
  for (let index = 0; index < count; index++) fixed.panel(wide * 0.8, 0.3, CLOTHES[index % 4], { at: [from + wide * (index + 0.5), y - 0.15, z + 0.02], turn: [-0.12, 0, 0] });
}

const terrace = (...doors: readonly Door[]) => (size: Size): PaintedShape => {
  const shape = new PaintedShape();
  const { coat, fixed, roof } = shape;
  const { width, depth, height } = size;
  const half = depth / 2;
  const isTall = depth > 1;
  let from = -width / 2;
  plinth(shape, width, depth);
  doors.forEach(([share, lift, tint], index) => {
    const to = from + share * width;
    const middle = (from + to) / 2;
    const top = (height - 0.05) * lift;
    const eaves = isTall ? SLOPE.front * lift : top * 0.77;
    const [crest, back] = isTall ? [SLOPE.crest, BLOCK.back] : [0, eaves];
    const wall: readonly Point[] = [[half, 0], [half, eaves], [crest, top], [-half, back - 0.03], [-half, 0]];
    const onRoof = (along: number): Point => [half + EAVES + (crest - half - EAVES) * along, eaves - 0.06 + (top - eaves + 0.06) * along + 0.02];
    coat.add(strip(wall.slice(0, 2), from, to), tint, COAT);
    for (const facing of [-1, 1]) coat.add(side(wall, facing), tint, { ...COAT, at: [(facing < 0 ? from : to) - facing, 0, 0] });
    roof.add(strip([[half + EAVES, eaves - 0.16], [half + EAVES, eaves - 0.06], [crest, top], [-half - 0.1, back]], from, to), index % 2 ? OLD_TILES : SHADE);
    (isTall ? TALL_HOLES : LOW_HOLES).forEach(([across, y, tall], hole) => opening(fixed, { x: middle + across * share * width, y: y * lift, width: isTall ? 0.44 : 0.34, height: tall, z: half }, hole ? glass : index % 2 ? shutter : door));
    fixed.panel(0.24, 0.3, TONES.cement, { at: [to - 0.2, eaves * 0.66, half + 0.01] });
    if (lift < 0.9) {
      crate(fixed, [0.26, 0.5, 0.24], lime, [middle, height - 0.3, isTall ? 0.1 : -0.06]);
      crate(fixed, [0.34, 0.06, 0.32], TONES.slate, [middle, height - 0.05, isTall ? 0.1 : -0.06]);
    } else fixed.add(strip([onRoof(0.2), onRoof(0.62)], middle - 0.28, middle + 0.2), TONES.newTile);
    from = to;
  });
  if (isTall) balcony(fixed, { x: (doors[0][0] - 1) * width * 0.5, y: 1.04, width: doors[0][0] * width * 0.74, z: half, out: 0.2 }, ironwork);
  hangingLine(shape, -width * 0.3, width * 0.3, isTall ? 1.78 : 0.92, half + 0.27, 4);
  return shape;
};

const alley = (size: Size): PaintedShape =>
  sideHouse(size, ({ fixed }, half) => {
    for (const x of [-half, half]) {
      sideOpening(fixed, { x, y: 0.4, width: 0.34, height: 0.6, z: -0.4 }, shutter);
      sideOpening(fixed, { x, y: 0.56, width: 0.32, height: 0.36, z: 0.3 });
    }
  });

const roofLine = (size: Size): PaintedShape =>
  yardHouse(size, ({ fixed }, wall) => {
    const { height, depth } = size;
    for (const z of [-0.44, 0.44]) crate(fixed, [0.07, height - wall, 0.07], pole, [0, (height + wall) / 2, z * depth]);
    for (const index of [0, 1, 2]) for (const lean of [-1, 1]) fixed.panel(0.34, 0.34, index % 2 ? TONES.sky : lime, { at: [lean * 0.1, height - 0.17, (index - 1) * 0.4], turn: [-Math.PI / 2 + lean * 0.35, 0, Math.PI / 2] });
    crate(fixed, [0.03, 0.03, depth * 0.9], cord, [0, height - 0.02, 0]);
  });

const row: HouseModel = { ...houseModel(SIZES.wide, terrace([0.56, 1, SHADE], [0.44, 0.87, COOL])), others: [houseModel(SIZES.wide, terrace([0.42, 0.87, WARM], [0.58, 1, SHADE]))] };
const block: HouseModel = { ...houseModel(SIZES.manor, terrace([0.38, 1, SHADE], [0.27, 0.86, WARM], [0.35, 0.95, GREY]), BLOCK), others: [houseModel(SIZES.manor, terrace([0.3, 0.95, COOL], [0.38, 0.86, SHADE], [0.32, 1, WARM]), BLOCK)] };

export const carreixos: HouseStyle = {
  corner: houseModel(SIZES.corner, (size) => cornerHouse(size, ({ fixed }, z) => opening(fixed, { x: 0.06, y: 0.76, width: 0.3, height: 0.42, z }))),
  narrow: row,
  wide: row,
  side: houseModel(SIZES.side, alley),
  yard: houseModel(SIZES.yard, roofLine),
  deep: block,
  manor: block,
  plain: houseModel(SIZES.narrow, (size) => plainRow(size, () => {})),
  plainSide: houseModel(SIZES.side, plainSide),
  plainBlock: houseModel(SIZES.deep, (size) => plainBlock(size, SLOPE, ({ fixed }, half) => void fixed.panel(1.2, 1.5, glass, { at: [0, 1.5, half + 0.02] })), BLOCK),
};
