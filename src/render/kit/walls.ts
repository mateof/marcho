import { PaintedShape } from '../core/PaintedShape';
import type { HouseModel } from '../maze/TownView';
import { COAT, SHADE } from './facade';
import { MATERIALS } from './materials';
import { type Corner, crate, type Point, side, strip } from './solids';

type Size = HouseModel['size'];
type Axis = 'x' | 'z';

const COURSES = [0xffffff, 0xd6d6d6, 0xbcbcbc, 0xe8e8e8] as const;
const TURF = [0xffffff, 0xd9e6c4, 0xf2f6d8] as const;
const BACK_OF_THE_BANK = 1.32;
export const GRANITE_SHADE = 0xd8d8de;
const PARAPET = 0.92;
const COPING = 0.14;
const RAILS = [0.58, 1] as const;

const lengthOf = ({ width, depth }: Size, along: Axis): number => (along === 'x' ? width : depth);
const placed = (along: Axis, [run, up, across]: Corner): Corner => (along === 'x' ? [run, up, across] : [across, up, run]);

function stones({ coat }: PaintedShape, width: number, height: number, z: number, rows: number, columns: number): void {
  const [tall, wide] = [height / rows, width / columns];
  for (let row = 0; row < rows; row++) {
    const shift = row % 2 ? wide / 2 : 0;
    for (let column = 0; column < columns - row % 2; column++) {
      coat.panel(wide - 0.07, tall - 0.07, COURSES[(row * 3 + column * 2) % COURSES.length], { at: [(column + 0.5) * wide + shift - width / 2, (row + 0.5) * tall, z], glow: COAT.glow });
    }
  }
}

export function dryWall(size: Size, along: Axis): PaintedShape {
  const shape = new PaintedShape();
  const { width, depth, height } = size;
  const body = height * 0.84;
  crate(shape.coat, [width, body, depth], 0x8e8e96, [0, body / 2, 0], COAT.glow);
  stones(shape, width, body, depth / 2 + 0.012, 3, along === 'x' ? Math.round(width / 0.42) : 2);
  const length = lengthOf(size, along);
  const across = along === 'x' ? depth : width;
  const clumps = Math.round(length / 0.46);
  crate(shape.roof, placed(along, [length, 0.1, across + 0.12]), TURF[1], [0, body + 0.05, 0]);
  for (let clump = 0; clump < clumps; clump++) {
    const at = ((clump + 0.5) / clumps - 0.5) * length;
    const tall = height - body - 0.1 + (clump % 2) * 0.05;
    crate(shape.roof, placed(along, [length / clumps - 0.1, tall, across * 0.72]), TURF[clump % 3 ? 0 : 2], placed(along, [at, body + 0.1 + tall / 2, clump % 2 ? 0.06 : -0.06]));
  }
  return shape;
}

export function distantDryWall({ width, depth, height }: Size): PaintedShape {
  const shape = new PaintedShape();
  const body = height * 0.84;
  crate(shape.coat, [width, body, depth], 0xd0d0d0, [0, body / 2, 0], COAT.glow);
  crate(shape.roof, [width, height - body, depth], SHADE, [0, (height + body) / 2, 0]);
  return shape;
}

function bank({ depth, height }: Size, wall: number): { outline: readonly Point[]; turf: readonly Point[] } {
  const half = depth / 2;
  const turf: readonly Point[] = [[half - 0.12, wall], [half * 0.5, height * 0.82], [half * 0.1, height * 0.94], [-half * 0.35, height * 0.8], [-half, BACK_OF_THE_BANK]];
  return { turf, outline: [[half, 0], [half, wall], ...turf.slice(1), [-half, 0]] };
}

export function grassyBank(size: Size): PaintedShape {
  const shape = new PaintedShape();
  const { coat, roof, fixed } = shape;
  const { width, depth, height } = size;
  const [half, wall] = [depth / 2, 1.5];
  const { outline, turf } = bank(size, wall);
  coat.add(strip([[half, 0], [half, wall], [half - 0.3, wall]], -width / 2, width / 2), 0x8e8e96, COAT);
  for (const at of [-1, 1]) coat.add(side(outline, (at * width) / 2), 0xb4b4b4, COAT);
  stones(shape, width, wall, half + 0.012, 3, Math.round(width / 0.6));
  roof.add(strip(turf, -width / 2, width / 2), SHADE);
  for (const [x, z, share] of [[-0.3, 0.3, 0.84], [0.24, 0.02, 0.94], [-0.1, -0.26, 0.74]] as const) {
    fixed.dome(0.34, MATERIALS.gorse, { at: [x * width, height * share - 0.06, z * half], scale: [1, 0.8, 1] }, 5, 2);
    fixed.dome(0.22, MATERIALS.leaf, { at: [x * width + 0.34, height * share - 0.1, z * half + 0.12] }, 5, 2);
  }
  return shape;
}

