import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { placing, slabPath } from '../../../kit/farewell';
import { oldCoach } from '../../../kit/landmarks/vehicles';
import { MATERIALS } from '../../../kit/materials';
import { SEA_LEVEL } from '../../../maze/coast';
import type { Spot } from '../../index';
import { flag } from './breeze';
import { terraceTables } from './oldTown';
import { seaRail } from './promenade';
import { balloon, ferry, tram } from './rides';
import { gorse } from './tower';

const PATHS = [
  [0xb9c6cc, 0xe6edf0],
  [0xcdbd9f, 0xefe6d2],
  [0xb8ab8a, 0xd8cca8],
  [0x9aa3b0, 0xc9d0d8],
] as const;
const PATH_STEPS = [8, 6, 6, 6] as const;

export function farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean, zone: number): void {
  const put = placing(shape, spot);
  slabPath(put, isEastWest, PATH_STEPS[zone], PATHS[zone]);
  if (zone === 0) {
    put(-2.6, 13.6, ferry, SEA_LEVEL + 0.1, isEastWest ? 0.12 : 0.08);
    for (const out of [9, 11.6]) for (const across of [-1.15, 1.15]) put(across, out, (part) => part.cylinder(0.14, 0.17, 2.2, 6, MATERIALS.darkWood, { at: [0, -0.3, 0] }));
    put(3, 6.4, (part) => flag(part, 0, 0, 3, 0x3f7fd0));
  } else if (zone === 1) {
    put(-3.9, 6.6, oldCoach, 0, isEastWest ? 0.25 : 0.15);
    put(3.9, 7, terraceTables);
  } else if (zone === 2) {
    put(isEastWest ? -5.4 : -4.4, 7.4, balloon, 0, isEastWest ? -Math.PI / 2 : 0);
    put(3.6, 6.6, gorse);
  } else {
    put(-4.1, 6.6, tram, 0, isEastWest ? 0.12 : 0.08);
    put(3.9, 7.4, seaRail);
  }
}
