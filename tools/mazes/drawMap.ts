import { hazardPose, type HazardStage, hazardTick, hazardTouches, isHazardCalm, mechanicOf } from '../../src/sim/hazards';
import { EAST, isOpen, neighbour, NORTH, SIDES, SOUTH, STEP_X, STEP_Z } from '../../src/sim/maze/grid';
import { heightOf } from '../../src/sim/player';
import { centreX, centreZ } from '../../src/sim/space';
import { MAZE } from '../../src/sim/tuning';
import type { Hazard, Level, MatchState } from '../../src/sim/types';

export const ROUTE_COLOURS: readonly string[] = ['#4da3ff', '#5fd08a', '#c58bff', '#ffa94d'];
export const RIVAL_COLOURS: readonly string[] = ['#ffffff', '#ffe066', '#7ff0ff', '#ff8fc7'];
export const STAGE_COLOURS: Record<HazardStage, string> = { idle: '#59646b', warning: '#d9a520', active: '#e5484d' };
export const MARKS = { territory: '#5a2f2a', chaser: '#ff6b4a', chestnut: '#b5793c', lookout: '#8fd3c8', convoy: '#d06fb0', helper: '#7bc96f', truce: '#3f7f5f' };

const FLOOR = '#20272b';
const WALL = '#aeb6ba';
const MARGIN = 2;
const SAMPLES = 9;
const NAME_FONT = '700 1.3px system-ui';

function dot(pen: CanvasRenderingContext2D, x: number, z: number, radius: number, colour: string): void {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, z, radius, 0, Math.PI * 2);
  pen.fill();
}

function drawHazard(pen: CanvasRenderingContext2D, level: Level, hazard: Hazard, tick: number, isCalm: boolean): void {
  const { reach } = mechanicOf(hazard.variant);
  const half = MAZE.corridor / 2;
  pen.save();
  pen.translate(centreX(level.size, hazard.cell), centreZ(level.size, hazard.cell));
  pen.fillStyle = isCalm ? MARKS.truce : STAGE_COLOURS[hazardPose(hazard, tick).stage];
  pen.globalAlpha = 0.55;
  if (hazard.axis === 'x') pen.fillRect(-reach, -half, reach * 2, half * 2);
  else pen.fillRect(-half, -reach, half * 2, reach * 2);
  pen.globalAlpha = 1;
  for (let i = 0; i < SAMPLES * SAMPLES; i++) {
    const along = ((i % SAMPLES) / (SAMPLES - 1) - 0.5) * 2 * reach * 0.98;
    const across = (Math.floor(i / SAMPLES) / (SAMPLES - 1) - 0.5) * 2 * half;
    if (isCalm || !hazardTouches(hazard, tick, along, across, 0)) continue;
    dot(pen, hazard.axis === 'x' ? along : across, hazard.axis === 'x' ? across : along, 0.1, '#ffffff');
  }
  drawName(pen, hazard.kind, 0, 0);
  pen.restore();
}

function drawName(pen: CanvasRenderingContext2D, name: string, x: number, z: number): void {
  pen.fillStyle = '#ffffff';
  pen.font = NAME_FONT;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(name.slice(0, 3), x, z);
}

function drawTrack(pen: CanvasRenderingContext2D, level: Level, { track }: Hazard): void {
  pen.strokeStyle = MARKS.convoy;
  pen.lineWidth = 0.3;
  pen.setLineDash([0.8, 0.8]);
  pen.beginPath();
  for (const cell of track) pen.lineTo(centreX(level.size, cell), centreZ(level.size, cell));
  pen.stroke();
  pen.setLineDash([]);
}

function drawMovers(pen: CanvasRenderingContext2D, level: Level, state: MatchState): void {
  for (const { hazard, x, z, isActive } of state.movers) {
    const { kind, track } = level.hazards[hazard];
    if (track.length === 0 || !isActive) continue;
    dot(pen, x, z, 1.1, MARKS.convoy);
    drawName(pen, kind, x, z);
  }
}

