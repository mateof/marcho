import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Bump, SlideKind } from '../../sim/slides';
import { SLIDE } from '../../sim/slides';
import { MAZE } from '../../sim/tuning';
import { PALETTE } from '../core/palette';
import { ShapeBuilder, type Triple } from '../core/ShapeBuilder';

const TOP = 1.7;
const FOOT = 0.14;
const LADDER = 0.45;
const PLATFORM = 0.7;
const HALF = 1.16;
const PITCH = 1.3;

const SHEET = 0xcfd9e6;
const SHEET_SEAM = 0x8797ad;
const RAIL = 0xd42f3f;
const RAIL_DARK = 0x8f1e31;
const SAND = 0xf2cf83;
const WATER = 0x2f9fe0;
const DEEP = 0x1c6fb8;
const BASIN = 0x1a4f8a;
const FOAM = 0xf4fdff;
const LEAF = 0xb5762c;
const DUCK = 0xffd034;

type Edge = readonly [across: number, above: number];

const eased = (share: number): number => share * share * (3 - 2 * share);

const SETTLES_IN = MAZE.cell * 0.2;

export interface SlideRun {
  length: number;
  fall: number;
}

export function isOnSlide({ length }: SlideRun, u: number): boolean {
  return u > -LADDER && u < length + SETTLES_IN;
}

export function slideHeight({ length, fall }: SlideRun, u: number): number {
  const top = TOP + fall;
  if (u < 0) return fall + TOP * eased(Math.max(0, u + LADDER) / LADDER);
  if (u >= length) return FOOT * Math.max(0, 1 - (u - length) / SETTLES_IN);
  if (u <= PLATFORM) return top;
  const share = (u - PLATFORM) / (length - PLATFORM);
  return FOOT + (top - FOOT) * (1 - (share * 0.72 + eased(share) * 0.28));
}

