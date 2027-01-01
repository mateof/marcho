import { BufferGeometry, Float32BufferAttribute } from 'three';
import { PaintedShape } from '../../core/PaintedShape';
import type { ShapeBuilder } from '../../core/ShapeBuilder';
import { CLOTHES, MATERIALS } from '../../kit/materials';
import type { HouseModel, TownLook } from '../../maze/TownView';

const PETALS = [MATERIALS.petal, 0xff9f43] as const;
const SHADE = 0xffffff;
const BACK_SLOPE = 0xd8ccd4;
const COAT = { glow: 0.3 };
const PLINTH_HEIGHT = 0.15;
const LOW = 0.34;
const LOW_EAVES = 0.94;

type Point = readonly [z: number, y: number];
type Corner = readonly [x: number, y: number, z: number];

function faces(quads: readonly (readonly [Corner, Corner, Corner, Corner])[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flat()), 3));
  geometry.computeVertexNormals();
  return geometry;
}

function strip(outline: readonly Point[], from: number, to: number): BufferGeometry {
  return faces(outline.slice(1).map(([z, y], index) => [[from, ...lifted(outline[index])], [to, ...lifted(outline[index])], [to, y, z], [from, y, z]]));
}

const lifted = ([z, y]: Point): readonly [number, number] => [y, z];

