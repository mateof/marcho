export type GlyphPoint = readonly [x: number, y: number];

export interface Glyph {
  width: number;
  strokes: GlyphPoint[][];
}

const SHAPES: Record<string, string> = {
  A: '4 00,04,16,36,44,40/02,42',
  B: '4 00,06,36,45,44,33,03/33,42,41,30,00',
  C: '4 45,36,16,05,01,10,30,41',
  D: '4 00,06,26,44,42,20,00',
  E: '4 46,06,00,40/03,33',
  F: '4 46,06,00/03,33',
  G: '4 45,36,16,05,01,10,30,41,43,23',
  H: '4 00,06/40,46/03,43',
  I: '0 00,06',
  J: '3 36,31,20,10,01',
  K: '4 00,06/46,03,40',
  L: '3 06,00,30',
  M: '5 00,06,23,56,50',
  N: '4 00,06,40,46',
  O: '4 10,01,05,16,36,45,41,30,10',
  P: '4 00,06,36,45,43,32,02',
  Q: '4 10,01,05,16,36,45,41,30,10/22,40',
  R: '4 00,06,36,45,43,32,02/22,40',
  S: '4 45,36,16,05,04,13,33,42,41,30,10,01',
  T: '4 06,46/26,20',
  U: '4 06,01,10,30,41,46',
  V: '4 06,20,46',
  W: '6 06,10,34,50,66',
  X: '4 00,46/06,40',
  Y: '4 06,23,46/23,20',
  Z: '4 06,46,00,40',
  '0': '4 10,01,05,16,36,45,41,30,10',
  '1': '4 15,26,20/10,30',
  '2': '4 05,16,36,45,44,00,40',
  '3': '4 06,46,23,33,42,41,30,10,01',
  '4': '4 30,36,02,42',
  '5': '4 46,06,03,33,42,41,30,10,01',
  '6': '4 45,36,16,05,01,10,30,41,42,33,03',
  '7': '4 06,46,10',
  '8': '4 13,04,05,16,36,45,44,33,13,02,01,10,30,41,42,33',
  '9': '4 01,10,30,41,45,36,16,05,04,13,43',
  '.': '0 00,00',
  ',': '1 10,0-',
  ':': '0 01,01/04,04',
  '-': '2 03,23',
  '+': '2 03,23/12,14',
  '/': '3 00,36',
  "'": '0 05,06',
  '!': '0 00,00/02,06',
  '¡': '0 06,06/04,00',
  '?': '3 05,16,26,35,34,23,12/10,10',
  '¿': '3 01,10,20,31/01,02,13,14/16,16',
  '%': '4 00,46/06,06/40,40',
  '(': '1 16,04,02,10',
  ')': '1 06,14,12,00',
  '·': '0 03,03',
  '×': '2 02,24/04,22',
};

const ACUTE: Record<string, string> = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U' };

export const SPACE_WIDTH = 2;

function parsePoint(text: string): GlyphPoint {
  return [Number(text[0]), text[1] === '-' ? -1 : Number(text[1])];
}

function parseShape(shape: string): Glyph {
  const [width, strokes] = shape.split(' ');
  return {
    width: Number(width),
    strokes: strokes.split('/').map((stroke) => stroke.split(',').map(parsePoint)),
  };
}

function withMark(base: Glyph, mark: GlyphPoint[]): Glyph {
  return { width: base.width, strokes: [...base.strokes, mark] };
}

function buildGlyphs(): Map<string, Glyph> {
  const glyphs = new Map(Object.entries(SHAPES).map(([key, shape]) => [key, parseShape(shape)]));
  for (const [accented, plain] of Object.entries(ACUTE)) {
    const base = glyphs.get(plain) as Glyph;
    const middle = base.width / 2;
    glyphs.set(accented, withMark(base, [[middle - 0.3, 7.5], [middle + 0.7, 8.4]]));
  }
  const n = glyphs.get('N') as Glyph;
  glyphs.set('Ñ', withMark(n, [[0.6, 7.6], [1.5, 8.1], [2.5, 7.6], [3.4, 8.1]]));
  const u = glyphs.get('U') as Glyph;
  glyphs.set('Ü', { width: 4, strokes: [...u.strokes, [[1, 7.8], [1, 7.8]], [[3, 7.8], [3, 7.8]]] });
  return glyphs;
}

export const GLYPHS: ReadonlyMap<string, Glyph> = buildGlyphs();

export function glyphFor(character: string): Glyph | undefined {
  return GLYPHS.get(character.toUpperCase());
}
