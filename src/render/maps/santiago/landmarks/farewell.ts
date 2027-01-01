import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { placing, slabPath } from '../../../kit/farewell';
import type { Spot } from '../../index';
import { greengrocer, lampPost, rainyBicycle, taxi, train } from './park';

const PATHS = [
  [0xaab0bf, 0xdde2ec],
  [0xc8b892, 0xf0e6d0],
  [0xbdb4ae, 0xece7e3],
  [0xcdb78c, 0xf3e4c2],
] as const;
const RIDES = [taxi, train, greengrocer, rainyBicycle] as const;

export function farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean, zone: number): void {
  const put = placing(shape, spot);
  slabPath(put, isEastWest, 6, PATHS[zone]);
  put(zone === 1 ? -4.6 : -3.4, 6.9, RIDES[zone], 0, isEastWest ? 0.2 : 0.1);
  put(2.4, 5.6, lampPost);
}