function strip(run: SlideRun, from: number, to: number, [a, b]: readonly [Edge, Edge], isOnGround = false): BufferGeometry {
  const steps = Math.max(1, Math.round((to - from) / PITCH));
  const at = (step: number, [across, above]: Edge): Triple => {
    const u = from + ((to - from) * step) / steps;
    return [u, isOnGround && above < 0 ? 0 : slideHeight(run, u) + above, across];
  };
  const corners: number[] = [];
  for (let step = 0; step < steps; step++) {
    const [p, q, r, s] = [at(step, a), at(step + 1, a), at(step + 1, b), at(step, b)];
    corners.push(...p, ...r, ...q, ...p, ...s, ...r);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function arrow(shape: ShapeBuilder, run: SlideRun, u: number, color: number, wide: number, above: number): void {
  for (const way of [-1, 1]) {
    const lean = Math.atan2(slideHeight(run, u - 0.3) - slideHeight(run, u + 0.3), 0.6);
    shape.placed([u, slideHeight(run, u) + above, 0], 0, (part) =>
      part.box([wide, 0.04, 0.2], color, { at: [-wide * 0.3, 0, way * wide * 0.33], turn: [0, way * 0.75, -lean] }, 0.01),
    );
  }
}

function park(shape: ShapeBuilder, run: SlideRun): void {
  const { length, fall } = run;
  const top = TOP + fall;
  const down = (color: number, a: Edge, b: Edge): ShapeBuilder => shape.add(strip(run, 0, length, [a, b]), color);
  down(SHEET, [-HALF + 0.08, 0], [HALF - 0.08, 0]);
  for (const seam of [-SLIDE.laneWidth / 2, SLIDE.laneWidth / 2]) down(SHEET_SEAM, [seam - 0.035, 0.015], [seam + 0.035, 0.015]);
  for (const side of [-1, 1]) {
    const [inner, outer] = [side * (HALF - 0.08), side * (HALF + 0.08)];
    const wall = (color: number, a: Edge, b: Edge): ShapeBuilder => (side > 0 ? down(color, a, b) : down(color, b, a));
    wall(RAIL_DARK, [inner, 0], [inner, 0.4]);
    wall(RAIL, [inner, 0.4], [outer, 0.4]);
    wall(RAIL, [outer, 0.4], [outer, -0.12]);
    for (let u = 0.1; u < length - 1; u += 2.7) shape.rod([u, 0, side * HALF], [u, slideHeight(run, u), side * HALF], 0.075, 4, RAIL_DARK);
    shape.rod([-LADDER, fall, side * 0.62], [0.05, top + 0.75, side * 0.62], 0.06, 4, RAIL);
    shape.box([0.2, 2.3, 0.2], RAIL, { at: [0.25, top + 0.95, side * (HALF - 0.02)] }, 0.04);
  }
  for (let rung = 1; rung < 5; rung++) shape.box([0.16, 0.07, 1.24], PALETTE.cal, { at: [-LADDER + rung * 0.09, fall + rung * 0.36, 0] }, 0.01);
  shape.box([0.24, 0.34, HALF * 2 + 0.3], PALETTE.maize, { at: [0.25, top + 2.05, 0] }, 0.06);
  for (let u = 2; u < length - 0.6; u += 2.4) arrow(shape, run, u, RAIL, 0.62, 0.045);
  shape.dome(1.2, SAND, { at: [length + 0.55, -0.12, 0], scale: [0.85, 0.26, 1] }, 9, 3);
  for (const [u, v] of [[0.2, 1.15], [0.95, -0.95], [1.1, 0.7]] as const) shape.dome(0.36, SAND, { at: [length + u, 0, v], scale: [1, 0.5, 1] }, 6, 2);
}

function water(shape: ShapeBuilder, run: SlideRun): void {
  const { length, fall } = run;
  const top = TOP + fall;
  const down = (color: number, a: Edge, b: Edge): ShapeBuilder => shape.add(strip(run, 0, length, [a, b]), color);
  down(WATER, [-0.72, 0], [0.72, 0]);
  for (const side of [-1, 1]) {
    const wall = (color: number, a: Edge, b: Edge): ShapeBuilder => (side > 0 ? down(color, a, b) : down(color, b, a));
    wall(DEEP, [side * 0.72, 0], [side * 1.06, 0.2]);
    wall(FOAM, [side * 1.06, 0.2], [side * 1.18, 0.48]);
    wall(FOAM, [side * 1.18, 0.48], [side * 1.42, 0.42]);
    const skirt = strip(run, 0, length, side > 0 ? [[side * 1.42, 0.42], [side * 1.32, -1]] : [[side * 1.32, -1], [side * 1.42, 0.42]], true);
    shape.add(skirt, BASIN);
    for (let u = 0.5; u < length - 0.3; u += 1.6) shape.ball(0.2, FOAM, { at: [u, slideHeight(run, u) + 0.44, side * 1.3], scale: [1.5, 0.7, 1] }, 5, 3);
    shape.cylinder(0.17, 0.2, top + 1.3, 6, FOAM, { at: [0.2, (top + 1.3) / 2, side * 1.24] });
    for (const y of [0.7, 1.5, 2.3]) shape.cylinder(0.205, 0.205, 0.26, 6, WATER, { at: [0.2, fall + y, side * 1.24] });
    shape.ball(0.3, WATER, { at: [0.2, top + 1.45, side * 1.24] }, 6, 3);
    shape.rod([-LADDER, fall, side * 0.62], [0.05, top + 0.5, side * 0.62], 0.06, 4, FOAM);
  }
  for (let rung = 1; rung < 5; rung++) shape.box([0.16, 0.07, 1.24], WATER, { at: [-LADDER + rung * 0.09, fall + rung * 0.36, 0] }, 0.01);
  shape.ring(1.12, 0.2, FOAM, { at: [length + 0.5, 0.08, 0], turn: [Math.PI / 2, 0, 0], scale: [0.95, 1.1, 0.8] }, 10, 3);
  shape.cylinder(1.1, 1.1, 0.06, 11, WATER, { at: [length + 0.5, 0.05, 0], scale: [0.95, 1, 1.1] });
}

function strew(shape: ShapeBuilder, kind: SlideKind, run: SlideRun, bumps: readonly Bump[], hand: number): void {
  bumps.forEach(({ along, lane }, index) => {
    const u = (along - SLIDE.startsAt) * MAZE.cell;
    const at: Triple = [u, slideHeight(run, u), lane * SLIDE.laneWidth * hand];
    shape.placed(at, index * 1.9, (part) => {
      if (kind === 'water') {
        part.ball(0.3, DUCK, { at: [0, 0.16, 0], scale: [1.15, 0.75, 0.9] }, 6, 4).ball(0.2, DUCK, { at: [0.2, 0.5, 0] }, 6, 4).cone(0.1, 0.2, 4, PALETTE.ember, { at: [0.43, 0.48, 0], turn: [0, 0, -Math.PI / 2] });
      } else if (index % 2 === 0) {
        part.ball(0.33, PALETTE.cal, { at: [0, 0.32, 0] }, 7, 4).ring(0.315, 0.06, PALETTE.ember, { at: [0, 0.32, 0], turn: [0.4, 0, 0] }, 7, 3).ring(0.315, 0.06, PALETTE.sea, { at: [0, 0.32, 0], turn: [0.4, Math.PI / 2, 0] }, 7, 3);
      } else {
        part.dome(0.4, LEAF, { scale: [1, 0.65, 1] }, 7, 2);
        for (const [x, y, z] of [[0.2, 0.3, 0.1], [-0.16, 0.28, 0.2], [0, 0.34, -0.2]] as const) part.box([0.3, 0.04, 0.2], x > 0 ? PALETTE.ember : PALETTE.maize, { at: [x, y, z], turn: [0.5 * z * 5, x * 6, x * 3] }, 0.01);
      }
    });
  });
}

export function slideShape(kind: SlideKind, run: SlideRun, bumps: readonly Bump[], hand: number): BufferGeometry {
  const shape = new ShapeBuilder();
  if (kind === 'park') park(shape, run);
  else water(shape, run);
  strew(shape, kind, run, bumps, hand);
  return shape.build({ floor: 0.62, reach: 0.6 });
}

export function ribbonShape(shape: ShapeBuilder, kind: SlideKind, length: number): void {
  const color = kind === 'park' ? RAIL : DEEP;
  shape.box([length + 1.2, 0.1, 3], PALETTE.ink, { at: [length / 2, 0, 0] }, 0.02);
  shape.box([length + 0.7, 0.1, 2.5], color, { at: [length / 2, 0.06, 0] }, 0.02);
  if (kind === 'water') {
    for (let u = 0; u <= length; u += 1.1) for (const side of [-1, 1]) shape.cylinder(0.62, 0.62, 0.12, 9, FOAM, { at: [u, 0.02, side * 1.5] });
  } else {
    for (let u = 0; u <= length; u += 1.1) for (const side of [-1, 1]) shape.box([0.4, 0.12, 0.7], PALETTE.maize, { at: [u, 0.05, side * 1.35] }, 0.01);
  }
  for (const share of [0.12, 0.5, 0.88]) {
    for (const way of [-1, 1]) shape.box([1.5, 0.08, 0.5], PALETTE.cal, { at: [length * share - 0.2, 0.16, way * 0.48], turn: [0, way * 0.78, 0] }, 0.01);
  }
}
