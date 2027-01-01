import { isSolid } from '../sim/maze/blocks';
import { isWalled } from '../render/maze/wallLayout';
import { EAST, isOpen, neighbour, NORTH, sideBetween, SIDES, SOUTH, STEP_X, STEP_Z } from '../sim/maze/grid';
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
const SLOPE = '#c9b8ec';
const WATER = '#5cc6d8';
const STAIRS = [0.42, 0.72, 1.02];
const STAIR_GAP = 0.62;
const TEETH = 4;
const TOOTH = 0.85;
const WAVES = 2;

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
      const beyond = neighbour(level.size, cell, side);
      const isDrawnByTheOther = side !== EAST && side !== SOUTH && beyond >= 0;
      const isInsideBlock = beyond >= 0 && isSolid(level, cell) && isSolid(level, beyond);
      if (isDrawnByTheOther || isInsideBlock || !isWalled(level, cell, side)) continue;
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

type Place = (along: number, across: number) => readonly [x: number, z: number];

const placeFrom =
  (x: number, z: number, wayX: number, wayZ: number): Place =>
  (along, across) => [x + wayX * along - wayZ * across, z + wayZ * along + wayX * across];

function drawSlopes(pen: Pen, level: Level): void {
  const { size, heights } = level;
  pen.beginPath();
  for (let cell = 0; cell < heights.length; cell++) {
    for (const side of [EAST, SOUTH]) {
      const beyond = neighbour(size, cell, side);
      if (beyond < 0 || !isOpen(level, cell, side) || heights[beyond] === heights[cell]) continue;
      const up = Math.sign(heights[beyond] - heights[cell]);
      const [middleX, middleZ] = [(centreX(size, cell) + centreX(size, beyond)) / 2, (centreZ(size, cell) + centreZ(size, beyond)) / 2];
      const place = placeFrom(middleX, middleZ, STEP_X[side] * up, STEP_Z[side] * up);
      STAIRS.forEach((half, stair) => {
        pen.moveTo(...place((stair - 1) * STAIR_GAP, -half));
        pen.lineTo(...place((stair - 1) * STAIR_GAP, half));
      });
    }
  }
  pen.strokeStyle = SLOPE;
  pen.lineWidth = 0.3;
  pen.lineCap = 'butt';
  pen.stroke();
}

function drawDrops(pen: Pen, { size, drops }: Level): void {
  pen.fillStyle = EXIT;
  for (const { from, to } of drops) {
    const side = sideBetween(size, from, to);
    const place = placeFrom((centreX(size, from) + centreX(size, to)) / 2, (centreZ(size, from) + centreZ(size, to)) / 2, STEP_X[side], STEP_Z[side]);
    const half = MAZE.corridor / 2;
    pen.beginPath();
    pen.moveTo(...place(-0.4, -half));
    for (let tooth = 0; tooth < TEETH; tooth++) {
      const from = -half + (tooth / TEETH) * MAZE.corridor;
      pen.lineTo(...place(0.05, from));
      pen.lineTo(...place(TOOTH, from + MAZE.corridor / TEETH / 2));
      pen.lineTo(...place(0.05, from + MAZE.corridor / TEETH));
    }
    pen.lineTo(...place(-0.4, half));
    pen.fill();
  }
}

function drawStreams(pen: Pen, { size, streams }: Level): void {
  const half = MAZE.corridor / 2;
  pen.lineCap = 'butt';
  for (const { cell, axis, kind } of streams) {
    const place = placeFrom(centreX(size, cell), centreZ(size, cell), axis === 'x' ? 1 : 0, axis === 'x' ? 0 : 1);
    pen.beginPath();
    for (let wave = 0; wave < WAVES; wave++) {
      for (let step = 0; step <= 8; step++) {
        const spot = place((wave - (WAVES - 1) / 2) * 0.85 + Math.sin((step / 8) * Math.PI * 4) * 0.2, (step / 4 - 1) * half);
        if (step) pen.lineTo(...spot);
        else pen.moveTo(...spot);
      }
    }
    pen.strokeStyle = WATER;
    pen.lineWidth = 0.42;
    pen.stroke();
    if (kind === 'leap') continue;
    pen.beginPath();
    for (const across of [-0.62, 0.62]) {
      pen.moveTo(...place(-1.25, across));
      pen.lineTo(...place(1.25, across));
    }
    pen.strokeStyle = EXIT;
    pen.lineWidth = 0.4;
    pen.setLineDash(kind === 'ford' ? [0.5, 0.42] : []);
    pen.stroke();
    pen.setLineDash([]);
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

export function drawMazeMap(canvas: HTMLCanvasElement, level: Level, pixels: number, threads: readonly (readonly number[])[] = [], share = 1, own = 0): void {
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
  drawSlopes(pen, level);
  drawStreams(pen, level);
  drawDrops(pen, level);
  drawSlides(pen, level);
  drawExits(pen, level);
  const others = threads.map((_, seat) => seat).filter((seat) => seat !== own);
  for (const seat of [...others.reverse(), own]) if (threads[seat]) strokeThread(pen, level, seat, threads.length, threads[seat], share);
}
