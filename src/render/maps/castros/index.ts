import { rowingBoat } from '../../kit/landmarks/shore';
import { SEA_LEVEL } from '../../maze/coast';
import type { Troupe } from '../../roles';
import type { TownMapLook } from '../index';
import { styles } from './houses';
import { farewell } from './landmarks';
import { miniature } from './miniature';
import postcard from './postcard.webp';
import { TONES } from './tones';
import { zones } from './zones';

const GRAIN_SACKS: Troupe = {
  count: 4,
  spots: [[-3.75, -1.02, 0.3], [-3.75, 1.02, -0.3], [3.75, -1.02, -0.2], [3.75, 1.02, 0.4]],
};

const COATS = [
  [0x9a929f, 0x857d8c, 0xaaa0a4, 0x8c8792, 0xb3a9a0, 0x7d7888],
  [0x8a8490, 0x7a7480, 0x9c9390, 0x857c86, 0xa39a98],
  [0xa39a90, 0x8b8078, 0xb5a68f, 0x978a80, 0xc4b496, 0x9c8f8c],
  [0x7d909e, 0x6a8092, 0x93a3aa, 0x748594, 0xa3adb0],
];

export const castros: TownMapLook = {
  postcard,
  miniature,
  light: { sky: 0xffeede, ground: 0x8a78b8, skyStrength: 1.7, sun: 0xffe0b0, sunStrength: 2.7 },
  sea: { deep: 0x2f6a86, shallow: 0x78bcb8, crest: 0xfff4e6 },
  plaza: { kind: 'rose', side: 5.4, color: 0x8a6a9a },
  guises: {
    percebes: { role: 'muino', active: 'jump', faces: 'corridor', troupe: GRAIN_SACKS, roller: 'moa' },
    polbo: { role: 'arqueologa', idle: 'idle', grip: 'beam' },
    pementos: { role: 'ferreiro', size: 1.1 },
    xabaril: { role: 'guerreiro', size: 1.25 },
  },
  town: { coats: COATS, roofs: zones.map(({ tones }) => tones.wall), styles },
  zones,
  farewell,
  buildBoat: (shape, x, z, index, side) => {
    shape.placed([x, SEA_LEVEL - 0.08, z], index * 1.9 + side, (boat) => rowingBoat(boat, TONES.hide));
  },
};
