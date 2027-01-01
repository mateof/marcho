import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { placing, slabPath } from '../../../kit/farewell';
import { garland } from '../../../kit/landmarks/street';
import { MATERIALS } from '../../../kit/materials';
import { SEA_LEVEL } from '../../../maze/coast';
import type { Spot } from '../../index';
import { reef } from './cape';
import { fishBoxes } from './harbour';
import { camper, fishMoped, toyHelicopter, trawler } from './rides';
import { grownDune } from './sands';
import { TONES } from '../tones';

const PATHS = [
  [0xc2bdb2, 0xeae6dc],
  [0xb6cac8, 0xe6f0ee],
  [0x9fa9a8, 0xd6dcd8],
  [0xcfae78, 0xf3dfb4],
] as const;
const PATH_STEPS = [6, 8, 6, 6] as const;

function helipad(shape: ShapeBuilder): void {
  for (const [radius, tall, color] of [[2.3, 0.12, TONES.slate], [1.9, 0.16, MATERIALS.brass], [1.7, 0.2, TONES.slate]]) shape.cylinder(radius, radius, tall, 20, color);
}

export function farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean, zone: number): void {
  const put = placing(shape, spot);
  slabPath(put, isEastWest, PATH_STEPS[zone], PATHS[zone]);
  if (zone === 0) {
    put(-2.9, 6.8, fishMoped, 0, 0.3);
    garland(shape, spot(2.4, 5.4), spot(2.4, 9.4), 2.6, 7);
  } else if (zone === 1) {
    put(-2.4, 12.9, trawler, SEA_LEVEL + 0.1, isEastWest ? 0.15 : 0.1);
    put(3.9, 7, fishBoxes);
  } else if (zone === 2) {
    put(-4, 7, helipad);
    put(-4, 7, toyHelicopter, 0.12, 0.3);
    put(3.6, 6.8, reef(0.4));
  } else {
    put(-4.1, 7, camper, 0, isEastWest ? 0.2 : 0.12);
    put(3.9, 7.2, grownDune);
  }
}
