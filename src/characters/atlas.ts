import { CanvasTexture, SRGBColorSpace } from 'three';
import { drawText } from '../lettering/drawText';
import { SHIRT_WORDS } from './neighbours/shirtWords';
import { PRINT_SIZE, type PrintName, PRINTS } from './prints';

type Draw = (pen: CanvasRenderingContext2D) => void;

const UNIT = 256;

const wash = (pen: CanvasRenderingContext2D, color: string): void => {
  pen.fillStyle = color;
  pen.fillRect(-20, -20, UNIT + 40, UNIT + 40);
};

const line = (pen: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]): void => {
  pen.beginPath();
  points.forEach(([x, y], index) => (index ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
};

const plaid: Draw = (pen) => {
  wash(pen, '#fff0da');
  for (let step = 0; step < 4; step++) {
    const at = step * 64;
    pen.fillStyle = 'rgba(224, 82, 58, 0.62)';
    pen.fillRect(at, 0, 30, UNIT);
    pen.fillRect(0, at, UNIT, 30);
    pen.fillStyle = 'rgba(255, 214, 120, 0.9)';
    pen.fillRect(at + 44, 0, 4, UNIT);
    pen.fillRect(0, at + 44, UNIT, 4);
  }
};

const flowers: Draw = (pen) => {
  wash(pen, '#c8324a');
  for (const [x, y, size] of [[48, 52, 1], [176, 40, 0.8], [112, 128, 1.1], [220, 150, 0.9], [36, 184, 0.9], [160, 214, 1]]) {
    pen.fillStyle = '#3f8f5a';
    pen.beginPath();
    pen.ellipse(x + 26 * size, y + 14 * size, 15 * size, 7 * size, 0.6, 0, 7);
    pen.ellipse(x - 24 * size, y + 16 * size, 15 * size, 7 * size, 2.4, 0, 7);
    pen.fill();
    pen.fillStyle = '#fff2dc';
    for (let petal = 0; petal < 5; petal++) {
      const turn = (petal / 5) * Math.PI * 2;
      pen.beginPath();
      pen.arc(x + Math.cos(turn) * 13 * size, y + Math.sin(turn) * 13 * size, 11 * size, 0, 7);
      pen.fill();
    }
    pen.fillStyle = '#ffc22e';
    pen.beginPath();
    pen.arc(x, y, 8 * size, 0, 7);
    pen.fill();
  }
};

const burlap: Draw = (pen) => {
  wash(pen, '#fffdf6');
  pen.lineWidth = 3;
  for (let at = 0; at < UNIT; at += 12) {
    pen.strokeStyle = at % 24 ? 'rgba(140, 96, 50, 0.22)' : 'rgba(140, 96, 50, 0.34)';
    line(pen, [[at, 0], [at, UNIT]]);
    line(pen, [[0, at], [UNIT, at]]);
  }
  pen.strokeStyle = 'rgba(110, 60, 40, 0.75)';
  pen.lineWidth = 7;
  pen.strokeRect(158, 92, 60, 52);
  pen.setLineDash([12, 8]);
  line(pen, [[158, 92], [218, 144]]);
  pen.setLineDash([]);
};

const net: Draw = (pen) => {
  wash(pen, '#5b3a35');
  for (const [x, y, size, color] of [[40, 60, 34, '#8a4a3a'], [120, 40, 30, '#6d3c38'], [200, 70, 36, '#9a5642'], [70, 150, 36, '#7d443b'], [160, 150, 34, '#94503e'], [230, 180, 30, '#6d3c38'], [40, 226, 32, '#94503e'], [130, 226, 34, '#7d443b']] as const) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x, y, size, 0, 7);
    pen.fill();
    pen.fillStyle = '#fff2dc';
    pen.beginPath();
    pen.ellipse(x + 6, y - 10, size * 0.42, size * 0.3, -0.5, 0, 7);
    pen.fill();
  }
  pen.strokeStyle = '#7fe0d0';
  pen.lineWidth = 7;
  for (let at = -UNIT; at <= UNIT * 2; at += 51.2) {
    line(pen, [[at, 0], [at + UNIT, UNIT]]);
    line(pen, [[at + UNIT, 0], [at, UNIT]]);
  }
};