export function distantBank(size: Size): PaintedShape {
  const shape = new PaintedShape();
  const { width, depth } = size;
  const [half, wall] = [depth / 2, 1.5];
  const { outline, turf } = bank(size, wall);
  shape.coat.add(strip([[half, 0], [half, wall]], -width / 2, width / 2), 0xd0d0d0, COAT);
  for (const at of [-1, 1]) shape.coat.add(side(outline, (at * width) / 2), 0xb4b4b4, COAT);
  shape.roof.add(strip([turf[0], turf[2], turf[4]], -width / 2, width / 2), SHADE);
  return shape;
}

export function railing({ roof }: PaintedShape, along: Axis, length: number, from: number, to: number, [x, z]: readonly [number, number] = [0, 0]): void {
  const posts = Math.max(2, Math.round(length / 0.72));
  const tall = to - from;
  const at = (run: number, up: number): Corner => {
    const [atX, atY, atZ] = placed(along, [run, up, 0]);
    return [x + atX, atY, z + atZ];
  };
  for (const rail of RAILS) crate(roof, placed(along, [length, 0.07, 0.09]), SHADE, at(0, from + tall * rail - 0.035));
  for (let post = 0; post < posts; post++) crate(roof, [0.08, tall, 0.08], SHADE, at(((post + 0.5) / posts - 0.5) * length, from + tall / 2));
}

export function parapet(size: Size, along: Axis): PaintedShape {
  const shape = new PaintedShape();
  const { coat, fixed } = shape;
  const { width, depth, height } = size;
  crate(coat, [width, PARAPET, depth], GRANITE_SHADE, [0, PARAPET / 2, 0], COAT.glow);
  crate(coat, placed(along, [lengthOf(size, along), COPING, (along === 'x' ? depth : width) + 0.1]), SHADE, [0, PARAPET + COPING / 2, 0], COAT.glow);
  const blocks = along === 'x' ? Math.round(width / 0.7) : 1;
  for (let joint = 1; joint < blocks; joint++) fixed.panel(0.035, PARAPET, MATERIALS.plinth, { at: [(joint / blocks - 0.5) * width, PARAPET / 2, depth / 2 + 0.01] });
  fixed.panel(width, 0.035, MATERIALS.plinth, { at: [0, PARAPET * 0.48, depth / 2 + 0.011] });
  railing(shape, along, lengthOf(size, along), PARAPET + COPING, height);
  return shape;
}

export function distantParapet({ width, depth, height }: Size): PaintedShape {
  const shape = new PaintedShape();
  const top = PARAPET + COPING;
  crate(shape.coat, [width, top, depth], 0xe4e4e8, [0, top / 2, 0], COAT.glow);
  crate(shape.roof, [width > depth ? width : 0.1, height - top - 0.1, width > depth ? 0.1 : depth], SHADE, [0, (height + top + 0.1) / 2, 0]);
  return shape;
}

const LEAVES = [0xffffff, 0xc9d6c4, 0xe2ecdc, 0xb4c4b0] as const;
const LEAF = 0.34;

export function foliage({ roof }: PaintedShape, [width, height, depth]: Corner, [x, y, z]: Corner): void {
  crate(roof, [width, height, depth], LEAVES[2], [x, y, z]);
  const [columns, rows] = [Math.max(2, Math.round(width / LEAF)), Math.max(1, Math.round(height / LEAF))];
  const [wide, tall] = [width / columns, height / rows];
  for (let index = 0; index < columns * rows; index += 2) {
    const [column, row] = [index % columns, Math.floor(index / columns)];
    roof.panel(wide * 0.92, tall * 0.86, LEAVES[(index * 3 + row) % LEAVES.length], { at: [x + ((column + 0.5) / columns - 0.5) * width, y + ((row + 0.5) / rows - 0.5) * height, z + depth / 2 + 0.03], turn: [-0.14, 0, (index % 3) * 0.1 - 0.1] });
  }
}

export function hedge(size: Size, along: Axis, kerb = 0.4): PaintedShape {
  const shape = new PaintedShape();
  const { width, depth, height } = size;
  const [length, across] = [lengthOf(size, along), along === 'x' ? depth : width];
  crate(shape.coat, [width, kerb, depth], 0x8e8e96, [0, kerb / 2, 0], COAT.glow);
  stones(shape, width, kerb, depth / 2 + 0.012, 1, along === 'x' ? Math.round(width / 0.46) : 2);
  const top = height - 0.12;
  const [body, above] = [placed(along, [length, top - kerb, across + 0.04]), placed(along, [0, kerb + (top - kerb) / 2, 0])];
  foliage(shape, body, above);
  const clumps = Math.round(length / 0.38);
  for (let clump = 0; clump < clumps; clump++) {
    const at = ((clump + 0.5) / clumps - 0.5) * length;
    crate(shape.roof, placed(along, [length / clumps - 0.05, 0.12, across * 0.74]), LEAVES[clump % 2 ? 0 : 2], placed(along, [at, top + 0.06 - (clump % 2) * 0.03, 0]));
  }
  return shape;
}

export function distantHedge({ width, depth, height }: Size): PaintedShape {
  const shape = new PaintedShape();
  const kerb = 0.4;
  crate(shape.coat, [width, kerb, depth], 0xb4b4b4, [0, kerb / 2, 0], COAT.glow);
  crate(shape.roof, [width, height - kerb, depth], LEAVES[2], [0, (height + kerb) / 2, 0]);
  return shape;
}
