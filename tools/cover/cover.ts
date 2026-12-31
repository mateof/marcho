import { loadFont } from '../../src/lettering/loadFont';
import { generateLevel } from '../../src/sim/maze/generate';
import { drawMazeMap } from '../../src/ui/MazeMap';
import { PortraitStudio, type Sitter } from '../../src/ui/Portraits';

interface Figure {
  sitter: Sitter;
  pose?: readonly [clip: string, seconds: number];
  x: number;
  y: number;
  size: number;
  turn?: number;
}

const COVER_FIGURES: readonly Figure[] = [
  { sitter: { id: 'herminia', framing: 'whole' }, x: -20, y: 322, size: 300, turn: -0.05 },
  { sitter: { id: 'quico', framing: 'whole' }, x: 325, y: 318, size: 300, turn: 0.05 },
  { sitter: { id: 'xabaril', framing: 'whole' }, x: 310, y: 525, size: 310, turn: 0.04 },
  { sitter: { id: 'maruxa', framing: 'whole' }, pose: ['run', 0.12], x: 10, y: 388, size: 440, turn: 0.08 },
];
const SHADE_STEP = 5;
const studio = new PortraitStudio();

function findCanvas(id: string): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.querySelector<HTMLCanvasElement>(id);
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) throw new Error(`The cover page has no ${id}`);
  return [canvas, pen];
}

function drawFigure(pen: CanvasRenderingContext2D, { sitter, pose, x, y, size, turn = 0 }: Figure): void {
  const picture = studio.draw(sitter, size, size, pose);
  if (!picture) throw new Error(`Nobody is called ${sitter.id}`);
  pen.save();
  pen.translate(x + size / 2, y + size / 2);
  pen.rotate(turn);
  pen.drawImage(picture, -size / 2, -size / 2);
  pen.restore();
}

function drawMaze(pen: CanvasRenderingContext2D, side: number, turn: number, x: number, y: number, strength: number): void {
  const map = document.createElement('canvas');
  drawMazeMap(map, generateLevel('normal', 7), side);
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.globalAlpha = strength;
  pen.drawImage(map, -side / 2, -side / 2);
  pen.restore();
}

function write(pen: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, colour: string, shade: string): void {
  pen.font = '100px Marcho';
  const size = Math.floor((width / pen.measureText(text).width) * 100);
  pen.font = `${size}px Marcho`;
  pen.textAlign = 'center';
  pen.lineJoin = 'round';
  pen.strokeStyle = '#1b1230';
  pen.lineWidth = size * 0.2;
  pen.strokeText(text, x, y + size * 0.05);
  pen.fillStyle = shade;
  pen.fillText(text, x, y + size * 0.055);
  pen.fillStyle = colour;
  pen.fillText(text, x, y);
}

function drawThread(pen: CanvasRenderingContext2D, from: number, y: number, to: number): void {
  for (const [width, colour] of [[16, '#1b1230'], [8, '#ff6b3d']] as const) {
    pen.beginPath();
    pen.moveTo(from, y);
    for (let x = from; x < to; x += 30) pen.quadraticCurveTo(x + 15, y + ((x - from) % 60 ? 16 : -16), x + 30, y);
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.lineCap = 'round';
    pen.stroke();
  }
}

function drawCover(): void {
  const [canvas, pen] = findCanvas('#cover');
  pen.fillStyle = '#3a2866';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  drawMaze(pen, 1500, 0.14, 330, 560, 0.55);
  for (const figure of COVER_FIGURES) drawFigure(pen, figure);
  write(pen, 'MARCHO', 300, 142, 530, '#ff6b3d', '#7d2a14');
  write(pen, 'QUE TEÑO', 300, 218, 350, '#fff6e3', '#9d8ec2');
  write(pen, 'QUE MARCHAR', 300, 286, 500, '#fff6e3', '#9d8ec2');
  drawThread(pen, 60, 325, 540);
  save(canvas, '#save-cover');
}

function drawIcon(): void {
  const [canvas, pen] = findCanvas('#icon');
  pen.fillStyle = '#51398a';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  drawMaze(pen, 1300, 0.14, 256, 256, 0.45);
  drawFigure(pen, { sitter: { id: 'maruxa', framing: 'whole' }, x: -84, y: 0, size: 680 });
  pen.translate(256, 420);
  pen.rotate(-0.07);
  write(pen, 'MARCHO!', 0, 26, 440, '#ff6b3d', '#7d2a14');
  pen.resetTransform();
  save(canvas, '#save-icon');
}

function flatten(canvas: HTMLCanvasElement): void {
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const picture = pen.getImageData(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < picture.data.length; index++) {
    if (index % 4 < 3) picture.data[index] = Math.round(picture.data[index] / SHADE_STEP) * SHADE_STEP;
  }
  pen.putImageData(picture, 0, 0);
}

function save(canvas: HTMLCanvasElement, link: string): void {
  flatten(canvas);
  const anchor = document.querySelector<HTMLAnchorElement>(link);
  if (!anchor) throw new Error(`The cover page has no ${link}`);
  anchor.href = canvas.toDataURL('image/png');
}

await loadFont();
drawCover();
drawIcon();
studio.dispose();
document.body.dataset.ready = '';
