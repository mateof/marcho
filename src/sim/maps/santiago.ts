import { BLOCKS, BROOK, GENTLE_RELIEF, PLAYGROUND } from '../maze/rules';
import type { MapRules } from './index';

export const PARK_ZONE = 3;

export const santiago: MapRules = {
  ...BLOCKS,
  hasTurbos: true,
  slides: PLAYGROUND,
  longRoute: { ...BLOCKS.longRoute, easy: [60, 76] },
  relief: { ...GENTLE_RELIEF, top: 4, zone: PARK_ZONE },
  streams: BROOK,
  cast: {
    chasers: ['xabaril', 'cans'],
    bosses: [
      ['herminia', 'chelo'],
      ['peliqueiro', 'chelo'],
      ['peliqueiro', 'chelo'],
    ],
    sea: [
      ['navallas', 'polbo'],
      ['navallas', 'polbo'],
      ['navallas', 'centola'],
    ],
    town: [
      ['remedios', 'pementos'],
      ['moncho', 'pementos'],
      ['remedios', 'pementos'],
    ],
    helpers: ['farruco', 'farruco', 'quico'],
  },
};
