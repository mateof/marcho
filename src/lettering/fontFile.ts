import { GLYPHS, SPACE_WIDTH, type Glyph, type GlyphPoint } from './glyphs';

const UNITS_PER_EM = 1000;
const UNIT = 116;
const UNIT_ACROSS = 134;
const HALF_STROKE = 78;
const SIDE_BEARING = 46;
const ASCENT = 1080;
const DESCENT = -230;
const CAP_STEPS = 8;
const ON_CURVE = 1;
const OVERLAP = 0x40;

type Contour = [number, number][];

interface OutlineGlyph {
  advance: number;
  contours: Contour[];
}

class ByteWriter {
  readonly bytes: number[] = [];

  u8(value: number): this {
    this.bytes.push(value & 0xff);
    return this;
  }

  u16(...values: number[]): this {
    for (const value of values) this.bytes.push((value >> 8) & 0xff, value & 0xff);
    return this;
  }

  u32(...values: number[]): this {
    for (const value of values) this.u16((value >>> 16) & 0xffff, value & 0xffff);
    return this;
  }

  text(value: string): this {
    for (const character of value) this.bytes.push(character.charCodeAt(0));
    return this;
  }

  pad(size: number): this {
    while (this.bytes.length % size !== 0) this.bytes.push(0);
    return this;
  }
}

function capsule(from: GlyphPoint, to: GlyphPoint): Contour {
  const ax = from[0] * UNIT_ACROSS;
  const ay = from[1] * UNIT;
  const bx = to[0] * UNIT_ACROSS;
  const by = to[1] * UNIT;
  const angle = Math.atan2(by - ay, bx - ax);
  const contour: Contour = [];
  const arc = (x: number, y: number, start: number): void => {
    for (let step = 0; step <= CAP_STEPS; step++) {
      const turn = start - (Math.PI * step) / CAP_STEPS;
      contour.push([x + Math.cos(turn) * HALF_STROKE, y + Math.sin(turn) * HALF_STROKE]);
    }
  };
  arc(bx, by, angle + Math.PI / 2);
  arc(ax, ay, angle - Math.PI / 2);
  return contour.map(([x, y]) => [
    Math.round(x + SIDE_BEARING + HALF_STROKE),
    Math.round(y + HALF_STROKE),
  ]);
}

function outline(glyph: Glyph): OutlineGlyph {
  const contours = glyph.strokes.flatMap((stroke) =>
    stroke.slice(1).map((point, index) => capsule(stroke[index], point)),
  );
  return { advance: glyph.width * UNIT_ACROSS + (HALF_STROKE + SIDE_BEARING) * 2, contours };
}

function glyphData(contours: Contour[]): number[] {
  if (contours.length === 0) return [];
  const points = contours.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const writer = new ByteWriter();
  writer.u16(contours.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  let last = -1;
  for (const contour of contours) writer.u16((last += contour.length));
  writer.u16(0);
  points.forEach((_, index) => writer.u8(index === 0 ? ON_CURVE | OVERLAP : ON_CURVE));
  let previous = 0;
  for (const x of xs) {
    writer.u16(x - previous);
    previous = x;
  }
  previous = 0;
  for (const y of ys) {
    writer.u16(y - previous);
    previous = y;
  }
  return writer.pad(4).bytes;
}

function characterMap(codes: [code: number, glyph: number][]): number[] {
  const sorted = [...codes].sort((a, b) => a[0] - b[0]);
  const segments = sorted.length + 1;
  const power = Math.floor(Math.log2(segments));
  const search = 2 * 2 ** power;
  const writer = new ByteWriter();
  writer.u16(0, 1, 3, 1).u32(12);
  writer.u16(4, 16 + segments * 8, 0, segments * 2, search, power, segments * 2 - search);
  sorted.forEach(([code]) => writer.u16(code));
  writer.u16(0xffff, 0);
  sorted.forEach(([code]) => writer.u16(code));
  writer.u16(0xffff);
  sorted.forEach(([code, glyph]) => writer.u16((glyph - code) & 0xffff));
  writer.u16(1);
  sorted.forEach(() => writer.u16(0));
  writer.u16(0);
  return writer.bytes;
}

function nameTable(family: string): number[] {
  const values: [number, string][] = [
    [1, family],
    [2, 'Regular'],
    [3, `${family} Regular`],
    [4, family],
    [5, 'Version 1.0'],
    [6, family.replace(/\s/g, '')],
  ];
  const header = new ByteWriter().u16(0, values.length, 6 + values.length * 12);
  const strings = new ByteWriter();
  for (const [id, value] of values) {
    header.u16(3, 1, 0x409, id, value.length * 2, strings.bytes.length);
    for (const character of value) strings.u16(character.charCodeAt(0));
  }
  return [...header.bytes, ...strings.bytes];
}

const WHOLE_FILE_CHECKSUM = 0xb1b0afba;
const CHECKSUM_ADJUSTMENT_OFFSET = 8;

function checksum(bytes: number[]): number {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    const word = (bytes[i] << 24) | ((bytes[i + 1] ?? 0) << 16) | ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0);
    sum = (sum + (word >>> 0)) >>> 0;
  }
  return sum;
}

