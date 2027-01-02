import { THIN_WALLS } from '../maze/rules';
import type { MapRules } from './index';

export const porto: MapRules = {
  ...THIN_WALLS,
  longRoute: { ...THIN_WALLS.longRoute, easy: [60, 76] },
  shortSaves: { ...THIN_WALLS.shortSaves, easy: [6, 11], normal: [6, 11] },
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
