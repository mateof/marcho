import { isSolid } from '../sim/maze/blocks';
import { EAST, isOpen, neighbour, NORTH, SIDES, SOUTH, STEP_X, STEP_Z } from '../sim/maze/grid';
import { placeOnSlide, sideOfSlide } from '../sim/slides';
import { centreX, centreZ } from '../sim/space';
import { MAZE } from '../sim/tuning';
import type { Level } from '../sim/types';
import { seatStyle } from './seats';

const MARGIN = 3.4;
const INK = '#1b1230';
const FLOOR = '#4a3576';
const WALL = '#cfc3e8';
const BLOCK = '#a694cb';
const SEAM = 0.15;
const PLAZA = '#6a4fa8';
const EXIT = '#fff6e3';
const SLIDE = { park: '#c3273a', water: '#1f76b8' } as const;

type Pen = CanvasRenderingContext2D;

export function touchingStretches(size: number, thread: readonly number[]): number[][] {
  const stretches: number[][] = [];
  thread.forEach((cell, index) => {
    const before = thread[index - 1];
    const goesOn = index > 0 && SIDES.some((side) => neighbour(size, before, side) === cell);
    if (goesOn) stretches[stretches.length - 1].push(cell);
    else stretches.push([cell]);
  });
  return stretches;
}

function drawBlocks(pen: Pen, level: Level): void {
  pen.fillStyle = BLOCK;
  const half = MAZE.cell / 2 + SEAM;
  for (let cell = 0; cell < level.open.length; cell++) {
    if (isSolid(level, cell)) pen.fillRect(centreX(level.size, cell) - half, centreZ(level.size, cell) - half, half * 2, half * 2);
  }
}

function drawWalls(pen: Pen, level: Level): void {
  const half = MAZE.cell / 2;
  pen.beginPath();
  for (let cell = 0; cell < level.open.length; cell++) {
    for (const side of SIDES) {
      const isExit = level.exits.some((exit) => exit.cell === cell && exit.side === side);
      const beyond = neighbour(level.size, cell, side);
      const isDrawnByTheOther = side !== EAST && side !== SOUTH && beyond >= 0;
      const isInsideBlock = beyond >= 0 && isSolid(level, cell) && isSolid(level, beyond);
      if (isExit || isDrawnByTheOther || isInsideBlock || isOpen(level, cell, side)) continue;
      const x = centreX(level.size, cell) + STEP_X[side] * half;
      const z = centreZ(level.size, cell) + STEP_Z[side] * half;
      const isLevel = side === SOUTH || side === NORTH;
      pen.moveTo(x - (isLevel ? half : 0), z - (isLevel ? 0 : half));
      pen.lineTo(x + (isLevel ? half : 0), z + (isLevel ? 0 : half));
    }
  }
  pen.strokeStyle = WALL;
  pen.lineWidth = 0.9;
  pen.lineCap = 'round';
  pen.stroke();
}

function drawSlides(pen: Pen, level: Level): void {
  for (const slide of level.slides) {
    const last = slide.path.length - 1;
    const side = sideOfSlide(level.size, slide);
    const [mouth, foot] = [placeOnSlide(level, slide, 0.4, 0), placeOnSlide(level, slide, last - 0.4, 0)];
    pen.beginPath();
    pen.moveTo(mouth.x, mouth.z);
    pen.lineTo(foot.x, foot.z);
    pen.strokeStyle = INK;
    pen.lineWidth = 2.4;
    pen.lineCap = 'butt';
    pen.stroke();
    pen.strokeStyle = SLIDE[slide.kind];
    pen.lineWidth = 1.7;
    pen.stroke();
    pen.beginPath();
    for (let along = 1; along < last; along++) {
      const { x, z } = placeOnSlide(level, slide, along + 0.12, 0);
      for (const wing of [-0.55, 0, 0.55]) {
        const back = Math.abs(wing);
        const at = [x - STEP_X[side] * back + STEP_Z[side] * wing, z - STEP_Z[side] * back + STEP_X[side] * wing] as const;
        if (wing === -0.55) pen.moveTo(...at);
        else pen.lineTo(...at);
      }
    }
    pen.strokeStyle = EXIT;
    pen.lineWidth = 0.5;
    pen.stroke();
  }
}

function drawExits(pen: Pen, level: Level): void {
  for (const { cell, side, knots } of level.exits) {
    const x = centreX(level.size, cell) + STEP_X[side] * (MAZE.cell / 2 + 1.7);
    const z = centreZ(level.size, cell) + STEP_Z[side] * (MAZE.cell / 2 + 1.7);
    const isLevel = side === NORTH || side === SOUTH;
    for (let knot = 0; knot < knots; knot++) {
      const shift = (knot - (knots - 1) / 2) * 2.4;
      pen.beginPath();
      pen.arc(x + (isLevel ? shift : 0), z + (isLevel ? 0 : shift), 0.95, 0, Math.PI * 2);
      pen.fillStyle = EXIT;
      pen.fill();
    }
  }
}

function strokeThread(pen: Pen, level: Level, seat: number, count: number, thread: readonly number[], share: number): void {
  const { color, dash } = seatStyle(seat);
  const shift = (seat - (count - 1) / 2) * 0.55;
  const shown = thread.slice(0, Math.max(1, Math.ceil(thread.length * share)));
  for (const [width, colour, dashes] of [[1.15, INK, []], [0.62, color, dash]] as const) {
    pen.beginPath();
    for (const stretch of touchingStretches(level.size, shown)) {
      stretch.forEach((cell, index) => {
        const x = centreX(level.size, cell) + shift;
        const z = centreZ(level.size, cell) + shift;
        if (index) pen.lineTo(x, z);
        else pen.moveTo(x, z);
      });
    }
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.setLineDash([...dashes]);
    pen.stroke();
  }
  pen.setLineDash([]);
}

export function drawMazeMap(canvas: HTMLCanvasElement, level: Level, pixels: number, threads: readonly (readonly number[])[] = [], share = 1): void {
  if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const side = level.size * MAZE.cell;
  const scale = pixels / (side + MARGIN * 2);
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, pixels, pixels);
  pen.setTransform(scale, 0, 0, scale, pixels / 2, pixels / 2);
  pen.fillStyle = FLOOR;
  pen.fillRect(-side / 2, -side / 2, side, side);
  pen.fillStyle = PLAZA;
  pen.fillRect(-MAZE.cell * 1.5, -MAZE.cell * 1.5, MAZE.cell * 3, MAZE.cell * 3);
  drawBlocks(pen, level);
  drawWalls(pen, level);
  drawSlides(pen, level);
  drawExits(pen, level);
  for (let seat = threads.length - 1; seat >= 0; seat--) strokeThread(pen, level, seat, threads.length, threads[seat], share);
}
