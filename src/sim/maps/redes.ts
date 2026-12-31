import { BLOCKS, BROOK, GENTLE_RELIEF } from '../maze/rules';
import type { MapRules } from './index';

export const redes: MapRules = {
  ...BLOCKS,
  longRoute: { ...BLOCKS.longRoute, easy: [60, 76] },
  relief: GENTLE_RELIEF,
  streams: BROOK,
  cast: {
    chasers: ['xabaril', 'cans'],
    bosses: [
      ['herminia', 'chelo'],
      ['chelo', 'herminia'],
      ['herminia', 'chelo'],
    ],
    sea: [
      ['berberechos', 'centola'],
      ['percebes', 'navallas'],
      ['polbo', 'centola'],
    ],
    town: [
      ['moncho', 'pementos'],
      ['remedios', 'pementos'],
      ['moncho', 'pementos'],
    ],
    helpers: ['farruco', 'farruco', 'quico'],
  },
};
