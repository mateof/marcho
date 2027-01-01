import { BLOCKS, BROOK, HILLY_RELIEF, PLAYGROUND } from '../maze/rules';
import type { MapRules } from './index';

export const CROWN_ZONE = 0;

export const castros: MapRules = {
  ...BLOCKS,
  hasTurbos: true,
  slides: PLAYGROUND,
  longRoute: { ...BLOCKS.longRoute, easy: [60, 76] },
  relief: { ...HILLY_RELIEF, zone: CROWN_ZONE },
  streams: BROOK,
  cast: {
    chasers: ['xabaril', 'cans'],
    bosses: [
      ['herminia', 'chelo'],
      ['chelo', 'herminia'],
      ['herminia', 'chelo'],
    ],
    sea: [
      ['percebes', 'berberechos'],
      ['polbo', 'percebes'],
      ['polbo', 'berberechos'],
    ],
    town: [
      ['moncho', 'pementos'],
      ['moncho', 'pementos'],
      ['moncho', 'pementos'],
    ],
    helpers: ['farruco', 'quico', 'farruco'],
  },
};