function drawWalls(pen: CanvasRenderingContext2D, level: Level): void {
  const half = MAZE.cell / 2;
  pen.strokeStyle = WALL;
  pen.lineWidth = MAZE.cell - MAZE.corridor;
  pen.lineCap = 'square';
  pen.beginPath();
  for (let cell = 0; cell < level.open.length; cell++) {
    const x = centreX(level.size, cell);
    const z = centreZ(level.size, cell);
    for (const side of SIDES) {
      const isExit = level.exits.some((exit) => exit.cell === cell && exit.side === side);
      const isDrawnByTheOther = side !== EAST && side !== SOUTH && neighbour(level.size, cell, side) >= 0;
      if (isExit || isDrawnByTheOther || isOpen(level, cell, side)) continue;
      const wallX = x + STEP_X[side] * half;
      const wallZ = z + STEP_Z[side] * half;
      const isLevel = side === SOUTH || side === NORTH;
      pen.moveTo(wallX - (isLevel ? half : 0), wallZ - (isLevel ? 0 : half));
      pen.lineTo(wallX + (isLevel ? half : 0), wallZ + (isLevel ? 0 : half));
    }
  }
  pen.stroke();
}

function drawRoutes(pen: CanvasRenderingContext2D, level: Level): void {
  pen.lineWidth = 0.7;
  pen.lineJoin = 'round';
  level.exits.forEach(({ path, side, cell }, index) => {
    pen.strokeStyle = ROUTE_COLOURS[index];
    pen.beginPath();
    for (const step of path) pen.lineTo(centreX(level.size, step), centreZ(level.size, step));
    pen.lineTo(centreX(level.size, cell) + STEP_X[side] * MAZE.cell, centreZ(level.size, cell) + STEP_Z[side] * MAZE.cell);
    pen.stroke();
  });
}

export function drawMap(canvas: HTMLCanvasElement, level: Level, state: MatchState): void {
  const pixels = Math.round(canvas.clientWidth * devicePixelRatio);
  if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
  const pen = canvas.getContext('2d')!;
  const span = level.size * MAZE.cell + MARGIN * 2;
  const scale = pixels / span;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, pixels, pixels);
  pen.setTransform(scale, 0, 0, scale, pixels / 2, pixels / 2);
  const side = level.size * MAZE.cell;
  pen.fillStyle = FLOOR;
  pen.fillRect(-side / 2, -side / 2, side, side);
  pen.fillStyle = MARKS.territory;
  for (const cell of level.territory.cells) {
    pen.fillRect(
      centreX(level.size, cell) - MAZE.cell / 2,
      centreZ(level.size, cell) - MAZE.cell / 2,
      MAZE.cell,
      MAZE.cell,
    );
  }
  drawRoutes(pen, level);
  for (const { x, z, radius } of state.truces) {
    pen.globalAlpha = 0.35;
    dot(pen, x, z, radius, MARKS.truce);
    pen.globalAlpha = 1;
  }
  level.hazards.forEach((hazard, index) => {
    if (hazard.track.length > 0) drawTrack(pen, level, hazard);
    else drawHazard(pen, level, hazard, hazardTick(state, index), isHazardCalm(state, index));
  });
  for (const { kind, cell } of level.helpers) {
    dot(pen, centreX(level.size, cell), centreZ(level.size, cell), 1, MARKS.helper);
    drawName(pen, kind, centreX(level.size, cell), centreZ(level.size, cell));
  }
  for (const cell of level.lookouts) {
    pen.strokeStyle = MARKS.lookout;
    pen.lineWidth = 0.35;
    pen.strokeRect(centreX(level.size, cell) - 0.8, centreZ(level.size, cell) - 0.8, 1.6, 1.6);
  }
  level.weapons.forEach((cell, index) => {
    if (state.weapons[index].readyAt > state.tick) return;
    dot(pen, centreX(level.size, cell), centreZ(level.size, cell), 0.75, MARKS.chestnut);
  });
  drawWalls(pen, level);
  drawMovers(pen, level, state);
  if (state.chaser.mode !== 'defeated') {
    for (const { x, z } of state.pack) dot(pen, x, z, 0.6, MARKS.chaser);
    dot(pen, state.chaser.x, state.chaser.z, state.chaser.mode === 'asleep' ? 0.8 : 1.2, MARKS.chaser);
  }
  state.players.forEach((player, index) => {
    pen.globalAlpha = player.mode === 'stunned' ? 0.5 : 1;
    dot(pen, player.x, player.z - heightOf(player.airTicks), 1, '#14181b');
    dot(pen, player.x, player.z - heightOf(player.airTicks), 0.8, RIVAL_COLOURS[index]);
    pen.globalAlpha = 1;
  });
}
