import type { BufferGeometry } from 'three';
import { type Side, SIDES, STEP_X, STEP_Z } from '../../sim/maze/grid';
import { centreX, centreZ } from '../../sim/space';
import { MAZE } from '../../sim/tuning';
import type { Level } from '../../sim/types';
import { ShapeBuilder } from '../core/ShapeBuilder';
import type { MapLook } from '../maps';
import type { GroundAt } from './ground';
import { zoneOnSide } from './zones';

const EXIT_ROOM = 4.6;
const GAP = 1.2;
const STRETCH = 18;

export function landmarkRow(widths: readonly number[], half: number, gate: number): { index: number; along: number }[] {
  const row: { index: number; along: number }[] = [];
  let from = -half + 1;
  for (let index = 0; from + widths[index % widths.length] < half + 1; index++) {
    const room = widths[index % widths.length];
    if (from + room > gate - EXIT_ROOM && from < gate + EXIT_ROOM) from = gate + EXIT_ROOM;
    if (from + room > half + 1) break;
    row.push({ index: index % widths.length, along: from + room / 2 });
    from += room + GAP;
  }
  return row;
}

export function buildLandmarks({ size, seed, exits }: Level, { zones, farewell, buildBoat }: MapLook, groundAt: GroundAt, sides: readonly Side[] = SIDES): BufferGeometry[] {
  const half = (size * MAZE.cell) / 2;
  return sides.flatMap((side) => {
    const stretches = new Map<number, ShapeBuilder>();
    const shapeAt = (along: number): ShapeBuilder => {
      const stretch = Math.floor((along + half) / STRETCH);
      const shape = stretches.get(stretch) ?? new ShapeBuilder();
      stretches.set(stretch, shape);
      return shape;
    };
    const isEastWest = STEP_X[side] !== 0;
    const at = (along: number, out: number): readonly [x: number, z: number] =>
      isEastWest ? [STEP_X[side] * (half + out), along] : [along, STEP_Z[side] * (half + out)];
    const exit = exits.find((candidate) => candidate.side === side);
    const gate = exit ? (isEastWest ? centreZ(size, exit.cell) : centreX(size, exit.cell)) : Infinity;
    const zone = zoneOnSide(seed, side);
    if (exit) farewell(shapeAt(gate), (across, out) => at(gate + across, out), isEastWest, zone);
    const { landmarks } = zones[zone];
    const widths = landmarks.map(({ width }) => (isEastWest ? 4.6 : width));
    for (const { index, along } of landmarkRow(widths, half, gate)) {
      const [x, z] = at(along, landmarks[index].out);
      shapeAt(along).placed([0, groundAt(x, z), 0], 0, (shape) => landmarks[index].build(shape, x, z));
    }
    [-0.62, -0.2, 0.28, 0.7].forEach((share, index) => {
      const [x, z] = at(share * half, 17 + ((index * 7) % 4) * 3.4);
      buildBoat?.(shapeAt(share * half), x, z, index, side);
    });
    return [...stretches.values()].map((shape) => shape.build());
  });
}