const knit: Draw = (pen) => {
  wash(pen, '#ffffff');
  pen.strokeStyle = 'rgba(80, 20, 30, 0.28)';
  pen.lineWidth = 5;
  pen.lineCap = 'round';
  for (let row = 0; row < 11; row++) {
    for (let column = 0; column < 16; column++) {
      const x = column * 16 + 8;
      const y = row * 24 + 4;
      line(pen, [[x - 7, y], [x, y + 13], [x + 7, y]]);
    }
  }
};

const straw: Draw = (pen) => {
  wash(pen, '#fffdf2');
  pen.lineWidth = 3;
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 24; column++) {
      const x = column * 11;
      const y = row * 32;
      pen.strokeStyle = (column + row) % 2 ? 'rgba(150, 96, 30, 0.38)' : 'rgba(150, 96, 30, 0.18)';
      line(pen, [[x, y + 2], [x + 11, y + 30]]);
    }
    pen.strokeStyle = 'rgba(120, 72, 24, 0.4)';
    line(pen, [[0, row * 32], [UNIT, row * 32]]);
  }
};

const moths: Draw = (pen) => {
  wash(pen, '#cfa6f0');
  pen.strokeStyle = '#5b3a8c';
  pen.lineWidth = 16;
  line(pen, [[14, 0], [14, UNIT]]);
  line(pen, [[UNIT - 14, 0], [UNIT - 14, UNIT]]);
  pen.strokeStyle = '#ffd257';
  pen.lineCap = 'round';
  pen.lineWidth = 13;
  for (let y = 24; y < UNIT - 40; y += 56) {
    line(pen, [[36, y], [UNIT - 36, y + 48]]);
    line(pen, [[UNIT - 36, y], [36, y + 48]]);
  }
};

const mend: Draw = (pen) => {
  wash(pen, '#fffaf0');
  pen.fillStyle = '#d9342a';
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 5; column++) {
      pen.beginPath();
      pen.arc(column * 60 + (row % 2) * 30, row * 58 + 18, 17, 0, 7);
      pen.fill();
    }
  }
  pen.save();
  pen.translate(150, 146);
  pen.rotate(-0.12);
  pen.fillStyle = '#ffc22e';
  pen.fillRect(-84, -78, 168, 156);
  pen.fillStyle = '#5fc8b0';
  for (const x of [-52, 8]) pen.fillRect(x, -78, 26, 156);
  pen.strokeStyle = '#3a2440';
  pen.lineWidth = 11;
  pen.setLineDash([24, 15]);
  pen.strokeRect(-76, -70, 152, 140);
  pen.restore();
  pen.strokeStyle = '#3a2440';
  pen.lineWidth = 12;
  pen.strokeRect(0, 0, UNIT, UNIT);
};

const GOLD = '#e3ae2c';
const DEEP_GOLD = '#8f6114';
const NAVY = '#1f2f7d';
const SKY = '#8fb4ea';

const crab: Draw = (pen) => {
  pen.lineCap = 'round';
  pen.strokeStyle = '#b8251c';
  pen.lineWidth = 5;
  for (const side of [-1, 1]) {
    for (const [out, down] of [[34, -2], [35, 9], [30, 19]]) line(pen, [[side * 14, 0], [side * (out - 8), down - 9], [side * out, down]]);
    line(pen, [[side * 14, -8], [side * 25, -20], [side * 19, -29]]);
    pen.fillStyle = '#d9342a';
    pen.beginPath();
    pen.ellipse(side * 17, -31, 9, 6.5, side * -0.7, 0, 7);
    pen.fill();
  }
  pen.fillStyle = '#d9342a';
  pen.beginPath();
  pen.ellipse(0, 1, 22, 16, 0, 0, 7);
  pen.fill();
  pen.stroke();
  for (const side of [-1, 1]) {
    pen.fillStyle = '#ffffff';
    pen.beginPath();
    pen.arc(side * 7, -16, 6, 0, 7);
    pen.fill();
    pen.fillStyle = NAVY;
    pen.beginPath();
    pen.arc(side * 7, -16, 2.8, 0, 7);
    pen.fill();
  }
};

