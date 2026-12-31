import type { MapRules } from './index';

export const porto: MapRules = {
  loopShare: 0.45,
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
