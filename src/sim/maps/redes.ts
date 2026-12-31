import { BLOCKS } from '../maze/rules';
import type { MapRules } from './index';

export const redes: MapRules = {
  ...BLOCKS,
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
      ['moncho', 'fuco'],
      ['remedios', 'pementos'],
      ['moncho', 'pementos'],
    ],
    helpers: ['farruco', 'farruco', 'quico'],
  },
};
