import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { placing, slabPath } from '../../../kit/farewell';
import { MATERIALS } from '../../../kit/materials';
import { SEA_LEVEL } from '../../../maze/coast';
import type { Spot } from '../../index';
import { bauble, cityBus } from './avenue';
import { cargoShip } from './docks';
import { islandBoat } from './harbour';
import { glassLift, topiarySheep } from './hill';
import { TONES } from '../tones';

const PATHS = [
  [0xb8ad9b, 0xe6decd],
  [0xcabb9f, 0xf3ecdd],
  [0xa9b8be, 0xdde7e9],
  [0xb3ae98, 0xdcd8b8],
] as const;
const PATH_STEPS = [8, 6, 8, 6] as const;

export function farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean, zone: number): void {
  const put = placing(shape, spot);
  slabPath(put, isEastWest, PATH_STEPS[zone], PATHS[zone]);
  if (zone === 0) {
    put(-2.4, 13.4, islandBoat, SEA_LEVEL, isEastWest ? 0.14 : 0.08);
    for (const out of [9, 11.6]) for (const across of [-1.15, 1.15]) put(across, out, (part) => part.cylinder(0.14, 0.17, 2.2, 6, MATERIALS.darkWood, { at: [0, -0.3, 0] }));
  } else if (zone === 1) {
    put(isEastWest ? -4.6 : -4.9, 6.8, cityBus, 0, isEastWest ? 0.22 : 0.12);
    put(3.4, 7, (part) => bauble(part, [0, 1, 0], 0.95, TONES.bauble));
  } else if (zone === 2) {
    put(-3.4, 14, cargoShip, SEA_LEVEL + 0.1, isEastWest ? 0.12 : 0.06);
  } else {
    put(-3, 6.8, glassLift);
    put(3.6, 6.4, topiarySheep);
  }
}
