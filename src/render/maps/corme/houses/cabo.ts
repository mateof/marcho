import { PaintedShape } from '../../../core/PaintedShape';
import { COAT, plinth, SHADE } from '../../../kit/facade';
import { BLOCK, houseModel, mirrored, plainBlock, SIZES, turnedRow } from '../../../kit/houses';
import { rock } from '../../../kit/rocks';
import { crate, type Point, side, strip } from '../../../kit/solids';
import type { HouseModel, HouseStyle } from '../../../maze/TownView';
import { TONES } from '../tones';

type Size = HouseModel['size'];

const FACETS = [SHADE, 0xc8d2da, 0xe6ecf0] as const;
const LUMPS = [[-0.35, 0.36, 0.96], [-0.04, 0.42, 1], [0.32, 0.4, 0.88]] as const;
const LEDGES = [[-0.31, 0.38, 0.74], [0.06, 0.36, 1], [0.37, 0.26, 0.6]] as const;
const POOL = 0x3f97a8;

const reef = (size: Size): PaintedShape =>
  turnedRow(size, ({ coat, fixed, roof }, long, deep) => {
    const { height } = size;
    crate(coat, [long, height * 0.55, deep], FACETS[1], [0, height * 0.275, 0], COAT.glow);
    LUMPS.forEach(([x, share, tall], index) => {
      const lump = { x: x * long, width: share * long, height: height * tall, depth: deep * 0.62, spin: index * 1.1 };
      rock(coat, FACETS[index], { ...lump, height: lump.height * 0.9 }, 6, 2);
      rock(roof, FACETS[index], { ...lump, z: -0.05, width: lump.width * 0.8, depth: deep * 0.46, spin: index + 0.4 }, 5, 2);
    });
    for (const facing of [-1, 1]) for (const x of [-0.2, 0.17]) fixed.ball(0.13, TONES.foam, { at: [x * long * facing, 0.1, facing * (deep / 2 + 0.03)], scale: [1.7, 0.7, 0.6] }, 4, 2);
  });

const crag = (turn: number) => (size: Size): PaintedShape => {
  const shape = new PaintedShape();
  const { coat, fixed, roof } = shape;
  const { width, depth, height } = size;
  const half = depth / 2;
  LEDGES.forEach(([x, share, tall], index) => {
    const at = [x * turn * width, 0, 0] as const;
    const reach = (share * width) / 2;
    const top = height * tall;
    const face: readonly Point[] = [[half, 0], [half * 0.98, top * 0.46], [half * 0.72, top * 0.62], [half * 0.56, top * 0.96]];
    const cap: readonly Point[] = [face[3], [half * 0.06, top], [-half, BLOCK.back]];
    coat.add(strip(face, -reach, reach), FACETS[index], { ...COAT, at });
    for (const facing of [-1, 1]) coat.add(side([...face, ...cap.slice(1), [-half, 0]], facing * reach), 0xaebac4, { ...COAT, at });
    roof.add(strip(cap, -reach, reach), FACETS[index], { at });
  });
  rock(roof, FACETS[1], { x: width * 0.06 * turn, z: 0.1, width: width * 0.3, height, depth: 0.5, spin: 1.2 }, 5, 2);
  fixed.cylinder(0.44, 0.5, 0.1, 5, TONES.foam, { at: [width * 0.35 * turn, height * 0.6 + 0.05, half * 0.3] });
  fixed.panel(0.5, 0.5, POOL, { at: [width * 0.35 * turn, height * 0.6 + 0.12, half * 0.3], turn: [-Math.PI / 2, 0, 0], glow: 0.15 });
  plinth(shape, width, depth);
  return shape;
};

const farReef = (size: Size): PaintedShape =>
  turnedRow(size, ({ coat, roof }, long, deep) => {
    crate(coat, [long, 0.98, deep], FACETS[1], [0, 0.49, 0], COAT.glow);
    rock(roof, SHADE, { x: 0, width: long, height: size.height, depth: deep * 0.5, spin: 0 }, 4, 2);
  }, false);

const row = houseModel(SIZES.wide, reef);
const column = houseModel(SIZES.side, reef);
const far = houseModel(SIZES.narrow, farReef);
const block = mirrored(SIZES.manor, crag, BLOCK);

export const cabo: HouseStyle = {
  corner: row,
  narrow: row,
  wide: row,
  side: column,
  yard: column,
  deep: block,
  manor: block,
  plain: far,
  plainSide: far,
  plainBlock: houseModel(SIZES.deep, (size) => plainBlock(size, { front: 1.6, crest: 0.9 }, () => {}), BLOCK),
};
