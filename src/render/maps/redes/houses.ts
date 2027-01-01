import type { PaintedShape } from '../../core/PaintedShape';
import { balcony, flowers, gallery, type Hole, opening, shutters, sideOpening } from '../../kit/facade';
import { BLOCK, blockHouse, cornerHouse, houseModel, plainBlock, plainRow, plainSide, rowHouse, sideHouse, SIZES, yardHouse } from '../../kit/houses';
import { CLOTHES, MATERIALS } from '../../kit/materials';
import { crate } from '../../kit/solids';
import type { HouseModel, TownLook } from '../../maze/TownView';

type Size = HouseModel['size'];

const PETALS = [MATERIALS.petal, 0xff9f43] as const;
const DEEP_SLOPE = { front: 2.85, crest: 0.85 };
const MANOR_SLOPE = { front: 2.95, crest: 0.7 };

const row = (bays: number) => (size: Size): PaintedShape =>
  rowHouse(size, ({ fixed }, z) => {
    const room = size.width - 0.3;
    for (let bay = 0; bay < bays; bay++) {
      const x = ((bay + 0.5) / bays - 0.5) * room;
      const upper: Hole = { x, y: 0.88, width: 0.34, height: 0.3, z };
      if (bay === 0) opening(fixed, { x, y: 0.4, width: 0.38, height: 0.62, z }, MATERIALS.door);
      else opening(fixed, { x, y: 0.46, width: 0.34, height: 0.36, z });
      opening(fixed, upper);
      if (bay > 0 || bays === 2) shutters(fixed, upper);
    }
    if (bays > 2) balcony(fixed, { x: size.width * 0.17, y: 0.69, width: size.width * 0.5, z, out: 0.15 });
    else flowers(fixed, [room / 4, 0.7, z + 0.07], PETALS[0]);
  });

const corner = (size: Size): PaintedShape => cornerHouse(size, ({ fixed }, z) => opening(fixed, { x: 0, y: size.height * 0.544, width: 0.34, height: 0.42, z }));

const side = (size: Size): PaintedShape =>
  sideHouse(size, ({ fixed }, half) => {
    for (const x of [-half, half]) {
      sideOpening(fixed, { x, y: 0.43, width: 0.36, height: 0.62, z: -0.36 }, MATERIALS.door);
      sideOpening(fixed, { x, y: 0.33, width: 0.36, height: 0.42, z: 0.36 });
    }
  });

const yard = (size: Size): PaintedShape =>
  yardHouse(size, ({ fixed }, wall) => {
    const { height } = size;
    for (const z of [-0.62, 0.62]) crate(fixed, [0.09, height - wall, 0.09], MATERIALS.lime, [0, (height + wall) / 2, z]);
    CLOTHES.forEach((color, index) => {
      const z = -0.42 + index * 0.28;
      for (const lean of [-1, 1]) fixed.panel(0.24, 0.32, color, { at: [lean * 0.09, height - 0.17, z], turn: [-Math.PI / 2 + lean * 0.35, 0, Math.PI / 2] });
    });
    crate(fixed, [0.03, 0.03, 1.24], MATERIALS.door, [0, height - 0.02, 0]);
  });

const deep = (size: Size): PaintedShape =>
  blockHouse(size, DEEP_SLOPE, ({ fixed }, z) => {
    const { width } = size;
    opening(fixed, { x: -width * 0.22, y: 0.52, width: 0.5, height: 0.8, z }, MATERIALS.door);
    opening(fixed, { x: width * 0.2, y: 0.58, width: 0.5, height: 0.5, z });
    for (const at of [-1, 1]) {
      const x = at * width * 0.21;
      const upper: Hole = { x, y: 2.38, width: 0.4, height: 0.48, z };
      opening(fixed, { x, y: 1.5, width: 0.42, height: 0.66, z });
      opening(fixed, upper);
      shutters(fixed, upper);
    }
    balcony(fixed, { x: 0, y: 1.12, width: width * 0.8, z, out: 0.26 });
    PETALS.forEach((color, index) => flowers(fixed, [(index - 0.5) * width * 0.5, 1.46, z + 0.3], color));
  });

const manor = (size: Size): PaintedShape =>
  blockHouse(size, MANOR_SLOPE, (shape, z) => {
    const { fixed, roof } = shape;
    const { width, height } = size;
    crate(fixed, [0.32, 0.6, 0.36], MATERIALS.lime, [width * 0.26, height - 0.45, -0.35]);
    crate(roof, [0.42, 0.1, 0.46], MATERIALS.plinth, [width * 0.26, height - 0.12, -0.35]);
    gallery(shape, { x: 0, y: 1.42, width: width * 0.74, height: 0.9, z, out: 0.26, panes: 6, pane: { width: 0.33, height: 0.52 } });
    for (const x of [-1, 0, 1]) opening(fixed, { x: x * width * 0.3, y: 2.44, width: 0.5, height: 0.5, z });
    opening(fixed, { x: 0, y: 0.5, width: 0.56, height: 0.8, z }, MATERIALS.door);
    for (const x of [-1, 1]) opening(fixed, { x: x * width * 0.29, y: 0.56, width: 0.56, height: 0.52, z });
  });

const distantRow = (size: Size): PaintedShape =>
  plainRow(size, ({ fixed }, half) => {
    for (const x of [-0.32, 0.32]) fixed.panel(0.36, 0.42, MATERIALS.glass, { at: [x, size.height * 0.4712, half + 0.02], glow: 0.1 });
  });

const distantBlock = (size: Size): PaintedShape =>
  plainBlock(size, DEEP_SLOPE, ({ fixed }, half) => {
    for (const y of [0.7, 1.5, 2.36]) for (const x of [-0.4, 0.4]) fixed.panel(0.42, 0.5, y < 1 && x < 0 ? MATERIALS.door : MATERIALS.glass, { at: [x, y, half + 0.02], glow: 0.1 });
  });

export const houses: TownLook['models'] = {
  corner: houseModel(SIZES.corner, corner),
  narrow: houseModel(SIZES.narrow, row(2)),
  wide: houseModel(SIZES.wide, row(4)),
  side: houseModel(SIZES.side, side),
  yard: houseModel(SIZES.yard, yard),
  deep: houseModel(SIZES.deep, deep, BLOCK),
  manor: houseModel(SIZES.manor, manor, BLOCK),
  plain: houseModel(SIZES.narrow, distantRow),
  plainSide: houseModel(SIZES.side, plainSide),
  plainBlock: houseModel(SIZES.deep, distantBlock, BLOCK),
};
