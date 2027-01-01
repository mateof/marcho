import type { PaintedShape } from '../../../core/PaintedShape';
import { COAT, opening, SHADE } from '../../../kit/facade';
import { BLOCK, blockHouse, houseModel, mirrored, plainBlock, SIZES, turnedRow } from '../../../kit/houses';
import { MATERIALS } from '../../../kit/materials';
import { crate } from '../../../kit/solids';
import type { HouseModel, HouseStyle } from '../../../maze/TownView';
import { TONES } from '../tones';

type Size = HouseModel['size'];
type Box = readonly [x: number, floor: number, long: number, tall: number, tint: number, hasIce?: boolean];

const { buoy, lime, net, tannedNet } = MATERIALS;
const { foam, quay, sky } = TONES;
const SLAT = 0x6b6a78;
const SLOPE = { front: 2.7, crest: 0.9 };
const COLD = 0xc4d4da;
const WARM = 0xf6e6c8;

const pile = (turn: number) => (size: Size): PaintedShape =>
  turnedRow(size, ({ coat, fixed, roof }, long, deep) => {
    const { height } = size;
    const boxes: readonly Box[] = [[-0.25, 0, 0.5, 0.46, COLD], [0.25, 0, 0.5, 0.46, SHADE], [-0.2 * turn, 0.48, 0.58, 0.43, SHADE, turn < 0], [0.3 * turn, 0.48, 0.38, 0.4, WARM, turn > 0]];
    for (const [x, floor, share, tall, tint, hasIce] of boxes) {
      const [wide, high, at] = [share * long, tall * height, (floor + tall) * height];
      crate(coat, [wide - 0.05, high - 0.03, deep], tint, [x * long, at - high / 2, 0], COAT.glow);
      for (const facing of [-1, 1]) fixed.panel(wide * 0.72, 0.13, SLAT, { at: [x * long, at - high * 0.44, facing * (deep / 2 + 0.012)], turn: [0, facing > 0 ? 0 : Math.PI, 0] });
      if (hasIce) fixed.panel(wide * 0.84, deep * 0.72, foam, { at: [x * long, at, 0], turn: [-Math.PI / 2, 0, 0] });
      else crate(roof, [wide, 0.07, deep + 0.06], SHADE, [x * long, at - 0.02, 0]);
    }
    if (long < 1.4) return;
    crate(fixed, [0.6, 0.5, deep + 0.1], turn > 0 ? tannedNet : net, [0.08 * turn * long, height * 0.8, 0]);
    for (const facing of [-1, 1]) fixed.ball(0.1, buoy, { at: [0.24 * facing, height * 0.5, facing * (deep / 2 + 0.06)] }, 5, 3);
  });

const shed = (turn: number) => (size: Size): PaintedShape =>
  blockHouse(size, SLOPE, ({ fixed }, z) => {
    const wide = size.width * turn;
    for (const [width, height, color, out] of [[0.44, 1.5, lime, 0.012], [0.4, 1.42, quay, 0.024], [0.04, 1.42, sky, 0.036]]) fixed.panel(size.width * width, height, color, { at: [wide * -0.18, height / 2, z + out] });
    opening(fixed, { x: wide * 0.27, y: 0.94, width: 0.62, height: 0.5, z });
    for (const x of [-0.3, 0, 0.3]) opening(fixed, { x: x * wide, y: 2.12, width: 0.5, height: 0.42, z });
    fixed.ring(0.24, 0.08, buoy, { at: [wide * 0.27, 1.62, z + 0.06] }, 8, 3);
    for (const x of [-0.25, 0.25]) crate(fixed, [0.6, 0.1, 0.7], foam, [x * wide, 3, (z + SLOPE.crest) / 2]);
    if (turn < 0) crate(fixed, [1, 0.3, 1.2], net, [0, 2.5, -0.5]);
  });

const farPile = (size: Size): PaintedShape =>
  turnedRow(size, ({ coat, roof }, long, deep) => {
    crate(coat, [long, 1.26, deep], COLD, [0, 0.63, 0], COAT.glow);
    crate(roof, [long, 0.1, deep], SHADE, [0, 1.31, 0]);
  }, false);

const row = mirrored(SIZES.wide, pile);
const column = houseModel(SIZES.side, pile(1));
const block = mirrored(SIZES.manor, shed, BLOCK);
const far = houseModel(SIZES.narrow, farPile);

export const peirao: HouseStyle = {
  corner: row,
  narrow: row,
  wide: row,
  side: column,
  yard: column,
  deep: block,
  manor: block,
  plain: far,
  plainSide: far,
  plainBlock: houseModel(SIZES.deep, (size) => plainBlock(size, SLOPE, ({ fixed }, half) => void fixed.panel(0.8, 1.4, quay, { at: [-0.3, 0.85, half + 0.02] })), BLOCK),
};
