import { BLOCKS, BROOK, GENTLE_RELIEF, PLAYGROUND } from '../maze/rules';
import type { MapRules } from './index';

export const CAPE_ZONE = 2;

export const corme: MapRules = {
  ...BLOCKS,
  hasTurbos: true,
  slides: PLAYGROUND,
  longRoute: { ...BLOCKS.longRoute, easy: [60, 76] },
  relief: { ...GENTLE_RELIEF, top: 4, zone: CAPE_ZONE },
  streams: BROOK,
  cast: {
    chasers: ['xabaril', 'cans'],
    bosses: [
      ['herminia', 'chelo'],
      ['chelo', 'herminia'],
      ['herminia', 'chelo'],
    ],
    sea: [
      ['centola', 'navallas'],
      ['percebes', 'navallas'],
      ['centola', 'berberechos'],
    ],
    town: [
      ['moncho', 'pementos'],
      ['remedios', 'pementos'],
      ['fuco', 'pementos'],
    ],
    helpers: ['farruco', 'quico', 'farruco'],
  },
};