function side(outline: readonly Point[], x: number): BufferGeometry {
  const positions: number[] = [];
  for (let index = 1; index < outline.length - 1; index++) {
    const corners = [outline[0], outline[index], outline[index + 1]];
    for (const [z, y] of x < 0 ? corners : corners.reverse()) positions.push(x, y, z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function crate(shape: ShapeBuilder, [width, height, depth]: Corner, color: number, [x, y, z]: Corner, glow = 0): void {
  const [w, h, d] = [width / 2, height / 2, depth / 2];
  shape.add(
    faces([
      [[-w, -h, d], [w, -h, d], [w, h, d], [-w, h, d]],
      [[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]],
      [[w, -h, d], [w, -h, -d], [w, h, -d], [w, h, d]],
      [[-w, -h, -d], [-w, -h, d], [-w, h, d], [-w, h, -d]],
    ]),
    color,
    { at: [x, y, z], glow },
  );
}

function opening(shape: ShapeBuilder, x: number, y: number, width: number, height: number, z: number, color: number = MATERIALS.glass): void {
  shape.panel(width, height, MATERIALS.lime, { at: [x, y, z + 0.012] });
  shape.panel(width - 0.12, height - 0.12, color, { at: [x, y, z + 0.024], glow: color === MATERIALS.glass ? 0.16 : 0 });
}

function shutters(shape: ShapeBuilder, x: number, y: number, width: number, height: number, z: number): void {
  for (const at of [-1, 1]) shape.panel(0.13, height, MATERIALS.shutter, { at: [x + at * (width / 2 + 0.06), y, z + 0.03] });
}

function balcony(shape: ShapeBuilder, x: number, y: number, width: number, z: number, out: number): void {
  crate(shape, [width, 0.08, out], MATERIALS.lime, [x, y, z + out / 2]);
  shape.panel(width, 0.06, MATERIALS.lime, { at: [x, y + 0.29, z + out] });
  const bars = Math.round(width / 0.26);
  for (let bar = 0; bar <= bars; bar++) shape.panel(0.07, 0.24, MATERIALS.lime, { at: [x + (bar / bars - 0.5) * (width - 0.07), y + 0.15, z + out] });
}

function flowers(shape: ShapeBuilder, x: number, y: number, z: number, color: number): void {
  crate(shape, [0.34, 0.12, 0.14], MATERIALS.leaf, [x, y, z]);
  crate(shape, [0.28, 0.08, 0.1], color, [x, y + 0.08, z + 0.02]);
}

function plinth({ roof }: PaintedShape, width: number, depth: number): void {
  crate(roof, [width + 0.03, PLINTH_HEIGHT, depth + 0.08], MATERIALS.plinth, [0, PLINTH_HEIGHT / 2, 0]);
}

function parapets({ coat, parapet }: PaintedShape, outline: readonly Point[], width: number, depth: number, thickness = 0.13): void {
  const reach = depth / 2;
  const walls = outline.map(([z, y]): Point => [Math.max(-reach, Math.min(reach, z)), y]);
  for (const at of [-1, 1]) {
    const outer = (at * width) / 2;
    const inner = outer - at * thickness;
    parapet.add(strip(outline, Math.min(outer, inner), Math.max(outer, inner)), SHADE, COAT);
    parapet.add(side(outline, outer), SHADE, COAT);
    coat.add(side([[-reach, 0], [reach, 0], ...walls.slice(1)], outer), SHADE, COAT);
  }
}

const ROW = { depth: 0.6, height: 1.4 };
const ROW_EAVES = 0.17;

function rowHouse(width: number, bays: number): PaintedShape {
  const shape = new PaintedShape();
  const { fixed, coat, roof } = shape;
  const [half, eaves] = [ROW.depth / 2, ROW.height * 0.76];
  coat.add(strip([[half, 0], [half, eaves]], -width / 2, width / 2), SHADE, COAT);
  const reach = half + ROW_EAVES;
  roof.add(strip([[reach, eaves - 0.05], [reach, eaves + 0.03], [0, ROW.height]], -width / 2, width / 2), SHADE);
  roof.add(strip([[0, ROW.height], [-reach, eaves + 0.03]], -width / 2, width / 2), BACK_SLOPE);
  parapets(shape, [[reach - 0.02, eaves], [reach - 0.02, eaves + 0.09], [0, ROW.height + 0.07], [-reach, eaves + 0.09]], width, ROW.depth);
  plinth(shape, width, ROW.depth);
  const room = width - 0.3;
  for (let bay = 0; bay < bays; bay++) {
    const x = ((bay + 0.5) / bays - 0.5) * room;
    if (bay === 0) opening(fixed, x, 0.4, 0.38, 0.62, half, MATERIALS.door);
    else opening(fixed, x, 0.46, 0.34, 0.36, half);
    opening(fixed, x, 0.88, 0.34, 0.3, half);
    if (bay > 0 || bays === 2) shutters(fixed, x, 0.88, 0.34, 0.3, half);
  }
  if (bays > 2) balcony(fixed, width * 0.17, 0.69, width * 0.5, half, 0.15);
  else flowers(fixed, room / 4, 0.7, half + 0.07, PETALS[0]);
  return shape;
}

const CORNER = { size: 0.75, height: 1.4 };

function corner(): PaintedShape {
  const shape = new PaintedShape();
  const { size, height } = CORNER;
  const [half, eaves] = [size / 2, height * 0.8];
  crate(shape.coat, [size, eaves, size], SHADE, [0, eaves / 2, 0], COAT.glow);
  plinth(shape, size, size);
  crate(shape.roof, [size + 0.16, 0.07, size + 0.16], SHADE, [0, eaves, 0]);
  shape.roof.cone((size + 0.1) * Math.SQRT1_2, height - eaves, 4, SHADE, { at: [0, (height + eaves) / 2 + 0.03, 0], turn: [0, Math.PI / 4, 0] });
  opening(shape.fixed, 0, eaves * 0.68, 0.34, 0.42, half);
  return shape;
}

const SIDE = { width: 0.6, depth: 1.5, height: 1.4 };
const ALONG = { turn: [0, Math.PI / 2, 0] } as const;

function sideHouse(): PaintedShape {
  const shape = new PaintedShape();
  const { fixed, coat, parapet, roof } = shape;
  const { width, depth, height } = SIDE;
  const [half, long, eaves] = [width / 2, depth / 2, height * 0.74];
  const reach = half + ROW_EAVES;
  const gable: readonly Point[] = [[half, 0], [half, eaves], [0, height - 0.02], [-half, eaves], [-half, 0]];
  coat.add(strip([[half, 0], [half, eaves]], -long, long), SHADE, { ...COAT, ...ALONG }).add(strip([[-half, eaves], [-half, 0]], -long, long), SHADE, { ...COAT, ...ALONG });
  coat.add(side(gable, -long), SHADE, { ...COAT, ...ALONG });
  roof.add(strip([[reach, eaves - 0.05], [reach, eaves + 0.03], [0, height]], -long, long), SHADE, ALONG);
  roof.add(strip([[0, height], [-reach, eaves + 0.03], [-reach, eaves - 0.05]], -long, long), BACK_SLOPE, ALONG);
  parapet.add(strip([[reach, eaves + 0.07], [0, height + 0.05], [-reach, eaves + 0.07]], long - 0.09, long), SHADE, { ...COAT, ...ALONG });
  crate(roof, [0.12, 0.05, depth], MATERIALS.ridge, [0, height + 0.02, 0]);
  plinth(shape, width, depth);
  for (const at of [-1, 1]) {
    for (const [z, color] of [[-0.36, MATERIALS.door], [0.36, MATERIALS.glass]] as const) {
      const [wide, tall] = [0.36, color === MATERIALS.door ? 0.62 : 0.42];
      for (const [inset, tint, out] of [[0, MATERIALS.lime, 0.012], [0.12, color, 0.024]] as const) {
        fixed.panel(wide - inset, tall - inset, tint, { at: [at * (half + out), 0.12 + tall / 2, z], turn: [0, (at * Math.PI) / 2, 0] });
      }
    }
  }
  return shape;
}

const YARD = { width: 0.6, depth: 1.5, height: 1.5 };

function yard(): PaintedShape {
  const shape = new PaintedShape();
  const { fixed, coat, roof } = shape;
  const { width, depth, height } = YARD;
  const wall = 1.06;
  crate(coat, [width, wall, depth], SHADE, [0, wall / 2, 0], COAT.glow);
  crate(roof, [width + ROW_EAVES * 2, 0.09, depth], SHADE, [0, wall + 0.04, 0]);
  plinth(shape, width, depth);
  for (const z of [-0.62, 0.62]) crate(fixed, [0.09, height - wall, 0.09], MATERIALS.lime, [0, (height + wall) / 2, z]);
  CLOTHES.forEach((color, index) => {
    const z = -0.42 + index * 0.28;
    for (const lean of [-1, 1]) fixed.panel(0.24, 0.32, color, { at: [lean * 0.09, height - 0.17, z], turn: [-Math.PI / 2 + lean * 0.35, 0, Math.PI / 2] });
  });
  crate(fixed, [0.03, 0.03, 1.24], MATERIALS.door, [0, height - 0.02, 0]);
  return shape;
}

const DEEP = { width: 1.8, depth: 3.8, height: 3.45 };
const MANOR = { width: 3.6, depth: 3.8, height: 3.5 };
const BACK = 1.32;

function blockBody(shape: PaintedShape, { width, depth, height }: typeof DEEP, front: number, crest: number): void {
  const { fixed, coat, roof } = shape;
  const [half, ridge] = [depth / 2, height - 0.17];
  coat.add(strip([[half, 0], [half, front]], -width / 2, width / 2), SHADE, COAT);
  roof.add(strip([[half + 0.2, front - 0.12], [half + 0.2, front - 0.02], [crest, ridge + 0.08]], -width / 2, width / 2), SHADE);
  roof.add(strip([[crest, ridge + 0.08], [-half - 0.1, BACK]], -width / 2, width / 2), BACK_SLOPE);
  crate(roof, [width - 0.2, 0.1, 0.16], MATERIALS.ridge, [0, ridge + 0.1, crest]);
  parapets(shape, [[half + 0.02, front - 0.02], [half + 0.02, front + 0.06], [crest, height], [-half, BACK + 0.08]], width, depth);
  plinth(shape, width, depth);
  for (const at of [-1, 1]) fixed.panel(0.15, front - 0.1, MATERIALS.stone, { at: [at * (width / 2 - 0.09), (front - 0.1) / 2, half + 0.01] });
}

function deepHouse(): PaintedShape {
  const shape = new PaintedShape();
  const { fixed } = shape;
  const { width, depth } = DEEP;
  const half = depth / 2;
  blockBody(shape, DEEP, 2.85, 0.85);
  opening(fixed, -width * 0.22, 0.52, 0.5, 0.8, half, MATERIALS.door);
  opening(fixed, width * 0.2, 0.58, 0.5, 0.5, half);
  for (const x of [-1, 1]) {
    opening(fixed, x * width * 0.21, 1.5, 0.42, 0.66, half);
    opening(fixed, x * width * 0.21, 2.38, 0.4, 0.48, half);
    shutters(fixed, x * width * 0.21, 2.38, 0.4, 0.48, half);
  }
  balcony(fixed, 0, 1.12, width * 0.8, half, 0.26);
  PETALS.forEach((color, index) => flowers(fixed, (index - 0.5) * width * 0.5, 1.46, half + 0.3, color));
  return shape;
}

function manor(): PaintedShape {
  const shape = new PaintedShape();
  const { fixed, roof } = shape;
  const { width, depth, height } = MANOR;
  const half = depth / 2;
  blockBody(shape, MANOR, 2.95, 0.7);
  crate(fixed, [0.32, 0.6, 0.36], MATERIALS.lime, [width * 0.26, height - 0.45, -0.35]);
  crate(roof, [0.42, 0.1, 0.46], MATERIALS.plinth, [width * 0.26, height - 0.12, -0.35]);
  const out = 0.26;
  crate(fixed, [width * 0.74, 0.9, out], MATERIALS.lime, [0, 1.42, half + out / 2]);
  for (let pane = 0; pane < 6; pane++) fixed.panel(0.33, 0.52, MATERIALS.glass, { at: [((pane + 0.5) / 6 - 0.5) * width * 0.72, 1.52, half + out + 0.012], glow: 0.16 });
  crate(roof, [width * 0.78, 0.07, out + 0.14], SHADE, [0, 1.9, half + out / 2]);
  for (const x of [-1, 0, 1]) opening(fixed, x * width * 0.3, 2.44, 0.5, 0.5, half);
  opening(fixed, 0, 0.5, 0.56, 0.8, half, MATERIALS.door);
  for (const x of [-1, 1]) opening(fixed, x * width * 0.29, 0.56, 0.56, 0.52, half);
  return shape;
}

function plain(): PaintedShape {
  const shape = new PaintedShape();
  const { width, depth, height } = { ...ROW, width: 1.4 };
  const [half, eaves] = [depth / 2, height * 0.76];
  shape.coat.add(strip([[half, PLINTH_HEIGHT], [half, eaves]], -width / 2, width / 2), SHADE, COAT);
  shape.roof.add(strip([[half + 0.03, 0], [half + 0.03, PLINTH_HEIGHT]], -width / 2, width / 2), MATERIALS.plinth);
  shape.roof.add(strip([[half + 0.12, eaves], [0, height], [-half - 0.12, eaves]], -width / 2, width / 2), SHADE);
  for (const at of [-1, 1]) shape.coat.add(side([[half, 0], [half, eaves], [0, height - 0.02], [-half, eaves], [-half, 0]], (at * width) / 2), SHADE, COAT);
  for (const x of [-0.32, 0.32]) shape.fixed.panel(0.36, 0.42, MATERIALS.glass, { at: [x, eaves * 0.62, half + 0.02], glow: 0.1 });
  return shape;
}

function plainSide(): PaintedShape {
  const shape = new PaintedShape();
  const { width, depth, height } = SIDE;
  const [half, long, eaves] = [width / 2, depth / 2, height * 0.74];
  shape.coat.add(strip([[half, 0], [half, eaves]], -long, long), SHADE, { ...COAT, ...ALONG }).add(strip([[-half, eaves], [-half, 0]], -long, long), SHADE, { ...COAT, ...ALONG });
  shape.coat.add(side([[half, 0], [half, eaves], [0, height - 0.02], [-half, eaves], [-half, 0]], -long), SHADE, { ...COAT, ...ALONG });
  shape.roof.add(strip([[half + ROW_EAVES, eaves], [0, height]], -long, long), SHADE, ALONG).add(strip([[0, height], [-half - ROW_EAVES, eaves]], -long, long), BACK_SLOPE, ALONG);
  return shape;
}

function plainBlock(): PaintedShape {
  const shape = new PaintedShape();
  const { width, depth, height } = DEEP;
  const [half, front, crest] = [depth / 2, 2.85, 0.85];
  shape.coat.add(strip([[half, PLINTH_HEIGHT], [half, front]], -width / 2, width / 2), SHADE, COAT);
  shape.roof.add(strip([[half + 0.04, 0], [half + 0.04, PLINTH_HEIGHT]], -width / 2, width / 2), MATERIALS.plinth);
  shape.roof.add(strip([[half + 0.2, front], [crest, height - 0.1], [-half, BACK]], -width / 2, width / 2), SHADE);
  for (const at of [-1, 1]) shape.parapet.add(side([[half, 0], [half, front], [crest, height], [-half, BACK], [-half, 0]], (at * width) / 2), SHADE, COAT);
  for (const y of [0.7, 1.5, 2.36]) for (const x of [-0.4, 0.4]) shape.fixed.panel(0.42, 0.5, y < 1 && x < 0 ? MATERIALS.door : MATERIALS.glass, { at: [x, y, half + 0.02], glow: 0.1 });
  return shape;
}

const model = (size: HouseModel['size'], draw: () => PaintedShape, { back = size.height, lid = LOW, shaded = 0.85, shrinks = false } = {}): HouseModel => ({
  size,
  back,
  lid,
  shrinks,
  build: () => draw().build(shaded, 1.2),
});

export const houses: TownLook['models'] = {
  corner: model({ width: CORNER.size, depth: CORNER.size, height: CORNER.height }, corner),
  narrow: model({ ...ROW, width: 1.4 }, () => rowHouse(1.4, 2)),
  wide: model({ ...ROW, width: 2.3 }, () => rowHouse(2.3, 4)),
  side: model(SIDE, sideHouse),
  yard: model(YARD, yard),
  deep: model(DEEP, deepHouse, { back: BACK, lid: LOW_EAVES, shrinks: true }),
  manor: model(MANOR, manor, { back: BACK, lid: LOW_EAVES, shrinks: true }),
  plain: model({ ...ROW, width: 1.4 }, plain),
  plainSide: model(SIDE, plainSide),
  plainBlock: model(DEEP, plainBlock, { back: BACK, lid: LOW_EAVES, shrinks: true }),
};
