import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { placing, slabPath } from '../../../kit/farewell';
import { netRacks, rowingBoat } from '../../../kit/landmarks/shore';
import { garland } from '../../../kit/landmarks/street';
import { palm } from '../../../kit/landmarks/trees';
import { oldCoach } from '../../../kit/landmarks/vehicles';
import { MATERIALS } from '../../../kit/materials';
import { SEA_LEVEL } from '../../../maze/coast';
import type { Spot } from '../../index';
import { cabbages } from './gardens';
import { bicycle, tractor } from './rides';

const PATHS = [
  [0xe6cfa6, 0xf7e8c8],
  [0xb9cfcc, 0xe0efec],
  [0xe6cbc8, 0xfaf0ea],
  [0xc3a77c, 0xd8bf93],
] as const;
const PATH_STEPS = [6, 9, 6, 6] as const;

export function farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean, zone: number): void {
  const put = placing(shape, spot);
  slabPath(put, isEastWest, PATH_STEPS[zone], PATHS[zone]);
  if (zone === 0) {
    put(-2.4, 7, bicycle, 0, 0.35);
    garland(shape, spot(2.3, 5.4), spot(2.3, 9.6), 2.6, 7);
  } else if (zone === 1) {
    put(-1.9, 13.2, (part) => rowingBoat(part, 0xe0463f), SEA_LEVEL - 0.05, isEastWest ? 0.2 : 1.3);
    for (const out of [9.4, 12.4]) for (const across of [-1.15, 1.15]) put(across, out, (part) => part.cylinder(0.14, 0.17, 2.2, 6, MATERIALS.darkWood, { at: [0, -0.3, 0] }));
    put(4, 7, (part) => netRacks(part, [MATERIALS.net]));
  } else if (zone === 2) {
    put(-3.9, 6.6, oldCoach, 0, isEastWest ? 0.25 : 0.15);
    put(3.6, 8.2, (part) => palm(part, 0, 0, 3.6));
  } else {
    put(-3.4, 6.8, tractor, 0, 0.25);
    put(3.4, 6.4, cabbages);
  }
}
