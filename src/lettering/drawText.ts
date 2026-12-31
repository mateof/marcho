import { type Glyph, glyphFor, SPACE_WIDTH } from './glyphs';

export interface TextStyle {
  x: number;
  y: number;
  height: number;
  color: string;
  weight: number;
  center?: boolean;
  fit?: number;
  bow?: number;
  gap?: number;
}

const ROWS = 6;
const GAP = 1.5;

function needGlyph(character: string): Glyph {
  const glyph = glyphFor(character);
  if (!glyph) throw new Error(`The game lettering has no glyph for ${character}`);
  return glyph;
}

export function textWidth(text: string, gap = GAP): number {
  return [...text].reduce((total, character) => total + (character === ' ' ? SPACE_WIDTH : needGlyph(character).width) + gap, -gap);
}

export function drawText(pen: CanvasRenderingContext2D, text: string, { x, y, height, color, weight, center = false, fit, bow = 0, gap = GAP }: TextStyle): void {
  const tall = height / ROWS;
  const full = textWidth(text, gap);
  const wide = fit === undefined ? tall : Math.min(tall, (fit - weight) / full);
  const start = center ? x - (full * wide) / 2 : x;
  pen.save();
  pen.strokeStyle = color;
  pen.lineWidth = weight;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  let column = 0;
  for (const character of text) {
    if (character === ' ') {
      column += SPACE_WIDTH + gap;
      continue;
    }
    const { width, strokes } = needGlyph(character);
    for (const stroke of strokes) {
      pen.beginPath();
      stroke.forEach(([across, up], index) => {
        const px = start + (column + across) * wide;
        const share = ((column + across) / full) * 2 - 1;
        const py = y - up * tall + bow * (1 - share * share);
        if (index) pen.lineTo(px, py);
        else pen.moveTo(px, py);
      });
      pen.stroke();
    }
    column += width + gap;
  }
  pen.restore();
}
