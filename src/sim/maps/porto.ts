import { THIN_WALLS } from '../maze/rules';
import type { MapRules } from './index';

export const porto: MapRules = {
  ...THIN_WALLS,
  cast: {
    chasers: ['xabaril', 'cans'],
    bosses: [
      ['herminia', 'chelo'],
      ['chelo', 'peliqueiro'],
      ['peliqueiro', 'herminia'],
    ],
    sea: [
      ['centola', 'berberechos'],
      ['polbo', 'necoras'],
      ['percebes', 'navallas'],
    ],
    town: [
      ['balbina', 'lector'],
      ['remedios', 'fuco'],
      ['moncho', 'pementos'],
    ],
    helpers: ['farruco', 'farruco', 'quico'],
  },
};
