import { CanvasTexture, SRGBColorSpace } from 'three';
import { drawText } from '../lettering/drawText';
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

const GOLD = '#d9a632';
const DEEP_GOLD = '#8f6114';
const NAVY = '#1c2f63';

const badge: Draw = (pen) => {
  pen.fillStyle = GOLD;
  pen.beginPath();
  pen.arc(0, 0, 46, 0, 7);
  pen.fill();
  pen.fillStyle = '#fff2c4';
  pen.beginPath();
  pen.arc(0, 0, 38, 0, 7);
  pen.fill();
  pen.strokeStyle = DEEP_GOLD;
  pen.fillStyle = '#c8763a';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(-22, 0);
  pen.lineTo(22, 0);
  pen.lineTo(16, 25);
  pen.lineTo(-16, 25);
  pen.closePath();
  pen.fill();
  pen.stroke();
  pen.lineWidth = 3.5;
  for (const side of [-1, 1]) {
    line(pen, [[side * 9, -10], [side * 26, -20], [side * 31, -8]]);
    line(pen, [[side * 9, -14], [side * 20, -30], [side * 12, -34]]);
  }
  pen.strokeStyle = '#a02c22';
  pen.fillStyle = '#e0523a';
  pen.beginPath();
  pen.arc(0, -8, 14, Math.PI, 0);
  pen.closePath();
  pen.fill();
  pen.stroke();
  for (const side of [-1, 1]) {
    pen.fillStyle = '#ffffff';
    pen.beginPath();
    pen.arc(side * 5, -24, 4.4, 0, 7);
    pen.fill();
    pen.fillStyle = NAVY;
    pen.beginPath();
    pen.arc(side * 5, -24, 2, 0, 7);
    pen.fill();
  }
  pen.fillStyle = NAVY;
  pen.beginPath();
  pen.moveTo(-62, 24);
  pen.quadraticCurveTo(0, 42, 62, 24);
  pen.lineTo(56, 48);
  pen.quadraticCurveTo(0, 64, -56, 48);
  pen.closePath();
  pen.fill();
  drawText(pen, 'REAL MARDID', { x: 0, y: 43, height: 13, color: '#fff2c4', weight: 2.6, center: true, bow: 7 });
};

const admiralBoat: Draw = (pen) => {
  pen.lineJoin = 'round';
  pen.strokeStyle = NAVY;
  pen.fillStyle = '#ffffff';
  pen.lineWidth = 5;
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(side * 26, 12);
    pen.bezierCurveTo(side * 44, -26, side * 78, -30, side * 92, -24);
    pen.bezierCurveTo(side * 84, -12, side * 80, -8, side * 74, -6);
    pen.bezierCurveTo(side * 70, 4, side * 62, 6, side * 58, 6);
    pen.bezierCurveTo(side * 50, 16, side * 40, 18, side * 28, 20);
    pen.closePath();
    pen.fill();
    pen.stroke();
  }
  pen.fillStyle = '#f2c79c';
  pen.beginPath();
  pen.arc(0, -10, 17, 0, 7);
  pen.fill();
  pen.stroke();
  pen.fillStyle = NAVY;
  pen.beginPath();
  pen.moveTo(-32, -18);
  pen.quadraticCurveTo(0, -58, 32, -18);
  pen.quadraticCurveTo(0, -30, -32, -18);
  pen.fill();
  pen.fillStyle = GOLD;
  pen.beginPath();
  pen.arc(0, -34, 5, 0, 7);
  pen.fill();
  pen.lineCap = 'round';
  pen.lineWidth = 6;
  pen.beginPath();
  pen.moveTo(-20, -8);
  pen.quadraticCurveTo(-8, 4, 0, -5);
  pen.quadraticCurveTo(8, 4, 20, -8);
  pen.stroke();
  pen.fillStyle = '#4aa3d8';
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(-52, 8);
  pen.quadraticCurveTo(0, 22, 58, 4);
  pen.quadraticCurveTo(46, 42, 16, 42);
  pen.lineTo(-24, 42);
  pen.quadraticCurveTo(-46, 36, -52, 8);
  pen.closePath();
  pen.fill();
  pen.stroke();
};

const chest: Draw = (pen) => {
  wash(pen, '#ffffff');
  pen.save();
  pen.translate(188, 58);
  pen.scale(0.6, 0.6);
  badge(pen);
  pen.restore();
  pen.save();
  pen.translate(78, 62);
  pen.scale(0.5, 0.5);
  admiralBoat(pen);
  pen.restore();
  drawText(pen, 'FLY ALMIRANTES', { x: 128, y: 144, height: 28, color: NAVY, weight: 5, gap: 2.7, center: true, fit: 236 });
};

const DRAWN: Partial<Record<PrintName, Draw>> = { chest, plaid, flowers, burlap, net, knit, straw, moths };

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
