import { BLOCKS, BROOK, PLAYGROUND, STEEP_RELIEF } from '../maze/rules';
import type { MapRules } from './index';

export const HILL_ZONE = 3;

export const vigo: MapRules = {
  ...BLOCKS,
  hasTurbos: true,
  slides: { ...PLAYGROUND, easy: 1 },
  longRoute: { ...BLOCKS.longRoute, easy: [60, 76] },
  relief: { ...STEEP_RELIEF, zone: HILL_ZONE },
  streams: BROOK,
  cast: {
    chasers: ['xabaril', 'cans'],
    bosses: [
      ['herminia', 'chelo'],
      ['peliqueiro', 'chelo'],
      ['peliqueiro', 'chelo'],
    ],
    sea: [
      ['percebes', 'necoras'],
      ['percebes', 'navallas'],
      ['percebes', 'berberechos'],
    ],
    town: [
      ['remedios', 'pementos'],
      ['moncho', 'pementos'],
      ['lector', 'pementos'],
    ],
    helpers: ['quico', 'farruco', 'quico'],
  },
};
