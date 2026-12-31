import { BufferGeometry, Float32BufferAttribute } from 'three';
import { sideBetween, STEP_X, STEP_Z } from '../../sim/maze/grid';
import { centreX, centreZ } from '../../sim/space';
import { MAZE, RELIEF } from '../../sim/tuning';
import type { Drop, Level } from '../../sim/types';
import { PALETTE } from '../core/palette';
import type { ShapeBuilder } from '../core/ShapeBuilder';

const HALF = MAZE.cell / 2;
const HIGH = RELIEF.dropLevels * RELIEF.levelHeight;
const COURSE = 0.31;
const COURSES = Math.floor((HIGH - 0.25) / COURSE);
const LIP = 0.4;
const TEETH = 6;
const BITE = 0.34;
const STONES = [0x9a8f9c, 0x857a88, 0xaca1ab] as const;
const MORTAR = 0x5a5064;
const FOOT = 0x473d56;
const NETS = [0x2f9c86, 0xe0b45c] as const;

export interface LedgePlace {
  x: number;
  z: number;
  top: number;
  turn: number;
}

export function ledgeOf({ size, heights }: Pick<Level, 'size' | 'heights'>, { from, to }: Drop): LedgePlace {
  const side = sideBetween(size, from, to);
  return {
    x: centreX(size, from) + STEP_X[side] * HALF,
    z: centreZ(size, from) + STEP_Z[side] * HALF,
    top: heights[from] * RELIEF.levelHeight,
    turn: Math.atan2(STEP_X[side], STEP_Z[side]),
  };
}

function teeth(y: number, grown: number): BufferGeometry {
  const wide = MAZE.corridor / TEETH;
  const positions = Array.from({ length: TEETH }, (_, tooth) => {
    const middle = (tooth + 0.5 - TEETH / 2) * wide;
    return [middle - wide / 2, y, 0, middle, y - 0.12, BITE + grown, middle + wide / 2, y, 0];
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildLedges(shape: ShapeBuilder, level: Level): void {
  for (const drop of level.drops) {
    const { x, z, top, turn } = ledgeOf(level, drop);
    shape.placed([x, top, z], turn, (part) => {
      part.box([MAZE.corridor + 0.2, HIGH, 0.12], MORTAR, { at: [0, -HIGH / 2 - 0.02, -0.06] }, 0);
      for (let row = 0; row < COURSES; row++) {
        for (let stone = 0; stone < 4; stone++) {
          const at = (stone - 1.5 + (row % 2 ? 0.2 : -0.12)) * 0.64;
          part.box([0.56, 0.26, 0.08], STONES[(row * 2 + stone) % 3], { at: [at, -0.28 - row * COURSE, 0.02] }, 0.03);
        }
      }
      part.box([MAZE.corridor, 0.2, 0.16], FOOT, { at: [0, 0.1 - HIGH, 0.06] }, 0.03);
      part.box([MAZE.corridor, 0.05, LIP + 0.12], PALETTE.ink, { at: [0, 0.01, -LIP / 2 - 0.06] }, 0);
      part.box([MAZE.corridor, 0.08, LIP], PALETTE.cal, { at: [0, 0.03, -LIP / 2], glow: 0.35 }, 0.02);
      part.add(teeth(0.02, 0.1), PALETTE.ink).add(teeth(0.07, 0), PALETTE.cal, { glow: 0.35 });
      part.dome(0.92, NETS[0], { at: [0, -HIGH, HALF], scale: [1, 0.15, 0.82] }, 10, 3);
      for (const [radius, y] of [[0.78, 0.09], [0.48, 0.14]]) part.ring(radius, 0.05, NETS[1], { at: [0, y - HIGH, HALF], turn: [Math.PI / 2, 0, 0], scale: [1, 0.82, 1] }, 10, 3);
    });
  }
}