function assemble(tables: [tag: string, bytes: number[]][]): Uint8Array<ArrayBuffer> {
  const count = tables.length;
  const power = Math.floor(Math.log2(count));
  const search = 16 * 2 ** power;
  const header = new ByteWriter().u32(0x00010000).u16(count, search, power, count * 16 - search);
  const body = new ByteWriter();
  const start = 12 + count * 16;
  let adjustmentAt = 0;
  for (const [tag, bytes] of tables) {
    if (tag === 'head') adjustmentAt = start + body.bytes.length + CHECKSUM_ADJUSTMENT_OFFSET;
    header.text(tag).u32(checksum(bytes), start + body.bytes.length, bytes.length);
    for (const byte of bytes) body.u8(byte);
    body.pad(4);
  }
  const bytes = [...header.bytes, ...body.bytes];
  const file = Uint8Array.from(bytes);
  new DataView(file.buffer).setUint32(adjustmentAt, (WHOLE_FILE_CHECKSUM - checksum(bytes)) >>> 0);
  return file;
}

export function createFontFile(family: string): Uint8Array<ArrayBuffer> {
  const entries = [...GLYPHS.entries()];
  const outlines: OutlineGlyph[] = [
    { advance: 500, contours: [] },
    { advance: SPACE_WIDTH * UNIT_ACROSS + SIDE_BEARING, contours: [] },
    ...entries.map(([, glyph]) => outline(glyph)),
  ];
  const codes: [number, number][] = [
    [32, 1],
    [160, 1],
  ];
  entries.forEach(([character], index) => {
    codes.push([character.charCodeAt(0), index + 2]);
    const lower = character.toLowerCase();
    if (lower !== character) codes.push([lower.charCodeAt(0), index + 2]);
  });

  const glyf: number[] = [];
  const offsets = [0];
  for (const { contours } of outlines) {
    for (const byte of glyphData(contours)) glyf.push(byte);
    offsets.push(glyf.length);
  }
  const count = outlines.length;
  const widest = Math.max(...outlines.map(({ advance }) => advance));
  const maxPoints = Math.max(...outlines.map(({ contours }) => contours.flat().length));
  const maxContours = Math.max(...outlines.map(({ contours }) => contours.length));
  const metrics = new ByteWriter();
  outlines.forEach(({ advance, contours }) => {
    const xs = contours.flat().map(([x]) => x);
    metrics.u16(Math.round(advance), xs.length > 0 ? Math.min(...xs) : 0);
  });
  const head = new ByteWriter()
    .u32(0x00010000, 0x00010000, 0, 0x5f0f3cf5)
    .u16(0x000b, UNITS_PER_EM)
    .u32(0, 0, 0, 0)
    .u16(0, DESCENT, widest, ASCENT, 0, 8, 2, 1, 0);
  const hhea = new ByteWriter()
    .u32(0x00010000)
    .u16(ASCENT, DESCENT, 0, widest, 0, 0, widest, 1, 0, 0, 0, 0, 0, 0, 0, count);
  const maxp = new ByteWriter()
    .u32(0x00010000)
    .u16(count, maxPoints, maxContours, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0);
  const os2 = new ByteWriter()
    .u16(4, 600, 700, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0)
    .u16(0)
    .u32(0, 0, 0, 0, 0, 0)
    .text('MRCH')
    .u16(0x40, 32, 0xfb02, ASCENT, DESCENT, 0, ASCENT, -DESCENT)
    .u32(1, 0)
    .u16(760, 760, 0, 32, 1);
  const post = new ByteWriter().u32(0x00030000, 0).u16(-100, 50).u32(0, 0, 0, 0, 0);

  return assemble([
    ['OS/2', os2.bytes],
    ['cmap', characterMap(codes)],
    ['glyf', glyf],
    ['head', head.bytes],
    ['hhea', hhea.bytes],
    ['hmtx', metrics.bytes],
    ['loca', new ByteWriter().u32(...offsets).bytes],
    ['maxp', maxp.bytes],
    ['name', nameTable(family)],
    ['post', post.bytes],
  ]);
}
