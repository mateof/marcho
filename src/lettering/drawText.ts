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
  wide?: number;
  round?: number;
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

function towards([x, y]: readonly [number, number], [toX, toY]: readonly [number, number], most: number): [number, number] {
  const length = Math.hypot(toX - x, toY - y);
  const share = Math.min(0.5, most / length);
  return [x + (toX - x) * share, y + (toY - y) * share];
}

export function drawText(pen: CanvasRenderingContext2D, text: string, { x, y, height, color, weight, center = false, fit, bow = 0, gap = GAP, wide: widening = 1, round = 0 }: TextStyle): void {
  const tall = height / ROWS;
  const full = textWidth(text, gap);
  const wanted = tall * widening;
  const wide = fit === undefined ? wanted : Math.min(wanted, (fit - weight) / full);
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
      const path = stroke.map(([across, up]): readonly [number, number] => {
        const share = ((column + across) / full) * 2 - 1;
        return [start + (column + across) * wide, y - up * tall + bow * (1 - share * share)];
      });
      path.forEach(([px, py], index) => {
        const next = path[index + 1];
        if (!index) pen.moveTo(px, py);
        else if (round && next) {
          const from = towards([px, py], path[index - 1], round);
          const to = towards([px, py], next, round);
          pen.lineTo(...from);
          pen.quadraticCurveTo(px, py, ...to);
        } else pen.lineTo(px, py);
      });
      pen.stroke();
    }
    column += width + gap;
  }
  pen.restore();
}