const badge: Draw = (pen) => {
  pen.save();
  pen.translate(0, -54);
  pen.scale(0.86, 0.86);
  crab(pen);
  pen.restore();
  pen.fillStyle = '#ffffff';
  pen.strokeStyle = GOLD;
  pen.lineWidth = 9;
  pen.beginPath();
  pen.arc(0, 0, 41, 0, 7);
  pen.fill();
  pen.stroke();
  pen.save();
  pen.beginPath();
  pen.arc(0, 0, 36, 0, 7);
  pen.clip();
  pen.fillStyle = NAVY;
  pen.beginPath();
  pen.moveTo(-40, 6);
  for (let x = -40; x < 40; x += 20) pen.quadraticCurveTo(x + 10, -6, x + 20, 6);
  pen.lineTo(40, 40);
  pen.lineTo(-40, 40);
  pen.fill();
  pen.restore();
  pen.strokeStyle = DEEP_GOLD;
  pen.lineWidth = 3.5;
  pen.beginPath();
  pen.arc(0, -9, 19, Math.PI, 0);
  pen.stroke();
  pen.fillStyle = GOLD;
  pen.beginPath();
  pen.moveTo(-25, -9);
  pen.lineTo(25, -9);
  pen.lineTo(18, 21);
  pen.lineTo(-18, 21);
  pen.closePath();
  pen.fill();
  pen.stroke();
  pen.fillStyle = NAVY;
  pen.beginPath();
  pen.moveTo(-60, 27);
  pen.quadraticCurveTo(0, 45, 60, 27);
  pen.lineTo(55, 50);
  pen.quadraticCurveTo(0, 67, -55, 50);
  pen.closePath();
  pen.fill();
  drawText(pen, SHIRT_WORDS.club, { x: 0, y: 45.5, height: 13, color: '#ffe9a8', weight: 2.7, center: true, bow: 7.5, fit: 104 });
};

const gullPrint = (pen: CanvasRenderingContext2D, x: number, y: number, size: number, turn: number, color: string): void => {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.scale(size, size);
  pen.strokeStyle = color;
  pen.fillStyle = color;
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.lineWidth = 0.2;
  line(pen, [[0, 0.5], [-0.66, -0.42]]);
  line(pen, [[0, 0.5], [0, -0.72]]);
  line(pen, [[0, 0.5], [0.66, -0.42]]);
  line(pen, [[0, 0.5], [0.1, 0.82]]);
  pen.beginPath();
  pen.moveTo(0, 0.55);
  pen.lineTo(-0.5, -0.2);
  pen.quadraticCurveTo(-0.2, -0.16, 0, -0.42);
  pen.quadraticCurveTo(0.2, -0.16, 0.5, -0.2);
  pen.closePath();
  pen.fill();
  pen.restore();
};

const sleeve: Draw = (pen) => {
  const width = 400;
  wash(pen, '#ffffff');
  pen.save();
  pen.scale(UNIT / width, 1);
  for (const x of [52, width - 52]) {
    for (let y = -8; y < UNIT; y += 26) {
      pen.fillStyle = Math.round((y + 8) / 26) % 2 ? NAVY : '#5f7fc8';
      pen.beginPath();
      pen.moveTo(x - 9, y + 8);
      pen.lineTo(x + 9, y);
      pen.lineTo(x + 9, y + 16);
      pen.lineTo(x - 9, y + 24);
      pen.fill();
    }
  }
  const dash = (x: number, y: number, flip: boolean): void => {
    const length = 38;
    const fade = pen.createLinearGradient(0, y, 0, y + length);
    fade.addColorStop(flip ? 1 : 0, NAVY);
    fade.addColorStop(flip ? 0 : 1, SKY);
    pen.strokeStyle = fade;
    pen.lineWidth = 27;
    pen.lineCap = 'round';
    line(pen, [[x, y], [x, y + length]]);
  };
  [112, 170, 230, 288].forEach((x, column) => {
    for (const row of [0, 1]) {
      const y = row * 128 + (column % 2) * 64;
      dash(x, y + 12, column % 2 === 1);
      gullPrint(pen, x, y + 95, 30, 0, NAVY);
      if (column % 2 && row) gullPrint(pen, x, y - 161, 30, 0, NAVY);
    }
  });
  pen.restore();
};

const collar: Draw = (pen) => {
  wash(pen, '#ffffff');
  pen.fillStyle = NAVY;
  pen.fillRect(-20, 186, UNIT + 40, 24);
};

