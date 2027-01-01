import { BLOCKS, BROOK, GENTLE_RELIEF, PLAYGROUND } from '../maze/rules';
import type { MapRules } from './index';

export const TOWER_ZONE = 2;

export const coruna: MapRules = {
  ...BLOCKS,
  hasTurbos: true,
  slides: PLAYGROUND,
  longRoute: { ...BLOCKS.longRoute, easy: [60, 76] },
  relief: { ...GENTLE_RELIEF, top: 4, zone: TOWER_ZONE },
  streams: BROOK,
  cast: {
    chasers: ['xabaril', 'cans'],
    bosses: [
      ['herminia', 'chelo'],
      ['peliqueiro', 'chelo'],
      ['chelo', 'peliqueiro'],
    ],
    sea: [
      ['percebes', 'necoras'],
      ['polbo', 'percebes'],
      ['polbo', 'percebes'],
    ],
    town: [
      ['moncho', 'pementos'],
      ['lector', 'pementos'],
      ['moncho', 'pementos'],
    ],
    helpers: ['quico', 'farruco', 'quico'],
  },
};
