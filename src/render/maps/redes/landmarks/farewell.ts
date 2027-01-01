import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';
import { SEA_LEVEL } from '../../../maze/coast';
import type { Spot } from '../../index';
import { garland } from '../../porto/landmarks/praza';
import { palm } from './buildings';
import { cabbages } from './gardens';
import { bicycle, oldCoach, tractor } from './rides';
import { netRacks, rowingBoat } from './shore';

const PATHS = [
  [0xe6cfa6, 0xf7e8c8],
  [0xb9cfcc, 0xe0efec],
  [0xe6cbc8, 0xfaf0ea],
  [0xc3a77c, 0xd8bf93],
] as const;
const PATH_FROM = 4.1;
const PATH_STEP = 1.05;
const PATH_STEPS = [6, 9, 6, 6] as const;

export function farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean, zone: number): void {
  const turn = isEastWest ? Math.PI / 2 : 0;
  const put = (across: number, out: number, draw: (part: ShapeBuilder) => void, y = 0, spin = 0): void => {
    const [x, z] = spot(across, out);
    shape.placed([x, y, z], spin, draw);
  };
  for (let step = 0; step < PATH_STEPS[zone]; step++) {
    put(step % 2 ? 0.1 : -0.1, PATH_FROM + step * PATH_STEP, (part) => part.box([2.1, 0.08, PATH_STEP - 0.12], PATHS[zone][step % 2], { at: [0, 0.03, 0] }, 0.03), 0, turn);
  }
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