const stripes: Draw = (pen) => {
  wash(pen, '#fffaf0');
  pen.fillStyle = '#2b4a86';
  for (let y = 0; y < UNIT; y += 32) pen.fillRect(-20, y, UNIT + 40, 14);
};

const sign: Draw = (pen) => {
  wash(pen, '#fff6e3');
  pen.save();
  pen.translate(UNIT, 0);
  pen.scale(1, 1);
  pen.rotate(Math.PI / 2);
  pen.strokeStyle = '#1b5f6b';
  pen.lineWidth = 9;
  pen.strokeRect(12, 14, UNIT - 24, UNIT - 28);
  drawText(pen, 'PEIXE', { x: UNIT / 2, y: 128, height: 74, color: '#c4263c', weight: 21, center: true, round: 10, fit: 200, gap: 2.2 });
  drawText(pen, 'DE CHELO', { x: UNIT / 2, y: 212, height: 44, color: '#1b5f6b', weight: 13, center: true, round: 6, fit: 190, gap: 2 });
  pen.restore();
};

const cabbage: Draw = (pen) => {
  wash(pen, NAVY);
  pen.fillStyle = '#ffffff';
  pen.beginPath();
  pen.arc(128, 128, 112, 0, 7);
  pen.fill();
  pen.lineJoin = 'round';
  pen.lineWidth = 7;
  pen.strokeStyle = '#1f6a3a';
  const leaf = (x: number, y: number, size: number, turn: number, color: string): void => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(0, size);
    pen.bezierCurveTo(-size * 1.2, size * 0.5, -size, -size, 0, -size);
    pen.bezierCurveTo(size, -size, size * 1.2, size * 0.5, 0, size);
    pen.fill();
    pen.stroke();
    line(pen, [[0, size * 0.8], [0, -size * 0.5]]);
    pen.restore();
  };
  leaf(74, 132, 52, -0.7, '#3f9a4c');
  leaf(182, 132, 52, 0.7, '#3f9a4c');
  leaf(128, 104, 56, 0, '#66b957');
  leaf(98, 150, 44, -0.35, '#8fd06a');
  leaf(158, 150, 44, 0.35, '#8fd06a');
  leaf(128, 162, 38, 0, '#c4ea90');
};

const chest: Draw = (pen) => {
  wash(pen, '#ffffff');
  pen.lineJoin = 'round';
  const triangle = (half: number, top: number, tip: number, color: string): void => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(128 - half, top);
    pen.lineTo(128 + half, top);
    pen.lineTo(128, tip);
    pen.closePath();
    pen.fill();
  };
  triangle(46, 14, 88, NAVY);
  triangle(38, 18, 80, '#ffffff');
  triangle(33, 20, 74, NAVY);
  gullPrint(pen, 128, 38, 13, 0, '#ffffff');
  pen.save();
  pen.translate(202, 108);
  pen.scale(0.58, 0.58);
  badge(pen);
  pen.restore();
  drawText(pen, SHIRT_WORDS.maker, { x: 26, y: 118, height: 14, color: NAVY, weight: 5, wide: 1.2, gap: 2 });
  drawText(pen, SHIRT_WORDS.sponsor, { x: 128, y: 200, height: 42, color: NAVY, weight: 14, wide: 1.15, gap: 3, round: 9, center: true, fit: 172 });
};

const DRAWN: Partial<Record<PrintName, Draw>> = { chest, sign, stripes, sleeve, collar, cabbage, plaid, flowers, burlap, net, knit, straw, moths, mend };

export function paintAtlas(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = PRINT_SIZE;
  canvas.height = PRINT_SIZE;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot paint the clothes prints');
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, PRINT_SIZE, PRINT_SIZE);
  for (const [name, draw] of Object.entries(DRAWN) as [PrintName, Draw][]) {
    const [left, bottom, right, top] = PRINTS[name];
    pen.save();
    pen.beginPath();
    pen.rect(left * PRINT_SIZE - 3, (1 - top) * PRINT_SIZE - 3, (right - left) * PRINT_SIZE + 6, (top - bottom) * PRINT_SIZE + 6);
    pen.clip();
    pen.translate(left * PRINT_SIZE, (1 - top) * PRINT_SIZE);
    pen.scale(((right - left) * PRINT_SIZE) / UNIT, ((top - bottom) * PRINT_SIZE) / UNIT);
    draw(pen);
    pen.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
